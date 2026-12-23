from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from platformKit.codeWatch import CODE_SETTLE_SECONDS, CodeWatch


class CodeWatchTest(unittest.TestCase):
    def setUp(self) -> None:
        self.held = tempfile.TemporaryDirectory()
        self.root = Path(self.held.name)
        self.now = 0.0
        (self.root / "engine.py").write_text("one")
        self.code = CodeWatch((self.root,), lambda: self.now)

    def tearDown(self) -> None:
        self.held.cleanup()

    def test_tests_and_a_save_with_no_change_close_nothing(self) -> None:
        (self.root / "test_engine.py").write_text("new")
        (self.root / "engine.py").write_text("one")
        self.now = CODE_SETTLE_SECONDS * 3
        self.assertFalse(self.code.must_close(True))
        self.assertFalse(self.code.must_close(False))

    def test_an_idle_host_closes_at_once_and_a_live_watch_waits(self) -> None:
        (self.root / "engine.py").write_text("two!")
        self.assertTrue(self.code.must_close(False))
        self.assertFalse(self.code.must_close(True))
        self.now = CODE_SETTLE_SECONDS - 1
        (self.root / "engine.py").write_text("three")
        self.assertFalse(self.code.must_close(True))
        self.now += CODE_SETTLE_SECONDS - 1
        self.assertFalse(self.code.must_close(True))
        self.now += 1
        self.assertTrue(self.code.must_close(True))

    def test_an_edit_undone_closes_nothing(self) -> None:
        (self.root / "engine.py").write_text("two!")
        self.assertFalse(self.code.must_close(True))
        (self.root / "engine.py").write_text("one")
        self.now = CODE_SETTLE_SECONDS * 2
        self.assertFalse(self.code.must_close(True))

    def test_a_watch_that_starts_on_old_code_gets_the_new_code(self) -> None:
        self.code.watch_starts()
        self.assertFalse(self.code.must_close(True))
        (self.root / "engine.py").write_text("two!")
        self.assertFalse(self.code.must_close(True))
        self.code.watch_starts()
        self.assertTrue(self.code.must_close(True))


if __name__ == "__main__":
    unittest.main()
