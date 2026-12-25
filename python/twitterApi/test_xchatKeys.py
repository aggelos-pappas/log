from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import pytest

pytest.importorskip("chat_xdk")

from twitterApi.xchatTestWorld import ME, World
from twitterApi import engine, inboxSync

A, B = "7:100", "8:100"
COOKIES = {"twid": f"u%3D{ME}"}
rest = asyncio.sleep


@pytest.fixture
def world(monkeypatch: Any, tmp_path: Path) -> World:
    monkeypatch.setenv("LOG_TWITTER_STATE", str(tmp_path / "twitter"))
    monkeypatch.setenv("LOG_DB", str(tmp_path / "none.db"))
    (tmp_path / "pin").write_text("2580", encoding="utf-8")
    made = World(monkeypatch)
    made.spec = {"account": "demoAccount", "pinPath": str(tmp_path / "pin"), "live": False}
    made.lines = []
    monkeypatch.setattr(engine, "live_line", made.lines.append)

    async def named(client: Any, user_id: str, handles: dict[str, Any]) -> str:
        return f"user{user_id}"

    monkeypatch.setattr(engine, "handle_of", named)
    monkeypatch.setattr(asyncio, "sleep", lambda seconds, result=None: rest(min(seconds, 0.01)))
    monkeypatch.setattr(engine, "XCHAT_REOPEN_AFTER", (0.02, 0.02, 0.02))
    monkeypatch.setattr(engine, "XCHAT_UNLOCK_AFTER", (0.15, 0.15))
    for conversation in (A, B):
        made.rotate(conversation)
        made.say(conversation, f"first in {conversation}")
    return made


async def sync(world: World, client: Any) -> dict[str, Any]:
    return await engine.synced_inbox(client, COOKIES, world.spec, 50, True)


def stored(world: World) -> dict[str, Any]:
    return inboxSync.read_state(engine.sync_path(world.spec))


def texts(world: World, conversation: str) -> list[Any]:
    return [m.get("text") for m in stored(world)["xchat"][conversation]["messages"]]


def a_day_later(world: World) -> None:
    state = stored(world)
    for m in state["xchat"][A]["messages"]:
        m.pop("retriedAt", None)
    engine.sync_path(world.spec).write_text(json.dumps(state), encoding="utf-8")


def said(world: World) -> list[str]:
    return [line["text"] for line in world.lines if line["type"] == "message"]


def states(world: World) -> list[str]:
    return [line["state"] for line in world.lines if line["type"] == "unopened"]


async def watching(world: World, client: Any, script: Any) -> None:
    async def pushes(seconds: Any = None) -> Any:
        if getattr(client, "_xchat", None) is not None:
            await client._xchat_prime_keys()
        async for encoded in script():
            yield await client._xchat_open(encoded)

    client.watch_xchat = pushes
    await engine.xchat_stream(client, COOKIES, world.spec)


def test_a_catch_up_never_takes_the_live_watchers_keys(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)

        async def script() -> Any:
            yield world.say(A, "live before")[1]
            world.say(B, "in the gap")
            await sync(world, client)
            asked = len(world.asked)
            yield world.say(A, "live after")[1]
            world.spent = world.asked[asked:]

        await watching(world, client, script)

    asyncio.run(run())
    assert said(world) == ["live before", "live after"]
    assert states(world) == [] and world.spent == []
    assert world.unlocks == 1
    assert "in the gap" in texts(world, B)


def test_a_key_change_in_the_gap_opens_old_and_new_messages(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)
        world.say(A, "under the old key")
        world.rotate(A)
        world.say(A, "under the new key")
        await sync(world, client)

    asyncio.run(run())
    assert texts(world, A) == [f"first in {A}", "under the old key", "under the new key"]


def test_a_message_pushed_before_its_key_change_opens_when_the_key_is_pushed(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)

        async def script() -> Any:
            version = world.rotate(A)
            world.withheld.add(version)
            yield world.say(A, "early")[1]
            await rest(0.3)
            world.held_then = said(world)
            yield world.changes[A][-1][2]
            await rest(0.2)

        await watching(world, client, script)

    asyncio.run(run())
    assert world.held_then == [] and said(world) == ["early"]
    assert states(world)[0] == "waitingForKey" and states(world)[-1] == "opened"
    assert texts(world, A)[-1] == "early"


def test_a_key_that_comes_after_a_restart_still_opens_the_message(world: World) -> None:
    async def run() -> None:
        first = world.client()
        await sync(world, first)
        version = world.rotate(A)
        world.withheld.add(version)

        async def script() -> Any:
            yield world.say(A, "waited through a restart")[1]

        await watching(world, first, script)
        await sync(world, first)
        held = stored(world)["xchat"][A]["messages"][-1]
        assert held["text"] is None and held["original_b64"] and inboxSync.open_state(held) == "waitingForKey"
        world.withheld.clear()
        world.rotate(A)
        world.say(A, "newer")
        await sync(world, world.client())
        for m in stored(world)["xchat"][A]["messages"]:
            if m["text"] is None:
                assert m["tries"] == 1
        a_day_later(world)
        restarted = world.client()
        world.out = await sync(world, restarted)

    asyncio.run(run())
    assert texts(world, A) == [f"first in {A}", "waited through a restart", "newer"]


