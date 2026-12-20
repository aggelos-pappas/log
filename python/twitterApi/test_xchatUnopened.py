from __future__ import annotations

import ast
import asyncio
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from twitterApi import engine as e
from twitterApi import inboxSync

ME = "200"
THEM = "100"
CID = f"{THEM}:{ME}"


class Client:
    def __init__(self, page_messages):
        self.page_messages = page_messages
        self.reopened = []

    async def unlock_xchat(self, pin):
        return None

    async def get_xchat_conversation(self, conversation_id, older_pages=0, reopen=None):
        self.reopened.append(list(reopen or []))
        return {"messages": self.page_messages, "has_more": False, "older_pages": []}

    async def get_user_by_id(self, user_id):
        return type("User", (), {"screen_name": "them", "id": user_id})()

    async def get_user_by_screen_name(self, handle):
        return type("User", (), {"screen_name": handle, "id": THEM})()


def page(now_ms):
    return [
        {"event_id": "1", "conversation_id": CID, "sender_id": ME, "time_ms": now_ms - 3000, "type": "Message", "kind": "Text", "text": "hello"},
        {"event_id": "2", "conversation_id": CID, "sender_id": THEM, "time_ms": now_ms - 2000, "type": "Message", "text": None, "error": "Crypto error: no matching key found", "original_b64": "AAAA"},
    ]


def pin_spec(tmp_path):
    pin = tmp_path / "pin"
    pin.write_text("1234", encoding="utf-8")
    return {"pinPath": str(pin)}


def test_a_conversation_read_shows_a_message_that_did_not_open(tmp_path):
    now_ms = int(time.time() * 1000)
    answer = asyncio.run(e.xchat_conversation(Client(page(now_ms)), {}, pin_spec(tmp_path), CID, 20))
    assert answer["ok"]
    assert [m["id"] for m in answer["messages"]] == ["1", "2"]
    unopened = answer["messages"][1]
    assert unopened["unopened"] is True
    assert unopened["senderId"] == THEM
    assert unopened["text"].startswith("(could not open")
    assert "no matching key" in unopened["error"]
    assert answer["unopened"] == 1


def test_a_read_with_a_person_carries_their_unopened_messages(tmp_path, monkeypatch):
    now_ms = int(time.time() * 1000)

    async def no_legacy(*args, **kwargs):
        raise RuntimeError("no legacy thread")

    monkeypatch.setattr(e, "conversation", no_legacy)
    monkeypatch.setattr(e, "own_user_id", lambda cookies: ME)
    answer = asyncio.run(e.with_person(Client(page(now_ms)), {}, pin_spec(tmp_path), "them", 20))
    assert answer["ok"]
    assert answer["unopened"] == 1
    assert [m.get("unopened", False) for m in answer["messages"]] == [False, True]
    assert answer["messages"][1]["from"] == "them"


def stored_state(now_ms):
    state = inboxSync.empty_state()
    state["xchat"][CID] = {"participants": [THEM], "handles": {THEM: "them"}, "lastMs": None, "lastSender": None, "messages": []}
    return state


def test_an_unopened_event_is_kept_in_the_store_with_what_reopens_it(monkeypatch):
    now_ms = int(time.time() * 1000)
    state = stored_state(now_ms)
    monkeypatch.setattr(inboxSync, "read_state", lambda path: state)
    monkeypatch.setattr(inboxSync, "write_state", lambda path, s: None)
    event = page(now_ms)[1]
    assert inboxSync.push_message(Path("x/inboxSync.json"), ME, event, None)
    kept = state["xchat"][CID]["messages"][0]
    assert kept["original_b64"] == "AAAA"
    assert kept["text"] is None and kept["error"]
    opened = {**event, "text": "opened at last", "original_b64": "AAAA"}
    inboxSync.push_message(Path("x/inboxSync.json"), ME, opened, None)
    kept = state["xchat"][CID]["messages"][0]
    assert kept["text"] == "opened at last"
    assert "original_b64" not in kept


def test_a_restarted_watcher_takes_the_stored_unopened_events_back(monkeypatch):
    now_ms = int(time.time() * 1000)
    state = stored_state(now_ms)
    old = {**page(now_ms)[1], "event_id": "3", "time_ms": now_ms - (e.UNOPENED_DAYS + 1) * 86400 * 1000}
    marker = {"event_id": "4", "conversation_id": CID, "sender_id": THEM, "time_ms": now_ms, "type": "Message", "kind": "MarkRead", "text": None, "original_b64": "BBBB"}
    state["xchat"][CID]["messages"] = [page(now_ms)[0], page(now_ms)[1], old, marker]
    monkeypatch.setattr(inboxSync, "read_state", lambda path: state)
    held = e.held_unopened({"account": "a"}, ME)
    assert list(held) == ["2"]
    assert held["2"]["event"]["original_b64"] == "AAAA"
    assert held["2"]["tries"] == 0
    assert held["2"]["due"] <= time.time() + e.XCHAT_REOPEN_AFTER[0]


def test_the_watcher_retries_stored_events_after_a_restart(monkeypatch):
    now_ms = int(time.time() * 1000)
    state = stored_state(now_ms)
    state["xchat"][CID]["messages"] = [page(now_ms)[1]]
    monkeypatch.setattr(inboxSync, "read_state", lambda path: state)
    monkeypatch.setattr(inboxSync, "write_state", lambda path, s: None)
    monkeypatch.setattr(e, "XCHAT_REOPEN_AFTER", (0,) + e.XCHAT_REOPEN_AFTER[1:])
    monkeypatch.setattr(e, "XCHAT_REOPEN_TICK", 0.01)
    lines: list[dict] = []
    monkeypatch.setattr(e, "live_line", lines.append)
    monkeypatch.setattr(e, "own_user_id", lambda cookies: ME)

    class Watching(Client):
        async def _xchat_open(self, encoded):
            assert encoded == "AAAA"
            return {**page(now_ms)[1], "text": "finally open"}

        async def watch_xchat(self, seconds=None):
            await asyncio.sleep(0.2)
            if False:
                yield {}

    async def no_keys(client, spec):
        return None

    monkeypatch.setattr(e, "xchat_read_keys", no_keys)
    answer = asyncio.run(e.xchat_stream(Watching([]), {}, {"account": "a", "pinPath": "unused"}))
    assert answer["unlocked"]
    states = [(l.get("state"), l.get("eventId")) for l in lines if l.get("type") == "unopened"]
    assert ("waitingForKey", "2") in states and ("opened", "2") in states
    assert any(l.get("type") == "message" and l.get("text") == "finally open" for l in lines)
    assert state["xchat"][CID]["messages"][0]["text"] == "finally open"


def test_every_module_the_engine_calls_into_is_imported_at_module_level():
    tree = ast.parse((Path(__file__).resolve().parent / "engine.py").read_text(encoding="utf-8"))
    top = {alias.asname or alias.name.split(".")[0] for node in tree.body if isinstance(node, (ast.Import, ast.ImportFrom)) for alias in node.names}
    modules = {"asyncio", "json", "os", "random", "re", "sys", "time"}
    used = {node.value.id for node in ast.walk(tree) if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id in modules}
    assert used <= top, f"used without a module-level import: {sorted(used - top)}"
