#!/usr/bin/env python3
"""Python 3.10+ loopback UI preview; real chat requires --real-chat."""
from __future__ import annotations

import argparse
import json
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "网站文件"
MEDIA_HANDLER = "edge-functions/media/[[path]].js"
CHUNK_SIZE = 256 * 1024
MAX_POST_BYTES = 16 * 1024
MAX_SAFE_INTEGER = 2**53 - 1


def public_relative_path(name: str) -> Path:
    """Reject ambiguous or hidden paths before pathlib can normalize them."""
    if not isinstance(name, str) or not name or name.startswith("/"):
        raise ValueError("invalid-public-path")
    if any(ord(char) < 32 for char in name) or "\\" in name or ":" in name:
        raise ValueError("invalid-public-path")
    parts = name.split("/")
    if any(not part or part.startswith(".") for part in parts):
        raise ValueError("invalid-public-path")
    if any(part.rstrip(" .") != part for part in parts):
        raise ValueError("invalid-public-path")
    for part in parts:
        if re.match(r"(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)", part, re.I):
            raise ValueError("invalid-public-path")
        if re.search(r"(?:^|[._-])env(?:[._-]|$)", part, re.I) or Path(part).suffix.lower() in {".pem", ".key", ".p12", ".pfx"}:
            raise ValueError("credential-public-path")
    return Path(*parts)


def public_file(root: Path, name: str) -> Path:
    relative = public_relative_path(name)
    candidate = root / relative
    # Do not follow a public alias to a hidden file or to an external checkout.
    cursor = root
    for part in relative.parts:
        cursor = cursor / part
        if cursor.is_symlink():
            raise ValueError("symlink-public-path")
    resolved = candidate.resolve()
    if not resolved.is_relative_to(root.resolve()) or not resolved.is_file():
        raise FileNotFoundError(name)
    return resolved


def load_media_manifest(root: Path, check_parts: bool = True) -> dict:
    """Read the JSON const from the original handler without executing JavaScript."""
    source = public_file(root, MEDIA_HANDLER).read_text(encoding="utf-8")
    match = re.search(r"(?m)^\s*const\s+files\s*=\s*", source)
    if not match:
        raise ValueError("media-manifest-not-found")
    manifest, consumed = json.JSONDecoder().raw_decode(source[match.end():])
    if not source[match.end() + consumed:].lstrip().startswith(";"):
        raise ValueError("media-manifest-not-json")
    if not isinstance(manifest, dict):
        raise ValueError("invalid-media-manifest")
    for virtual_path, item in manifest.items():
        if not isinstance(virtual_path, str) or not virtual_path.startswith("/media/"):
            raise ValueError("invalid-media-path")
        public_relative_path(virtual_path[1:])
        if not isinstance(item, dict):
            raise ValueError("invalid-media-entry")
        for field in ("bytes", "partSize"):
            value = item.get(field)
            if type(value) is not int or not 0 < value <= MAX_SAFE_INTEGER:
                raise ValueError("invalid-media-size")
        if not isinstance(item.get("sha256"), str) or not re.fullmatch(r"[a-f0-9]{64}", item["sha256"]):
            raise ValueError("invalid-media-hash")
        if not isinstance(item.get("type"), str) or not re.fullmatch(r"[\w.+-]+/[\w.+-]+", item["type"]):
            raise ValueError("invalid-media-type")
        parts = item.get("parts")
        count = (item["bytes"] + item["partSize"] - 1) // item["partSize"]
        if not isinstance(parts, list) or len(parts) != count or len(set(parts)) != count:
            raise ValueError("invalid-media-parts")
        for index, part in enumerate(parts):
            if not isinstance(part, str) or not part.startswith("/media-parts/"):
                raise ValueError("invalid-media-part-path")
            public_relative_path(part[1:])
            if check_parts:
                expected = min(item["partSize"], item["bytes"] - index * item["partSize"])
                if public_file(root, part[1:]).stat().st_size != expected:
                    raise ValueError("media-part-size-mismatch")
    return manifest


def byte_range(requested: str | None, size: int, etag: str, if_range: str | None) -> tuple[int, int, bool]:
    start, end = 0, size - 1
    if requested is None or (if_range is not None and if_range != etag):
        return start, end, False
    match = re.fullmatch(r"bytes=([0-9]{0,16})-([0-9]{0,16})", requested)
    if not match or not (match[1] or match[2]) or not size:
        raise ValueError("invalid-byte-range")
    if not match[1]:
        suffix = int(match[2])
        if not 0 < suffix <= MAX_SAFE_INTEGER:
            raise ValueError("invalid-byte-range")
        start = max(0, size - suffix)
    else:
        start = int(match[1])
        requested_end = int(match[2]) if match[2] else end
        if start > MAX_SAFE_INTEGER or requested_end > MAX_SAFE_INTEGER:
            raise ValueError("invalid-byte-range")
        end = min(requested_end, end)
    if not 0 <= start <= end < size:
        raise ValueError("invalid-byte-range")
    return start, end, True


class PreviewServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address: tuple[str, int], root: Path = SITE, handler_class=None):
        self.root = root.resolve()
        self.media = load_media_manifest(self.root)
        super().__init__(address, handler_class or PreviewHandler)


class PreviewHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def do_GET(self):
        self.serve(False)

    def do_HEAD(self):
        self.serve(True)

    def json_response(self, status: int, payload: dict, head: bool = False, close: bool = False):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if close:
            self.close_connection = True
            self.send_header("Connection", "close")
        self.end_headers()
        if not head:
            self.wfile.write(data)

    def do_POST(self):
        # No body is needed in disabled mode. Close the connection instead of
        # buffering a body or interpreting its unread bytes as another request.
        lengths = self.headers.get_all("Content-Length", [])
        if self.headers.get("Transfer-Encoding") is not None or len(lengths) > 1:
            return self.json_response(400, {"error": "invalid_request_framing"}, close=True)
        length = lengths[0] if lengths else "0"
        if not re.fullmatch(r"[0-9]{1,16}", length):
            return self.json_response(400, {"error": "invalid_content_length"}, close=True)
        if int(length) > MAX_POST_BYTES:
            return self.json_response(413, {"error": "local_preview_body_too_large"}, close=True)
        try:
            path = urlsplit(self.path).path
        except ValueError:
            path = ""
        if path != "/api/dify-chat":
            return self.json_response(404, {"error": "not_found"}, close=True)
        self.json_response(503, {
            "error": "local_preview_dify_disabled", "configured": False,
            "simulated": True,
            "message": "本地预览未连接 Dify；此响应只说明本地功能已禁用，不代表正式线上服务有问题。",
        }, close=True)

    def serve(self, head: bool):
        try:
            path = unquote(urlsplit(self.path).path, errors="strict")
            if path == "/api/dify-chat":
                return self.json_response(200, {
                    "ok": True, "configured": False, "simulated": True,
                    "message": "本地预览已禁用 Dify，不读取 .env，也不调用外部模型。",
                }, head=head)
            name = "index.html" if path == "/" else path[1:] if path.startswith("/") else ""
            if name.endswith("/"):
                name += "index.html"
            public_relative_path(name)
            virtual = self.server.media.get(path)
            if virtual:
                size, kind = virtual["bytes"], virtual["type"]
                etag = '"' + virtual["sha256"] + '"'
            else:
                source = public_file(self.server.root, name)
                stat = source.stat()
                size = stat.st_size
                etag = f'"{stat.st_mtime_ns:x}-{size:x}"'
                kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
        except (ValueError, UnicodeError):
            return self.send_error(403, "Forbidden path")
        except (OSError, RuntimeError):
            return self.send_error(404, "File not found")
        try:
            start, end, partial = byte_range(self.headers.get("Range"), size, etag, self.headers.get("If-Range"))
        except ValueError:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.send_header("Accept-Ranges", "bytes")
            self.end_headers()
            return
        self.send_response(206 if partial else 200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(max(0, end - start + 1)))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if partial:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if head:
            return
        try:
            if virtual:
                cursor = start
                while cursor <= end:
                    index, offset = divmod(cursor, virtual["partSize"])
                    length = min(end - cursor + 1, virtual["partSize"] - offset)
                    self.transfer(public_file(self.server.root, virtual["parts"][index][1:]), offset, length)
                    cursor += length
            else:
                self.transfer(source, start, max(0, end - start + 1))
        except (OSError, ValueError):
            self.close_connection = True

    def transfer(self, source: Path, start: int, remaining: int):
        with source.open("rb") as stream:
            stream.seek(start)
            while remaining:
                data = stream.read(min(CHUNK_SIZE, remaining))
                if not data:
                    raise OSError("truncated-public-file")
                self.wfile.write(data)
                remaining -= len(data)

    def log_message(self, format: str, *args):
        # Avoid logging request paths, query strings, or bodies.
        status = str(args[1]) if len(args) >= 2 else ""
        if re.fullmatch(r"[1-5][0-9]{2}", status) and status not in ("200", "206"):
            print(f"Local preview HTTP {status}", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4183, help="loopback port (default: 4183)")
    parser.add_argument("--real-chat", action="store_true", help="明确开启真实问答，转发现有线上 AI 接口；可能产生模型费用")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    handler_class = None
    if args.real_chat:
        from chat_relay import ChatRelayMixin
        handler_class = type("RealChatPreviewHandler", (ChatRelayMixin, PreviewHandler), {})
    try:
        with PreviewServer(("127.0.0.1", args.port), handler_class=handler_class) as server:
            label = "真实问答已开启，提交问题会使用线上 AI 服务" if args.real_chat else "本地 UI 预览，Dify 已禁用"
            print(f"{label}: http://127.0.0.1:{args.port}/", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                print("\nLocal preview stopped.", flush=True)
    except (OSError, ValueError, TypeError, RuntimeError):
        print("本地预览启动失败。请检查端口、网站文件/ 目录及生产媒体分片是否完整。")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
