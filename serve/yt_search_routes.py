import concurrent.futures
import json
import re
import urllib.error
import urllib.request
from http import HTTPStatus
from urllib.parse import parse_qs, quote_plus, urlparse

from saves_routes import send_json

YT_SEARCH_MAX_QUERY = 160
YT_SEARCH_TIMEOUT_SECONDS = 6
YT_SEARCH_MAX_BYTES = 1500 * 1024
YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
YT_RENDERER_RE = re.compile(r'"videoRenderer"\s*:\s*\{\s*"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"')
YT_ANY_VID_RE = re.compile(r'"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"')
YT_PLAYABILITY_RE = re.compile(r'"playabilityStatus"\s*:\s*\{')
YT_VIDEODETAILS_RE = re.compile(r'"videoDetails"\s*:\s*\{')


def parse_youtube_search_ids(html: str, limit: int = 8) -> list[str]:
    """Extract ordered unique 11-character YouTube video IDs from search HTML."""
    if not html:
        return []
    seen: set[str] = set()
    ordered: list[str] = []
    for pattern in (YT_RENDERER_RE, YT_ANY_VID_RE):
        for vid in pattern.findall(html):
            if vid not in seen and YT_ID_RE.fullmatch(vid):
                seen.add(vid)
                ordered.append(vid)
                if len(ordered) >= limit:
                    return ordered
    return ordered


def _fetch_text(url: str, opener=None, timeout: int = YT_SEARCH_TIMEOUT_SECONDS) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    open_fn = opener.open if opener is not None else urllib.request.urlopen
    with open_fn(req, timeout=timeout) as resp:
        data = resp.read(YT_SEARCH_MAX_BYTES + 1)
        if len(data) > YT_SEARCH_MAX_BYTES:
            data = data[:YT_SEARCH_MAX_BYTES]
        return data.decode("utf-8", errors="replace")


def check_youtube_oembed(video_id: str, opener=None) -> dict | None:
    """Return title/author via YouTube oEmbed if available, or None if unavailable."""
    if not YT_ID_RE.fullmatch(video_id or ""):
        return None
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    oembed_url = f"https://www.youtube.com/oembed?url={quote_plus(watch_url)}&format=json"
    try:
        raw = _fetch_text(oembed_url, opener=opener, timeout=4)
        data = json.loads(raw)
        if isinstance(data, dict) and data.get("title"):
            return {
                "title": str(data.get("title") or "").strip(),
                "author": str(data.get("author_name") or "").strip(),
            }
    except (urllib.error.URLError, urllib.error.HTTPError, ValueError, OSError):
        return None
    return None


def _extract_json_object_after(html: str, pattern: re.Pattern) -> dict | None:
    """Decode the first JSON object matched after `pattern` inside watch HTML."""
    m = pattern.search(html or "")
    if not m:
        return None
    start = html.find("{", m.start())
    if start < 0:
        return None
    try:
        obj, _ = json.JSONDecoder().raw_decode(html, start)
        return obj if isinstance(obj, dict) else None
    except ValueError:
        return None


def check_youtube_embeddable(video_id: str, opener=None) -> dict:
    """Inspect YouTube watch metadata to verify `playableInEmbed` is allowed."""
    if not YT_ID_RE.fullmatch(video_id or ""):
        return {"videoId": video_id or "", "embeddable": False, "status": "INVALID_ID", "reason": "Invalid video ID"}

    oembed_meta = check_youtube_oembed(video_id, opener=opener)
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    try:
        html = _fetch_text(watch_url, opener=opener, timeout=5)
    except (urllib.error.URLError, urllib.error.HTTPError, OSError) as exc:
        return {
            "videoId": video_id,
            "embeddable": False,
            "status": "FETCH_ERROR",
            "reason": str(exc),
            "title": oembed_meta["title"] if oembed_meta else "",
            "author": oembed_meta["author"] if oembed_meta else "",
        }

    playability = _extract_json_object_after(html, YT_PLAYABILITY_RE)
    details = _extract_json_object_after(html, YT_VIDEODETAILS_RE) or {}
    if playability is None:
        return {
            "videoId": video_id,
            "embeddable": False,
            "status": "UNKNOWN",
            "reason": "Could not inspect player metadata",
            "title": str(details.get("title") or (oembed_meta["title"] if oembed_meta else "")).strip(),
            "author": str(details.get("author") or (oembed_meta["author"] if oembed_meta else "")).strip(),
        }

    status = str(playability.get("status") or "").strip().upper()
    playable_in_embed = playability.get("playableInEmbed")
    if playable_in_embed is None:
        playable_in_embed = (status == "OK")
    embeddable = (status == "OK") and bool(playable_in_embed)
    reason = str(playability.get("reason") or "").strip()
    if not embeddable and not reason:
        reason = "Uploader disabled embedded playback" if playable_in_embed is False else f"Status: {status or 'UNPLAYABLE'}"

    return {
        "videoId": video_id,
        "embeddable": embeddable,
        "status": status or "UNKNOWN",
        "playableInEmbed": bool(playable_in_embed),
        "reason": reason,
        "title": str(details.get("title") or (oembed_meta["title"] if oembed_meta else "")).strip(),
        "author": str(details.get("author") or (oembed_meta["author"] if oembed_meta else "")).strip(),
    }


