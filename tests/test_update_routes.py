import hashlib
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from urllib.error import HTTPError, URLError

SERVER_DIR = Path(__file__).resolve().parents[1] / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import update_routes  # noqa: E402


class _FakeResp:
    def __init__(self, payload: bytes):
        self._payload = payload

    def read(self, _limit: int = -1) -> bytes:
        return self._payload

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class _FakeOpener:
    def __init__(self, responder):
        self._responder = responder

    def open(self, req, timeout: int = 5):
        url = req.full_url if hasattr(req, "full_url") else str(req)
        return self._responder(url, timeout)


def _make_mock_ytdlp_wheel(version: str = "2099.01.02", *, include_traversal: bool = False) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("yt_dlp/__init__.py", "from .version import __version__\n")
        zf.writestr("yt_dlp/version.py", f"__version__ = {version!r}\n")
        zf.writestr("yt_dlp-2099.1.2.dist-info/METADATA", "Name: yt-dlp\n")
        if include_traversal:
            zf.writestr("yt_dlp/../../escape.txt", "bad")
    return buf.getvalue()


class UpdateRoutesTests(unittest.TestCase):
    def setUp(self):
        update_routes._RELEASE_CACHE["expiresAt"] = 0.0
        update_routes._RELEASE_CACHE["payload"] = None

    def test_version_parsing_and_comparison(self):
        self.assertEqual(update_routes.parse_version_tuple("v1.2.10"), (1, 2, 10))
        self.assertTrue(update_routes.is_newer_version("v1.1.0", "1.0.9"))
        self.assertTrue(update_routes.is_newer_version("2026.12.01", "2026.10.21"))
        self.assertFalse(update_routes.is_newer_version("v1.0.0", "1.0.0"))
        self.assertFalse(update_routes.is_newer_version("0.9.9", "1.0.0"))

    def test_github_release_check_picks_setup_exe_and_handles_offline(self):
        release_json = {
            "tag_name": "v1.4.0",
            "name": "v1.4.0",
            "html_url": "https://github.com/omkarpradhan12/ticket-studio/releases/tag/v1.4.0",
            "published_at": "2026-12-08T00:00:00Z",
            "assets": [
                {
                    "name": "TicketCardStudio-v1.4.0-win64-portable.zip",
                    "browser_download_url": "https://github.com/omkarpradhan12/ticket-studio/releases/download/v1.4.0/TicketCardStudio-v1.4.0-win64-portable.zip",
                },
                {
                    "name": "TicketCardStudio-Setup-v1.4.0.exe",
                    "browser_download_url": "https://github.com/omkarpradhan12/ticket-studio/releases/download/v1.4.0/TicketCardStudio-Setup-v1.4.0.exe",
                },
            ],
        }
        opener = _FakeOpener(lambda _url, _t: _FakeResp(json.dumps(release_json).encode("utf-8")))
        res = update_routes.check_github_release(current_version="1.0.0", force=True, opener=opener)
        self.assertTrue(res["ok"])
        self.assertTrue(res["updateAvailable"])
        self.assertEqual(res["latestVersion"], "1.4.0")
        self.assertTrue(res["downloadUrl"].endswith("TicketCardStudio-Setup-v1.4.0.exe"))

        def fail_offline(url, _t):
            raise URLError("offline")

        res_offline = update_routes.check_github_release(current_version="1.0.0", force=True, opener=_FakeOpener(fail_offline))
        self.assertFalse(res_offline["updateAvailable"])
        self.assertTrue(res_offline["offline"])

        def not_found(url, _t):
            raise HTTPError(url, 404, "Not Found", hdrs=None, fp=None)

        res_404 = update_routes.check_github_release(current_version="1.0.0", force=True, opener=_FakeOpener(not_found))
        self.assertTrue(res_404["ok"])
        self.assertFalse(res_404["updateAvailable"])
        self.assertFalse(res_404["offline"])

    def test_wheel_extraction_rejects_path_traversal(self):
        evil_wheel = _make_mock_ytdlp_wheel(include_traversal=True)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                update_routes._extract_ytdlp_wheel_bytes(evil_wheel, Path(tmp) / "plugins" / "yt_dlp_override")

    def test_update_ytdlp_plugin_verifies_sha256_and_hot_reloads(self):
        wheel_bytes = _make_mock_ytdlp_wheel("2099.01.02")
        wheel_sha = hashlib.sha256(wheel_bytes).hexdigest()
        wheel_url = "https://files.pythonhosted.org/packages/xx/yt_dlp-2099.1.2-py3-none-any.whl"
        pypi_meta = {
            "info": {"version": "2099.01.02"},
            "urls": [
                {
                    "packagetype": "bdist_wheel",
                    "filename": "yt_dlp-2099.1.2-py3-none-any.whl",
                    "url": wheel_url,
                    "digests": {"sha256": wheel_sha},
                }
            ],
        }

        def responder(url, _t):
            if url == update_routes.PYPI_YTDLP_JSON_URL:
                return _FakeResp(json.dumps(pypi_meta).encode("utf-8"))
            if url == wheel_url:
                return _FakeResp(wheel_bytes)
            raise AssertionError(f"Unexpected URL: {url}")

        with tempfile.TemporaryDirectory() as tmp:
            plugin_dir = Path(tmp) / "plugins" / "yt_dlp_override"
            orig_sys_path = list(sys.path)
            orig_modules = dict(sys.modules)
            try:
                result = update_routes.update_ytdlp_plugin(plugin_dir=plugin_dir, opener=_FakeOpener(responder))
                self.assertTrue(result["ok"])
                self.assertTrue(result["updated"])
                self.assertEqual(result["version"], "2099.01.02")
                self.assertTrue((plugin_dir / "yt_dlp" / "version.py").is_file())
            finally:
                sys.path[:] = orig_sys_path
                for name in list(sys.modules):
                    if name == "yt_dlp" or name.startswith("yt_dlp."):
                        sys.modules.pop(name, None)
                sys.modules.update(orig_modules)

        # Reject tampered wheel bytes on SHA-256 mismatch
        bad_opener = _FakeOpener(
            lambda url, _t: _FakeResp(json.dumps(pypi_meta).encode("utf-8"))
            if url == update_routes.PYPI_YTDLP_JSON_URL
            else _FakeResp(wheel_bytes + b"tampered")
        )
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                update_routes.update_ytdlp_plugin(
                    plugin_dir=Path(tmp) / "plugins" / "yt_dlp_override",
                    opener=bad_opener,
                )


if __name__ == "__main__":
    unittest.main()
