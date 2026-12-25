from __future__ import annotations

from datetime import datetime
from typing import Any

from .parts import Part, ms, part, table

TELEGRAM_CALLS = {"PhoneCall": None, "GroupCall": None, "ConferenceCall": None, "InviteToGroupCall": "invited", "GroupCallScheduled": "planned"}
INSTAGRAM_CHANGES = (("miss", "missed"), ("decline", "declined"), ("end", "ended"), ("start", "started"))


def call(sort: str | None = None, change: str | None = None, lasted: int | None = None) -> Part:
    return part("call", sort=sort, change=change, durationMs=lasted)


def between(began: Any, ended: Any) -> int | None:
    try:
        return ms((datetime.fromisoformat(str(ended)) - datetime.fromisoformat(str(began))).total_seconds())
    except ValueError:
        return None


def discord_call(d: dict[str, Any]) -> Part:
    held = table(d.get("call"))
    ended = held.get("ended_timestamp")
    if not ended:
        return call(change="started")
    joined = held.get("participants")
    alone = isinstance(joined, list) and len(joined) < 2
    return call(change="missed") if alone else call(change="ended", lasted=between(d.get("timestamp"), ended))


def telegram_call(name: str, action: dict[str, Any]) -> Part:
    reason = str(table(action.get("reason")).get("_") or "")
    ended = "missed" if "Missed" in reason else "declined" if "Busy" in reason else "ended" if action.get("duration") or reason else "started"
    sort = "video" if action.get("video") else "voice" if name == "PhoneCall" else None
    return call(sort, TELEGRAM_CALLS[name] or ended, ms(action.get("duration")))


def instagram_call(event: dict[str, Any]) -> Part:
    said = f"{event.get('action') or ''} {event.get('description') or ''}".lower()
    change = next((word for sign, word in INSTAGRAM_CHANGES if sign in said), None)
    return call("voice" if "audio" in said or "voice" in said else "video" if "video chat" in said or "video call" in said else None, change)


def slack_call(m: dict[str, Any]) -> Part:
    room = table(m.get("room"))
    began, ended = room.get("date_start"), room.get("date_end")
    over = bool(room.get("has_ended") or ended)
    return call("huddle", "ended" if over else "started", ms(ended - began) if isinstance(began, (int, float)) and isinstance(ended, (int, float)) and ended > began else None)


def x_call(found: dict[str, Any]) -> Part:
    return call(found.get("sort"), found.get("change"), ms(found.get("seconds")))
