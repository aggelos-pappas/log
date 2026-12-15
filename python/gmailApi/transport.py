from __future__ import annotations

from typing import Any

from curl_cffi.requests import AsyncSession

from identity import browserIdentity as _identity

IMPERSONATE = _identity.curl_target("gmail")
USER_AGENT = _identity.user_agent("gmail")
COOKIE_DOMAIN = ".google.com"
KEPT_HOSTS = ("google.com", "accounts.google.com")

__all__ = ["COOKIE_DOMAIN", "IMPERSONATE", "USER_AGENT", "headers", "new_session", "refreshed", "zone"]


def rows(raw: Any) -> list[dict[str, Any]]:
    if isinstance(raw, dict):
        return [{"name": k, "value": v, "domain": COOKIE_DOMAIN, "path": "/"} for k, v in raw.items()]
    return [c for c in raw or [] if isinstance(c, dict) and c.get("name")]


def kept(cookie: dict[str, Any]) -> bool:
    return str(cookie.get("domain") or COOKIE_DOMAIN).lstrip(".") in KEPT_HOSTS


def new_session(raw: Any) -> AsyncSession:
    session = AsyncSession(impersonate=IMPERSONATE)
    for cookie in rows(raw):
        if kept(cookie):
            session.cookies.set(cookie["name"], str(cookie.get("value") or ""), domain=cookie.get("domain") or COOKIE_DOMAIN, path=cookie.get("path") or "/", secure=True)
    return session


def headers() -> dict[str, str]:
    return {k: v for k, v in _identity.headers("gmail").items() if k != "user-agent"}


def refreshed(session: Any, raw: Any) -> dict[str, str]:
    held = rows(raw)
    names = [c["name"] for c in held]
    shared = {c["name"]: str(c.get("value") or "") for c in held if str(c.get("domain") or COOKIE_DOMAIN).lstrip(".") == "google.com" and names.count(c["name"]) == 1}
    now = {c.name: c.value for c in session.cookies.jar if c.value and c.domain.lstrip(".") == "google.com"}
    return {name: now[name] for name, value in shared.items() if name in now and now[name] != value}


def zone() -> str:
    try:
        from tzlocal import get_localzone_name
    except ImportError:
        return "UTC"
    return get_localzone_name()
