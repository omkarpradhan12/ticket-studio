"""Prepare clean static mobile web bundle (`mobile-dist/`) for Capacitor Android."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "mobile-dist"


def build_mobile_web_dir() -> Path:
    """Populate `mobile-dist/` with companion HTML/CSS/JS where `index.html` is `companion.html`."""
    bundle_script = ROOT / "scripts" / "build-companion-bundle.mjs"
    if bundle_script.is_file() and (ROOT / "node_modules" / "esbuild").exists():
        node_bin = shutil.which("node")
        if node_bin:
            subprocess.run([node_bin, str(bundle_script)], cwd=str(ROOT), check=True)

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Boot Android APK straight into the Mobile Trading Card Companion UI
    companion_html = (ROOT / "companion.html").read_text(encoding="utf-8")
    (OUT_DIR / "index.html").write_text(companion_html, encoding="utf-8")
    (OUT_DIR / "companion.html").write_text(companion_html, encoding="utf-8")

    for filename in ("companion.webmanifest", "favicon.svg"):
        src = ROOT / filename
        if src.is_file():
            shutil.copy2(src, OUT_DIR / filename)

    shutil.copytree(ROOT / "css", OUT_DIR / "css")
    shutil.copytree(ROOT / "js", OUT_DIR / "js")
    print(f"Prepared Capacitor web directory cleanly at {OUT_DIR}")
    return OUT_DIR


if __name__ == "__main__":
    build_mobile_web_dir()
