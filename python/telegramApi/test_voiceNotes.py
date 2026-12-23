from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from telegramApi import chats as tg
from telegramApi import watch


def note(message_id: int = 7, out: bool = False, voice: bool = True) -> dict:
    attributes = [{"_": "documentAttributeAudio", "voice": voice, "duration": 4}]
    document = {"_": "document", "id": 1, "access_hash": 2, "file_reference": b"r", "dc_id": 3, "size": 10, "mime_type": "audio/ogg", "attributes": attributes}
    return {"_": "message", "id": message_id, "peer_id": {"_": "peerUser", "user_id": 5}, "date": 1_790_000_000, "out": out, "message": "", "media": {"_": "messageMediaDocument", "document": document}}


class FakeClient:
    def __init__(self, answer: bytes | Exception) -> None:
        self.answer = answer
        self.asked: list = []

    def download(self, location, dc):
        self.asked.append((location, dc))
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


def test_a_live_voice_note_carries_its_marker_and_its_saved_file(tmp_path):
    client = FakeClient(b"sound")
    keeper = tg.VoiceKeeper(client, {"stateRoot": str(tmp_path), "account": "a"})
    for out in (False, True):
        event = watch.with_voice(watch.message_event(note(7 + out, out), watch.Names()), keeper)
        assert event["text"] == f"(audio: voice_{7 + out}.ogg)"
        saved = Path(event["attachments"][0]["path"])
        assert saved.read_bytes() == b"sound"
        assert saved.relative_to(tmp_path).parts == ("a", "media", "user_5", f"{7 + out}_voice_{7 + out}.ogg")
        assert watch.VOICE not in event
    assert len(client.asked) == 2


def test_a_file_already_kept_is_not_fetched_again_and_music_is_no_voice_note(tmp_path):
    client = FakeClient(b"sound")
    keeper = tg.VoiceKeeper(client, {"stateRoot": str(tmp_path), "account": "a"})
    document = tg.voice_of(note())
    keeper.keep("user:5", 7, document)
    keeper.keep("user:5", 7, document)
    assert len(client.asked) == 1
    assert tg.voice_of(note(voice=False)) is None
    assert tg.text_of(note(voice=False)) == "[messageMediaDocument]"


def test_a_refused_download_is_named_and_a_flood_wait_stops_the_rest(tmp_path):
    client = FakeClient(RuntimeError("FLOOD_WAIT_30"))
    keeper = tg.VoiceKeeper(client, {"stateRoot": str(tmp_path), "account": "a"})
    document = tg.voice_of(note())
    assert "FLOOD_WAIT_30" in keeper.keep("user:5", 7, document)["error"]
    assert "FLOOD_WAIT_30" in keeper.keep("user:5", 8, document)["error"]
    assert len(client.asked) == 1
