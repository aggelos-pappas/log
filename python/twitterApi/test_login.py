from __future__ import annotations
import asyncio
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from twitterApi.login import step
from twikit.errors import TwitterException


class FakeClient:
    def __init__(self, answers):
        self.answers = answers
        self.calls = []

    async def login_begin(self, username, password):
        self.calls.append(("begin", username, password))
        return self.answers.pop(0)

    async def login_continue(self, state, answer, password=None):
        self.calls.append(("continue", state, answer, password))
        result = self.answers.pop(0)
        if isinstance(result, Exception):
            raise result
        return result


def test_a_finished_sign_in_hands_on_only_the_session_cookies():
    client = FakeClient([{"done": True, "cookies": {"auth_token": "a", "ct0": "c", "twid": "u%3D1", "guest_id": "g", "kdt": "k"}}])
    out = asyncio.run(step({"username": "sam", "password": "pw"}, client))
    assert out == {"ok": True, "done": True, "cookies": {"auth_token": "a", "ct0": "c", "twid": "u%3D1"}}


def test_a_code_x_asks_for_comes_back_as_a_challenge():
    client = FakeClient([{"done": False, "challenge": "code", "prompt": None, "state": {"flowToken": "t"}}])
    out = asyncio.run(step({"username": "sam", "password": "pw"}, client))
    assert out["ok"] and out["done"] is False and out["challenge"] == "code"
    assert out["prompt"].startswith("X sent a code")
    assert out["state"] == {"flowToken": "t"}


def test_a_captcha_or_a_refusal_is_a_plain_refusal():
    captcha = asyncio.run(step({"username": "sam", "password": "pw"}, FakeClient([{"done": False, "challenge": "captcha", "state": {}}])))
    assert captcha["ok"] is False and "cookies" in captcha["detail"]
    refused = asyncio.run(step({"step": "continue", "state": {}, "answer": "1"}, FakeClient([TwitterException("Wrong code\nmore")])))
    assert refused == {"ok": False, "code": "signInRefused", "detail": "Wrong code"}


def test_a_finish_without_a_session_is_refused():
    out = asyncio.run(step({"username": "sam", "password": "pw"}, FakeClient([{"done": True, "cookies": {"guest_id": "g"}}])))
    assert out["ok"] is False
