"""PyInstaller build script for Ticket Card Studio desktop edition."""

from __future__ import annotations

import shutil
import struct
import subprocess
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BUILD_DIR = ROOT / "build"
DIST_DIR = ROOT / "dist"
ICON_PATH = BUILD_DIR / "ticket-studio.ico"

DATA_GLOBS = [
    ("*.html", "."),
    ("favicon.svg", "."),
    ("VERSION", "."),
    ("css", "css"),
    ("js", "js"),
    ("serve", "serve"),
]


def _make_png_rgba(size: int) -> bytes:
    """Render a crisp Ticket Card Studio ember badge PNG purely via stdlib `zlib`."""
    pixels = bytearray(size * size * 4)
    radius = size * 0.20
    margin = size * 0.08
    half = size / 2.0

    for y in range(size):
        for x in range(size):
            idx = (y * size + x) * 4
            dx = max(abs(x + 0.5 - half) - (half - margin - radius), 0.0)
            dy = max(abs(y + 0.5 - half) - (half - margin - radius), 0.0)
            dist = (dx * dx + dy * dy) ** 0.5 - radius
            if dist > 0.7:
                continue
            alpha = 255 if dist < -0.5 else max(0, min(255, int((0.7 - dist) / 1.2 * 255)))
            t = (x + y) / max(1, 2 * size)
            r = int(255 * (1.0 - t) + 217 * t)
            g = int(98 * (1.0 - t) + 50 * t)
            b = int(58 * (1.0 - t) + 42 * t)

            # White minimalist vinyl circle emblem in the center
            cdx = x + 0.5 - half
            cdy = y + 0.5 - half
            cd = (cdx * cdx + cdy * cdy) ** 0.5
            if abs(cd - size * 0.24) < max(1.3, size * 0.032) or cd < max(1.6, size * 0.065):
                r, g, b = 250, 245, 240

            pixels[idx : idx + 4] = bytes((r, g, b, alpha))

    raw_rows = b"".join(b"\x00" + bytes(pixels[y * size * 4 : (y + 1) * size * 4]) for y in range(size))

    def chunk(tag: bytes, payload: bytes) -> bytes:
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw_rows, 9)) + chunk(b"IEND", b"")


def write_studio_ico(path: Path) -> Path:
    """Generate a multi-resolution PNG-backed `.ico` file for Windows shortcuts & executables."""
    path.parent.mkdir(parents=True, exist_ok=True)
    sizes = [16, 32, 48, 256]
    images = [_make_png_rgba(sz) for sz in sizes]
    header = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    entries = bytearray()
    for sz, png in zip(sizes, images):
        w_byte = 0 if sz >= 256 else sz
        entries.extend(struct.pack("<BBBBHHII", w_byte, w_byte, 0, 0, 1, 32, len(png), offset))
        offset += len(png)
    path.write_bytes(header + bytes(entries) + b"".join(images))
    return path


def build_executable() -> Path:
    """Run PyInstaller (`--onedir --noconsole`) to produce `dist/TicketCardStudio/TicketCardStudio.exe`."""
    write_studio_ico(ICON_PATH)
    for target in (DIST_DIR / "TicketCardStudio", BUILD_DIR / "TicketCardStudio"):
        if target.exists():
            shutil.rmtree(target)

    sep = ";" if sys.platform.startswith("win") else ":"
    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onedir",
        "--noconsole",
        "--name",
        "TicketCardStudio",
        "--paths",
        str(ROOT / "serve"),
        "--icon",
        str(ICON_PATH),
        "--add-data",
        f"{ICON_PATH}{sep}.",
        "--collect-submodules",
        "yt_dlp",
        "--hidden-import",
        "serve",
        "--hidden-import",
        "runtime_paths",
        "--hidden-import",
        "update_routes",
        "--hidden-import",
        "saves_routes",
        "--hidden-import",
        "image_cache_routes",
        "--hidden-import",
        "yt_audio_routes",
        "--hidden-import",
        "yt_search_routes",
        "--hidden-import",
        "webview",
        "--hidden-import",
        "webview.platforms.winforms",
        "--hidden-import",
        "clr_loader",
        "--hidden-import",
        "pythonnet",
    ]
    for pattern, dest in DATA_GLOBS:
        if "*" in pattern:
            for item in sorted(ROOT.glob(pattern)):
                cmd.extend(["--add-data", f"{item}{sep}{dest}"])
        else:
            item = ROOT / pattern
            if item.exists():
                cmd.extend(["--add-data", f"{item}{sep}{dest}"])

    cmd.append(str(ROOT / "desktop_app.py"))
    print("Running:", " ".join(cmd))
    subprocess.run(cmd, cwd=str(ROOT), check=True)
    exe_path = DIST_DIR / "TicketCardStudio" / "TicketCardStudio.exe"
    if not exe_path.is_file():
        raise FileNotFoundError(f"Expected built binary at {exe_path}")
    print("Built executable:", exe_path)
    return exe_path


if __name__ == "__main__":
    build_executable()
