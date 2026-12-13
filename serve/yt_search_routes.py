import concurrent.futures
import importlib
import json
import re
import shutil
import subprocess
import urllib.error
import urllib.request
from collections import Counter
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, quote_plus, urlparse

from runtime_paths import ensure_ytdlp_on_sys_path
from saves_routes import send_json
from yt_audio_routes import _active_cookie_file, clean_error_text, is_bot_check_error, load_audio_config

YT_SEARCH_MAX_QUERY = 160
YT_SEARCH_TIMEOUT_SECONDS = 6
YT_SEARCH_MAX_BYTES = 1500 * 1024
YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
YT_PLAYLIST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,120}$")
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


def extract_playlist_id(raw: str) -> str:
    """Extract a YouTube / YouTube Music playlist or album ID (`list=...`) from a URL or ID."""
    text = str(raw or "").strip()
    if not text:
        return ""
    if "://" not in text and "/" not in text and "?" not in text and YT_PLAYLIST_ID_RE.fullmatch(text):
        # Ignore bare 11-char video IDs unless prefixed like a playlist/mix
        if not YT_ID_RE.fullmatch(text):
            return text
    normalized = text if re.match(r"^https?://", text, re.I) else f"https://{text}"
    try:
        parsed = urlparse(normalized)
    except ValueError:
        return ""
    host = (parsed.hostname or "").lower().removeprefix("www.")
    if not (host == "youtu.be" or host.endswith("youtube.com") or host.endswith("youtube-nocookie.com")):
        return ""
    list_id = str((parse_qs(parsed.query).get("list") or [""])[0]).strip()
    return list_id if YT_PLAYLIST_ID_RE.fullmatch(list_id) else ""


def _pick_best_thumb(thumbnails: list | None, fallback_vid: str = "") -> str:
    """Select the highest-resolution usable cover URL from yt-dlp thumbnails."""
    best_url = ""
    best_area = -1
    for t in thumbnails or []:
        if not isinstance(t, dict):
            continue
        url = str(t.get("url") or "").strip()
        if not url.startswith(("http://", "https://")):
            continue
        w = int(t.get("width") or 0)
        h = int(t.get("height") or 0)
        area = (w * h) if (w > 0 and h > 0) else 1
        if area >= best_area:
            best_area = area
            best_url = url
    if best_url:
        return best_url
    if fallback_vid and YT_ID_RE.fullmatch(fallback_vid):
        return f"https://i.ytimg.com/vi/{fallback_vid}/hqdefault.jpg"
    return ""


def _clean_artist_name(raw: str) -> str:
    return re.sub(r"\s*-\s*Topic$", "", str(raw or "").strip(), flags=re.I).strip()


def _clean_album_title(raw: str) -> str:
    cleaned = re.sub(r"^Album\s*-\s*", "", str(raw or "").strip(), flags=re.I).strip()
    return cleaned or str(raw or "").strip()


def _extract_playlist_with_ytdlp(playlist_id: str) -> dict:
    """Resolve YouTube / YTM playlist entries quickly via flat `yt_dlp` extraction."""
    ensure_ytdlp_on_sys_path()
    playlist_url = f"https://music.youtube.com/playlist?list={playlist_id}"
    cfg = load_audio_config()
    cookie_file = _active_cookie_file()
    cookie_browser = cfg.get("cookieBrowser") or ""

    try:
        yt_dlp = importlib.import_module("yt_dlp")
    except ImportError:
        yt_dlp = None

    if yt_dlp is not None:
        opts = {
            "extract_flat": "in_playlist",
            "quiet": True,
            "no_warnings": True,
            "no_color": True,
            "skip_download": True,
        }
        if cookie_file is not None:
            opts["cookiefile"] = str(cookie_file)
        elif cookie_browser:
            opts["cookiesfrombrowser"] = (cookie_browser,)

        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(playlist_url, download=False)
        return info if isinstance(info, dict) else {}

    exe = shutil.which("yt-dlp")
    if not exe:
        raise RuntimeError("yt-dlp is not installed. Run `pip install yt-dlp` and restart to import playlists.")

    cli_cmd = [exe, "--flat-playlist", "-J", "--no-warnings", "--no-color"]
    if cookie_file is not None:
        cli_cmd.extend(["--cookies", str(cookie_file)])
    elif cookie_browser:
        cli_cmd.extend(["--cookies-from-browser", cookie_browser])
    cli_cmd.append(playlist_url)

    proc = subprocess.run(cli_cmd, capture_output=True, text=True, timeout=25, check=False)
    if proc.returncode != 0 or not proc.stdout.strip():
        err = clean_error_text(proc.stderr or "") or f"yt-dlp exited with code {proc.returncode}"
        raise RuntimeError(err)
    return json.loads(proc.stdout)


