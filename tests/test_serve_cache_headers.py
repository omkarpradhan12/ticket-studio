import sys
import tempfile
import threading
import unittest
import urllib.request
from email.utils import formatdate
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[1] / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import serve  # noqa: E402


class ServeCacheHeadersTests(unittest.TestCase):
    def test_static_files_disable_caching_and_ignore_conditional_headers(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sample = root / "sample.js"
            sample.write_text("console.log('ok');", encoding="utf-8")
            saves = root / "saves"
            server = serve.create_server(port=0, root=root, saves_dir=saves)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                port = server.server_address[1]
                url = f"http://127.0.0.1:{port}/sample.js"
                with urllib.request.urlopen(url, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)
                    self.assertEqual(resp.headers.get("Cache-Control"), "no-store")
                    self.assertEqual(resp.headers.get_all("Cache-Control"), ["no-store"])

                future_http_date = formatdate(sample.stat().st_mtime + 3600, usegmt=True)
                req = urllib.request.Request(url, headers={"If-Modified-Since": future_http_date})
                with urllib.request.urlopen(req, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)
                    self.assertEqual(resp.headers.get("Cache-Control"), "no-store")
            finally:
                server.shutdown()
                server.server_close()


if __name__ == "__main__":
    unittest.main()
