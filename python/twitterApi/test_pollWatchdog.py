from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from twitterApi import engine as e


def run_supervisor(starters, deadlines, seconds):
    beat: dict[str, float] = {}
    lines: list[dict] = []

    async def main():
        original = e.live_line
        e.live_line = lines.append
        try:
            task = asyncio.ensure_future(e.supervise_polls(starters, deadlines, beat, check_every=0.02))
            await asyncio.sleep(seconds)
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        finally:
            e.live_line = original

    asyncio.run(main())
    return lines


def test_a_poll_stuck_on_a_request_that_never_answers_is_started_again():
    starts = {"replies": 0}

    async def stuck():
        starts["replies"] += 1
        await asyncio.Event().wait()

    lines = run_supervisor({"replies": stuck}, {"replies": 0.05}, 0.3)
    assert starts["replies"] > 1
    assert any(line["type"] == "pollRestarted" and line["poll"] == "replies" and "deadline" in line["reason"] for line in lines)


def test_a_poll_that_dies_on_an_unexpected_error_is_started_again():
    starts = {"replies": 0}

    async def dies():
        starts["replies"] += 1
        raise RuntimeError("writer closed")

    lines = run_supervisor({"replies": dies}, {"replies": 60}, 0.2)
    assert starts["replies"] > 1
    assert any(line["type"] == "pollRestarted" and "RuntimeError" in line["reason"] for line in lines)


def test_a_poll_that_stopped_on_a_refusal_stays_stopped():
    starts = {"replies": 0}

    async def refused():
        starts["replies"] += 1
        return e.POLL_STOPPED

    lines = run_supervisor({"replies": refused}, {"replies": 60}, 0.2)
    assert starts["replies"] == 1
    assert lines == []


def test_a_healthy_poll_is_left_alone():
    starts = {"badge": 0}
    beat: dict[str, float] = {}

    async def healthy():
        starts["badge"] += 1
        while True:
            e.tick(beat, "badge")
            await asyncio.sleep(0.01)

    async def main():
        lines: list[dict] = []
        original = e.live_line
        e.live_line = lines.append
        try:
            task = asyncio.ensure_future(e.supervise_polls({"badge": healthy}, {"badge": 0.1}, beat, check_every=0.02))
            await asyncio.sleep(0.3)
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        finally:
            e.live_line = original
        return lines

    assert asyncio.run(main()) == []
    assert starts["badge"] == 1


def test_a_live_line_whose_writer_breaks_does_not_raise(capsys):
    class Broken:
        def write(self, data):
            raise RuntimeError("the handler is closed")

    token = e.LIVE_WRITER.set(Broken())
    try:
        e.live_line({"type": "ownActivityRefused", "error": "x"})
    finally:
        e.LIVE_WRITER.reset(token)
    assert "didn't reach the watcher" in capsys.readouterr().err


def test_the_reply_poll_deadline_is_past_its_own_wait_and_timeout():
    deadlines = e.poll_deadlines()
    assert deadlines["replies"] > e.replies_every() * 1.1 + e.BADGE_POLL_TIMEOUT_SECONDS * 2
    assert deadlines["own"] > deadlines["replies"]
    json.dumps(deadlines)


class FakeGovernor:
    def __init__(self, used: int, cap: int = 500):
        self.used, self.cap = used, cap

    def status(self):
        return {"day_count": self.used, "daily_cap": self.cap}

    def before_request(self, is_mutation=False, quiet=False):
        if self.used >= self.cap:
            raise RuntimeError(f"daily cap reached ({self.cap}/day) — resume tomorrow")
        self.used += 1


def test_the_watch_polls_slow_down_so_they_never_spend_more_than_half_the_daily_cap():
    noon = 1797681600.0
    left = e.seconds_to_midnight(noon)
    wait = e.paced_wait(FakeGovernor(used=0), 120.0, now=noon)
    assert wait >= 120.0
    assert e.WATCH_POLLS * left / wait <= 500 * e.WATCH_SHARE
    assert e.paced_wait(FakeGovernor(used=200), 120.0, now=noon) > wait


def test_once_half_the_daily_cap_is_spent_the_watch_polls_wait_for_the_next_day():
    noon = 1797681600.0
    assert e.paced_wait(FakeGovernor(used=250), 120.0, now=noon) >= e.seconds_to_midnight(noon)
    assert e.watch_budget_wait(FakeGovernor(used=250), noon) == e.seconds_to_midnight(noon)
    assert e.watch_budget_wait(FakeGovernor(used=249), noon) == 0
    assert e.paced_wait(None, 120.0) == 120.0


def test_the_watch_leaves_half_of_each_hour_for_what_the_owner_starts():
    class Hour(FakeGovernor):
        def status(self):
            return {**super().status(), "hour_count": self.used, "hourly_cap": 120}

    at = 1797681600.0 + 600
    assert e.watch_budget_wait(Hour(used=59), at) == 0
    assert 0 < e.watch_budget_wait(Hour(used=60), at) <= 3600


def test_a_poll_that_meets_the_daily_cap_rests_instead_of_stopping_or_retrying():
    calls = {"gql": 0}
    rested: list[float] = []

    class Gql:
        async def gql_get(self, *args, **kwargs):
            calls["gql"] += 1
            return {}, None

    class Client:
        gql = Gql()
        _base_headers: dict = {}

    async def main():
        original_rest, original_spent, original_line = e.rest, e.watch_budget_wait, e.live_line
        lines: list[dict] = []

        async def fake_rest(seconds, beat, name):
            rested.append(seconds)
            if len(rested) >= 2:
                raise asyncio.CancelledError

        e.rest, e.watch_budget_wait, e.live_line = fake_rest, (lambda governor: 0), lines.append
        try:
            await e.badge_poll(Client(), {}, {"account": "a"}, FakeGovernor(used=500))
        except asyncio.CancelledError:
            pass
        finally:
            e.rest, e.watch_budget_wait, e.live_line = original_rest, original_spent, original_line
        return lines

    lines = asyncio.run(main())
    assert calls["gql"] == 0
    assert all(seconds >= 60 for seconds in rested)
    assert not any(line.get("type") == "pollRefused" for line in lines)
