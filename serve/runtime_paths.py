import os
import shutil
import socket
import sys
from pathlib import Path

GITHUB_REPO = "omkarpradhan12/ticket-studio"
APP_NAME = "TicketCardStudio"
DEFAULT_DESKTOP_PORT = 48120
FALLBACK_VERSION = "1.0.0"


def is_frozen() -> bool:
    """Return True when running inside a frozen PyInstaller bundle."""
    return bool(getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"))


def get_assets_dir() -> Path:
    """Return the read-only root directory holding HTML, CSS, JS, and VERSION."""
    if is_frozen():
        return Path(sys._MEIPASS).resolve()
    return Path(__file__).resolve().parent.parent


def get_app_version() -> str:
    """Read the bundled semantic version string from VERSION."""
    version_file = get_assets_dir() / "VERSION"
    try:
        raw = version_file.read_text(encoding="utf-8").strip()
        if raw:
            return raw.lstrip("vV")
    except OSError:
        pass
    return FALLBACK_VERSION


def get_data_dir() -> Path:
    """Return the writable user-data root (AppData when frozen, repo root in dev)."""
    override = os.environ.get("TICKET_STUDIO_DATA_DIR", "").strip()
    if override:
        return Path(override).expanduser().resolve()
    if is_frozen():
        local_app_data = os.environ.get("LOCALAPPDATA", "").strip()
        base = Path(local_app_data) if local_app_data else (Path.home() / "AppData" / "Local")
        return (base / APP_NAME).resolve()
    return get_assets_dir()


def get_saves_dir() -> Path:
    """Return the writable directory used for project `.json` saves."""
    return (get_data_dir() / "saves").resolve()


def get_webview_storage_dir() -> Path:
    """Return the persistent Chromium/WebView2 storage directory."""
    return (get_data_dir() / "webview").resolve()


def get_ytdlp_plugin_dir() -> Path:
    """Return the writable hot-patch directory where updated `yt_dlp` packages live."""
    return (get_data_dir() / "plugins" / "yt_dlp_override").resolve()


def get_audio_config_path() -> Path:
    """Return the writable JSON config path holding user YouTube cookie preferences."""
    return (get_data_dir() / "audio-config.json").resolve()


def get_cookies_txt_path() -> Path:
    """Return the writable Netscape-format YouTube `cookies.txt` storage path."""
    return (get_data_dir() / "youtube-cookies.txt").resolve()


def migrate_legacy_saves(source_root: Path, saves_dir: Path) -> int:
    """Copy non-conflicting `.json` save files from a portable/repo folder into `saves_dir`."""
    legacy_dir = (source_root / "saves").resolve()
    target_dir = saves_dir.resolve()
    if legacy_dir == target_dir or not legacy_dir.is_dir():
        return 0
    target_dir.mkdir(parents=True, exist_ok=True)
    copied = 0
    for src in legacy_dir.glob("*.json"):
        if not src.is_file():
            continue
        dst = target_dir / src.name
        if not dst.exists():
            try:
                shutil.copy2(src, dst)
                copied += 1
            except OSError:
                pass
    return copied


def ensure_ytdlp_on_sys_path(plugin_dir: Path | None = None) -> Path | None:
    """Prepend the writable `yt_dlp` plugin override folder ahead of bundled packages if populated."""
    target = (plugin_dir or get_ytdlp_plugin_dir()).resolve()
    if not (target / "yt_dlp" / "__init__.py").is_file():
        return None
    target_str = str(target)
    if target_str in sys.path:
        sys.path.remove(target_str)
    sys.path.insert(0, target_str)
    return target


def pick_desktop_port(preferred: int = DEFAULT_DESKTOP_PORT, span: int = 16) -> int:
    """Bind-probe a deterministic local TCP port so IndexedDB/localStorage origin persists across launches."""
    for candidate in range(preferred, preferred + max(1, span)):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind(("127.0.0.1", candidate))
                return candidate
            except OSError:
                continue
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])
