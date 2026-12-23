from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from twitterApi import inboxSync


def test_a_live_voice_note_keeps_its_media_so_its_file_can_be_found(monkeypatch):
    state = {"xchat": {}, "legacy": {}, "maxSequenceId": "0"}
    monkeypatch.setattr(inboxSync, "read_state", lambda path: state)
    monkeypatch.setattr(inboxSync, "write_state", lambda path, kept: None)
    media = [{"filename": "n.m4a", "type": "Audio", "media_hash_key": "k"}]
    event = {"conversation_id": "1:2", "event_id": "5", "sender_id": "2", "time_ms": 9, "text": "", "media": media, "key_version": "3"}
    assert inboxSync.push_message(None, "1", event, None)
    assert state["xchat"]["1:2"]["messages"][0]["media"] == media
