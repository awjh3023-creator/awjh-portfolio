#!/usr/bin/env python3
"""Opt-in production API relay using macOS curl's verified system TLS."""
from __future__ import annotations

import http.client
import io
import json
import re
import subprocess
from urllib.parse import urlsplit

API_PATH = "/api/dify-chat"
UPSTREAM_URL = "https://awjh.design/api/dify-chat"
UPSTREAM_ORIGIN = "https://awjh.design"
CURL = "/usr/bin/curl"
MAX_BODY_BYTES = 16 * 1024
RELAY_TIMEOUT_SECONDS = 57
RESPONSE_HEADERS = ("Content-Type", "Cache-Control", "X-Content-Type-Options",
                    "Retry-After", "Vary", "Access-Control-Allow-Origin",
                    "Access-Control-Allow-Methods", "Access-Control-Allow-Headers",
                    "Access-Control-Max-Age", "Allow")


def parse_curl_response(output: bytes) -> tuple[int, dict, bytes]:
    """Separate final HTTP headers from the untouched response body."""
    while True:
        end = output.find(b"\r\n\r\n")
        if end < 0:
            raise ValueError("invalid-upstream-headers")
        header_block, body = output[:end], output[end + 4:]
        first, _, header_lines = header_block.partition(b"\r\n")
        match = re.fullmatch(rb"HTTP/\S+ ([1-5][0-9]{2})(?: .*)?", first)
        if not match:
            raise ValueError("invalid-upstream-status")
        status = int(match[1])
        if 100 <= status < 200:
            output = body
            continue
        headers = http.client.parse_headers(io.BytesIO(header_lines + b"\r\n\r\n"))
        return status, {name: headers.get(name) for name in RESPONSE_HEADERS}, body


class ChatRelayMixin:
    # Static and multipart responses remain in the independent preview tool.
    def do_HEAD(self):
        if urlsplit(self.path).path == API_PATH:
            self.serve_api("GET")
        else:
            super().do_HEAD()

    def do_GET(self):
        if urlsplit(self.path).path == API_PATH:
            self.serve_api("GET")
        else:
            super().do_GET()

    def do_POST(self):
        self.serve_api("POST")

    def do_OPTIONS(self):
        self.serve_api("OPTIONS")

    def send_api_body(self, status, body, headers=None):
        self.close_connection = True
        try:
            self.send_response(status)
            for name, value in (headers or {}).items():
                if value and "\r" not in value and "\n" not in value:
                    self.send_header(name, value)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def api_error(self, status, code, message):
        body = json.dumps({"code": code, "message": message}, ensure_ascii=False).encode("utf-8")
        self.send_api_body(status, body, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
        })

    def serve_api(self, method):
        try:
            route = urlsplit(self.path)
        except ValueError:
            return self.api_error(400, "INVALID_ROUTE", "接口地址不正确。")
        if route.path != API_PATH:
            return self.api_error(404, "NOT_FOUND", "接口不存在。")
        if route.scheme or route.netloc or route.query or route.fragment:
            return self.api_error(400, "INVALID_ROUTE", "仅支持固定的本地聊天接口。")
        port = self.server.server_port
        hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if self.headers.get("Host", "") not in hosts:
            return self.api_error(403, "HOST_NOT_ALLOWED", "仅允许本地预览访问。")
        origin = self.headers.get("Origin", "")
        origins = {f"http://{host}:{port}" for host in ("127.0.0.1", "localhost")}
        if origin and origin not in origins:
            return self.api_error(403, "ORIGIN_NOT_ALLOWED", "当前来源不允许访问AI服务。")
        body = None
        if method == "POST":
            if self.headers.get("Transfer-Encoding") is not None:
                return self.api_error(400, "INVALID_INPUT", "请使用明确长度的JSON请求。")
            content_type = self.headers.get("Content-Type", "")
            if "application/json" not in content_type.lower() or any(c in content_type for c in "\r\n"):
                return self.api_error(415, "UNSUPPORTED_MEDIA_TYPE", "请求格式必须为JSON。")
            lengths = self.headers.get_all("Content-Length", [])
            if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,16}", lengths[0]):
                return self.api_error(400, "INVALID_INPUT", "请提供唯一明确的请求长度。")
            length = int(lengths[0])
            if length > MAX_BODY_BYTES:
                return self.api_error(413, "REQUEST_TOO_LARGE", "问题内容过长，请缩短后再试。")
            self.connection.settimeout(10)
            try:
                body = self.rfile.read(length)
            except (OSError, TimeoutError):
                return self.api_error(408, "REQUEST_TIMEOUT", "请求内容接收超时。")
            if len(body) != length:
                return self.api_error(400, "INVALID_INPUT", "请求内容不完整。")
        self.relay(method, body, origin)

    def relay(self, method, body, origin):
        # -q ignores personal curl configuration. TLS verification stays on;
        # redirects are not followed and only this fixed HTTPS URL is used.
        command = [CURL, "-q", "--silent", "--show-error", "--include",
                   "--suppress-connect-headers", "--proto", "=https",
                   "--connect-timeout", "5", "--max-time", str(RELAY_TIMEOUT_SECONDS),
                   "--request", method, "--header", "Accept: application/json",
                   "--header", f"Origin: {UPSTREAM_ORIGIN}"]
        if method == "POST":
            command += ["--header", "Content-Type: application/json", "--data-binary", "@-"]
        command.append(UPSTREAM_URL)
        try:
            completed = subprocess.run(command, input=body, capture_output=True,
                                       timeout=RELAY_TIMEOUT_SECONDS + 1, check=False)
            if completed.returncode == 28:
                return self.api_error(504, "AI_TIMEOUT", "AI回答超时，请重新尝试。")
            if completed.returncode:
                return self.api_error(502, "AI_SERVICE_UNAVAILABLE", "本地预览暂时无法连接线上AI服务，请稍后重试。")
            status, headers, reply = parse_curl_response(completed.stdout)
            headers["Cache-Control"] = "no-store"
            # Upstream authorization uses its fixed site origin; the browser
            # receives only the loopback origin already checked by serve_api.
            headers["Access-Control-Allow-Origin"] = origin or None
            vary = headers.get("Vary") or ""
            if origin and "origin" not in {item.strip().lower() for item in vary.split(",")}:
                headers["Vary"] = f"{vary}, Origin" if vary else "Origin"
            # Location, cookies and hop-by-hop framing are not relayed.
            self.send_api_body(status, reply, headers)
        except subprocess.TimeoutExpired:
            self.api_error(504, "AI_TIMEOUT", "AI回答超时，请重新尝试。")
        except (OSError, ValueError, http.client.HTTPException):
            self.api_error(502, "AI_SERVICE_UNAVAILABLE", "本地预览暂时无法连接线上AI服务，请稍后重试。")