def search_youtube_tracks(
    query: str,
    opener=None,
    limit: int = 6,
    exclude_ids: set[str] | None = None,
    embeddable_only: bool = False,
) -> list[dict]:
    """Search YouTube for matching video IDs; optionally require verified `playableInEmbed`."""
    q = " ".join(str(query or "").split()).strip()
    if not q or len(q) > YT_SEARCH_MAX_QUERY:
        raise ValueError("Query must be 1-160 characters.")

    excluded = {vid.strip() for vid in (exclude_ids or set()) if vid and YT_ID_RE.fullmatch(vid.strip())}
    search_url = f"https://www.youtube.com/results?search_query={quote_plus(q)}"
    html = _fetch_text(search_url, opener=opener)
    candidate_ids = [vid for vid in parse_youtube_search_ids(html, limit=max(12, limit * 3)) if vid not in excluded]
    inspect_ids = candidate_ids[:max(limit * 2, limit)]

    def _inspect_one(vid: str) -> dict | None:
        if embeddable_only:
            check = check_youtube_embeddable(vid, opener=opener)
            if not check.get("embeddable"):
                return None
            title = check.get("title") or ""
            author = check.get("author") or ""
        else:
            meta = check_youtube_oembed(vid, opener=opener)
            if meta is None:
                return None
            title = meta["title"]
            author = meta["author"]
        return {
            "videoId": vid,
            "url": f"https://www.youtube.com/watch?v={vid}",
            "musicUrl": f"https://music.youtube.com/watch?v={vid}",
            "thumbUrl": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
            "title": title,
            "author": author,
            "embeddable": True if embeddable_only else None,
        }

    results: list[dict] = []
    if opener is None and len(inspect_ids) > 1:
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            inspected = list(pool.map(_inspect_one, inspect_ids))
    else:
        inspected = [_inspect_one(vid) for vid in inspect_ids]

    for item in inspected:
        if item is None:
            continue
        results.append(item)
        if len(results) >= limit:
            break

    # Fall back to raw parsed IDs only when embeddability wasn't strictly required
    if not results and candidate_ids and not embeddable_only:
        for vid in candidate_ids[:limit]:
            results.append({
                "videoId": vid,
                "url": f"https://www.youtube.com/watch?v={vid}",
                "musicUrl": f"https://music.youtube.com/watch?v={vid}",
                "thumbUrl": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                "title": "",
                "author": "",
            })
    return results


def dispatch_yt_search_route(method: str, path: str, handler) -> bool:
    """Handle `GET /api/yt-search` and `GET /api/yt-check`."""
    if method != "GET" or path not in ("/api/yt-search", "/api/yt-check"):
        return False

    query_params = parse_qs(urlparse(handler.path).query)
    if path == "/api/yt-check":
        vid = str((query_params.get("id") or [""])[0]).strip()
        if not YT_ID_RE.fullmatch(vid):
            send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid YouTube video ID."})
            return True
        info = check_youtube_embeddable(vid)
        send_json(handler, HTTPStatus.OK, {"ok": True, **info})
        return True

    raw_q = (query_params.get("q") or [""])[0]
    raw_exclude = (query_params.get("exclude") or [""])[0]
    embeddable_only = str((query_params.get("embeddable") or ["0"])[0]).strip().lower() in ("1", "true", "yes")
    exclude_ids = {part.strip() for part in raw_exclude.split(",") if part.strip()}
    try:
        results = search_youtube_tracks(raw_q, limit=6, exclude_ids=exclude_ids, embeddable_only=embeddable_only)
    except ValueError as exc:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": str(exc)})
        return True
    except (urllib.error.URLError, OSError) as exc:
        send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "error": f"YouTube search unreachable: {exc}"})
        return True

    send_json(handler, HTTPStatus.OK, {"ok": True, "query": raw_q.strip(), "results": results})
    return True
