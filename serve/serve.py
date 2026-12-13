import mimetypes
import sys
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

SERVER_DIR = Path(__file__).resolve().parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from image_cache_routes import dispatch_image_cache_route  # noqa: E402
from runtime_paths import (  # noqa: E402
    ensure_ytdlp_on_sys_path,
    get_assets_dir,
    get_saves_dir,
    migrate_legacy_saves,
)
from saves_routes import dispatch_saves_route, send_json  # noqa: E402
from update_routes import dispatch_update_route  # noqa: E402
from yt_audio_routes import dispatch_yt_audio_route  # noqa: E402
from yt_search_routes import dispatch_yt_search_route  # noqa: E402

mimetypes.add_type("text/javascript", ".js", strict=True)
mimetypes.add_type("text/javascript", ".mjs", strict=True)

ROOT = get_assets_dir()
SAVES_DIR = get_saves_dir()


class TicketStudioHandler(SimpleHTTPRequestHandler):
    """Serves static Ticket Studio files and delegates `/api/*` routes."""

    saves_dir: Path = SAVES_DIR

    def send_header(self, keyword: str, value: str) -> None:
        if keyword.lower() == "cache-control":
            self._has_cache_control = True
        super().send_header(keyword, value)

    def end_headers(self) -> None:
        """Prevent WebView2 and browsers from reusing stale local assets across upgrades."""
        if not getattr(self, "_has_cache_control", False):
            self.send_header("Cache-Control", "no-store")
        self._has_cache_control = False
        super().end_headers()

    def _strip_conditional_headers(self) -> None:
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        """Skip stderr logging cleanly when running under `--noconsole` (`sys.stderr is None`)."""
        if getattr(sys, "stderr", None) is None:
            return
        super().log_message(format, *args)

    def do_GET(self) -> None:
        parsed_path = urlparse(self.path).path
        saves_dir = getattr(self, "saves_dir", SAVES_DIR)
        if dispatch_update_route("GET", parsed_path, self):
            return
        if dispatch_yt_audio_route("GET", parsed_path, self):
            return
        if dispatch_yt_search_route("GET", parsed_path, self):
            return
        if dispatch_saves_route("GET", parsed_path, self, saves_dir):
            return
        self._strip_conditional_headers()
        super().do_GET()

    def do_HEAD(self) -> None:
        parsed_path = urlparse(self.path).path
        if dispatch_yt_audio_route("HEAD", parsed_path, self):
            return
        self._strip_conditional_headers()
        super().do_HEAD()

    def do_POST(self) -> None:
        parsed_path = urlparse(self.path).path
        saves_dir = getattr(self, "saves_dir", SAVES_DIR)
        if dispatch_update_route("POST", parsed_path, self):
            return
        if dispatch_yt_audio_route("POST", parsed_path, self):
            return
        if dispatch_image_cache_route("POST", parsed_path, self):
            return
        if dispatch_saves_route("POST", parsed_path, self, saves_dir):
            return
        send_json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Unknown API endpoint."})

    def do_DELETE(self) -> None:
        parsed_path = urlparse(self.path).path
        saves_dir = getattr(self, "saves_dir", SAVES_DIR)
        if dispatch_saves_route("DELETE", parsed_path, self, saves_dir):
            return
        send_json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Unknown API endpoint."})


def create_server(
    port: int = 8000,
    *,
    root: Path | None = None,
    saves_dir: Path | None = None,
) -> ThreadingHTTPServer:
    """Build a configured local `ThreadingHTTPServer` bound to `127.0.0.1`."""
    ensure_ytdlp_on_sys_path()
    serve_root = (root or get_assets_dir()).resolve()
    target_saves = (saves_dir or get_saves_dir()).resolve()
    target_saves.mkdir(parents=True, exist_ok=True)
    migrate_legacy_saves(serve_root, target_saves)

    class BoundHandler(TicketStudioHandler):
        pass

    BoundHandler.saves_dir = target_saves
    handler = partial(BoundHandler, directory=str(serve_root))
    return ThreadingHTTPServer(("127.0.0.1", int(port)), handler)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = create_server(port=port, root=ROOT, saves_dir=SAVES_DIR)
    print(f"Serving Ticket Studio from {ROOT} at http://127.0.0.1:{server.server_address[1]}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Ticket Studio server.")
    finally:
        server.server_close()