def normalize_playlist_payload(playlist_id: str, info: dict, *, max_tracks: int = 60) -> dict:
    """Normalize raw `yt-dlp` playlist metadata into a clean SpinCrate Album LP object."""
    if not isinstance(info, dict):
        raise ValueError("Empty playlist response.")
    cap = 25 if str(playlist_id).startswith("RD") else max(1, min(int(max_tracks), 80))
    raw_entries = info.get("entries") or []
    tracks: list[dict] = []
    artist_counts: Counter[str] = Counter()

    for idx, entry in enumerate(raw_entries):
        if len(tracks) >= cap:
            break
        if not isinstance(entry, dict):
            continue
        vid = str(entry.get("id") or entry.get("videoId") or "").strip()
        if not YT_ID_RE.fullmatch(vid):
            continue
        title = str(entry.get("title") or "").strip()
        if not title or title in ("[Deleted video]", "[Private video]"):
            continue
        artist = _clean_artist_name(
            entry.get("artist") or entry.get("uploader") or entry.get("channel") or ""
        )
        if artist:
            artist_counts[artist] += 1
        try:
            dur = max(0, round(float(entry.get("duration") or 0)))
        except (TypeError, ValueError):
            dur = 0
        thumb = _pick_best_thumb(entry.get("thumbnails"), fallback_vid=vid)
        tracks.append({
            "videoId": vid,
            "title": title,
            "artist": artist,
            "duration": dur,
            "thumbUrl": thumb,
            "url": f"https://music.youtube.com/watch?v={vid}",
            "trackNumber": len(tracks) + 1,
        })

    if not tracks:
        raise ValueError("No playable tracks found in this playlist or album.")

    top_artist = artist_counts.most_common(1)[0][0] if artist_counts else ""
    album_artist = _clean_artist_name(
        info.get("album_artist") or info.get("artist") or info.get("uploader") or info.get("channel") or top_artist
    ) or "Various Artists"

    for track in tracks:
        if not track["artist"]:
            track["artist"] = album_artist

    first_vid = tracks[0]["videoId"]
    cover_url = _pick_best_thumb(info.get("thumbnails"), fallback_vid=first_vid)
    raw_title = str(info.get("album") or info.get("title") or "").strip()
    album_title = _clean_album_title(raw_title) or f"Playlist {playlist_id[:8]}"

    return {
        "playlistId": playlist_id,
        "url": f"https://music.youtube.com/playlist?list={playlist_id}",
        "title": album_title,
        "artist": album_artist,
        "coverUrl": cover_url,
        "trackCount": len(tracks),
        "tracks": tracks,
    }


def fetch_youtube_playlist(raw_list_or_url: str, *, extractor=None, max_tracks: int = 60) -> dict:
    """Resolve a YouTube / YouTube Music playlist or album URL into tracks and metadata."""
    playlist_id = extract_playlist_id(raw_list_or_url)
    if not playlist_id:
        raise ValueError("Please provide a valid YouTube / YouTube Music playlist or album link.")
    info = (extractor or _extract_playlist_with_ytdlp)(playlist_id)
    return normalize_playlist_payload(playlist_id, info, max_tracks=max_tracks)


def dispatch_yt_search_route(method: str, path: str, handler, *, playlist_extractor=None) -> bool:
    """Handle `GET /api/yt-search`, `/api/yt-check`, and `/api/yt-playlist`."""
    if method != "GET" or path not in ("/api/yt-search", "/api/yt-check", "/api/yt-playlist"):
        return False

    query_params = parse_qs(urlparse(handler.path).query)
    if path == "/api/yt-playlist":
        raw_target = str((query_params.get("url") or query_params.get("list") or [""])[0]).strip()
        try:
            album = fetch_youtube_playlist(raw_target, extractor=playlist_extractor)
        except ValueError as exc:
            send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "code": "INVALID_PLAYLIST", "error": clean_error_text(str(exc))})
            return True
        except Exception as exc:  # noqa: BLE001
            err_msg = clean_error_text(str(exc))
            code = "YT_COOKIES_REQUIRED" if is_bot_check_error(err_msg) else "PLAYLIST_FETCH_FAILED"
            send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "code": code, "error": err_msg})
            return True
        send_json(handler, HTTPStatus.OK, {"ok": True, **album})
        return True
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
