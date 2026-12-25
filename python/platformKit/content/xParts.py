from __future__ import annotations

from typing import Any

from .calls import x_call
from .parts import Part, first, part, table, tables, web, whole

X_KINDS = {"image": "picture", "photo": "picture", "svg": "picture", "gif": "gif", "video": "video", "audio": "voiceNote", "sticker": "sticker"}
X_APP_CARD = "Payment attachment"


def found_text(value: Any, wanted: tuple[str, ...], deep: int = 0) -> str | None:
    if deep > 6:
        return None
    if isinstance(value, dict):
        own = next((value[key] for key in wanted if isinstance(value.get(key), str) and value[key]), None)
        return own or next((said for one in value.values() if (said := found_text(one, wanted, deep + 1))), None)
    return next((said for one in value if (said := found_text(one, wanted, deep + 1))), None) if isinstance(value, list) else None


def x_shared(one: dict[str, Any]) -> list[Part]:
    post, url, card, money = (table(one.get(key)) for key in ("post", "url", "unified_card", "money"))
    if post:
        return [part("post", sort="post", url=web(post.get("post_url")) or (f"https://x.com/i/status/{post['rest_id']}" if post.get("rest_id") else None), site="X")]
    if url:
        return [part("link", url=web(url.get("url")), title=url.get("display_title"))]
    if card:
        return [part("link", url=web(found_text(card, ("url", "expanded_url", "destination_url", "card_url"))), title=found_text(card, ("title", "display_title", "name", "fallback_text")), text=found_text(card, ("description", "subtitle", "text")))]
    if "jetfuel" in one and web(table(one["jetfuel"]).get("url")):
        return [part("link", url=one["jetfuel"]["url"], title="A card inside X")]
    if "jetfuel" in one or money and money.get("fallback_text") == X_APP_CARD and not money.get("payload"):
        return [part("unknown", name="jetfuel", text="Sent a card that only X can open")]
    return [part("payment", text=money.get("fallback_text"))] if money else [part("unknown", name=next(iter(one), "attachment"))]


def x_asked(asked: dict[str, Any]) -> list[Part]:
    wanted = [table(held.get("options")) for held in (asked, table(asked.get("request"))) if held]
    names = [said for held in wanted for one in tables(held.get("options")) if (said := first(one.get("label")))]
    return [part("event", sort="choices", text=f"Asked to pick one: {' \u00b7 '.join(names)}")] if names else []


def x_chat(m: dict[str, Any]) -> list[Part]:
    if isinstance(m.get("call"), dict):
        return [x_call(m["call"])]
    if isinstance(m.get("happened"), dict):
        return [part("event", sort=m["happened"].get("sort"), text=m["happened"].get("text"))]
    if m.get("unread"):
        return [part("unknown", name=m["unread"], text="Sent something log can't read yet")]
    if m.get("kind") == "Reaction":
        return [part("reaction", emoji=str(m.get("text") or "").removeprefix("(reacted").removesuffix(")").strip())]
    if m.get("kind") == "Edit":
        return [part("event", sort="edited", text="Edited")]
    files = []
    for one in tables(m.get("media")):
        name = str(one.get("filename") or "")
        kind = X_KINDS.get(str(one.get("type") or "").lower(), "file")
        shape = {"width": whole(one.get("width")), "height": whole(one.get("height"))} if kind in ("picture", "gif", "video", "sticker") else {}
        lasted = whole(one.get("duration_millis")) if kind in ("voiceNote", "video") else None
        files.append(part("audio" if kind == "voiceNote" and name.lower().endswith(".mp3") else kind, name=name, size=whole(one.get("filesize_bytes")), durationMs=lasted, **shape))
    passed = m.get("forwarded")
    said = str(m.get("text") or "")
    forward = [part("forward", text=passed if passed not in said else None)] if isinstance(passed, str) else []
    buttons = [part("link", url=web(one.get("url")), title=one.get("label")) for one in tables(m.get("buttons"))]
    return [*forward, *files, *[made for one in tables(m.get("shared")) for made in x_shared(one)], *x_asked(table(m.get("asked"))), *buttons]
