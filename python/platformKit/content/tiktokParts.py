from __future__ import annotations

import json
from typing import Any

from .parts import FETCH, Part, first, part, table, tables, web, whole

TIKTOK_NAMES = {
    1: "LEGACY_MESSAGE_TYPE_SYSTEM", 5: "LEGACY_MESSAGE_TYPE_EMOJI", 7: "LEGACY_MESSAGE_TYPE_TEXT", 8: "LEGACY_MESSAGE_TYPE_USER_CARD",
    1021: "MsgTypeShareLive", 1025: "MsgTypeShareStory", 1031: "MsgTypeGroupNotice", 1037: "MsgTypeSmallSystemCardMsg",
    1801: "MsgTypeTemplateImageCard", 1802: "MsgTypeTemplatePictureCard", 1803: "MsgTypeTemplateVideoCard", 1804: "MsgTypeTemplateInfoCard",
    1805: "MsgTypeTemplateStickerCard", 1813: "MsgTypeTemplateAudioCard", 1900: "MsgTypeTemplateCommonCard", 2000: "MsgTypeTemplateDynamicCard",
}
TIKTOK_PHOTOS = 810
TIKTOK_NOTICES = {
    103101: ("created", "{by} created the group"),
    103102: ("left", "{by} removed {who}"),
    103103: ("admin", "{by} became group admin"),
    103104: ("left", "{by} left the group"),
    103105: ("joined", "{by} added {who}"),
    103106: ("renamed", "{by} named the group “{name}”"),
    103107: ("warning", "{by} isn't friends with anyone in this group"),
    103108: ("renamed", "TikTok reset the group's name"),
    103109: ("warning", "TikTok showed how to report this group"),
    103110: ("warning", "TikTok showed how to report this group"),
    103111: ("left", "TikTok removed {by} from the group"),
    103112: ("created", "{by} created the group with {who}"),
    103114: ("warning", "TikTok showed a safety warning"),
}


def tiktok_said(value: Any) -> dict[str, Any]:
    try:
        return table(json.loads(value)) if isinstance(value, str) else table(value)
    except ValueError:
        return {}


def tiktok_people(value: Any) -> str:
    return ", ".join(filter(None, (first(one.get("nickname")) for one in tables(value)))) or "Someone"


def tiktok_picture(value: Any) -> tuple[dict[str, Any], dict[str, Any]]:
    held = table(value)
    size = table(held.get("resolution"))
    links = held.get("url_list") if isinstance(held.get("url_list"), list) else []
    url = None if held.get("decrypt_key") else web(first(*links))
    return {"width": whole(size.get("width")), "height": whole(size.get("height"))}, {FETCH: url} if url else {}


def tiktok_hint(card: dict[str, Any]) -> str | None:
    hint = table(card.get("preview_hint"))
    return first(*(table(value).get("text") if isinstance(value, dict) else value for value in (hint.get("receiver_preview_text"), hint.get("quote_preview_text"), hint.get("sender_preview_text"))))


def tiktok_words(value: Any) -> str | None:
    return first(value) if isinstance(value, str) else first(table(value).get("text"))


def tiktok_tip(said: dict[str, Any]) -> str | None:
    words = first(said.get("tips"))
    for one in tables(said.get("template")):
        words = words.replace("{{" + str(one.get("key")) + "}}", str(one.get("name") or "")) if words else words
    return words


def tiktok_share(number: int, said: dict[str, Any]) -> Part:
    if number == 1021:
        return part("post", sort="shared", title="A live video", site="TikTok")
    sort = "story" if number == 1025 else "post" if said.get("aweType") == TIKTOK_PHOTOS else "video"
    links = table(said.get("content_thumb")).get("url_list")
    preview = web(first(*links)) if isinstance(links, list) else None
    return part("post", sort=sort, by=said.get("content_name"), site="TikTok", pictured=bool(preview), **{FETCH: preview})


def tiktok_notice(said: dict[str, Any]) -> Part:
    number = whole(said.get("aweType")) or 0
    if number not in TIKTOK_NOTICES:
        return part("unknown", name=f"group notice {number}")
    sort, words = TIKTOK_NOTICES[number]
    return part("event", sort=sort, text=words.format(by=tiktok_people(said.get("subject_users")), who=tiktok_people(said.get("object_users")), name=said.get("group_name") or ""))


def tiktok_card(number: int, cards: dict[str, Any]) -> Part:
    if number == 1802:
        card = table(cards.get("picture_card"))
        shape, fetch = tiktok_picture(card.get("image") or card.get("thumbnail"))
        return {**part("picture", **shape), **fetch}
    if number == 1803:
        held = table(table(cards.get("video_card")).get("video"))
        size = table(held.get("resolution"))
        return part("video", width=whole(size.get("width")), height=whole(size.get("height")))
    if number == 1805:
        shape, fetch = tiktok_picture(table(cards.get("sticker_card")).get("sticker"))
        return {**part("sticker", **shape), **fetch}
    if number == 1813:
        return part("voiceNote")
    if number in (1801, 1804):
        card = table(cards.get("image_card" if number == 1801 else "info_card"))
        title = table(card.get("title"))
        under = title.get("subtitle") if number == 1801 else table(card.get("content")).get("description")
        return part("post", sort="shared", title=tiktok_words(title.get("title")), text=tiktok_words(under), site="TikTok")
    card = table(cards.get("common_msg_card" if number == 1900 else "dynamic_card"))
    return part("event", sort="card", text=first(tiktok_words(card.get("BaseText")), tiktok_hint(card), "Sent a card"))


def tiktok(message: dict[str, Any]) -> list[Part]:
    number, said = whole(message.get("message_type")) or 0, tiktok_said(message.get("content"))
    if number == 7:
        return []
    if number == 5:
        return [part("sticker", width=whole(said.get("width")), height=whole(said.get("height")))]
    if number in (8, 1021, 1025):
        return [tiktok_share(number, said)]
    if number == 1:
        return [part("event", sort="system", text=first(tiktok_tip(said), "TikTok sent a notice"))]
    if number == 1031:
        return [tiktok_notice(said)]
    if number == 1037:
        return [part("event", sort="business", text="Sent a business invitation")]
    if number in TIKTOK_NAMES:
        return [tiktok_card(number, table(message.get("content_pb")))]
    return [part("unknown", name=f"message type {number}")]
