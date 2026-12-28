from __future__ import annotations

import sys
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(ROOT.parent / "vendor" / "instagrapi")):
    if p not in sys.path:
        sys.path.insert(0, p)

from instagramApi import engine


def watched(monkeypatch, script: list, refuse_connect: Exception | None = None) -> tuple[dict, list, list]:
    monkeypatch.setattr(engine, "RECONNECT_SECONDS", (0, 0))
    monkeypatch.setattr(engine, "REALTIME", {})
    connects: list[int] = []
    events: list[dict] = []

    def connect():
        connects.append(1)
        if refuse_connect and len(connects) > 1:
            raise refuse_connect
        return SimpleNamespace(direct_subscribe=lambda amount: None)

    def read():
        step = script.pop(0) if script else engine.STOPPING.set()
        if isinstance(step, Exception):
            raise step
        time.sleep(0.01)

    client = SimpleNamespace(direct_threads=lambda **_: [], realtime_on=lambda *_: None, realtime_connect=connect, realtime_disconnect=lambda: None, realtime_read_once=read, realtime_ping=lambda: None)
    monkeypatch.setattr(engine, "signed_in", lambda cookies: (client, {"ok": True, "userId": "1"}))
    monkeypatch.setattr(engine, "emit", lambda target, event: events.append(event))
    monkeypatch.setattr(engine.Realtime, "start", started_late(engine.Realtime.start))
    try:
        return engine.watch_sync({}, 0), events, connects
    finally:
        engine.STOPPING.set()
        held = engine.REALTIME.get("held")
        if held and held.thread:
            held.thread.join(5)
        engine.STOPPING.clear()


def started_late(start):
    def later(self):
        listen = self.listen
        self.listen = lambda: (time.sleep(0.05), listen())
        start(self)

    return later


CLOSED = "Socket closed while reading MQTT packet"


def states(events: list) -> list:
    return [e["state"] for e in events if e["type"] == "socket"]


def test_a_dropped_connection_opens_again_and_the_watch_goes_on(monkeypatch):
    out, events, connects = watched(monkeypatch, [None, ConnectionError(CLOSED), None])
    assert out["ok"] is True
    assert states(events) == ["reconnecting", "open"]
    assert len(connects) == 2


def test_the_third_drop_in_a_row_ends_the_watch_without_pausing_the_account(monkeypatch):
    out, events, connects = watched(monkeypatch, [ConnectionError(CLOSED)] * 3)
    assert out["code"] == "realtimeDropped" and "event" not in out
    assert len(connects) == 3


def test_a_refusal_while_reconnecting_ends_at_once_and_pauses_the_account(monkeypatch):
    from instagrapi.exceptions import PleaseWaitFewMinutes

    out, _, connects = watched(monkeypatch, [ConnectionError(CLOSED)], PleaseWaitFewMinutes("wait"))
    assert out["code"] == "rateLimited" and out["event"] == "throttled"
    assert len(connects) == 2
    out, _, connects = watched(monkeypatch, [ConnectionError(CLOSED)], ConnectionError(f"{engine.CONNECT_REFUSED}: 5"))
    assert out["code"] == "realtimeRefused" and out["event"] == "dropped"
    assert len(connects) == 2
