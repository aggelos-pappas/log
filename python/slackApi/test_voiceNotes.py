from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from slackApi import engine


def test_a_live_voice_note_is_saved_for_both_sides_and_own_pictures_are_not(tmp_path, monkeypatch):
    fetched = []

    async def fetch(url, method):
        fetched.append(url)
        return SimpleNamespace(is_success=True, status_code=200, headers={}, content=b"sound")

    core = SimpleNamespace(http=SimpleNamespace(fetch_authenticated=fetch))
    said = []
    monkeypatch.setattr(engine, "live", said.append)
    spec = {"stateRoot": str(tmp_path), "account": "a"}
    files = [{"name": "note.m4a", "type": "audio/mp4", "url": "https://files.example/n"}, {"name": "p.png", "type": "image/png", "url": "https://files.example/p"}]
    asyncio.run(engine.name_then_live(core, {"U2": "Abby"}, "U1", {"ts": "1.2", "fromMe": True}, spec, "D1", files))
    asyncio.run(engine.name_then_live(core, {"U2": "Abby"}, "U2", {"ts": "1.3", "fromMe": False}, spec, "D1", files))
    mine, theirs = said
    assert mine["from"] == "me" and theirs["from"] == "Abby"
    assert Path(mine["attachments"][0]["path"]).read_bytes() == b"sound"
    assert "path" not in mine["attachments"][1] and "path" in theirs["attachments"][1]
    assert fetched == ["https://files.example/n", "https://files.example/n", "https://files.example/p"]
