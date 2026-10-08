#!/usr/bin/env python3
"""Local-only checks; never contact the production site or a model."""
from __future__ import annotations

import http.client
import importlib.util
import json
import socket
import subprocess
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

sys.dont_write_bytecode = True
TOOLS = Path(__file__).resolve().parent
SITE = TOOLS.parent / "网站文件"


class PortablePreviewTest(unittest.TestCase):
    def test_relocated_package_is_available_without_the_old_directory(self):
        script = TOOLS / "preview.py"
        self.assertTrue(script.is_file(), "Independent preview tool is missing")
        spec = importlib.util.spec_from_file_location("portable_preview", script)
        preview = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(preview)
        with preview.PreviewServer(("127.0.0.1", 0)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                def request(method, path, body=None, headers=None):
                    connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
                    try:
                        connection.request(method, path, body, headers or {})
                        response = connection.getresponse()
                        return response.status, dict(response.getheaders()), response.read()
                    finally:
                        connection.close()

                status, headers, body = request("GET", "/")
                self.assertEqual(status, 200)
                self.assertEqual(body, (SITE / "index.html").read_bytes())

                status, headers, body = request("GET", "/assets/triad-exhibition/")
                self.assertEqual(status, 200)
                self.assertEqual(body, (SITE / "assets/triad-exhibition/index.html").read_bytes())

                media_path = "/media/assets/triad-exhibition/assets/bright-idle-smooth-turns-4k60-web.mp4"
                part_root = SITE / "media-parts/b81027b0b73ea0c881c68f76d9c9399ab121e05c706657711d0e1a10506ac217"
                with (part_root / "0.bin").open("rb") as stream:
                    stream.seek(20971516)
                    expected = stream.read(4)
                with (part_root / "1.bin").open("rb") as stream:
                    expected += stream.read(4)
                status, headers, body = request("GET", media_path, headers={"Range": "bytes=20971516-20971523"})
                self.assertEqual(status, 206)
                self.assertEqual(headers["Content-Range"], "bytes 20971516-20971523/55224621")
                self.assertEqual(body, expected)

                status, headers, body = request("HEAD", media_path)
                self.assertEqual(status, 200)
                self.assertEqual(headers["Content-Length"], "55224621")
                self.assertEqual(body, b"")

                status, headers, body = request("GET", media_path, headers={"Range": "bytes=55224621-"})
                self.assertEqual(status, 416)
                self.assertEqual(headers["Content-Range"], "bytes */55224621")

                status, headers, body = request("GET", "/%2e%2e/secret.txt")
                self.assertEqual(status, 403)

                status, headers, body = request("GET", "/api/dify-chat")
                self.assertEqual(status, 200)
                self.assertFalse(json.loads(body)["configured"])
                self.assertTrue(json.loads(body)["simulated"])

                status, headers, body = request("POST", "/api/dify-chat", b"{}", {"Content-Type": "application/json"})
                self.assertEqual(status, 503)
                self.assertEqual(json.loads(body)["error"], "local_preview_dify_disabled")
            finally:
                server.shutdown()
                thread.join(timeout=5)

    def test_real_chat_requires_an_explicit_cli_flag(self):
        script = TOOLS / "preview.py"
        self.assertTrue(script.is_file(), "Independent preview tool is missing")
        result = subprocess.run([sys.executable, "-B", str(script), "--help"], capture_output=True, text=True, timeout=5)
        self.assertEqual(result.returncode, 0)
        self.assertIn("--real-chat", result.stdout)

    def test_system_curl_response_keeps_status_retry_after_and_body(self):
        spec = importlib.util.spec_from_file_location("portable_relay", TOOLS / "chat_relay.py")
        relay = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(relay)
        self.assertTrue(callable(getattr(relay, "parse_curl_response", None)), "System curl relay is missing")
        status, headers, body = relay.parse_curl_response(
            b'HTTP/1.1 100 Continue\r\n\r\nHTTP/2 429\r\nContent-Type: application/json\r\nRetry-After: 2\r\n\r\n{"code":"RATE_LIMITED"}'
        )
        self.assertEqual(status, 429)
        self.assertEqual(headers["Retry-After"], "2")
        self.assertEqual(body, b'{"code":"RATE_LIMITED"}')

    def test_startup_exits_when_the_port_is_owned_by_another_process(self):
        with socket.socket() as blocker:
            try:
                blocker.bind(("127.0.0.1", 4183))
            except OSError:
                self.skipTest("Port 4183 is already occupied; no existing process is touched")
            blocker.listen(1)
            result = subprocess.run(["/bin/zsh", str(TOOLS.parent / "启动本地预览.command")], stdin=subprocess.DEVNULL,
                                    capture_output=True, text=True, timeout=5)
            self.assertEqual(result.returncode, 1)
            self.assertIn("已被占用", result.stdout)
            with socket.create_connection(("127.0.0.1", 4183), timeout=1):
                pass


class ChatRelayPreviewTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("relay_preview", TOOLS / "preview.py")
        cls.preview = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.preview)
        spec = importlib.util.spec_from_file_location("preview_chat_relay", TOOLS / "chat_relay.py")
        cls.relay = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.relay)

    def start_server(self, real_chat=True):
        handler = type("TestRealChatHandler", (self.relay.ChatRelayMixin, self.preview.PreviewHandler), {}) if real_chat else None
        server = self.preview.PreviewServer(("127.0.0.1", 0), handler_class=handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 5)
        self.addCleanup(server.shutdown)
        thread.start()
        return server

    @staticmethod
    def request(server, body, headers):
        connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
        try:
            connection.request("POST", "/api/dify-chat", body, headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()

    def test_random_loopback_port_uses_an_accepted_upstream_origin(self):
        server = self.start_server()
        question = b'{"query":"local regression question"}'
        answer = '{"answer":"本地回归答案","conversation_id":"local-test"}\n'.encode("utf-8")

        def upstream(command, **kwargs):
            self.assertEqual(command[-1], "https://awjh.design/api/dify-chat")
            self.assertEqual(kwargs["input"], question)
            origins = [command[index + 1] for index, argument in enumerate(command[:-1])
                       if argument == "--header" and command[index + 1].startswith("Origin:")]
            if origins != ["Origin: https://awjh.design"]:
                return subprocess.CompletedProcess(command, 0, b'HTTP/2 403\r\n\r\n{"code":"ORIGIN_NOT_ALLOWED"}', b"")
            return subprocess.CompletedProcess(command, 0,
                b'HTTP/2 200\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: https://awjh.design\r\nVary: Accept-Encoding\r\n\r\n' + answer, b"")

        with patch.object(self.relay.subprocess, "run", side_effect=upstream):
            for host in ("127.0.0.1", "localhost"):
                origin = f"http://{host}:{server.server_port}"
                with self.subTest(origin=origin):
                    status, headers, body = self.request(server, question, {
                        "Host": f"{host}:{server.server_port}", "Origin": origin,
                        "Content-Type": "application/json",
                    })
                    self.assertEqual(status, 200)
                    self.assertEqual(body, answer)
                    self.assertEqual(headers["Access-Control-Allow-Origin"], origin)
                    self.assertEqual(headers["Vary"], "Accept-Encoding, Origin")
                    self.assertEqual(headers["Cache-Control"], "no-store")

    def test_invalid_requests_never_contact_upstream(self):
        server = self.start_server()
        allowed = {"Origin": f"http://127.0.0.1:{server.server_port}", "Content-Type": "application/json"}
        cases = [
            ({"Origin": "https://example.com"}, 403, "ORIGIN_NOT_ALLOWED"),
            ({"Origin": f"http://127.0.0.1:{server.server_port % 65535 + 1}"}, 403, "ORIGIN_NOT_ALLOWED"),
            ({"Host": "example.com"}, 403, "HOST_NOT_ALLOWED"),
            ({"Content-Type": "text/plain"}, 415, "UNSUPPORTED_MEDIA_TYPE"),
            ({"Content-Length": "invalid"}, 400, "INVALID_INPUT"),
            ({"Transfer-Encoding": "chunked"}, 400, "INVALID_INPUT"),
            ({"Content-Length": "16385"}, 413, "REQUEST_TOO_LARGE"),
        ]
        with patch.object(self.relay.subprocess, "run", side_effect=AssertionError("Unexpected upstream request")) as curl:
            for changed, expected_status, code in cases:
                with self.subTest(headers=changed):
                    status, _, body = self.request(server, b"{}", {**allowed, **changed})
                    self.assertEqual(status, expected_status)
                    self.assertEqual(json.loads(body)["code"], code)
            curl.assert_not_called()

    def test_default_preview_rejects_chat_without_contacting_upstream(self):
        server = self.start_server(real_chat=False)
        with patch.object(self.relay.subprocess, "run", side_effect=AssertionError("Unexpected upstream request")) as curl:
            status, _, body = self.request(server, b"{}", {
                "Origin": f"http://127.0.0.1:{server.server_port}", "Content-Type": "application/json",
            })
            self.assertEqual(status, 503)
            self.assertEqual(json.loads(body)["error"], "local_preview_dify_disabled")
            curl.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
