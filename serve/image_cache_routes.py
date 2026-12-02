import base64
import concurrent.futures
import json
import re
import time
import urllib.error
import urllib.request
from http import HTTPStatus
from urllib.parse import urlsplit

from saves_routes import send_json

MAX_REQUEST_BYTES = 1024 * 1024
MAX_URLS = 300
MAX_URL_LENGTH = 2048
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_TOTAL_IMAGE_BYTES = 32 * 1024 * 1024
MAX_FETCH_SECONDS = 20
MAX_CONCURRENT_FETCHES = 6
FETCH_TIMEOUT_SECONDS = 5
ALLOWED_IMAGE_TYPES = {"image/avif", "image/gif", "image/jpeg", "image/png", "image/webp"}
AUDIO_DB_IMAGE_HOST = "r2.theaudiodb.com"
APPLE_IMAGE_HOST_RE = re.compile(r"is[1-5]-ssl\.mzstatic\.com", re.IGNORECASE)


class ImageFetchError(Exception):
    pass


def is_approved_image_url(raw_url: str) -> bool:
    if not isinstance(raw_url, str) or len(raw_url) > MAX_URL_LENGTH:
        return False
    try:
        parsed = urlsplit(raw_url)
        port = parsed.port
    except ValueError:
        return False

    host = (parsed.hostname or "").lower()
    return (
        parsed.scheme == "https"
        and parsed.username is None
        and parsed.password is None
        and port in (None, 443)
        and (host == AUDIO_DB_IMAGE_HOST or APPLE_IMAGE_HOST_RE.fullmatch(host) is not None)
    )


class ApprovedImageRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        if not is_approved_image_url(new_url):
            return None
        return super().redirect_request(request, response, code, message, headers, new_url)


def _sniff_image_type(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if len(data) >= 12 and data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis"):
        return "image/avif"
    return None


def fetch_approved_image(raw_url: str, opener=None) -> tuple[str, bytes]:
    if not is_approved_image_url(raw_url):
        raise ImageFetchError("Image host is not approved for embedding.")

    request = urllib.request.Request(
        raw_url,
        headers={
            "Accept": "image/avif,image/webp,image/png,image/jpeg,image/gif",
            "User-Agent": "TicketCardStudio/1.0",
        },
    )
    if opener is None:
        opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}),
            ApprovedImageRedirectHandler(),
        )
    try:
        with opener.open(request, timeout=FETCH_TIMEOUT_SECONDS) as response:
            if not is_approved_image_url(response.geturl()):
                raise ImageFetchError("Image redirect host is not approved.")
            content_length = response.headers.get("Content-Length")
            if content_length:
                try:
                    if int(content_length) > MAX_IMAGE_BYTES:
                        raise ImageFetchError("Image exceeds the 8 MiB per-image limit.")
                except ValueError as exc:
                    raise ImageFetchError("Image host returned an invalid size.") from exc
            data = response.read(MAX_IMAGE_BYTES + 1)
            if len(data) > MAX_IMAGE_BYTES:
                raise ImageFetchError("Image exceeds the 8 MiB per-image limit.")

            actual_type = _sniff_image_type(data)
            declared_type = response.headers.get_content_type().lower()
            if declared_type not in ALLOWED_IMAGE_TYPES or actual_type != declared_type:
                raise ImageFetchError("Image host did not return a supported raster image.")
            return actual_type, data
    except urllib.error.HTTPError as exc:
        raise ImageFetchError(f"Image host returned HTTP {exc.code}.") from exc
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        raise ImageFetchError("Could not fetch the remote image.") from exc


def _cache_images(urls: list[str]) -> tuple[list[dict[str, str]], int]:
    unique_urls = list(dict.fromkeys(url for url in urls if isinstance(url, str)))
    results: dict[str, dict[str, str]] = {}
    pending: dict[concurrent.futures.Future, str] = {}
    next_index = 0
    total_bytes = 0
    deadline = time.monotonic() + MAX_FETCH_SECONDS
    executor = concurrent.futures.ThreadPoolExecutor(max_workers=MAX_CONCURRENT_FETCHES)

    for url in unique_urls:
        if len(url) > MAX_URL_LENGTH:
            results[url] = {"url": url, "error": "Image URL exceeds the supported length."}
        elif not is_approved_image_url(url):
            results[url] = {"url": url, "error": "Image host is not approved for embedding."}

    approved_urls = [url for url in unique_urls if url not in results]

    def submit_available() -> None:
        nonlocal next_index
        while (
            len(pending) < MAX_CONCURRENT_FETCHES
            and next_index < len(approved_urls)
            and time.monotonic() < deadline
        ):
            url = approved_urls[next_index]
            next_index += 1
            pending[executor.submit(fetch_approved_image, url)] = url

    try:
        submit_available()
        while pending:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            completed, _ = concurrent.futures.wait(
                pending,
                timeout=remaining,
                return_when=concurrent.futures.FIRST_COMPLETED,
            )
            if not completed:
                break

            for future in completed:
                url = pending.pop(future)
                try:
                    image_type, data = future.result()
                except ImageFetchError as exc:
                    results[url] = {"url": url, "error": str(exc)}
                    continue

                if total_bytes + len(data) > MAX_TOTAL_IMAGE_BYTES:
                    results[url] = {"url": url, "error": "Total embedded image data exceeds the 32 MiB limit."}
                    continue

                encoded = base64.b64encode(data).decode("ascii")
                results[url] = {
                    "url": url,
                    "dataUrl": f"data:{image_type};base64,{encoded}",
                }
                total_bytes += len(data)

            submit_available()

        for future, url in pending.items():
            future.cancel()
            results[url] = {"url": url, "error": "Image fetch timed out."}
        for url in approved_urls[next_index:]:
            results[url] = {"url": url, "error": "Image fetch time limit reached."}
    finally:
        executor.shutdown(wait=False, cancel_futures=True)

    return [results[url] for url in unique_urls], total_bytes


def handle_image_cache(handler) -> None:
    origin = handler.headers.get("Origin")
    expected_origin = f"http://{handler.headers.get('Host', '')}"
    if origin and origin.rstrip("/") != expected_origin:
        send_json(handler, HTTPStatus.FORBIDDEN, {"ok": False, "error": "Cross-origin image requests are not allowed."})
        return

    content_type = handler.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
    if content_type != "application/json":
        send_json(handler, HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"ok": False, "error": "Expected an application/json request."})
        return

    try:
        content_length = int(handler.headers.get("Content-Length") or "0")
    except ValueError:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid Content-Length header."})
        return
    if content_length <= 0 or content_length > MAX_REQUEST_BYTES:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Image request is empty or too large."})
        return

    try:
        body = json.loads(handler.rfile.read(content_length).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Request body must be valid JSON."})
        return
    urls = body.get("urls") if isinstance(body, dict) else None
    if not isinstance(urls, list) or len(urls) > MAX_URLS:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected up to 300 image URLs."})
        return

    items, embedded_bytes = _cache_images(urls)
    send_json(
        handler,
        HTTPStatus.OK,
        {"ok": True, "items": items, "embeddedBytes": embedded_bytes},
    )


def dispatch_image_cache_route(method: str, parsed_path: str, handler) -> bool:
    if method == "POST" and parsed_path == "/api/image-cache":
        handle_image_cache(handler)
        return True
    return False
