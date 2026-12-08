import importlib
import json
import re
import shutil
import subprocess
import threading
import time
import urllib.error
import urllib.request
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from runtime_paths import (
    ensure_ytdlp_on_sys_path,
    get_assets_dir,
    get_audio_config_path,
    get_cookies_txt_path,
)
from saves_routes import send_json

YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")
ALLOWED_COOKIE_BROWSERS = ("", "firefox", "edge", "brave", "chrome", "opera", "vivaldi")
MAX_COOKIES_TEXT_BYTES = 2 * 1024 * 1024
STREAM_CACHE_TTL_SECONDS = 2 * 60 * 60
STREAM_CHUNK_BYTES = 64 * 1024

_CACHE_LOCK = threading.Lock()
_STREAM_CACHE: dict[str, dict] = {}


def clean_error_text(raw: str) -> str:
    """Strip terminal ANSI color sequences cleanly for browser UI display."""
    return ANSI_RE.sub("", str(raw or "")).strip()


def is_bot_check_error(msg: str) -> bool:
    """Return True when YouTube rejected unauthenticated extraction asking for sign-in/cookies."""
    low = clean_error_text(msg).lower()
    return "confirm you’re not a bot" in low or "confirm you're not a bot" in low or "--cookies" in low


def _active_cookie_file() -> Path | None:
    """Return the user's `cookies.txt` path in AppData (or legacy repo root) if non-empty."""
    for candidate in (get_cookies_txt_path(), (get_assets_dir() / "cookies.txt").resolve()):
        try:
            if candidate.is_file() and candidate.stat().st_size > 0:
                return candidate
        except OSError:
            continue
    return None


def load_audio_config() -> dict:
    """Load the user's YouTube cookie browser selection & cookie-file presence safely."""
    cfg_path = get_audio_config_path()
    browser = ""
    try:
        if cfg_path.is_file():
            raw = json.loads(cfg_path.read_text(encoding="utf-8"))
            cand = str((raw or {}).get("cookieBrowser") or "").strip().lower()
            if cand in ALLOWED_COOKIE_BROWSERS:
                browser = cand
    except (OSError, ValueError):
        browser = ""
    return {
        "cookieBrowser": browser,
        "hasCookieFile": _active_cookie_file() is not None,
    }


def save_audio_config(*, cookie_browser: str | None = None, cookies_text: str | None = None, clear_cookies: bool = False) -> dict:
    """Persist cookie browser preference or Netscape `cookies.txt` in writable AppData cleanly."""
    current = load_audio_config()
    next_browser = current["cookieBrowser"]
    if cookie_browser is not None:
        cand = str(cookie_browser).strip().lower()
        if cand not in ALLOWED_COOKIE_BROWSERS:
            raise ValueError(f"Unsupported cookie browser: {cookie_browser}")
        next_browser = cand

    cfg_path = get_audio_config_path()
    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    cfg_path.write_text(json.dumps({"cookieBrowser": next_browser}, indent=2), encoding="utf-8")

    cookies_path = get_cookies_txt_path()
    if clear_cookies and cookies_path.is_file():
        cookies_path.unlink()
    elif cookies_text is not None:
        text = str(cookies_text)
        encoded = text.encode("utf-8", errors="replace")
        if len(encoded) > MAX_COOKIES_TEXT_BYTES:
            raise ValueError("cookies.txt exceeds maximum 2 MB size limit.")
        cookies_path.parent.mkdir(parents=True, exist_ok=True)
        cookies_path.write_bytes(encoded)

    clear_stream_cache()
    return load_audio_config()


class YtDlpUnavailableError(RuntimeError):
    """Raised when neither the `yt_dlp` Python package nor CLI binary is available."""


def clear_stream_cache() -> None:
    """Clear the cached audio stream map (used in tests and resets)."""
    with _CACHE_LOCK:
        _STREAM_CACHE.clear()


