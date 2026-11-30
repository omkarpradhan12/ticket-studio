import json
import re
from datetime import datetime, timezone
from http import HTTPStatus
from pathlib import Path
from urllib.parse import unquote

MAX_SAVE_BYTES = 50 * 1024 * 1024  # 50 MB cap for projects with embedded data URLs
SAFE_FILENAME_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.json$")


def slugify_save_filename(raw_name: str) -> str:
    """Convert a project name or filename into a safe `<slug>.json` basename."""
    cleaned = Path(str(raw_name or "").strip()).name
    if cleaned.lower().endswith(".json"):
        cleaned = cleaned[:-5]
    slug = re.sub(r"[^a-zA-Z0-9._-]+", "-", cleaned.lower()).strip(".-_")
    if not slug:
        slug = "untitled-sheet"
    slug = slug[:110].strip(".-_") or "untitled-sheet"
    filename = f"{slug}.json"
    if not SAFE_FILENAME_RE.match(filename):
        return "untitled-sheet.json"
    return filename


def resolve_save_path(raw_file: str, saves_dir: Path) -> Path | None:
    """Resolve a requested basename inside `saves/`, rejecting traversal attempts."""
    decoded = unquote(raw_file or "").strip()
    if not decoded or "/" in decoded or "\\" in decoded or ".." in decoded:
        return None
    if not SAFE_FILENAME_RE.match(decoded):
        return None
    resolved_dir = saves_dir.resolve()
    candidate = (resolved_dir / decoded).resolve()
    if candidate.parent != resolved_dir:
        return None
    return candidate


def extract_save_metadata(path: Path) -> dict | None:
    """Read summary metadata from a saved project `.json` file."""
    try:
        stat = path.stat()
        text = path.read_text(encoding="utf-8")
        data = json.loads(text)
    except Exception:
        return None

    mtime_iso = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()
    if isinstance(data, list):
        return {
            "file": path.name,
            "name": path.stem.replace("-", " "),
            "cardCount": len(data),
            "cardSize": "",
            "cardOrientation": "",
            "style": "",
            "updatedAt": mtime_iso,
            "mtime": stat.st_mtime,
            "bytes": stat.st_size,
        }

    if isinstance(data, dict):
        cards = data.get("cards") if isinstance(data.get("cards"), list) else []
        settings = data.get("settings") if isinstance(data.get("settings"), dict) else {}
        raw_name = data.get("name")
        name = raw_name.strip() if isinstance(raw_name, str) and raw_name.strip() else path.stem.replace("-", " ")
        saved_at = data.get("savedAt")
        updated_at = saved_at if isinstance(saved_at, str) and saved_at.strip() else mtime_iso
        return {
            "file": path.name,
            "name": name,
            "cardCount": len(cards),
            "cardSize": str(settings.get("cardSize") or ""),
            "cardOrientation": str(settings.get("cardOrientation") or ""),
            "style": str(settings.get("style") or ""),
            "updatedAt": updated_at,
            "mtime": stat.st_mtime,
            "bytes": stat.st_size,
        }

    return None


def send_json(handler, status: int, payload: object) -> None:
    """Send a no-store UTF-8 JSON HTTP response."""
    body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def handle_list_saves(handler, saves_dir: Path) -> None:
    saves_dir.mkdir(parents=True, exist_ok=True)
    saves = []
    for entry in saves_dir.iterdir():
        if entry.is_file() and entry.suffix.lower() == ".json" and SAFE_FILENAME_RE.match(entry.name):
            meta = extract_save_metadata(entry)
            if meta:
                saves.append(meta)
    saves.sort(key=lambda item: (item.get("updatedAt") or "", item.get("mtime") or 0), reverse=True)
    for item in saves:
        item.pop("mtime", None)
    send_json(
        handler,
        HTTPStatus.OK,
        {
            "ok": True,
            "backend": "python",
            "directory": "saves/",
            "saves": saves,
        },
    )


def handle_read_save(handler, rel_file: str, saves_dir: Path) -> None:
    target = resolve_save_path(rel_file, saves_dir)
    if not target or not target.is_file():
        send_json(handler, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Save file not found."})
        return
    try:
        raw_bytes = target.read_bytes()
    except OSError as exc:
        send_json(handler, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)})
        return
    handler.send_response(HTTPStatus.OK)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(raw_bytes)))
    handler.end_headers()
    handler.wfile.write(raw_bytes)


def handle_write_save(handler, saves_dir: Path) -> None:
    try:
        content_length = int(handler.headers.get("Content-Length") or "0")
    except ValueError:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid Content-Length header."})
        return

    if content_length <= 0 or content_length > MAX_SAVE_BYTES:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Payload empty or exceeds 50 MB limit."})
        return

    raw_body = handler.rfile.read(content_length)
    try:
        body = json.loads(raw_body.decode("utf-8"))
    except Exception:
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Request body must be valid JSON."})
        return

    if not isinstance(body, dict):
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected JSON object with name and payload."})
        return

    payload = body.get("payload")
    if not isinstance(payload, (dict, list)):
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing project payload."})
        return

    requested_name = str(body.get("name") or "").strip()
    requested_file = str(body.get("file") or "").strip()
    validated_file = resolve_save_path(requested_file, saves_dir) if requested_file else None
    filename = validated_file.name if validated_file else slugify_save_filename(requested_name or "untitled-sheet")
    target = (saves_dir / filename).resolve()
    if target.parent != saves_dir.resolve():
        send_json(handler, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid target filename."})
        return

    saved_at = datetime.now(timezone.utc).isoformat()
    if isinstance(payload, dict):
        stored = dict(payload)
        if requested_name:
            stored["name"] = requested_name
        stored["savedAt"] = saved_at
        stored.setdefault("version", 1)
    else:
        stored = {
            "version": 1,
            "name": requested_name or filename[:-5].replace("-", " "),
            "savedAt": saved_at,
            "cards": payload,
        }

    saves_dir.mkdir(parents=True, exist_ok=True)
    temp_path = target.with_suffix(".json.tmp")
    try:
        temp_path.write_text(json.dumps(stored, ensure_ascii=False, indent=2), encoding="utf-8")
        temp_path.replace(target)
    except OSError as exc:
        temp_path.unlink(missing_ok=True)
        send_json(handler, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)})
        return

    meta = extract_save_metadata(target) or {"file": filename, "name": requested_name or filename}
    meta.pop("mtime", None)
    send_json(handler, HTTPStatus.OK, {"ok": True, "save": meta})


def handle_delete_save(handler, rel_file: str, saves_dir: Path) -> None:
    target = resolve_save_path(rel_file, saves_dir)
    if not target or not target.is_file():
        send_json(handler, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Save file not found."})
        return

    try:
        target.unlink()
    except OSError as exc:
        send_json(handler, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)})
        return

    send_json(handler, HTTPStatus.OK, {"ok": True, "file": target.name})


def dispatch_saves_route(method: str, parsed_path: str, handler, saves_dir: Path) -> bool:
    """Handle `/api/saves` endpoints; return True if matched, False otherwise."""
    if method == "GET":
        if parsed_path == "/api/saves":
            handle_list_saves(handler, saves_dir)
            return True
        if parsed_path.startswith("/api/saves/"):
            handle_read_save(handler, parsed_path[len("/api/saves/"):], saves_dir)
            return True
        return False

    if method == "POST" and parsed_path == "/api/saves":
        handle_write_save(handler, saves_dir)
        return True

    if method == "DELETE" and parsed_path.startswith("/api/saves/"):
        handle_delete_save(handler, parsed_path[len("/api/saves/"):], saves_dir)
        return True

    return False
