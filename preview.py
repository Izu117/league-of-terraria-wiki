#!/usr/bin/env python3
"""Local preview server mounted at /league-of-terraria-wiki/ with HTTP Range (206/416) support.

Mirrors GitHub Pages project-site subpath routing using Python stdlib only.
"""
from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit

CHUNK = 64 * 1024

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".webp": "image/webp",
    ".mp4": "video/mp4",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
}

RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def normalize_base_path(raw: str) -> str:
    cleaned = "/" + raw.strip().strip("/")
    return "/" if cleaned == "/" else cleaned


def parse_range(header: str | None, size: int):
    """Return (start, end) | 'unsatisfiable' | None (serve full 200)."""
    if not header:
        return None
    m = RANGE_RE.match(header.strip())
    if not m:
        return "unsatisfiable"
    first, last = m.group(1), m.group(2)
    if (not first and not last) or len(first) > 20 or len(last) > 20:
        return "unsatisfiable"
    if not first:
        suffix = int(last)
        if suffix <= 0 or size == 0:
            return "unsatisfiable"
        return (max(size - suffix, 0), size - 1)
    start = int(first)
    end = int(last) if last else size - 1
    if last and end < start:
        return "unsatisfiable"
    if start >= size:
        return "unsatisfiable"
    return (start, min(end, size - 1))


def make_handler(root: Path, base_path: str):
    resolved_root = root.resolve()
    prefix = "/" if base_path == "/" else f"{base_path}/"

    class PreviewHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = "LoTPreview/2.0"

        def log_message(self, format: str, *args) -> None:
            return

        def _send(
            self,
            code: int,
            body: bytes = b"",
            ctype: str = "text/plain; charset=utf-8",
            headers: dict[str, str] | None = None,
            head: bool = False,
        ) -> None:
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            for k, v in (headers or {}).items():
                self.send_header(k, v)
            self.end_headers()
            if not head and body:
                self.wfile.write(body)

        def _not_found(self, head: bool) -> None:
            self._send(404, b"404 Not Found\n", head=head)

        def _send_file(self, target: Path, ctype: str, head: bool) -> None:
            size = target.stat().st_size
            ranges = self.headers.get_all("Range") or []
            rng = parse_range(ranges[0], size) if not head and len(ranges) == 1 else None
            if rng == "unsatisfiable":
                self._send(
                    416,
                    b"",
                    ctype,
                    headers={
                        "Content-Range": f"bytes */{size}",
                        "Accept-Ranges": "bytes",
                    },
                    head=head,
                )
                return

            if rng is None:
                code, start, end = 200, 0, size - 1
            else:
                code, (start, end) = 206, rng

            length = end - start + 1 if size else 0
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(length))
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Cache-Control", "no-store")
            if code == 206:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.end_headers()

            if head or not length:
                return
            try:
                with target.open("rb") as fh:
                    fh.seek(start)
                    left = length
                    while left > 0:
                        chunk = fh.read(min(CHUNK, left))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        left -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _handle(self, head: bool) -> None:
            req_target = self.requestline.split()[1] if len(self.requestline.split()) > 1 else ""
            if req_target.startswith("//") or not self.path.startswith("/"):
                self._not_found(head)
                return

            raw_path = urlsplit(self.path).path
            if base_path != "/" and raw_path in ("/", base_path):
                self._send(302, b"", headers={"Location": prefix}, head=head)
                return
            if not raw_path.startswith(prefix):
                self._not_found(head)
                return

            decoded = unquote(raw_path)
            if "\\" in decoded or "\x00" in decoded:
                self._not_found(head)
                return

            rel = decoded[len(prefix):]
            if any(part == ".." for part in rel.split("/")):
                self._not_found(head)
                return

            target = (resolved_root / (rel or "index.html")).resolve()
            if not target.is_relative_to(resolved_root):
                self._not_found(head)
                return
            if target.is_dir():
                target = (target / "index.html").resolve()
                if not target.is_relative_to(resolved_root):
                    self._not_found(head)
                    return
            if not target.is_file():
                self._not_found(head)
                return

            ctype = (
                MIME_TYPES.get(target.suffix.lower())
                or mimetypes.guess_type(target.name)[0]
                or "application/octet-stream"
            )
            self._send_file(target, ctype, head)

        def do_GET(self) -> None:
            self._handle(False)

        def do_HEAD(self) -> None:
            self._handle(True)

    return PreviewHandler


class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses parallel page loads on Windows
    allow_reuse_address = True
    daemon_threads = True


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Serve public/ on a GitHub Pages subpath with HTTP Range (206/416) support."
    )
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--base-path", default="/league-of-terraria-wiki")
    parser.add_argument("--root", type=Path, default=Path("public"))
    args = parser.parse_args()

    if not args.root.is_dir():
        print(f"error: root directory not found: {args.root}", file=sys.stderr)
        return 1

    base_path = normalize_base_path(args.base_path)
    prefix = "/" if base_path == "/" else f"{base_path}/"
    server = PreviewServer((args.host, args.port), make_handler(args.root, base_path))
    host, port = server.server_address
    print(f"READY http://{host}:{port}{prefix}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
