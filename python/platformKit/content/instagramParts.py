from __future__ import annotations

from typing import Any

from .calls import instagram_call
from .parts import Part, first, ms, part, table, tables, web, whole

INSTAGRAM_SHARES = {"clip": "reel", "media_share": "post", "story_share": "story", "reel_share": "story", "reel_mention": "story", "felix_share": "video", "profile": "profile"}
INSTAGRAM_FILES = {"configure_photo": "picture", "photo_attachment": "picture", "configure_video": "video", "video_attachment": "video", "share_voice": "voiceNote", "voice_attachment": "voiceNote"}
INSTAGRAM_STICKERS = ("static_sticker", "avatar_sticker", "selfie_sticker")
INSTAGRAM_LIVE = ("live_video_share", "live_viewer_invite", "live_invite_guest")
INSTAGRAM_NAMED = {"hashtag": "Hashtag", "product": "Product", "product_share": "Product", "ar_effect": "Effect", "guide_share": "Guide"}
INSTAGRAM_EVENTS = {"title": "Changed the chat's name", "poll_vote": "Voted in a poll", "deletion": "Unsent a message", "history_edit": "Changed the chat's history", "reaction_log": "Reacted to a message"}
INSTAGRAM_GONE = {"placeholder": None, "expired_placeholder": "This has expired", "deprecated_channel": "Instagram no longer shows this"}


def instagram_media(found: dict[str, Any], once: bool = False) -> Part:
    film = int(found.get("media_type") or 1) == 2
    return part("video" if film else "picture", width=whole(found.get("original_width")), height=whole(found.get("original_height")), durationMs=ms(found.get("video_duration")) if film else None, once=once)


def instagram_card(kind: str, card: dict[str, Any]) -> Part:
    url = web(card.get("target_url"))
    sort = INSTAGRAM_SHARES.get(kind) or ("reel" if url and "/reel/" in url else "story" if url and "/stories/" in url else "shared")
    by = first(card.get("header_title_text"))
    return part("post", sort=sort, by=by, title=first(card.get("title_text")), text=first(card.get("subtitle_text"), card.get("caption_body_text")), url=url, site="Instagram", pictured=bool(card.get("preview_url") or card.get("preview_url_info")))


def instagram_post(kind: str, found: dict[str, Any]) -> Part:
    held = next((table(found.get(key)) for key in ("clip", "video", "media") if table(found.get(key))), found)
    code = held.get("code")
    return part("post", sort=INSTAGRAM_SHARES.get(kind, "post"), by=table(held.get("user")).get("username"), title=table(held.get("caption")).get("text"), url=f"https://www.instagram.com/{'reel' if kind == 'clip' else 'p'}/{code}/" if code and kind != "story_share" and kind != "reel_share" else None, site="Instagram", pictured=True)


def instagram_name(found: dict[str, Any]) -> str | None:
    held = next((table(found.get(key)) for key in ("product", "guide", "effect", "media") if table(found.get(key))), found)
    return first(held.get("name"), held.get("title"), held.get("effect_name"))


def instagram_other(kind: str, item: dict[str, Any], found: dict[str, Any]) -> list[Part] | None:
    said = item.get(kind) if isinstance(item.get(kind), str) else None
    if kind in INSTAGRAM_FILES:
        return [part(INSTAGRAM_FILES[kind])]
    if kind in INSTAGRAM_STICKERS:
        return [part("sticker")]
    if kind in INSTAGRAM_LIVE:
        return [part("event", sort="live", text="Invited you to join their live video" if kind == "live_invite_guest" else "Shared a live video")]
    if kind in INSTAGRAM_NAMED:
        return [part("post", sort="shared", title=instagram_name(found), text=INSTAGRAM_NAMED[kind], site="Instagram")]
    if kind == "location":
        spot = table(found.get("location")) or found
        return [part("place", title=first(spot.get("name"), spot.get("short_name")), text=first(spot.get("address"), spot.get("city")), url=f"https://www.google.com/maps?q={spot['lat']},{spot['lng']}" if "lat" in spot and "lng" in spot else None)]
    if kind == "cta_link":
        return [part("link", url=web(first(found.get("url"), found.get("link_url"))), title=first(found.get("title"), found.get("text")))]
    if kind in ("reaction", "user_reaction", "reel_react"):
        return [part("reaction", emoji=first(found.get("emoji"), said))]
    if kind in INSTAGRAM_GONE:
        return [part("unreadable", text=first(found.get("message"), found.get("title"), INSTAGRAM_GONE[kind]))]
    if kind == "title" and said:
        return [part("event", sort=kind, text=f"Changed the chat's name to \u201c{said}\u201d")]
    return [part("event", sort=kind, text=first(found.get("description"), INSTAGRAM_EVENTS[kind]))] if kind in INSTAGRAM_EVENTS else None


