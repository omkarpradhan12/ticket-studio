import json
import os
import sys
import threading
import urllib.request
from pathlib import Path

os.environ.setdefault("TICKET_STUDIO_DESKTOP", "1")

APP_DIR = Path(sys._MEIPASS).resolve() if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS") else Path(__file__).resolve().parent
SERVER_DIR = APP_DIR / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from runtime_paths import (  # noqa: E402
    DEFAULT_DESKTOP_PORT,
    get_assets_dir,
    get_data_dir,
    get_saves_dir,
    get_webview_storage_dir,
    pick_desktop_port,
)
from serve import create_server  # noqa: E402


def _find_window_icon(assets_dir: Path) -> str | None:
    """Return the path to `ticket-studio.ico` if bundled, else None."""
    for rel in ("ticket-studio.ico", "build/ticket-studio.ico"):
        candidate = assets_dir / rel
        if candidate.is_file():
            return str(candidate)
    return None


def _run_smoke_check(server, port: int) -> int:
    """Verify `/api/app-meta` and static assets respond cleanly without opening a GUI window."""
    base = f"http://127.0.0.1:{port}"
    with urllib.request.urlopen(f"{base}/api/app-meta", timeout=5) as resp:
        meta = json.loads(resp.read().decode("utf-8"))
    with urllib.request.urlopen(f"{base}/spincrate.html", timeout=5) as resp:
        html_ok = resp.status == 200 and b"sc-turntable-deck" in resp.read(16384)
    print(json.dumps({"smoke": "ok", "port": port, "htmlOk": html_ok, "meta": meta}))
    return 0 if (meta.get("ok") and html_ok) else 1


def main() -> int:
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")

    assets_dir = get_assets_dir()
    saves_dir = get_saves_dir()
    storage_dir = get_webview_storage_dir()
    storage_dir.mkdir(parents=True, exist_ok=True)

    port = pick_desktop_port(DEFAULT_DESKTOP_PORT)
    server = create_server(port=port, root=assets_dir, saves_dir=saves_dir)
    actual_port = int(server.server_address[1])

    server_thread = threading.Thread(target=server.serve_forever, name="TicketStudioServer", daemon=True)
    server_thread.start()

    try:
        if "--smoke-check" in sys.argv:
            return _run_smoke_check(server, actual_port)

        import webview  # noqa: WPS433

        webview.settings["ALLOW_DOWNLOADS"] = True
        webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True

        window = webview.create_window(
            "Ticket Card Studio",
            f"http://127.0.0.1:{actual_port}",
            width=1440,
            height=900,
            min_size=(1024, 680),
            background_color="#110f0e",
        )

        def on_closed() -> None:
            try:
                server.shutdown()
            except Exception:
                pass

        if window is not None:
            window.events.closed += on_closed

        icon_path = _find_window_icon(assets_dir)
        webview.start(
            private_mode=False,
            storage_path=str(storage_dir),
            icon=icon_path,
        )
        return 0
    finally:
        try:
            server.shutdown()
            server.server_close()
        except Exception:
            pass


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001
        import traceback

        try:
            log_dir = get_data_dir()
            log_dir.mkdir(parents=True, exist_ok=True)
            (log_dir / "desktop-error.log").write_text(traceback.format_exc(), encoding="utf-8")
        except Exception:
            pass
        raise SystemExit(1) from exc
