from __future__ import annotations

import asyncio
import itertools
import sys
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

for name in ("curl_cffi", "curl_cffi.requests"):
    try:
        __import__(name)
    except ImportError:
        sys.modules[name] = types.ModuleType(name)
        sys.modules[name].AsyncSession = object

from platformKit import pollWatch
from gmailApi import engine as gmail
from telegramApi import watch as telegram

MINUTE = 60_000
START = 1_000 * MINUTE


class FakeGmail:
    def __init__(self) -> None:
        self.me = {"email": "me@example.com", "name": "Me"}
        self.mail: list[dict] = []
        self.size = 50

    def arrive(self, number: int, thread: int, at: int, **extra: object) -> None:
        self.mail.append({"id": f"m{number}", "thread": f"t{thread}", "time": at, "from": {"name": "Person", "email": extra.pop("sender", "person@example.com")}, "html": f"text {number}", "attachments": [], "draft": False, "spam": False, "trash": False, "tabs": [], **extra})

    async def threads(self, query: str, size: int, page: int) -> dict:
        newest: dict[str, int] = {}
        for m in self.mail:
            newest[m["thread"]] = max(newest.get(m["thread"], 0), m["time"])
        rows = sorted(({"id": t, "time": at, "messages": sum(m["thread"] == t for m in self.mail)} for t, at in newest.items()), key=lambda r: -r["time"])
        return {"threads": rows[page * self.size : (page + 1) * self.size], "more": len(rows) > (page + 1) * self.size}

    async def thread(self, thread: str) -> dict:
        return {"id": thread, "subject": "Subject", "messages": [m for m in self.mail if m["thread"] == thread]}

    async def several(self, threads: list[str]) -> dict:
        return {t: await self.thread(t) for t in threads}


def run(work: object) -> dict:
    try:
        work.send(None)
    except StopIteration as done:
        return done.value
    raise AssertionError("the fake never waits")


def looks(client: FakeGmail, since: int, seen: dict, told: set) -> dict:
    return run(gmail.changed(client, since, lambda: None, 4, seen, told))


class EveryArrivalOrder(unittest.TestCase):
    def test_nothing_is_lost_or_told_twice(self) -> None:
        cases = 0
        for sent_at in itertools.product((1, 4, 9), repeat=3):
            for listed_in in itertools.product((0, 1, 2), repeat=3):
                for threads in ((1, 1, 1), (1, 1, 2), (1, 2, 3)):
                    for restart in (None, 1, 2):
                        client, seen, told = FakeGmail(), {}, set()
                        position, got = START, []
                        kept: set[str] = set()
                        for turn in range(3):
                            for n in range(3):
                                if listed_in[n] == turn:
                                    client.arrive(n, threads[n], START + sent_at[n] * MINUTE)
                            if restart == turn:
                                seen, told = {}, set()
                            found = looks(client, position, seen, told)
                            position = found["position"]
                            got += [m["id"] for m in found["messages"] if m["id"] not in kept]
                            if restart is None:
                                self.assertFalse([m for m in found["messages"] if m["id"] in kept])
                            kept.update(m["id"] for m in found["messages"])
                        self.assertEqual(sorted(got), ["m0", "m1", "m2"])
                        cases += 1
        self.assertEqual(cases, 27 * 27 * 3 * 3)

    def test_catch_up_reads_every_page_it_may(self) -> None:
        client = FakeGmail()
        client.size = 2
        for n in range(10):
            client.arrive(n, n, START + (n + 1) * MINUTE * 30)
        found = run(gmail.changed(client, START, lambda: None, 4))
        self.assertEqual(len(found["messages"]), 8)
        self.assertTrue(found["more"])


