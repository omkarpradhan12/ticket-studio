import base64
import io
import json
import sys
import unittest
from email.message import Message
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "serve"))
import image_cache_routes as routes


class FakeResponse:
    def __init__(self, data, content_type="image/jpeg", url="https://r2.theaudiodb.com/image.jpg"):
        self.data = data
        self.url = url
        self.headers = Message()
        self.headers["Content-Type"] = content_type
        self.headers["Content-Length"] = str(len(data))

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def geturl(self):
        return self.url

    def read(self, size=-1):
        return self.data[:size]


class FakeOpener:
    def __init__(self, response):
        self.response = response
        self.timeout = None

    def open(self, request, timeout):
        self.timeout = timeout
        self.request = request
        return self.response


class FakeHandler:
    def __init__(self, body, origin="http://127.0.0.1:8000"):
        self.headers = Message()
        self.headers["Content-Type"] = "application/json"
        self.headers["Content-Length"] = str(len(body))
        self.headers["Host"] = "127.0.0.1:8000"
        if origin:
            self.headers["Origin"] = origin
        self.rfile = io.BytesIO(body)
        self.wfile = io.BytesIO()
        self.status = None
        self.response_headers = {}

    def send_response(self, status):
        self.status = status

    def send_header(self, name, value):
        self.response_headers[name] = value

    def end_headers(self):
        pass


class ImageCacheRouteTests(unittest.TestCase):
    def test_only_approved_https_image_hosts_are_allowed(self):
        self.assertTrue(routes.is_approved_image_url("https://r2.theaudiodb.com/photo.jpg"))
        self.assertTrue(routes.is_approved_image_url("https://is1-ssl.mzstatic.com/photo.jpg"))
        self.assertFalse(routes.is_approved_image_url("http://r2.theaudiodb.com/photo.jpg"))
        self.assertFalse(routes.is_approved_image_url("https://r2.theaudiodb.com.evil.example/photo.jpg"))
        self.assertFalse(routes.is_approved_image_url("https://127.0.0.1/photo.jpg"))
        self.assertFalse(routes.is_approved_image_url("https://user@r2.theaudiodb.com/photo.jpg"))
        self.assertFalse(routes.is_approved_image_url("https://r2.theaudiodb.com:444/photo.jpg"))

    def test_image_fetch_validates_content_type_and_redirect_destination(self):
        jpeg = b"\xff\xd8\xfftest"
        opener = FakeOpener(FakeResponse(jpeg))
        image_type, data = routes.fetch_approved_image(
            "https://r2.theaudiodb.com/image.jpg",
            opener=opener,
        )
        self.assertEqual(image_type, "image/jpeg")
        self.assertEqual(data, jpeg)
        self.assertEqual(opener.timeout, routes.FETCH_TIMEOUT_SECONDS)
        self.assertIsInstance(opener.request, Request)

        bad_type = FakeOpener(FakeResponse(jpeg, content_type="image/svg+xml"))
        with self.assertRaises(routes.ImageFetchError):
            routes.fetch_approved_image("https://r2.theaudiodb.com/image.jpg", opener=bad_type)

        redirect_handler = routes.ApprovedImageRedirectHandler()
        self.assertIsNone(
            redirect_handler.redirect_request(
                Request("https://r2.theaudiodb.com/image.jpg"),
                None,
                302,
                "Found",
                {},
                "http://127.0.0.1/private",
            )
        )

    def test_image_fetch_rejects_images_over_the_per_image_limit(self):
        oversized = b"\xff\xd8\xff" + b"x" * routes.MAX_IMAGE_BYTES
        with self.assertRaisesRegex(routes.ImageFetchError, "8 MiB"):
            routes.fetch_approved_image(
                "https://r2.theaudiodb.com/image.jpg",
                opener=FakeOpener(FakeResponse(oversized)),
            )

    def test_route_deduplicates_urls_and_returns_temporary_data_urls(self):
        url = "https://r2.theaudiodb.com/image.jpg"
        body = json.dumps({"urls": [url, url]}).encode("utf-8")
        handler = FakeHandler(body)
        with patch.object(routes, "fetch_approved_image", return_value=("image/jpeg", b"\xff\xd8\xfftest")) as fetch:
            routes.handle_image_cache(handler)

        payload = json.loads(handler.wfile.getvalue())
        self.assertEqual(handler.status, 200)
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual(len(payload["items"]), 1)
        self.assertEqual(payload["embeddedBytes"], 7)
        self.assertEqual(
            payload["items"][0]["dataUrl"],
            "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xfftest").decode("ascii"),
        )

    def test_route_rejects_cross_origin_requests(self):
        body = json.dumps({"urls": []}).encode("utf-8")
        handler = FakeHandler(body, origin="http://attacker.example")
        routes.handle_image_cache(handler)
        payload = json.loads(handler.wfile.getvalue())
        self.assertEqual(handler.status, 403)
        self.assertFalse(payload["ok"])


if __name__ == "__main__":
    unittest.main()
