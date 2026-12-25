from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(ROOT.parent / "vendor" / "instagrapi")):
    if p not in sys.path:
        sys.path.insert(0, p)

from instagramApi import engine


def wrapper(user: str) -> dict:
    item = {"item_id": "9", "user_id": user, "item_type": "voice_media", "timestamp": 1_790_000_000_000_000, "voice_media": {"media": {"audio": {"audio_src": "https://cdn.example/v.m4a"}}}}
    return {"op": "add", "path": "/direct_v2/threads/1/items/9", "thread_id": "1", "message": item}


def test_received_and_sent_voice_notes_keep_their_file(tmp_path, monkeypatch):
    monkeypatch.setitem(engine.REALTIME, "stateRoot", str(tmp_path))
    monkeypatch.setitem(engine.REALTIME, "account", "a")
    fetched = []
    client = SimpleNamespace(private=SimpleNamespace(get=lambda url, timeout: fetched.append(url) or SimpleNamespace(status_code=200, content=b"sound")))
    for user in ("me1", "other"):
        event = engine.message_event(wrapper(user), "me1", {}, {})
        assert event["text"] == "(audio: voice_9.m4a)"
        saved = engine.saved_media(client, "1", event["media"])
        assert Path(saved["path"]).read_bytes() == b"sound"
        assert Path(saved["path"]).relative_to(tmp_path).parts == ("a", "media", "1", "voice_9.m4a")
    assert fetched == ["https://cdn.example/v.m4a"]
