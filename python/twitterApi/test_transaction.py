from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "vendor" / "twikit"))

from twikit.errors import NotFound

from twitterApi import engine


class Governor:
    def __init__(self) -> None:
        self.reads = 0

    def before_request(self, is_mutation: bool, quiet: bool) -> None:
        self.reads += 1


def client(state: str) -> SimpleNamespace:
    return SimpleNamespace(client_transaction=SimpleNamespace(home_page_response=state))


def scripted(monkeypatch, answers):
    calls = []

    async def act(c, cookies, spec, governor=None):
        calls.append(c.client_transaction.home_page_response)
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(engine, "act", act)
    return calls


def keep(tmp_path, monkeypatch) -> Path:
    monkeypatch.setenv("LOG_TWITTER_STATE", str(tmp_path))
    path = engine.transaction_path("one")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"savedAt": 0, "state": {"key": "old"}}), encoding="utf-8")
    return path


def test_a_read_refused_on_a_restored_key_is_read_once_more_on_a_new_key(tmp_path, monkeypatch):
    saved = keep(tmp_path, monkeypatch)
    calls = scripted(monkeypatch, [NotFound("status: 404"), {"ok": True}])
    governor = Governor()
    out = asyncio.run(engine.act_rekeyed(client("restored"), {}, {"action": "ownActivity", "account": "one"}, governor))
    assert out == {"ok": True}
    assert calls == ["restored", None]
    assert not saved.exists()
    assert governor.reads == 1


def test_a_second_refusal_on_the_new_key_is_the_answer(tmp_path, monkeypatch):
    keep(tmp_path, monkeypatch)
    scripted(monkeypatch, [NotFound("status: 404"), NotFound("status: 404")])
    try:
        asyncio.run(engine.act_rekeyed(client("restored"), {}, {"action": "ownActivity", "account": "one"}, Governor()))
    except NotFound:
        return
    raise AssertionError("a second 404 was swallowed")


def test_a_write_is_never_sent_again(tmp_path, monkeypatch):
    saved = keep(tmp_path, monkeypatch)
    calls = scripted(monkeypatch, [NotFound("status: 404"), {"ok": True}])
    try:
        asyncio.run(engine.act_rekeyed(client("restored"), {}, {"action": "reply", "account": "one"}, Governor()))
    except NotFound:
        assert calls == ["restored"]
        assert saved.exists()
        return
    raise AssertionError("a write was sent twice")


def test_a_key_made_this_run_is_not_made_again(tmp_path, monkeypatch):
    keep(tmp_path, monkeypatch)
    calls = scripted(monkeypatch, [NotFound("status: 404"), {"ok": True}])
    try:
        asyncio.run(engine.act_rekeyed(client("<html>"), {}, {"action": "ownActivity", "account": "one"}, Governor()))
    except NotFound:
        assert calls == ["<html>"]
        return
    raise AssertionError("a fresh key was thrown away")


class Pages:
    def __init__(self, pages: dict[str, str]) -> None:
        self.pages = pages
        self.asked: list[str] = []

    async def request(self, method: str, url: str, headers=None):
        self.asked.append(url)
        return SimpleNamespace(text=self.pages.get(url, ""))


def test_the_key_byte_indices_are_found_in_the_x_web_build():
    from twikit.x_client_transaction.transaction import ClientTransaction

    base = "https://abs.twimg.com/x-web/x-web/"
    home = '<script>import("https://abs.twimg.com/x-web/x-web/entry-client-logged-out-abc12.js")</script>'
    session = Pages({
        base + "entry-client-logged-out-abc12.js": 'import(`./assets/startup-dynamic-def34.js`)',
        base + "assets/startup-dynamic-def34.js": 'a??=B(()=>import(`./other1.js`).then(e=>e.default()));b??=B(()=>import(`./sign2.js`).then(e=>e.default()))',
        base + "assets/other1.js": "nothing here",
        base + "assets/sign2.js": "x=(a[47], 16);y=(a[16], 16);z=(a[17], 16);w=(a[20], 16)",
    })
    found = asyncio.run(ClientTransaction().get_x_web_indices(home, session, {}))
    assert found == ["47", "16", "17", "20"]
    assert session.asked[-1] == base + "assets/sign2.js"


def test_a_page_without_the_x_web_build_gives_no_indices():
    from twikit.x_client_transaction.transaction import ClientTransaction

    assert asyncio.run(ClientTransaction().get_x_web_indices("<html></html>", Pages({}), {})) == []
