import hashlib
import importlib
import io
import json
import os
import re
import shutil
import sys
import threading
import time
import urllib.error
import urllib.request
import zipfile
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from runtime_paths import (
    GITHUB_REPO,
    ensure_ytdlp_on_sys_path,
    get_app_version,
    get_ytdlp_plugin_dir,
    is_frozen,
)
from saves_routes import send_json
from yt_audio_routes import clear_stream_cache

RELEASE_CACHE_TTL_SECONDS = 6 * 60 * 60
PYPI_YTDLP_JSON_URL = "https://pypi.org/pypi/yt-dlp/json"
ALLOWED_WHEEL_HOST = "files.pythonhosted.org"
MAX_WHEEL_BYTES = 25 * 1024 * 1024

_UPDATE_LOCK = threading.Lock()
_RELEASE_CACHE: dict[str, object] = {"expiresAt": 0.0, "payload": None}


def parse_version_tuple(raw: str) -> tuple[int, ...]:
    """Parse semantic or CalVer strings like `v1.2.3` or `2026.10.21` into integer tuples."""
    cleaned = str(raw or "").strip().lstrip("vV")
    nums = [int(part) for part in re.findall(r"\d+", cleaned)]
    return tuple(nums) if nums else (0,)


def is_newer_version(candidate: str, current: str) -> bool:
    """Return True strictly when `candidate` represents a newer numeric version than `current`."""
    cand_tuple = list(parse_version_tuple(candidate))
    curr_tuple = list(parse_version_tuple(current))
    max_len = max(len(cand_tuple), len(curr_tuple))
    cand_tuple.extend([0] * (max_len - len(cand_tuple)))
    curr_tuple.extend([0] * (max_len - len(curr_tuple)))
    return tuple(cand_tuple) > tuple(curr_tuple)


def get_ytdlp_status() -> dict:
    """Return the active `yt_dlp` version and whether the AppData override is active."""
    override_dir = ensure_ytdlp_on_sys_path()
    try:
        yt_dlp = importlib.import_module("yt_dlp")
        ver_mod = getattr(yt_dlp, "version", None)
        version = str(getattr(ver_mod, "__version__", "") or "").strip()
    except ImportError:
        version = ""
    return {
        "version": version,
        "overridden": override_dir is not None,
        "pluginDir": str(get_ytdlp_plugin_dir()),
    }


def _pick_release_download_url(release_json: dict) -> str:
    """Prefer the Windows setup `.exe` asset, then portable `.zip`, then the HTML release page."""
    assets = release_json.get("assets") if isinstance(release_json.get("assets"), list) else []
    setup_exe = ""
    portable_zip = ""
    for asset in assets:
        if not isinstance(asset, dict):
            continue
        name = str(asset.get("name") or "").lower()
        dl = str(asset.get("browser_download_url") or "").strip()
        if not dl.startswith("https://"):
            continue
        if name.endswith(".exe") and not setup_exe:
            setup_exe = dl
        elif name.endswith(".zip") and not portable_zip:
            portable_zip = dl
    html_url = str(release_json.get("html_url") or f"https://github.com/{GITHUB_REPO}/releases").strip()
    return setup_exe or portable_zip or html_url


