from __future__ import annotations

import hashlib
import time
from collections.abc import Callable
from pathlib import Path

CODE_SETTLE_SECONDS = 600.0


def is_test(path: Path) -> bool:
    return path.name.startswith("test_") or path.name.endswith("_test.py")


class CodeWatch:
    def __init__(self, roots: tuple[Path, ...], clock: Callable[[], float] = time.monotonic) -> None:
        self.roots = roots
        self.clock = clock
        self.signature = ""
        self.last = ""
        self.since = clock()
        self.running = self.content()
        self.renew = False

    def files(self) -> list[Path]:
        return sorted(p for root in self.roots if root.exists() for p in root.rglob("*.py") if not is_test(p))

    def content(self) -> str:
        try:
            files = self.files()
            facts = [(str(p), p.stat()) for p in files]
            signature = "\n".join(f"{name}|{of.st_size}|{of.st_mtime_ns}" for name, of in facts)
            if signature != self.signature:
                total = hashlib.sha256()
                for path in files:
                    total.update(str(path).encode("utf-8") + b"\0" + path.read_bytes())
                self.last, self.signature = total.hexdigest(), signature
                self.since = self.clock()
        except OSError:
            pass
        return self.last

    def changed(self) -> bool:
        return self.content() != self.running

    def settled(self) -> bool:
        return self.changed() and self.clock() - self.since >= CODE_SETTLE_SECONDS

    def watch_starts(self) -> None:
        self.renew = self.changed()

    def must_close(self, watching: bool) -> bool:
        return self.changed() and (not watching or self.renew or self.settled())