def instagram(item: dict[str, Any]) -> list[Part]:
    kind = str(item.get("item_type") or "")
    cards = tables(item.get(kind)) or tables([item.get(kind)])
    if kind.startswith("xma") or kind == "generic_xma":
        return [instagram_card(kind.removeprefix("xma_"), one) for one in cards] or [part("post", sort=INSTAGRAM_SHARES.get(kind.removeprefix("xma_"), "shared"), site="Instagram")]
    found = table(item.get(kind))
    if kind == "voice_media":
        audio = table(table(found.get("media")).get("audio"))
        return [part("voiceNote", durationMs=whole(audio.get("duration")))]
    if kind == "media":
        return [instagram_media(found)]
    if kind in ("raven_media", "visual_media"):
        held = table(item.get("visual_media")) or found
        return [instagram_media(table(held.get("media")) or held, once=held.get("view_mode") != "permanent")]
    if kind == "animated_media":
        return [part("sticker" if found.get("is_sticker") else "gif", width=whole(table(table(found.get("images")).get("fixed_height")).get("width")), height=whole(table(table(found.get("images")).get("fixed_height")).get("height")))]
    if kind == "profile":
        return [part("post", sort="profile", by=found.get("username"), title=found.get("full_name"), url=f"https://www.instagram.com/{found['username']}/" if found.get("username") else None, site="Instagram", pictured=bool(found.get("profile_pic_url")))]
    if kind in INSTAGRAM_SHARES:
        felt = table(found.get("reaction_info")).get("emoji") or (found.get("text") if found.get("type") == "reaction" else None)
        return [instagram_post(kind, found), *([part("reaction", emoji=felt)] if felt else [])]
    if kind == "link":
        shown = table(found.get("link_context"))
        return [part("link", url=web(shown.get("link_url")), title=shown.get("link_title"), text=shown.get("link_summary"), pictured=bool(shown.get("link_image_url")))]
    if kind == "video_call_event":
        return [instagram_call(found)]
    if kind == "action_log":
        return [part("event", text=found.get("description"))]
    if kind == "like":
        return [part("reaction", emoji=item.get("like") if isinstance(item.get("like"), str) else "\u2764\ufe0f")]
    if kind in ("", "text"):
        return []
    other = instagram_other(kind, item, found)
    return [part("unknown", name=kind)] if other is None else other


def instagram_words(item: dict[str, Any]) -> str | None:
    kind = str(item.get("item_type") or "")
    return first(item.get("text"), table(item.get(kind)).get("text") if kind in ("link", "reel_share", "story_share", "felix_share") else None)


def instagram_model(m: Any) -> list[Part]:
    kind = str(m.item_type or "")
    held = {key: value.model_dump() if hasattr(value, "model_dump") else value for key in ("media", "visual_media", "animated_media", "media_share", "clip", "reel_share", "story_share", "felix_share", "placeholder") if (value := getattr(m, key, None))}
    for key in ("clip", "media_share"):
        if isinstance(held.get(key), dict):
            held[key] = {**held[key], "caption": {"text": held[key].get("caption_text")}}
    link = table(m.link.model_dump()) if hasattr(m.link, "model_dump") else {}
    shown = table(link.get("link_context"))
    links = {"link": {**link, "link_context": {**shown, "link_url": str(shown.get("link_url") or "")}}} if link else {}
    return instagram({"item_type": kind, **held, **links, **table(m.raw_xma)})
