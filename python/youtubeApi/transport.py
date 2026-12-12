from __future__ import annotations

from typing import Any

from curl_cffi.requests import AsyncSession

from identity import browserIdentity as _identity

IMPERSONATE = _identity.curl_target("youtube")
USER_AGENT = _identity.user_agent("youtube")
COOKIE_DOMAIN = ".youtube.com"
STUDIO = "https://studio.youtube.com"

__all__ = ["COOKIE_DOMAIN", "IMPERSONATE", "STUDIO", "USER_AGENT", "headers", "new_session", "refreshed"]


def new_session(cookies: dict[str, str]) -> AsyncSession:
    session = AsyncSession(impersonate=IMPERSONATE, allow_redirects=False)
    for name, value in cookies.items():
        session.cookies.set(name, value, domain=COOKIE_DOMAIN)
    return session


def headers(referer: str, site: str = "same-origin", json_body: bool = False) -> dict[str, str]:
    out = {
        "accept": "*/*",
        "accept-language": "en-US,en;q=0.9",
        "origin": STUDIO,
        "referer": referer,
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": site,
        "user-agent": USER_AGENT,
        **{k: v for k, v in _identity.headers("youtube").items() if k != "user-agent"},
    }
    if json_body:
        out["content-type"] = "application/json"
    return out


def refreshed(session: Any, cookies: dict[str, str]) -> dict[str, str]:
    now = {c.name: c.value for c in session.cookies.jar if c.value}
    return {k: v for k, v in now.items() if cookies.get(k) != v}