def _pick_direct_audio_format(info: dict) -> dict:
    """Choose the best direct progressive audio format (avoiding HLS manifests)."""
    if not isinstance(info, dict):
        raise ValueError("Empty yt-dlp metadata response.")

    # Trust yt-dlp's format selector first when it already resolves a direct non-HLS audio stream
    direct_url = str(info.get("url") or "").strip()
    if (
        direct_url.startswith(("http://", "https://"))
        and "m3u8" not in str(info.get("protocol") or "").lower()
        and info.get("acodec") not in (None, "none")
    ):
        chosen = info
    else:
        formats = [f for f in (info.get("formats") or []) if isinstance(f, dict) and f.get("url")]
        audio_only = [
            f for f in formats
            if f.get("vcodec") in (None, "none")
            and f.get("acodec") not in (None, "none")
            and "m3u8" not in str(f.get("protocol") or "").lower()
        ]
        av_progressive = [
            f for f in formats
            if f.get("acodec") not in (None, "none")
            and "m3u8" not in str(f.get("protocol") or "").lower()
        ]

        def rank(fmt: dict) -> tuple:
            ext = str(fmt.get("ext") or "").lower()
            ext_score = 3 if ext == "webm" else (2 if ext == "m4a" else (1 if ext == "mp4" else 0))
            abr = float(fmt.get("abr") or fmt.get("tbr") or 0)
            return (ext_score, abr)

        pool = audio_only or av_progressive
        chosen = max(pool, key=rank) if pool else None

    url = str((chosen or info).get("url") or "").strip()
    if not url or not url.startswith(("http://", "https://")):
        raise ValueError("No playable HTTP audio stream URL returned.")

    ext = str((chosen or info).get("ext") or "m4a").lower()
    mime_map = {
        "m4a": "audio/mp4",
        "mp4": "audio/mp4",
        "webm": "audio/webm",
        "opus": "audio/ogg",
        "mp3": "audio/mpeg",
    }
    headers = dict((chosen or info).get("http_headers") or {})
    if "User-Agent" not in headers:
        headers["User-Agent"] = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"

    return {
        "url": url,
        "headers": headers,
        "mimeType": mime_map.get(ext, "audio/mp4"),
        "duration": float(info.get("duration") or 0),
        "title": str(info.get("title") or "").strip(),
        "artist": str(info.get("artist") or info.get("uploader") or "").replace(" - Topic", "").strip(),
    }


def _extract_with_ytdlp_default(video_id: str) -> dict:
    """Resolve audio metadata via `yt_dlp` Python module or fallback CLI."""
    ensure_ytdlp_on_sys_path()
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    cfg = load_audio_config()
    cookie_file = _active_cookie_file()
    cookie_browser = cfg.get("cookieBrowser") or ""

    try:
        yt_dlp = importlib.import_module("yt_dlp")
    except ImportError:
        yt_dlp = None

    if yt_dlp is not None:
        opts = {
            "format": "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best",
            "quiet": True,
            "no_warnings": True,
            "no_color": True,
            "noplaylist": True,
            "skip_download": True,
        }
        if cookie_file is not None:
            opts["cookiefile"] = str(cookie_file)
        elif cookie_browser:
            opts["cookiesfrombrowser"] = (cookie_browser,)

        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(watch_url, download=False)
        return _pick_direct_audio_format(info)

    exe = shutil.which("yt-dlp")
    if not exe:
        raise YtDlpUnavailableError(
            "yt-dlp is not installed. Run `pip install yt-dlp` and restart the server to play tracks inline."
        )

    cli_cmd = [
        exe,
        "-f",
        "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
        "-j",
        "--no-playlist",
        "--no-warnings",
        "--no-color",
    ]
    if cookie_file is not None:
        cli_cmd.extend(["--cookies", str(cookie_file)])
    elif cookie_browser:
        cli_cmd.extend(["--cookies-from-browser", cookie_browser])
    cli_cmd.append(watch_url)

    proc = subprocess.run(
        cli_cmd,
        capture_output=True,
        text=True,
        timeout=20,
        check=False,
    )
    if proc.returncode != 0 or not proc.stdout.strip():
        err = clean_error_text(proc.stderr or "") or f"yt-dlp exited with code {proc.returncode}"
        raise RuntimeError(err)

    info = json.loads(proc.stdout.splitlines()[0])
    return _pick_direct_audio_format(info)


def resolve_audio_stream(video_id: str, *, extractor=None, force_refresh: bool = False) -> dict:
    """Resolve and cache a direct YouTube audio stream URL and headers."""
    vid = str(video_id or "").strip()
    if not YT_ID_RE.fullmatch(vid):
        raise ValueError("Invalid 11-character YouTube video ID.")

    now = time.time()
    if not force_refresh:
        with _CACHE_LOCK:
            cached = _STREAM_CACHE.get(vid)
            if cached and cached.get("expiresAt", 0) > now:
                return dict(cached)

    resolved = (extractor or _extract_with_ytdlp_default)(vid)
    entry = {
        **resolved,
        "videoId": vid,
        "expiresAt": now + STREAM_CACHE_TTL_SECONDS,
    }
    with _CACHE_LOCK:
        _STREAM_CACHE[vid] = entry
    return dict(entry)