def check_github_release(
    *,
    current_version: str | None = None,
    repo: str = GITHUB_REPO,
    force: bool = False,
    opener=None,
) -> dict:
    """Check GitHub Releases latest tag against `current_version` with 6h caching and offline safety."""
    curr = (current_version or get_app_version()).lstrip("vV")
    now = time.time()
    if not force:
        with _UPDATE_LOCK:
            cached = _RELEASE_CACHE.get("payload")
            if isinstance(cached, dict) and float(_RELEASE_CACHE.get("expiresAt", 0.0)) > now:
                return dict(cached)

    api_url = f"https://api.github.com/repos/{repo}/releases/latest"
    req = urllib.request.Request(
        api_url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": f"TicketCardStudio/{curr}",
        },
    )
    open_fn = opener.open if opener is not None else urllib.request.urlopen

    try:
        with open_fn(req, timeout=4) as resp:
            data = json.loads(resp.read(256 * 1024).decode("utf-8", errors="replace"))
        tag = str(data.get("tag_name") or "").strip()
        latest_clean = tag.lstrip("vV")
        payload = {
            "ok": True,
            "offline": False,
            "currentVersion": curr,
            "latestVersion": latest_clean,
            "tagName": tag,
            "updateAvailable": bool(latest_clean and is_newer_version(latest_clean, curr)),
            "releaseUrl": str(data.get("html_url") or f"https://github.com/{repo}/releases/latest"),
            "downloadUrl": _pick_release_download_url(data),
            "releaseName": str(data.get("name") or tag or "").strip(),
            "publishedAt": str(data.get("published_at") or "").strip(),
        }
    except urllib.error.HTTPError as exc:
        # 404 simply means the repository has no published releases yet
        payload = {
            "ok": exc.code == 404,
            "offline": exc.code != 404,
            "currentVersion": curr,
            "latestVersion": "",
            "updateAvailable": False,
            "releaseUrl": f"https://github.com/{repo}/releases",
            "downloadUrl": f"https://github.com/{repo}/releases",
        }
    except (urllib.error.URLError, ValueError, OSError):
        payload = {
            "ok": False,
            "offline": True,
            "currentVersion": curr,
            "latestVersion": "",
            "updateAvailable": False,
            "releaseUrl": f"https://github.com/{repo}/releases",
            "downloadUrl": f"https://github.com/{repo}/releases",
        }

    with _UPDATE_LOCK:
        _RELEASE_CACHE["payload"] = dict(payload)
        _RELEASE_CACHE["expiresAt"] = now + RELEASE_CACHE_TTL_SECONDS
    return payload


def _pick_ytdlp_wheel(pypi_json: dict) -> tuple[str, str, str]:
    """Return `(version, wheel_url, sha256)` for the universal wheel from PyPI metadata."""
    info = pypi_json.get("info") if isinstance(pypi_json.get("info"), dict) else {}
    latest_ver = str(info.get("version") or "").strip()
    urls = pypi_json.get("urls") if isinstance(pypi_json.get("urls"), list) else []
    for item in urls:
        if not isinstance(item, dict):
            continue
        if item.get("packagetype") != "bdist_wheel":
            continue
        wheel_url = str(item.get("url") or "").strip()
        filename = str(item.get("filename") or "").lower()
        digests = item.get("digests") if isinstance(item.get("digests"), dict) else {}
        sha256 = str(digests.get("sha256") or "").strip().lower()
        parsed = urlparse(wheel_url)
        if (
            parsed.scheme == "https"
            and (parsed.hostname or "").lower() == ALLOWED_WHEEL_HOST
            and "none-any.whl" in filename
            and len(sha256) == 64
        ):
            return latest_ver, wheel_url, sha256
    raise ValueError("No verified universal yt-dlp wheel found on PyPI.")


def _extract_ytdlp_wheel_bytes(wheel_bytes: bytes, plugin_dir: Path) -> Path:
    """Safely extract `yt_dlp/` package files from wheel bytes into `plugin_dir`."""
    resolved_target = plugin_dir.resolve()
    staging_dir = resolved_target.parent / f".staging_ytdlp_{int(time.time() * 1000)}"
    if staging_dir.exists():
        shutil.rmtree(staging_dir, ignore_errors=True)
    staging_dir.mkdir(parents=True, exist_ok=True)

    try:
        with zipfile.ZipFile(io.BytesIO(wheel_bytes), "r") as zf:
            extracted_files = 0
            for member in zf.infolist():
                if member.is_dir():
                    continue
                normalized = member.filename.replace("\\", "/").lstrip("/")
                if not normalized.startswith("yt_dlp/"):
                    continue
                parts = [p for p in normalized.split("/") if p]
                if not parts or any(p in (".", "..") for p in parts):
                    raise ValueError(f"Unsafe path inside wheel: {member.filename}")
                dest = (staging_dir / normalized).resolve()
                if staging_dir not in dest.parents:
                    raise ValueError(f"Escaping wheel member: {member.filename}")
                dest.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(member, "r") as src, open(dest, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                extracted_files += 1

        if extracted_files == 0 or not (staging_dir / "yt_dlp" / "__init__.py").is_file():
            raise ValueError("Wheel did not contain a valid yt_dlp package.")

        if resolved_target.exists():
            backup_dir = resolved_target.parent / f".backup_ytdlp_{int(time.time() * 1000)}"
            shutil.move(str(resolved_target), str(backup_dir))
            try:
                shutil.move(str(staging_dir), str(resolved_target))
            finally:
                shutil.rmtree(backup_dir, ignore_errors=True)
        else:
            resolved_target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(staging_dir), str(resolved_target))
        return resolved_target
    except Exception:
        shutil.rmtree(staging_dir, ignore_errors=True)
        raise


