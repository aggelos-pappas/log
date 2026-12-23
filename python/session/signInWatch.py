from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from browser.viewerState import sign_in_url

HOLD_SECONDS = 3.0
LOOK_SECONDS = 1.0
UNSEEN_SECONDS = 180.0
UNTOUCHED_SECONDS = 600.0


def held_marks(state: dict[str, Any], marks: dict[str, Any]) -> list[str] | None:
    cookies = {str(c.get("name")): str(c.get("value") or "") for c in state.get("cookies") or [] if isinstance(c, dict)}
    found = [cookies.get(name, "") for name in marks.get("cookies") or []]
    storage = marks.get("storage")
    if storage:
        origin = next((o for o in state.get("origins") or [] if isinstance(o, dict) and o.get("origin") == storage["origin"]), {})
        kept = {str(i.get("name")): str(i.get("value") or "") for i in origin.get("localStorage") or [] if isinstance(i, dict)}
        needle = str(storage.get("contains") or "")
        found += [kept.get(key, "") if needle in kept.get(key, "") else "" for key in storage["keys"]]
    if not found or not all(found):
        return None
    return found


def opening_state(path: str | None) -> dict[str, Any]:
    try:
        state = json.loads(Path(str(path)).read_text(encoding="utf8"))
    except (OSError, ValueError):
        return {}
    return state if isinstance(state, dict) else {}



def left_open(now: float, seenAt: float, touchedAt: float) -> str | None:
    if seenAt <= 0:
        return None
    if now - seenAt >= UNSEEN_SECONDS:
        return "Nobody is looking at the sign-in page any more: closing it."
    if now - touchedAt >= UNTOUCHED_SECONDS:
        return "The sign-in page was left untouched for 10 minutes: closing it."
    return None


class SignInWatch:
    def __init__(self, marks: dict[str, Any], hosts: list[str], opening: dict[str, Any]) -> None:
        self.marks = marks
        self.hosts = tuple(h.lower() for h in hosts)
        self.first = held_marks(opening, marks)
        self.since: float | None = None

    @property
    def signedIn(self) -> bool:
        return self.since is not None

    def could_be_in(self, url: str, asks: bool) -> bool:
        host = (urlparse(url).hostname or "").lower()
        return not asks and not sign_in_url(url) and any(host == h or host.endswith(f".{h}") for h in self.hosts)

    def look(self, url: str, asks: bool, state: dict[str, Any], now: float) -> bool:
        held = held_marks(state, self.marks) if self.could_be_in(url, asks) else None
        if held is None or (self.first is not None and held[0] == self.first[0]):
            self.since = None
            return False
        if self.since is None:
            self.since = now
        return now - self.since >= HOLD_SECONDS
