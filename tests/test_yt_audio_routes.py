import io
import json
import sys
import unittest
from pathlib import Path
from urllib.error import HTTPError

SERVER_DIR = Path(__file__).resolve().parents[1] / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from yt_audio_routes import (  # noqa: E402
    YtDlpUnavailableError,
    clear_stream_cache,
    dispatch_yt_audio_route,
    resolve_audio_stream,
)


class _FakeStreamResp:
    def __init__(self, payload: bytes, status: int = 200, headers: dict | None = None):
        self._payload = payload
        self._pos = 0
        self.status = status
        self.headers = headers or {
            "Content-Type": "audio/mp4",
            "Content-Length": str(len(payload)),
            "Accept-Ranges": "bytes",
        }

    def read(self, size=-1):
        if self._pos >= len(self._payload):
            return b""
        if size is None or size < 0:
            chunk = self._payload[self._pos:]
            self._pos = len(self._payload)
            return chunk
        chunk = self._payload[self._pos:self._pos + size]
        self._pos += len(chunk)
        return chunk

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class _FakeOpener:
    def __init__(self, payload: bytes):
        self.payload = payload
        self.seen_ranges = []

    def open(self, req, timeout=20):
        range_hdr = req.headers.get("Range")
        self.seen_ranges.append(range_hdr)
        if range_hdr and range_hdr.startswith("bytes=4-"):
            part = self.payload[4:]
            return _FakeStreamResp(part, status=206, headers={
                "Content-Type": "audio/mp4",
                "Content-Length": str(len(part)),
                "Content-Range": f"bytes 4-{len(self.payload) - 1}/{len(self.payload)}",
                "Accept-Ranges": "bytes",
            })
        return _FakeStreamResp(self.payload, status=200)


class _FakeHandler:
    def __init__(self, path: str, headers: dict | None = None):
        self.path = path
        self.headers = headers or {}
        self.status_code = None
        self.sent_headers = []
        self.wfile = io.BytesIO()

    def send_response(self, code):
        self.status_code = int(code)

    def send_header(self, k, v):
        self.sent_headers.append((k, v))

    def end_headers(self):
        pass


class YtAudioRoutesTests(unittest.TestCase):
    def setUp(self):
        clear_stream_cache()

    def test_resolve_audio_stream_caches_extracted_url(self):
        calls = 0

        def fake_extractor(vid):
            nonlocal calls
            calls += 1
            return {
                "url": f"https://rr1.googlevideo.com/videoplayback?id={vid}",
                "headers": {"User-Agent": "Test"},
                "mimeType": "audio/mp4",
                "duration": 215,
                "title": "Sample Track",
                "artist": "Test Artist",
            }

        first = resolve_audio_stream("dQw4w9WgXcQ", extractor=fake_extractor)
        second = resolve_audio_stream("dQw4w9WgXcQ", extractor=fake_extractor)
        self.assertEqual(calls, 1)
        self.assertEqual(first["url"], second["url"])
        self.assertEqual(first["duration"], 215)

    def test_dispatch_yt_audio_prefetch_and_missing_ytdlp_json(self):
        def missing_extractor(_vid):
            raise YtDlpUnavailableError("Install yt-dlp")

        h_missing = _FakeHandler("/api/yt-audio?id=dQw4w9WgXcQ&prefetch=1")
        handled = dispatch_yt_audio_route("GET", "/api/yt-audio", h_missing, extractor=missing_extractor)
        self.assertTrue(handled)
        self.assertEqual(h_missing.status_code, 503)
        payload = json.loads(h_missing.wfile.getvalue().decode("utf-8"))
        self.assertEqual(payload["code"], "YTDLP_MISSING")

        def ok_extractor(vid):
            return {"url": "https://cdn.example/audio.m4a", "headers": {}, "mimeType": "audio/mp4", "duration": 180, "title": "Track", "artist": "Band"}

        h_pre = _FakeHandler("/api/yt-audio?id=dQw4w9WgXcQ&prefetch=1")
        dispatch_yt_audio_route("GET", "/api/yt-audio", h_pre, extractor=ok_extractor)
        self.assertEqual(h_pre.status_code, 200)
        pre_json = json.loads(h_pre.wfile.getvalue().decode("utf-8"))
        self.assertTrue(pre_json["ok"])
        self.assertEqual(pre_json["duration"], 180)

    def test_dispatch_yt_audio_proxies_range_bytes(self):
        opener = _FakeOpener(b"0123456789ABCDEF")
        extractor = lambda vid: {"url": "https://cdn.example/audio.m4a", "headers": {}, "mimeType": "audio/mp4", "duration": 120}

        h_range = _FakeHandler("/api/yt-audio?id=dQw4w9WgXcQ", headers={"Range": "bytes=4-"})
        dispatch_yt_audio_route("GET", "/api/yt-audio", h_range, extractor=extractor, opener=opener)
        self.assertEqual(h_range.status_code, 206)
        self.assertEqual(h_range.wfile.getvalue(), b"456789ABCDEF")
        self.assertEqual(opener.seen_ranges, ["bytes=4-"])


if __name__ == "__main__":
    unittest.main()