class WhoIsTold(unittest.TestCase):
    def one(self, *before: dict, **extra: object) -> dict:
        client = FakeGmail()
        for i, m in enumerate(before):
            client.arrive(10 + i, 1, START - 100 * MINUTE, **m)
        client.arrive(1, 1, START + MINUTE, **extra)
        found = looks(client, START, {}, set())["messages"]
        return found[0] if found else {}

    def test_people_are_told_and_bulk_is_quiet(self) -> None:
        self.assertFalse(self.one()["quiet"])
        self.assertFalse(self.one(tabs=["primary"])["quiet"])
        for tab in ("promotions", "social", "forums", "updates"):
            self.assertTrue(self.one(tabs=[tab])["quiet"])
        for sender in ("no-reply@example.com", "noreply@example.com", "notifications@example.com", "news.alerts@example.com", "mailer-daemon@example.com"):
            self.assertTrue(self.one(sender=sender)["quiet"], sender)
        for sender in ("sam@example.com", "notary@example.com", "alertson@example.com", "updateh@example.com"):
            self.assertFalse(self.one(sender=sender)["quiet"], sender)

    def test_a_conversation_the_owner_wrote_in_is_told(self) -> None:
        self.assertFalse(self.one({"sender": "me@example.com"}, tabs=["updates"])["quiet"])

    def test_drafts_spam_and_trash_are_left_out(self) -> None:
        for kind in ("draft", "spam", "trash"):
            self.assertEqual(self.one(**{kind: True}), {})

    def test_the_owners_own_is_his(self) -> None:
        self.assertTrue(self.one(sender="me@example.com")["fromMe"])


class Refused(Exception):
    pass


class TheLoop(unittest.TestCase):
    def run_loop(self, answers: list, seconds: float = 0) -> tuple[object, list[dict], list[int]]:
        clock = [0.0]
        events: list[dict] = []
        asked: list[int] = []
        plan = iter(answers)

        async def changes(since: int) -> dict:
            asked.append(since)
            answer = next(plan)
            if isinstance(answer, BaseException):
                raise answer
            return answer

        async def sleep(left: float) -> None:
            clock[0] += left

        try:
            result: object = asyncio.run(pollWatch.watch(changes, (Refused,), 300, 7, seconds, events.append, sleep=sleep, clock=lambda: clock[0]))
        except Refused as error:
            result = error
        return result, events, asked

    def test_a_refusal_ends_it_at_once(self) -> None:
        result, _, asked = self.run_loop([Refused("no")])
        self.assertIsInstance(result, Refused)
        self.assertEqual(len(asked), 1)

    def test_drops_are_tried_again_and_the_third_in_a_row_ends_it(self) -> None:
        good = {"messages": [{"id": "a"}], "position": 9}
        result, events, asked = self.run_loop([OSError("x"), OSError("x"), good, OSError("x"), OSError("x"), OSError("x")])
        self.assertEqual(result["code"], "platformError")
        self.assertEqual(asked, [7, 7, 7, 9, 9, 9])
        self.assertEqual([e["type"] for e in events], ["open", "message", "closed"])

    def test_it_stops_on_time(self) -> None:
        empty = {"messages": [], "position": 7}
        result, _, asked = self.run_loop([empty] * 9, seconds=700)
        self.assertTrue(result["ok"])
        self.assertEqual(len(asked), 3)


class RpcRefusal(Exception):
    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FakeTelegram:
    def __init__(self, answer: object) -> None:
        self.answer, self.calls = answer, 0
        self.store = types.SimpleNamespace(data={"peers": {"channel:1": 5}})


class GroupSizes(unittest.TestCase):
    def learn(self, answer: object, key: str = "channel:1") -> tuple[object, FakeTelegram, telegram.Names]:
        client, names = FakeTelegram(answer), telegram.Names()

        def info(_: object, __: str) -> dict:
            client.calls += 1
            if isinstance(answer, BaseException):
                raise answer
            return {"members": answer}

        kept, telegram.tg.chat_info = telegram.tg.chat_info, info
        try:
            first = telegram.learn_size(client, key, names)
            self.assertEqual(telegram.learn_size(client, key, names), first)
        finally:
            telegram.tg.chat_info = kept
        return first, client, names

    def test_a_size_is_asked_once(self) -> None:
        for answer, size in ((12, 12), (None, None), (RpcRefusal("CHANNEL_PRIVATE"), None)):
            got, client, _ = self.learn(answer)
            self.assertEqual((got, client.calls), (size, 1))

    def test_a_person_or_an_unknown_chat_is_never_asked(self) -> None:
        for key in ("user:1", "channel:2"):
            self.assertEqual(self.learn(12, key)[1].calls, 0)

    def test_telegram_saying_slow_down_is_not_swallowed(self) -> None:
        with self.assertRaises(RpcRefusal):
            self.learn(RpcRefusal("FLOOD_WAIT_30"))


if __name__ == "__main__":
    unittest.main()
