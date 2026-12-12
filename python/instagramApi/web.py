from __future__ import annotations

import re
from typing import Any

from identity import accountRoute, browserIdentity

WEB = "https://www.instagram.com"
APP_ID = "936619743392459"
ASBD_ID = "359341"
EDIT_PAGE = f"{WEB}/accounts/edit/"
FORM_DATA = f"{WEB}/api/v1/accounts/edit/web_form_data/"
EDIT = f"{WEB}/api/v1/web/accounts/edit/"
DTSG = (re.compile(r'"DTSGInitialData",\[\],\{"token":"([^"]+)"'), re.compile(r'"dtsg":\{"token":"([^"]+)"'))
WEB_FIELDS = {"name": "first_name", "bio": "biography", "link": "external_url", "username": "username"}


class WebRefusal(Exception):
    def __init__(self, answer: dict[str, Any]) -> None:
        super().__init__(answer.get("detail", ""))
        self.answer = answer


def jazoest(token: str) -> str:
    return "2" + str(sum(ord(c) for c in token))


def session_of(cookies: dict[str, str]) -> Any:
    from curl_cffi import requests

    s = requests.Session(impersonate=browserIdentity.curl_target("instagram"), allow_redirects=False, proxies=accountRoute.proxies())
    for name, value in cookies.items():
        if isinstance(value, str) and value:
            s.cookies.set(name, value, domain=".instagram.com")
    return s


def headers_of(cookies: dict[str, str]) -> dict[str, str]:
    return {**browserIdentity.headers("instagram"), "x-csrftoken": cookies.get("csrftoken", ""), "x-ig-app-id": APP_ID, "x-asbd-id": ASBD_ID, "x-requested-with": "XMLHttpRequest", "x-ig-max-touch-points": "0", "origin": WEB, "referer": EDIT_PAGE, "accept": "*/*"}


def refusal_of(response: Any, what: str) -> dict[str, Any]:
    status = response.status_code
    where = response.headers.get("location", "") or ""
    text = (response.text or "")[:300]
    if status in (301, 302) and "/accounts/login" in where or status in (401, 403) and "login_required" in text:
        return {"ok": False, "code": "sessionDead", "detail": f"Instagram sent {what} to its login page: the web session is signed out", "loginState": "loggedOut"}
    if "checkpoint_required" in text or "challenge" in where or "challenge_required" in text:
        return {"ok": False, "code": "challenged", "detail": f"Instagram asked this session for a check on {what}", "loginState": "restricted", "event": "automated"}
    if status == 429 or "Please wait a few minutes" in text:
        return {"ok": False, "code": "rateLimited", "detail": f"Instagram is refusing {what} from this session for now ({status})", "loginState": "unknown", "event": "throttled"}
    return {"ok": False, "code": "profileRefused", "detail": f"Instagram refused {what} ({status}): {text}", "loginState": "loggedIn"}


def json_of(response: Any, what: str) -> dict[str, Any]:
    if response.status_code != 200:
        raise WebRefusal(refusal_of(response, what))
    try:
        data = response.json()
    except ValueError:
        raise WebRefusal(refusal_of(response, what)) from None
    if data.get("status") != "ok":
        raise WebRefusal({**refusal_of(response, what), "detail": f"Instagram refused {what}: {str(data.get('message') or data.get('errors') or data)[:300]}"})
    return data


def form_data(s: Any, cookies: dict[str, str]) -> dict[str, Any]:
    return json_of(s.get(FORM_DATA, headers=headers_of(cookies)), "the profile read")["form_data"]


def dtsg_of(s: Any) -> str:
    page = s.get(EDIT_PAGE, headers={**browserIdentity.headers("instagram"), "accept": "text/html"})
    if page.status_code != 200:
        raise WebRefusal(refusal_of(page, "the Edit profile page"))
    for pattern in DTSG:
        found = pattern.search(page.text)
        if found:
            return found.group(1)
    raise WebRefusal({"ok": False, "code": "profileRefused", "detail": "the Edit profile page carries no fb_dtsg token", "loginState": "loggedIn"})


def profile_of(form: dict[str, Any]) -> dict[str, Any]:
    return {"username": form.get("username") or "", "name": form.get("first_name") or "", "bio": form.get("biography") or "", "link": form.get("external_url") or "", "suggested": bool(form.get("chaining_enabled")), "business": bool(form.get("business_account"))}


def edit_body(form: dict[str, Any], changes: dict[str, str], token: str) -> dict[str, str]:
    body = {"biography": form.get("biography") or "", "external_url": form.get("external_url") or "", "first_name": form.get("first_name") or "", "username": form.get("username") or ""}
    if form.get("chaining_enabled"):
        body["chaining_enabled"] = "on"
    body.update({WEB_FIELDS[k]: v for k, v in changes.items()})
    return {**body, "jazoest": jazoest(token), "fb_dtsg": token}


def show(cookies: dict[str, str]) -> dict[str, Any]:
    with session_of(cookies) as s:
        return profile_of(form_data(s, cookies))


def edit(cookies: dict[str, str], changes: dict[str, str]) -> tuple[dict[str, Any], dict[str, Any]]:
    with session_of(cookies) as s:
        before_form = form_data(s, cookies)
        before = profile_of(before_form)
        token = dtsg_of(s)
        try:
            json_of(s.post(EDIT, data=edit_body(before_form, changes, token), headers={**headers_of(cookies), "content-type": "application/x-www-form-urlencoded"}), "the profile edit")
        except WebRefusal as refusal:
            refusal.answer["before"] = before
            raise
        return before, profile_of(form_data(s, cookies))