def test_a_catch_up_cut_off_before_it_saves_reads_the_same_messages_again(world: World, monkeypatch: Any) -> None:
    async def run() -> None:
        await sync(world, world.client())
        before = stored(world)["maxSequenceId"]
        world.say(A, "during the crash")
        real = inboxSync.write_state

        def crash(path: Any, state: Any) -> None:
            raise RuntimeError("the host stopped here")

        monkeypatch.setattr(inboxSync, "write_state", crash)
        with pytest.raises(RuntimeError):
            await sync(world, world.client())
        monkeypatch.setattr(inboxSync, "write_state", real)
        assert stored(world)["maxSequenceId"] == before
        await sync(world, world.client())
        await sync(world, world.client())

    asyncio.run(run())
    assert texts(world, A).count("during the crash") == 1


def test_the_same_message_pushed_twice_and_caught_up_is_kept_once(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)

        async def script() -> Any:
            event = world.say(A, "once")[1]
            yield event
            yield event
            await sync(world, client)

        await watching(world, client, script)

    asyncio.run(run())
    assert texts(world, A).count("once") == 1
    ids = {line["id"] for line in world.lines if line["type"] == "message"}
    assert len(ids) == 1


def test_a_failed_unlock_is_tried_again_and_its_messages_arrive_opened(world: World) -> None:
    async def run() -> None:
        await sync(world, world.client())
        client = world.client()
        world.locked = True

        async def script() -> Any:
            yield world.say(A, "sent while locked")[1]
            await rest(0.05)
            world.locked = False
            await rest(0.4)

        await watching(world, client, script)

    asyncio.run(run())
    assert said(world) == ["sent while locked"]
    assert states(world)[0] == "waitingForUnlock"
    assert not any("could not open" in text for text in said(world))
    assert any(line.get("state") == "unlocked" for line in world.lines)


def test_a_wrong_pin_is_never_tried_twice_and_names_what_the_owner_does(world: World) -> None:
    async def run() -> None:
        await sync(world, world.client())
        world.pin, world.unlocks = "9999", 0

        async def script() -> Any:
            yield world.say(A, "sealed")[1]
            await rest(0.3)

        await watching(world, world.client(), script)

    asyncio.run(run())
    assert world.unlocks == 1 and said(world) == []
    locked = next(line for line in world.lines if line.get("state") == "locked")
    assert locked["triesAgain"] is False and "log twitter chat pin" in locked["ownerNeeded"]
    assert "9999" not in json.dumps(world.lines) and "2580" not in json.dumps(world.lines)


def test_a_message_whose_key_is_never_shared_ends_with_a_reason_after_seven_tries(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)
        world.withheld.add(world.rotate(A))
        world.say(A, "never shared")
        for _ in range(12):
            await sync(world, client)
            a_day_later(world)
        held = stored(world)["xchat"][A]["messages"][-1]
        assert (held["openState"], held["why"], held["tries"]) == ("neverOpens", "keyNeverShared", 7)
        assert held["original_b64"]
        asked = len(world.asked)
        out = await sync(world, client)
        assert world.asked[asked:] == ["updates"]
        assert out["sync"]["unopenedStates"] == {"neverOpens": 1} and out["sync"]["neverOpensWhy"] == {"keyNeverShared": 1}
        client._keep_xchat_keys(client._xchat.decrypt_events([world.changes[A][-1][2]]))
        await sync(world, client)

    asyncio.run(run())
    assert texts(world, A)[-1] == "never shared"


def test_a_damaged_message_is_kept_and_says_so(world: World) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)
        world.say(A, "broken", damaged=True)
        world.say(A, "fine")
        await sync(world, client)

    asyncio.run(run())
    broken = next(m for m in stored(world)["xchat"][A]["messages"] if m["text"] is None)
    assert inboxSync.failure_of(broken["error"]) == "damaged" and broken["original_b64"]
    assert texts(world, A)[-1] == "fine"


def test_a_refusal_stops_every_retry(world: World, monkeypatch: Any) -> None:
    async def run() -> None:
        client = world.client()
        await sync(world, client)
        calls = []

        async def refused(ids: list[str]) -> Any:
            calls.append(ids)
            raise RuntimeError("status: 429, message: Rate limit exceeded")

        async def script() -> Any:
            world.withheld.add(world.rotate(A))
            world.get_xchat_conversation_data = refused
            yield world.say(A, "one")[1]
            await rest(0.3)

        await watching(world, client, script)
        assert len(calls) == 1

    asyncio.run(run())


def test_with_no_pin_the_encrypted_source_is_kept_for_when_one_is_saved(world: World) -> None:
    async def run() -> None:
        await sync(world, world.client())
        pin = world.spec.pop("pinPath")
        world.say(A, "before the pin")
        await sync(world, world.client())
        held = stored(world)["xchat"][A]["messages"][-1]
        assert held["original_b64"] and held["openState"] == "waitingForUnlock"
        world.spec["pinPath"] = pin
        await sync(world, world.client())

    asyncio.run(run())
    assert texts(world, A)[-1] == "before the pin"


def test_a_wrong_pin_check_never_passes_on_the_keys_already_held(world: World, tmp_path: Path) -> None:
    async def run() -> None:
        client = world.client()
        await client.unlock_xchat("2580")
        with pytest.raises(RuntimeError):
            await client.unlock_xchat("1111")
        await client.unlock_xchat("2580")
        assert world.unlocks == 2
        await client.unlock_xchat("2580", fresh=True)
        assert world.unlocks == 3

    asyncio.run(run())
