from __future__ import annotations

import base64
import hashlib
import json
import re
import time
from typing import Any

from youtubeApi import transport

CLIENT_NAME = 62
AUTH_COOKIES = (("SAPISIDHASH", "SAPISID"), ("SAPISID1PHASH", "__Secure-1PAPISID"), ("SAPISID3PHASH", "__Secure-3PAPISID"))
CONFIG_KEYS = ("CHANNEL_ID", "DATASYNC_ID", "INNERTUBE_CONTEXT_CLIENT_VERSION", "INNERTUBE_CONTEXT_GL", "INNERTUBE_CONTEXT_HL", "SESSION_INDEX", "VISITOR_DATA")


class StudioRefused(Exception):
    def __init__(self, code: str, detail: str, login_state: str | None = None, status: int | None = None) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.login_state = login_state
        self.status = status

    def answer(self) -> dict[str, Any]:
        out: dict[str, Any] = {"ok": False, "code": self.code, "detail": self.detail}
        if self.login_state:
            out["loginState"] = self.login_state
        if self.status is not None:
            out["httpStatus"] = self.status
        return out


def config_of(html: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for key in CONFIG_KEYS:
        found = re.search(r'"%s"\s*:\s*("(?:[^"\\]|\\.)*"|\d+)' % key, html)
        if found:
            raw = found.group(1)
            out[key] = json.loads(raw) if raw.startswith('"') else raw
    return out


def user_session_id(config: dict[str, str]) -> str:
    return str(config.get("DATASYNC_ID") or "").split("||")[0]


def authorization(cookies: dict[str, str], session_id: str, now: int | None = None, origin: str = transport.STUDIO) -> str:
    stamp = str(int(time.time()) if now is None else now)
    parts: list[str] = []
    for label, name in AUTH_COOKIES:
        value = cookies.get(name)
        if not value:
            continue
        hashed = hashlib.sha1(" ".join([p for p in (session_id, stamp, value, origin) if p]).encode("utf-8")).hexdigest()
        parts.append(f"{label} {stamp}_{hashed}" + ("_u" if session_id else ""))
    return " ".join(parts)


def delegation_context(channel_id: str) -> str:
    raw = channel_id.encode("ascii")
    return base64.b64encode(bytes([0x12, len(raw)]) + raw + bytes([0x2A, 0x02, 0x08, 0x08])).decode("ascii")


def client_context(config: dict[str, str]) -> dict[str, Any]:
    return {"client": {"clientName": CLIENT_NAME, "clientVersion": config.get("INNERTUBE_CONTEXT_CLIENT_VERSION", ""), "hl": config.get("INNERTUBE_CONTEXT_HL") or "en", "gl": config.get("INNERTUBE_CONTEXT_GL") or "US"}}


def innertube_headers(cookies: dict[str, str], config: dict[str, str], referer: str) -> dict[str, str]:
    out = {
        **transport.headers(referer, json_body=True),
        "authorization": authorization(cookies, user_session_id(config)),
        "x-goog-authuser": str(config.get("SESSION_INDEX") or "0"),
        "x-origin": transport.STUDIO,
        "x-youtube-client-name": str(CLIENT_NAME),
        "x-youtube-client-version": config.get("INNERTUBE_CONTEXT_CLIENT_VERSION", ""),
    }
    if config.get("VISITOR_DATA"):
        out["x-goog-visitor-id"] = config["VISITOR_DATA"]
    if config.get("CHANNEL_ID"):
        out["x-youtube-delegation-context"] = delegation_context(config["CHANNEL_ID"])
    return out


def answer_json(res: Any) -> dict[str, Any] | None:
    try:
        data = res.json()
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


async def load_config(session: Any) -> dict[str, str]:
    res = await session.get(transport.STUDIO + "/", headers={**transport.headers(transport.STUDIO + "/"), "accept": "text/html", "sec-fetch-dest": "document", "sec-fetch-mode": "navigate"})
    location = res.headers.get("location") or ""
    if res.status_code in (301, 302, 303, 307) and "accounts.google.com" in location:
        raise StudioRefused("sessionDead", "YouTube Studio sent these cookies to Google's sign-in page: they aren't signed in", "loggedOut", res.status_code)
    if res.status_code != 200:
        raise StudioRefused("studioUnreachable", f"YouTube Studio answered HTTP {res.status_code} to /", None, res.status_code)
    config = config_of(res.text)
    if not config.get("CHANNEL_ID") or not user_session_id(config):
        raise StudioRefused("sessionDead", "YouTube Studio's page has no channel or signed-in user for these cookies", "loggedOut", res.status_code)
    if not config.get("INNERTUBE_CONTEXT_CLIENT_VERSION"):
        raise StudioRefused("studioConfigMissing", "YouTube Studio's page carries no innertube client version")
    return config


async def call(session: Any, cookies: dict[str, str], config: dict[str, str], path: str, body: dict[str, Any], referer: str) -> tuple[Any, dict[str, Any] | None]:
    payload = {**body, "context": client_context(config)}
    res = await session.post(f"{transport.STUDIO}/youtubei/v1/{path}", params={"alt": "json"}, headers=innertube_headers(cookies, config, referer), data=json.dumps(payload, separators=(",", ":")))
    return res, answer_json(res)


def refused(path: str, res: Any, data: dict[str, Any] | None) -> StudioRefused:
    error = (data or {}).get("error") or {}
    status = error.get("status") or ""
    message = error.get("message") or ""
    login = "loggedOut" if res.status_code == 401 else None
    said = f": {status} {message}".rstrip() if status or message else ""
    return StudioRefused("youtubeRefused", f"YouTube answered HTTP {res.status_code} to /youtubei/v1/{path}{said}; its answer: {answer_text(res, data)}", login, res.status_code)


def answer_text(res: Any, data: dict[str, Any] | None, limit: int = 1200) -> str:
    if data is None:
        return (getattr(res, "text", "") or "")[:limit] or "(empty)"
    return json.dumps({key: value for key, value in data.items() if key != "responseContext"}, separators=(",", ":"))[:limit]


async def channel(session: Any, cookies: dict[str, str], config: dict[str, str]) -> dict[str, Any]:
    path = "creator/get_creator_channels"
    res, data = await call(session, cookies, config, path, {"channelIds": [config["CHANNEL_ID"]], "mask": {"channelId": True, "title": True}}, f"{transport.STUDIO}/channel/{config['CHANNEL_ID']}")
    channels = (data or {}).get("channels") or []
    if res.status_code != 200 or not channels:
        raise refused(path, res, data)
    return channels[0]
