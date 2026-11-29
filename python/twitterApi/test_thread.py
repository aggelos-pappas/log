from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from twitterApi import thread
from twitterApi.notifications import rows_of

ME = "100"


def tweet(id: str, author: str, handle: str, text: str, parent: str | None = None, above: list | None = None):
    return SimpleNamespace(id=id, user=SimpleNamespace(id=author, screen_name=handle), full_text=text, created_at="Sat Nov 28 10:00:00 +0000 2026", _legacy={"in_reply_to_status_id_str": parent}, reply_to=above or [])


ROOT = tweet("1", "200", "grace_ships", "why build your own editor when you can contribute to one that exists")
OWN = tweet("2", ME, "someone", "@grace_ships okay valid but i have a question if you're working on it", "1")


def notification_page():
    return {
        "notifications": [],
        "tweets": [{
            "tweet": {"id": "3", "user_id": "200", "text": "@someone in that sense there is no guarantee", "created_at": "Sat Nov 28 11:00:00 +0000 2026", "in_reply_to_status_id": "2", "in_reply_to_user_id": ME, "quoted_status_id": None},
            "user": {"user_id": "200", "screen_name": "grace_ships"},
            "replied_to": {"id": "2", "user_id": ME, "text": OWN.full_text, "created_at": "Sat Nov 28 10:30:00 +0000 2026", "in_reply_to_status_id": "1", "in_reply_to_user_id": "200", "quoted_status_id": None},
            "quoted": None,
            "timestamp_ms": 1795000000000,
        }],
    }


def fetcher(answers: dict, asked: list):
    async def fetch(post_id: str):
        asked.append(post_id)
        return answers[post_id]

    return fetch


def test_a_reply_to_the_owners_reply_reads_the_post_he_answered_once_then_from_the_cache():
    rows = rows_of(notification_page(), ME, "someone")
    assert rows[0]["inReplyTo"] == "2" and rows[0]["postReplyTo"] == "1" and rows[0]["postKnown"] is True
    posts: dict = {}
    asked: list = []
    counted: list = []
    used = asyncio.run(thread.add_threads(rows, posts, fetcher({"1": ROOT}, asked), lambda: counted.append(1), ME, "someone"))
    assert used == 1 and asked == ["1"] and counted == [1]
    turns = rows[0]["thread"]["turns"]
    assert [t["id"] for t in turns] == ["1", "2"]
    assert turns[0]["handle"] == "grace_ships" and not turns[0]["fromOwner"]
    assert turns[1]["fromOwner"] and turns[1]["text"] == OWN.full_text
    assert turns[0]["url"] == "https://x.com/grace_ships/status/1"
    assert rows[0]["thread"]["complete"] is True
    again = rows_of(notification_page(), ME, "someone")
    assert asyncio.run(thread.add_threads(again, posts, fetcher({}, asked), lambda: counted.append(1), ME, "someone")) == 0
    assert asked == ["1"] and [t["id"] for t in again[0]["thread"]["turns"]] == ["1", "2"]


def test_a_refused_read_keeps_what_is_cached_and_says_the_context_is_incomplete():
    rows = rows_of(notification_page(), ME, "someone")
    GovernorBlockedError = type("GovernorBlockedError", (RuntimeError,), {})

    def refuse():
        raise GovernorBlockedError("500 reads today")

    asked: list = []
    asyncio.run(thread.add_threads(rows, {}, fetcher({"1": ROOT}, asked), refuse, ME, "someone"))
    got = rows[0]["thread"]
    assert asked == [] and got["complete"] is False and got["missing"] == "1"
    assert "governor refused" in got["note"]
    assert [t["id"] for t in got["turns"]] == ["2"]


def test_thread_reads_per_poll_are_capped():
    page = notification_page()
    page["tweets"] = [dict(page["tweets"][0], tweet=dict(page["tweets"][0]["tweet"], id=str(10 + n), in_reply_to_status_id=str(20 + n)), replied_to=dict(page["tweets"][0]["replied_to"], id=str(20 + n), in_reply_to_status_id=str(30 + n))) for n in range(5)]
    rows = rows_of(page, ME, "someone")
    answers = {str(30 + n): tweet(str(30 + n), "200", "grace_ships", f"root {n}") for n in range(5)}
    asked: list = []
    used = asyncio.run(thread.add_threads(rows, {}, fetcher(answers, asked), lambda: None, ME, "someone"))
    assert used == thread.READS_PER_POLL == len(asked)
    assert sum(1 for r in rows if not r["thread"]["complete"]) == 5 - thread.READS_PER_POLL


def test_a_long_thread_keeps_the_last_turns_and_says_there_are_earlier_ones():
    chain = [tweet(str(n), "200" if n % 2 else ME, "grace_ships" if n % 2 else "someone", f"turn {n}", str(n - 1) if n > 1 else None) for n in range(1, 8)]
    detail = chain[-1]
    detail.reply_to = chain[:-1]
    posts: dict = {}
    got = asyncio.run(thread.thread_for("7", posts, fetcher({"7": detail}, []), lambda: None, ME, [1]))
    assert [t["id"] for t in got["turns"]] == ["4", "5", "6", "7"]
    assert got["earlier"] is True and got["complete"] is True


def test_likes_and_follows_get_no_thread():
    assert thread.start_of({"kind": "like", "postId": "2"}) is None
    assert thread.start_of({"kind": "mention", "tweetId": "9"}) is None
    assert thread.start_of({"kind": "mention", "tweetId": "9", "inReplyTo": "8"}) == "8"
    assert thread.start_of({"kind": "quote", "postId": "2"}) == "2"


def test_the_live_poll_puts_the_thread_on_each_new_reply_counts_the_read_and_keeps_it(monkeypatch):
    from twitterApi import engine, notifications

    rows = {r["key"]: r for r in rows_of(notification_page(), ME, "someone")}
    for r in rows.values():
        r["at"] = engine.time.strftime("%Y-%m-%dT%H:%M:%SZ", engine.time.gmtime())
    stores = [{"version": 1, "rows": {"old": {"kind": "like"}}}, {"version": 1, "rows": {"old": {"kind": "like"}, **rows}}]
    written: list = []
    kept: dict = {}

    async def fake_notifications(client, cookies, spec, governor):
        return {"ok": True}

    monkeypatch.setattr(engine, "notifications", fake_notifications)
    monkeypatch.setattr(engine, "own_user_id", lambda cookies: ME)
    monkeypatch.setattr(notifications, "read_store", lambda path: stores.pop(0) if len(stores) > 1 else stores[0])
    monkeypatch.setattr(notifications, "write_store", lambda path, store: written.append(store))
    monkeypatch.setattr(thread, "read_posts", lambda account: {})
    monkeypatch.setattr(thread, "write_posts", lambda account, posts: kept.update(posts))
    counted: list = []
    governor = SimpleNamespace(before_request=lambda **kw: counted.append(kw))
    asked: list = []
    client = SimpleNamespace(get_tweet_by_id=fetcher({"1": ROOT}, asked))
    events = asyncio.run(engine.new_notifications(client, {}, {"account": "acct", "screenName": "someone"}, governor))
    assert [e["type"] for e in events] == ["notification"]
    assert [t["id"] for t in events[0]["thread"]["turns"]] == ["1", "2"]
    assert asked == ["1"] and counted == [{"is_mutation": False, "quiet": True}]
    assert written and written[0]["rows"]["reply:3"]["thread"]["complete"] is True
    assert {"1", "2", "3"} <= set(kept)
