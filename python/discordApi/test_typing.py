from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from discordApi import engine


class FakeClient:
    def __init__(self, typing_answers):
        self.typing_answers = list(typing_answers)
        self.calls = []

    def send_typing(self, channel):
        self.calls.append(("typing", channel))
        return self.typing_answers.pop(0) if self.typing_answers else True

    def send_message(self, channel, content, reply_id=None, reply_channel_id=None, attachments=None):
        self.calls.append(("message", channel, content))
        return {"channel_id": channel, "id": "9", "timestamp": "t", "content": content}


def opened(client):
    return lambda token: (client, None)


def no_files(client, target, paths):
    return [], None


def test_a_message_says_typing_first_and_keeps_saying_it_while_the_text_is_typed(monkeypatch):
    client = FakeClient([])
    slept = []
    monkeypatch.setattr(engine, "open_client", opened(client))
    monkeypatch.setattr(engine, "attached_media", lambda c, t, text: ([], None))
    monkeypatch.setattr(engine, "attached_files", no_files)
    monkeypatch.setattr(engine, "typing_seconds", lambda text: 19.0)
    out = engine.send_of("token", "123", "a message long enough to type for a while", sleep=slept.append)
    assert out["ok"] and out["event"] == "sent"
    assert [c[0] for c in client.calls] == ["typing", "typing", "typing", "message"]
    assert slept == [8.0, 8.0, 3.0]


def test_a_refused_or_unanswered_typing_signal_sends_nothing(monkeypatch):
    for answer, code in ((False, "sendFailed"), (None, "platformError")):
        client = FakeClient([answer])
        monkeypatch.setattr(engine, "open_client", opened(client))
        monkeypatch.setattr(engine, "attached_media", lambda c, t, text: ([], None))
        monkeypatch.setattr(engine, "attached_files", no_files)
        out = engine.send_of("token", "123", "hey", sleep=lambda s: None)
        assert not out["ok"] and out["code"] == code
        assert all(c[0] != "message" for c in client.calls)


def test_a_media_only_message_goes_without_typing(monkeypatch):
    client = FakeClient([])
    monkeypatch.setattr(engine, "open_client", opened(client))
    monkeypatch.setattr(engine, "attached_media", lambda c, t, text: ([{"id": "0"}], None))
    monkeypatch.setattr(engine, "attached_files", no_files)
    out = engine.send_of("token", "123", "https://example.com/clip.mp4", sleep=lambda s: None)
    assert out["ok"] and [c[0] for c in client.calls] == ["message"]


def test_typing_time_grows_with_the_text_and_stays_capped():
    assert 1.5 <= engine.typing_seconds("hi") <= 3.4
    assert 12.0 <= engine.typing_seconds("x" * 2000) <= 20.0


def test_a_message_they_write_while_it_is_being_typed_stops_it_before_it_posts(monkeypatch, tmp_path):
    log = tmp_path / "watch.log"
    log.write_text("2026-01-01T00:00:00+00:00 chat 123 · someone · 1: old\n", encoding="utf-8")
    offset = log.stat().st_size
    client = FakeClient([])
    monkeypatch.setattr(engine, "open_client", opened(client))
    monkeypatch.setattr(engine, "attached_media", lambda c, t, text: ([], None))
    monkeypatch.setattr(engine, "attached_files", no_files)
    monkeypatch.setattr(engine, "typing_seconds", lambda text: 19.0)

    def slept(seconds):
        if len(client.calls) == 2:
            with open(log, "a", encoding="utf-8") as f:
                f.write("2026-01-01T00:00:09+00:00 chat 999 · other · 2: another chat\n")
                f.write("2026-01-01T00:00:10+00:00 chat 123 · someone · 3: oops wrong one\n")

    out = engine.send_of("token", "123", "a message long enough to type for a while", sleep=slept, heard=engine.heard_in(str(log), offset, "123"))
    assert not out["ok"] and out["code"] == "chatMovedOn"
    assert "oops wrong one" in out["detail"]
    assert all(c[0] != "message" for c in client.calls)
