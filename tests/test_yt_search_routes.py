import json
import sys
import unittest
from pathlib import Path
from urllib.error import HTTPError

SERVER_DIR = Path(__file__).resolve().parents[1] / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from yt_search_routes import (  # noqa: E402
    check_youtube_embeddable,
    extract_playlist_id,
    fetch_youtube_playlist,
    normalize_playlist_payload,
    parse_youtube_search_ids,
    search_youtube_tracks,
)


class _FakeResp:
    def __init__(self, body: bytes):
        self._body = body

    def read(self, _n=-1):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class _FakeOpener:
    def __init__(self, responses: dict[str, bytes | Exception]):
        self.responses = responses

    def open(self, req, timeout=5):
        url = req.full_url
        for key, val in self.responses.items():
            if key in url:
                if isinstance(val, Exception):
                    raise val
                return _FakeResp(val)
        raise HTTPError(url, 404, "Not Found", {}, None)


class YtSearchRoutesTests(unittest.TestCase):
    def test_parse_youtube_search_ids_dedupes_and_prioritizes_video_renderer(self):
        html = (
            '"videoId":"aaaaaaaaaaa"'
            '"videoRenderer":{"videoId":"bbbbbbbbbbb"}'
            '"videoRenderer":{"videoId":"ccccccccccc"}'
            '"videoRenderer":{"videoId":"bbbbbbbbbbb"}'
        )
        ids = parse_youtube_search_ids(html, limit=5)
        self.assertEqual(ids, ["bbbbbbbbbbb", "ccccccccccc", "aaaaaaaaaaa"])

    def test_search_youtube_tracks_skips_401_oembed_videos(self):
        html = (
            '"videoRenderer":{"videoId":"blocked1234"}'
            '"videoRenderer":{"videoId":"playable567"}'
        ).encode("utf-8")
        oembed_ok = json.dumps({"title": "Open Song (Audio)", "author_name": "Indie Band"}).encode("utf-8")
        opener = _FakeOpener({
            "results?search_query=": html,
            "blocked1234": HTTPError("https://www.youtube.com/oembed", 401, "Unauthorized", {}, None),
            "playable567": oembed_ok,
        })
        res = search_youtube_tracks("Indie Band Open Song", opener=opener, limit=2)
        self.assertEqual(len(res), 1)
        self.assertEqual(res[0]["videoId"], "playable567")
        self.assertEqual(res[0]["title"], "Open Song (Audio)")
        self.assertEqual(res[0]["musicUrl"], "https://music.youtube.com/watch?v=playable567")

    def test_search_youtube_tracks_honors_exclude_ids(self):
        html = (
            '"videoRenderer":{"videoId":"firstvid123"}'
            '"videoRenderer":{"videoId":"secondvid45"}'
        ).encode("utf-8")
        oembed_ok = json.dumps({"title": "Mirror Song", "author_name": "Indie Band"}).encode("utf-8")
        opener = _FakeOpener({
            "results?search_query=": html,
            "firstvid123": oembed_ok,
            "secondvid45": oembed_ok,
        })
        res = search_youtube_tracks("Indie Band", opener=opener, limit=2, exclude_ids={"firstvid123"})
        self.assertEqual([r["videoId"] for r in res], ["secondvid45"])

    def test_search_youtube_tracks_skips_non_embeddable_when_embeddable_only(self):
        html = (
            '"videoRenderer":{"videoId":"topicBlkd11"}'
            '"videoRenderer":{"videoId":"lyricOpen22"}'
        ).encode("utf-8")
        watch_blocked = (
            '<script>var ytInitialPlayerResponse = {"playabilityStatus":{"status":"OK","playableInEmbed":false},'
            '"videoDetails":{"title":"Blocked Topic","author":"Label - Topic"}};</script>'
        ).encode("utf-8")
        watch_ok = (
            '<script>var ytInitialPlayerResponse = {"playabilityStatus":{"status":"OK","playableInEmbed":true},'
            '"videoDetails":{"title":"Open Lyric Mirror","author":"Fan Lyrics"}};</script>'
        ).encode("utf-8")
        oembed_ok = json.dumps({"title": "Any", "author_name": "Someone"}).encode("utf-8")
        opener = _FakeOpener({
            "results?search_query=": html,
            "youtube.com/oembed": oembed_ok,
            "watch?v=topicBlkd11": watch_blocked,
            "watch?v=lyricOpen22": watch_ok,
        })
        res = search_youtube_tracks("Song", opener=opener, limit=2, embeddable_only=True)
        self.assertEqual([r["videoId"] for r in res], ["lyricOpen22"])
        self.assertEqual(res[0]["title"], "Open Lyric Mirror")

        blocked_check = check_youtube_embeddable("topicBlkd11", opener=opener)
        self.assertFalse(blocked_check["embeddable"])
        self.assertIn("disabled embedded playback", blocked_check["reason"])

    def test_search_youtube_tracks_rejects_empty_query(self):
        with self.assertRaises(ValueError):
            search_youtube_tracks("   ")

    def test_extract_playlist_id_supports_ytm_albums_and_rejects_single_video(self):
        self.assertEqual(
            extract_playlist_id("https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw&si=abc"),
            "OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw",
        )
        self.assertEqual(extract_playlist_id("PL1234567890abcd"), "PL1234567890abcd")
        self.assertEqual(extract_playlist_id("dQw4w9WgXcQ"), "")

    def test_fetch_youtube_playlist_normalizes_album_title_cover_and_tracks(self):
        def fake_extractor(pid):
            return {
                "title": "Album - Saint Asonia",
                "thumbnails": [
                    {"url": "https://img.example/180.jpg", "width": 180, "height": 180},
                    {"url": "https://img.example/1200.jpg", "width": 1200, "height": 1200},
                ],
                "entries": [
                    {"id": "4C4PRHkA2zo", "title": "Better Place", "uploader": "Saint Asonia - Topic", "duration": 216},
                    {"id": "WduseOsK6lA", "title": "Blow Me Wide Open", "uploader": "Saint Asonia", "duration": 225},
                    {"id": "deleted1234", "title": "[Deleted video]"},
                ],
            }

        album = fetch_youtube_playlist(
            "https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw",
            extractor=fake_extractor,
        )
        self.assertEqual(album["title"], "Saint Asonia")
        self.assertEqual(album["artist"], "Saint Asonia")
        self.assertEqual(album["coverUrl"], "https://img.example/1200.jpg")
        self.assertEqual(album["trackCount"], 2)
        self.assertEqual([t["videoId"] for t in album["tracks"]], ["4C4PRHkA2zo", "WduseOsK6lA"])
        self.assertEqual(album["tracks"][0]["trackNumber"], 1)

    def test_normalize_playlist_payload_caps_radio_mixes(self):
        entries = [{"id": f"vid000000{i:02d}", "title": f"Song {i}"} for i in range(40)]
        mix = normalize_playlist_payload("RDCLAK5uy_mix12345", {"title": "Mix", "entries": entries})
        self.assertEqual(mix["trackCount"], 25)


if __name__ == "__main__":
    unittest.main()
