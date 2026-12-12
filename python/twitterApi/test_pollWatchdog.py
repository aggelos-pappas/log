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
