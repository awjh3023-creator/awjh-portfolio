#!/usr/bin/env python3
"""Offline HTTP tests using temporary files; never changes site/ or Git."""
from __future__ import annotations

import hashlib
import http.client
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path

from preview import CHUNK_SIZE, PreviewServer


class PreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary = tempfile.TemporaryDirectory(prefix="portfolio-preview-test-")
        cls.repo = Path(cls.temporary.name)
        cls.root = cls.repo / "site"
        cls.root.mkdir()
        (cls.root / "index.html").write_bytes(b"local index")
        (cls.root / "empty.bin").write_bytes(b"")
        (cls.repo / "outside.txt").write_bytes(b"outside must stay private")
        (cls.root / ".env").write_bytes(b"hidden must stay private")
        (cls.root / "config.env").write_bytes(b"env must stay private")
        (cls.root / "section").mkdir()
        (cls.root / "section" / "index.html").write_bytes(b"section index")
        cls.payload = bytes(range(251)) * ((CHUNK_SIZE * 2 + 29) // 251 + 1)
        cls.payload = cls.payload[:CHUNK_SIZE * 2 + 29]
        cls.part_size = CHUNK_SIZE + 17
        parts = []
        for index, offset in enumerate(range(0, len(cls.payload), cls.part_size)):
            part = f"media-parts/fixture/{index}.bin"
            target = cls.root / part
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(cls.payload[offset:offset + cls.part_size])
            parts.append("/" + part)
        cls.media_path = "/media/fixture.bin"
        manifest = {cls.media_path: {
            "bytes": len(cls.payload), "sha256": hashlib.sha256(cls.payload).hexdigest(),
            "partSize": cls.part_size, "parts": parts, "type": "application/octet-stream",
        }}
        handler = cls.root / "edge-functions/media/[[path]].js"
        handler.parent.mkdir(parents=True)
        handler.write_text("const files = " + json.dumps(manifest) + ";\n", encoding="utf-8")
        cls.server = PreviewServer(("127.0.0.1", 0), cls.root)
        cls.port = cls.server.server_port
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)
        cls.temporary.cleanup()

    def request(self, path, method="GET", headers=None, body=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            connection.request(method, path, body=body, headers=headers or {})
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()

    def test_site_root_and_directory_index(self):
        self.assertEqual(self.request("/")[2], b"local index")
        self.assertEqual(self.request("/section/")[2], b"section index")
        self.assertEqual(self.request("/index.html?ignored=1")[2], b"local index")

    def test_full_original_media_and_final_part(self):
        status, headers, body = self.request(self.media_path)
        self.assertEqual(status, 200)
        self.assertEqual(body, self.payload)
        self.assertEqual(int(headers["Content-Length"]), len(self.payload))
        self.assertEqual(headers["Accept-Ranges"], "bytes")

    def test_ranges_across_parts_and_buffer_boundaries(self):
        cases = [
            ("bytes=0-0", 0, 0),
            (f"bytes={self.part_size - 5}-{self.part_size + 7}", self.part_size - 5, self.part_size + 7),
            (f"bytes={CHUNK_SIZE - 3}-{CHUNK_SIZE + 3}", CHUNK_SIZE - 3, CHUNK_SIZE + 3),
            ("bytes=-13", len(self.payload) - 13, len(self.payload) - 1),
            (f"bytes={len(self.payload) - 4}-", len(self.payload) - 4, len(self.payload) - 1),
            (f"bytes=2-{len(self.payload) + 100}", 2, len(self.payload) - 1),
        ]
        for requested, start, end in cases:
            with self.subTest(requested=requested):
                status, headers, body = self.request(self.media_path, headers={"Range": requested})
                self.assertEqual(status, 206)
                self.assertEqual(body, self.payload[start:end + 1])
                self.assertEqual(headers["Content-Range"], f"bytes {start}-{end}/{len(self.payload)}")
                self.assertEqual(int(headers["Content-Length"]), len(body))

    def test_head_has_same_range_headers_without_body(self):
        for path in (self.media_path, "/index.html"):
            with self.subTest(path=path):
                get = self.request(path, headers={"Range": "bytes=1-3"})
                head = self.request(path, method="HEAD", headers={"Range": "bytes=1-3"})
                self.assertEqual(head[0], 206)
                self.assertEqual(head[2], b"")
                for name in ("Content-Type", "Content-Length", "Content-Range", "ETag", "Accept-Ranges"):
                    self.assertEqual(get[1][name], head[1][name])

    def test_invalid_ranges(self):
        for requested in ("bytes=", "bytes=-0", "bytes=9-2", "bytes=9999999-", "bytes=0-1,3-4", "bytes=a-b", "bytes=999999999999999999999999-", "items=0-1"):
            with self.subTest(requested=requested):
                status, headers, body = self.request(self.media_path, headers={"Range": requested})
                self.assertEqual(status, 416)
                self.assertEqual(headers["Content-Range"], f"bytes */{len(self.payload)}")
                self.assertEqual(body, b"")

    def test_if_range_mismatch_returns_full_body(self):
        status, headers, body = self.request(self.media_path, headers={"Range": "bytes=1-3", "If-Range": '"stale"'})
        self.assertEqual(status, 200)
        self.assertEqual(body, self.payload)
        self.assertNotIn("Content-Range", headers)

    def test_empty_file(self):
        status, headers, body = self.request("/empty.bin")
        self.assertEqual((status, headers["Content-Length"], body), (200, "0", b""))
        self.assertEqual(self.request("/empty.bin", headers={"Range": "bytes=0-"})[0], 416)

    def test_private_and_ambiguous_paths(self):
        for path in ("/.git/config", "/.env", "/config.env", "/../outside.txt", "/%2e%2e/outside.txt", "/section/../index.html", "/section/./index.html", "/section/%2e/index.html", "/section%5c..%5cindex.html", "/C:%5coutside.txt", "/index.html%00", "/index.html%20", "/NUL", "/section//index.html", "/%ff"):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 403)
        for path in ("/tools/preview.py", "/baseline/hero-type-grid-20261008.sha256.json", "/outside.txt"):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 404)

    def test_symlink_cannot_expose_external_or_hidden_file(self):
        for name, target in (("outside-link.txt", self.repo / "outside.txt"), ("hidden-link.txt", self.root / ".env")):
            link = self.root / name
            try:
                link.symlink_to(target)
            except (OSError, NotImplementedError):
                self.skipTest("OS does not permit creating test symlinks")
            try:
                self.assertEqual(self.request("/" + name)[0], 403)
            finally:
                link.unlink()

    def test_disabled_dify_status_and_post(self):
        status, _, body = self.request("/api/dify-chat")
        payload = json.loads(body)
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        self.assertFalse(payload["configured"])
        self.assertTrue(payload["simulated"])
        status, headers, body = self.request("/api/dify-chat", "POST", body=b"{}")
        self.assertEqual(status, 503)
        self.assertEqual(headers["Connection"], "close")
        self.assertEqual(json.loads(body)["error"], "local_preview_dify_disabled")

    def test_invalid_and_large_content_length(self):
        for length, expected in (("bad", 400), ("-1", 400), ("9" * 100, 400), ("16385", 413)):
            with self.subTest(length=length):
                status, headers, _ = self.request("/api/dify-chat", "POST", headers={"Content-Length": length})
                self.assertEqual(status, expected)
                self.assertEqual(headers["Connection"], "close")

    def test_unread_post_and_duplicate_lengths_cannot_pipeline(self):
        for framing, expected in ((b"Content-Length: 2\r\n", 503), (b"Content-Length: 0\r\nContent-Length: 1\r\n", 400), (b"Transfer-Encoding: chunked\r\n", 400)):
            with self.subTest(expected=expected, framing=framing):
                with socket.create_connection(("127.0.0.1", self.port), timeout=3) as connection:
                    connection.sendall(b"POST /api/dify-chat HTTP/1.1\r\nHost: localhost\r\n" + framing + b"\r\n{}GET / HTTP/1.1\r\nHost: localhost\r\n\r\n")
                    response = b""
                    while True:
                        block = connection.recv(8192)
                        if not block:
                            break
                        response += block
                self.assertTrue(response.startswith(f"HTTP/1.1 {expected} ".encode()))
                self.assertEqual(response.count(b"HTTP/1.1"), 1)


if __name__ == "__main__":
    unittest.main()