def _reload_ytdlp_module(plugin_dir: Path) -> str:
    """Clear cached `yt_dlp` submodules and reload from `plugin_dir` cleanly."""
    ensure_ytdlp_on_sys_path(plugin_dir)
    for mod_name in [name for name in list(sys.modules) if name == "yt_dlp" or name.startswith("yt_dlp.")]:
        sys.modules.pop(mod_name, None)
    importlib.invalidate_caches()
    yt_dlp = importlib.import_module("yt_dlp")
    clear_stream_cache()
    ver_mod = getattr(yt_dlp, "version", None)
    return str(getattr(ver_mod, "__version__", "") or "").strip()


def update_ytdlp_plugin(*, plugin_dir: Path | None = None, opener=None) -> dict:
    """Download and hot-reload the latest verified `yt-dlp` wheel from PyPI into AppData."""
    target_dir = (plugin_dir or get_ytdlp_plugin_dir()).resolve()
    previous = get_ytdlp_status().get("version") or ""
    open_fn = opener.open if opener is not None else urllib.request.urlopen

    req = urllib.request.Request(PYPI_YTDLP_JSON_URL, headers={"User-Agent": "TicketCardStudio/1.0"})
    with open_fn(req, timeout=10) as resp:
        pypi_json = json.loads(resp.read(512 * 1024).decode("utf-8", errors="replace"))

    latest_ver, wheel_url, expected_sha = _pick_ytdlp_wheel(pypi_json)
    if previous and latest_ver and not is_newer_version(latest_ver, previous) and target_dir.exists():
        return {
            "ok": True,
            "updated": False,
            "alreadyLatest": True,
            "previousVersion": previous,
            "version": previous,
        }

    whl_req = urllib.request.Request(wheel_url, headers={"User-Agent": "TicketCardStudio/1.0"})
    with open_fn(whl_req, timeout=30) as resp:
        wheel_bytes = resp.read(MAX_WHEEL_BYTES + 1)
    if len(wheel_bytes) > MAX_WHEEL_BYTES:
        raise ValueError("Downloaded yt-dlp wheel exceeded safety size limit.")

    actual_sha = hashlib.sha256(wheel_bytes).hexdigest().lower()
    if actual_sha != expected_sha:
        raise ValueError("SHA-256 verification failed for downloaded yt-dlp wheel.")

    _extract_ytdlp_wheel_bytes(wheel_bytes, target_dir)
    new_version = _reload_ytdlp_module(target_dir)
    return {
        "ok": True,
        "updated": True,
        "alreadyLatest": False,
        "previousVersion": previous,
        "version": new_version or latest_ver,
    }


def dispatch_update_route(method: str, path: str, handler, *, opener=None) -> bool:
    """Handle `/api/app-meta` and `/api/yt-audio/update-engine`."""
    if path == "/api/app-meta" and method == "GET":
        query = parse_qs(urlparse(handler.path).query)
        do_check = str((query.get("check") or ["0"])[0]).strip().lower() in ("1", "true", "yes")
        force = str((query.get("force") or ["0"])[0]).strip().lower() in ("1", "true", "yes")
        yt_status = get_ytdlp_status()
        payload = {
            "ok": True,
            "appVersion": get_app_version(),
            "isDesktop": is_frozen() or os.environ.get("TICKET_STUDIO_DESKTOP") == "1",
            "repo": GITHUB_REPO,
            "ytdlpVersion": yt_status["version"],
            "ytdlpOverridden": yt_status["overridden"],
        }
        if do_check:
            payload["releaseCheck"] = check_github_release(force=force, opener=opener)
        send_json(handler, HTTPStatus.OK, payload)
        return True

    if path == "/api/yt-audio/update-engine" and method == "POST":
        try:
            result = update_ytdlp_plugin(opener=opener)
            send_json(handler, HTTPStatus.OK, result)
        except Exception as exc:  # noqa: BLE001
            send_json(handler, HTTPStatus.BAD_GATEWAY, {"ok": False, "error": str(exc)})
        return True

    return False
