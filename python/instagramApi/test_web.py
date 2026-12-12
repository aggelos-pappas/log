from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(ROOT.parent / "vendor" / "instagrapi")):
    if p not in sys.path:
        sys.path.insert(0, p)

from instagramApi import web

FORM = {"first_name": "mandeep", "username": "thewhiistleblower", "biography": "old", "external_url": "", "chaining_enabled": True, "business_account": False, "email": "hidden@example.com", "phone_number": "hiddenPhone"}


def answer(status: int, body: str = "", location: str = "") -> SimpleNamespace:
    return SimpleNamespace(status_code=status, text=body, headers={"location": location} if location else {}, json=lambda: json.loads(body))


def test_jazoest_is_two_and_the_sum_of_the_token_codes() -> None:
    assert web.jazoest("AB") == "2131"


def test_the_body_keeps_every_field_not_changed_and_carries_the_token() -> None:
    body = web.edit_body(FORM, {"bio": "coming soon"}, "tok")
    assert body == {"biography": "coming soon", "external_url": "", "first_name": "mandeep", "username": "thewhiistleblower", "chaining_enabled": "on", "jazoest": web.jazoest("tok"), "fb_dtsg": "tok"}


def test_suggestions_off_leaves_chaining_out_as_the_form_does() -> None:
    body = web.edit_body({**FORM, "chaining_enabled": False}, {"name": "New"}, "tok")
    assert "chaining_enabled" not in body
    assert body["first_name"] == "New"


def test_the_profile_shows_no_email_or_phone() -> None:
    shown = web.profile_of(FORM)
    assert shown == {"username": "thewhiistleblower", "name": "mandeep", "bio": "old", "link": "", "suggested": True, "business": False}


def test_a_redirect_to_login_is_a_dead_session() -> None:
    assert web.refusal_of(answer(302, location="https://www.instagram.com/accounts/login/"), "the profile read")["code"] == "sessionDead"


def test_a_checkpoint_is_a_challenge_and_a_429_is_rate_limited() -> None:
    assert web.refusal_of(answer(400, '{"message":"checkpoint_required"}'), "x")["code"] == "challenged"
    assert web.refusal_of(answer(429, "{}"), "x")["code"] == "rateLimited"


def test_a_fail_status_is_refused_with_instagrams_words() -> None:
    try:
        web.json_of(answer(200, '{"status":"fail","message":"This username isn\'t available."}'), "the profile edit")
    except web.WebRefusal as refusal:
        assert refusal.answer["code"] == "profileRefused"
        assert "isn't available" in refusal.answer["detail"]
    else:
        raise AssertionError("a fail status passed")


def test_the_engine_says_which_value_did_not_take(monkeypatch) -> None:
    from instagramApi import engine

    before = web.profile_of(FORM)
    monkeypatch.setattr(web, "edit", lambda cookies, changes: (before, before))
    out = asyncio.run(engine.profile({"bio": "coming soon"}, {"sessionid": "s", "csrftoken": "c"}))
    assert out["code"] == "profileNotChanged"
    assert "bio" in out["detail"]
