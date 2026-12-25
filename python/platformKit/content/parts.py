from __future__ import annotations

from typing import Any, Callable

Part = dict[str, Any]
Named = Callable[[str], "str | None"]
FETCH = "fetchUrl"
PICTURED = ("picture", "gif", "video", "sticker", "file", "post", "link")
TEXT_MOST = 2000


def part(kind: str, **fields: Any) -> Part:
    return {"kind": kind, **{key: value[:TEXT_MOST] if isinstance(value, str) else value for key, value in fields.items() if value not in (None, "", [], False)}}


def whole(value: Any) -> int | None:
    try:
        return round(float(value)) if value is not None and float(value) > 0 else None
    except (TypeError, ValueError):
        return None


def ms(seconds: Any) -> int | None:
    try:
        return whole(float(seconds) * 1000) if seconds is not None else None
    except (TypeError, ValueError):
        return None


def table(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def tables(value: Any) -> list[dict[str, Any]]:
    return [one for one in value if isinstance(one, dict)] if isinstance(value, list) else []


def web(value: Any) -> str | None:
    return value if isinstance(value, str) and value.startswith(("https://", "http://")) else None


def first(*values: Any) -> str | None:
    return next((value for value in values if isinstance(value, str) and value.strip()), None)


def pictured(parts: list[Part]) -> list[Part]:
    out: list[Part] = []
    for one in parts:
        if one["kind"] == "forward":
            out.extend(pictured(one.get("parts") or []))
        elif one["kind"] in PICTURED:
            out.append(one)
    return out


def address(parts: list[Part], n: int) -> str | None:
    drawn = pictured(parts)
    return drawn[n].get(FETCH) if 0 <= n < len(drawn) else None


def told(parts: list[Part]) -> list[Part]:
    return [{key: told(value) if key == "parts" else value for key, value in one.items() if key != FETCH} for one in parts]


def file_kind(mime: str) -> str:
    if mime == "image/gif":
        return "gif"
    return {"image": "picture", "video": "video", "audio": "audio"}.get(mime.split("/")[0], "file")
