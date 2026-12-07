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
from saves_routes import dispatch_saves_route, send_json  # noqa: E402
from yt_audio_routes import dispatch_yt_audio_route  # noqa: E402
from yt_search_routes import dispatch_yt_search_route  # noqa: E402

mimetypes.add_type("text/javascript", ".js", strict=True)
mimetypes.add_type("text/javascript", ".mjs", strict=True)

ROOT = SERVER_DIR.parent
SAVES_DIR = (ROOT / "saves").resolve()


class TicketStudioHandler(SimpleHTTPRequestHandler):
    """Serves static Ticket Studio files and delegates `/api/saves` routes."""

    def do_GET(self) -> None:
        parsed_path = urlparse(self.path).path
        if dispatch_yt_audio_route("GET", parsed_path, self):
            return
        if dispatch_yt_search_route("GET", parsed_path, self):
            return
        if dispatch_saves_route("GET", parsed_path, self, SAVES_DIR):
            return
        super().do_GET()

    def do_HEAD(self) -> None:
        parsed_path = urlparse(self.path).path
        if dispatch_yt_audio_route("HEAD", parsed_path, self):
            return
        super().do_HEAD()

    def do_POST(self) -> None:
        parsed_path = urlparse(self.path).path
        if dispatch_image_cache_route("POST", parsed_path, self):
            return
        if dispatch_saves_route("POST", parsed_path, self, SAVES_DIR):
            return
        send_json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Unknown API endpoint."})

    def do_DELETE(self) -> None:
        parsed_path = urlparse(self.path).path
        if dispatch_saves_route("DELETE", parsed_path, self, SAVES_DIR):
            return
        send_json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Unknown API endpoint."})


if __name__ == "__main__":
    handler = partial(TicketStudioHandler, directory=str(ROOT))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)

    print(f"Serving Ticket Studio from {ROOT} at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Ticket Studio server.")
    finally:
        server.server_close()
