import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SERVER_DIR = Path(__file__).resolve().parents[1] / "serve"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import runtime_paths  # noqa: E402


class RuntimePathsTests(unittest.TestCase):
    def test_get_data_dir_respects_env_override_and_migrates_legacy_saves(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            legacy_saves = root / "legacy_repo" / "saves"
            legacy_saves.mkdir(parents=True)
            (legacy_saves / "one.json").write_text('{"name":"One"}', encoding="utf-8")
            (legacy_saves / "existing.json").write_text('{"name":"Old"}', encoding="utf-8")

            app_data = root / "app_data"
            target_saves = app_data / "saves"
            target_saves.mkdir(parents=True)
            (target_saves / "existing.json").write_text('{"name":"KeepNew"}', encoding="utf-8")

            with mock.patch.dict(os.environ, {"TICKET_STUDIO_DATA_DIR": str(app_data)}):
                self.assertEqual(runtime_paths.get_data_dir(), app_data.resolve())
                self.assertEqual(runtime_paths.get_saves_dir(), target_saves.resolve())
                copied = runtime_paths.migrate_legacy_saves(legacy_saves.parent, target_saves)

            self.assertEqual(copied, 1)
            self.assertEqual((target_saves / "one.json").read_text(encoding="utf-8"), '{"name":"One"}')
            self.assertEqual((target_saves / "existing.json").read_text(encoding="utf-8"), '{"name":"KeepNew"}')

    def test_ensure_ytdlp_on_sys_path_prepends_only_when_valid(self):
        with tempfile.TemporaryDirectory() as tmp:
            plugin_dir = Path(tmp) / "yt_dlp_override"
            self.assertIsNone(runtime_paths.ensure_ytdlp_on_sys_path(plugin_dir))

            (plugin_dir / "yt_dlp").mkdir(parents=True)
            (plugin_dir / "yt_dlp" / "__init__.py").write_text("", encoding="utf-8")
            try:
                added = runtime_paths.ensure_ytdlp_on_sys_path(plugin_dir)
                self.assertEqual(added, plugin_dir.resolve())
                self.assertEqual(sys.path[0], str(plugin_dir.resolve()))
            finally:
                if str(plugin_dir.resolve()) in sys.path:
                    sys.path.remove(str(plugin_dir.resolve()))

    def test_pick_desktop_port_returns_bindable_port(self):
        port = runtime_paths.pick_desktop_port(preferred=48250, span=4)
        self.assertGreaterEqual(port, 48250)


if __name__ == "__main__":
    unittest.main()