def _stream_upstream_audio(handler, entry: dict, range_header: str | None, method: str, opener=None) -> int:
    """Proxy upstream audio stream to the client with HTTP Range/206 support. Returns HTTP status."""
    headers = dict(entry.get("headers") or {})
    if range_header:
        headers["Range"] = range_header
    req = urllib.request.Request(entry["url"], headers=headers)
    open_fn = opener.open if opener is not None else urllib.request.urlopen

    with open_fn(req, timeout=20) as resp:
        status = int(getattr(resp, "status", 200) or 200)
        handler.send_response(status)
        content_type = resp.headers.get("Content-Type") or entry.get("mimeType") or "audio/mp4"
        handler.send_header("Content-Type", content_type)
        handler.send_header("Accept-Ranges", resp.headers.get("Accept-Ranges") or "bytes")
        handler.send_header("Cache-Control", "no-store")
        if resp.headers.get("Content-Length"):
            handler.send_header("Content-Length", resp.headers.get("Content-Length"))
        if resp.headers.get("Content-Range"):
            handler.send_header("Content-Range", resp.headers.get("Content-Range"))
        handler.end_headers()

        if method == "HEAD":
            return status

        while True:
            chunk = resp.read(STREAM_CHUNK_BYTES)
            if not chunk:
                break
            try:
                handler.wfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError, OSError):
                break
        return status


def _read_json_request(handler, max_bytes: int = MAX_COOKIES_TEXT_BYTES + 16384) -> dict:
    """Read and decode a bounded JSON request body."""
    try:
        length = int(handler.headers.get("Content-Length") or "0")
    except ValueError:
        raise ValueError("Invalid Content-Length.")
    if length <= 0 or length > max_bytes:
        raise ValueError("Request body size out of bounds.")
    raw = handler.rfile.read(length)
    data = json.loads(raw.decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Expected JSON object.")
    return data


def dispatch_yt_audio_route(
    method: str,
    path: str,
    handler,
    *,
    extractor=None,
    opener=None,
) -> bool:
    """Handle `/api/yt-audio` streaming and `/api/yt-audio/config` YouTube cookie settings."""
    if path == "/api/yt-audio/config":
        if method == "GET":
            send_json(handler, HTTPStatus.OK, {"ok": True, **load_audio_config()})
            return True
        if method == "POST":
            try:
                body = _read_json_request(handler)
                updated = save_audio_config(
                    cookie_browser=body.get("cookieBrowser"),
                    cookies_text=body.get("cookiesText"),
                    clear_cookies=bool(body.get("clearCookies")),
                )
                send_json(handler, HTTPStatus.OK, {"ok": True, **updated})
            except ValueError as exc:
                send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": str(exc)})
            except Exception as exc:  # noqa: BLE001
                send_json(handler, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)})
            return True
        return False

    if path != "/api/yt-audio" or method not in ("GET", "HEAD"):
        return False

    query_params = parse_qs(urlparse(handler.path).query)
    vid = str((query_params.get("id") or [""])[0]).strip()
    prefetch = str((query_params.get("prefetch") or ["0"])[0]).strip().lower() in ("1", "true", "yes")

    try:
        entry = resolve_audio_stream(vid, extractor=extractor)
    except ValueError as exc:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "code": "INVALID_ID", "error": clean_error_text(str(exc))})
        return True
    except YtDlpUnavailableError as exc:
        send_json(handler, HTTPStatus.SERVICE_UNAVAILABLE, {"ok": False, "code": "YTDLP_MISSING", "error": clean_error_text(str(exc))})
        return True
    except Exception as exc:  # noqa: BLE001
        err_msg = clean_error_text(str(exc))
        code = "YT_COOKIES_REQUIRED" if is_bot_check_error(err_msg) else "EXTRACT_FAILED"
        send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "code": code, "error": err_msg})
        return True

    if prefetch:
        send_json(handler, HTTPStatus.OK, {
            "ok": True,
            "videoId": entry["videoId"],
            "cached": True,
            "duration": entry.get("duration", 0),
            "mimeType": entry.get("mimeType", "audio/mp4"),
            "title": entry.get("title", ""),
            "artist": entry.get("artist", ""),
        })
        return True

    range_header = handler.headers.get("Range") if getattr(handler, "headers", None) else None
    try:
        _stream_upstream_audio(handler, entry, range_header, method, opener=opener)
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 410):
            try:
                refreshed = resolve_audio_stream(vid, extractor=extractor, force_refresh=True)
                _stream_upstream_audio(handler, refreshed, range_header, method, opener=opener)
                return True
            except Exception as retry_exc:  # noqa: BLE001
                send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "code": "STREAM_ERROR", "error": str(retry_exc)})
                return True
        send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "code": "STREAM_ERROR", "error": f"HTTP {exc.code}"})
    except (urllib.error.URLError, OSError) as exc:
        send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "code": "STREAM_ERROR", "error": str(exc)})
    return True
