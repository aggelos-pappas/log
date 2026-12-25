from __future__ import annotations

from typing import Any
from urllib.parse import parse_qs, urlsplit

from .parts import FETCH, Part, first, part, table, tables, web, whole

FACEBOOK_FILES = {2: "picture", 3: "gif", 4: "video", 5: "voiceNote", 6: "file", 8: "picture", 9: "video", 12: "audio"}
FACEBOOK_STICKERS = (1, 10, 15)
FACEBOOK_ONCE = (8, 9)
FACEBOOK_NAMES = {13: "AttachmentTypeCatalogItem", 14: "AttachmentTypePowerUp"}
FACEBOOK_LENGTHS = ("video", "voiceNote", "audio")
FACEBOOK_SHAPES = ("picture", "gif", "video")


def facebook_address(value: Any) -> str | None:
    url = web(value)
    if url and "/l.php?" in url:
        return web(first(*parse_qs(urlsplit(url).query).get("u", []))) or url
    return url


def facebook_file(held: dict[str, Any]) -> Part:
    number = whole(held.get("AttachmentType")) or 0
    fetch = {FETCH: url} if (url := web(held.get("PlayableUrl")) or web(held.get("PreviewUrl"))) else {}
    mime = first(held.get("PlayableUrlMimeType"), held.get("AttachmentMimeType"), held.get("PreviewUrlMimeType"))
    if number in FACEBOOK_STICKERS:
        return {**part("sticker", text=held.get("AccessibilitySummaryText") if isinstance(held.get("AccessibilitySummaryText"), str) else None, mimeType=mime), **fetch}
    kind = FACEBOOK_FILES.get(number)
    if not kind:
        return part("unknown", name=FACEBOOK_NAMES.get(number, f"AttachmentType {number}"), text=first(held.get("TitleText"), held.get("DescriptionText")))
    shape = {"width": whole(held.get("PreviewWidth")), "height": whole(held.get("PreviewHeight"))} if kind in FACEBOOK_SHAPES else {}
    length = {"durationMs": whole(held.get("PlayableDurationMs"))} if kind in FACEBOOK_LENGTHS else {}
    once = {"once": True} if number in FACEBOOK_ONCE else {}
    return {**part(kind, name=held.get("Filename"), mimeType=mime, size=whole(held.get("Filesize")), **shape, **length, **once), **fetch}


def facebook_card(held: dict[str, Any]) -> Part:
    press = table(held.get("CTA"))
    name = str(press.get("Type_") or "")
    title, under = first(held.get("TitleText")), first(held.get("SubtitleText"), held.get("DescriptionText"), held.get("CaptionBodyText"))
    if name == "xma_live_location_sharing":
        spot = first(press.get("NativeUrl"))
        return part("place", sort=None if spot else "live", title=title, text=under, url=f"https://www.google.com/maps?q={spot}" if spot else None)
    if name.startswith("xma_rtc_"):
        return part("call", sort="video" if "video" in name else "voice", change="missed" if "_missed_" in name else "ended")
    if name.startswith("xma_poll_"):
        return part("poll", title=title)
    url = facebook_address(press.get("ActionUrl"))
    preview = web(held.get("PreviewUrl"))
    drawn = {"pictured": bool(preview), FETCH: preview}
    if name == "xma_web_url" and "/l.php?" in str(press.get("ActionUrl")):
        return part("link", url=url, title=title, text=under, site=held.get("SourceText"), **drawn)
    return part("post", sort="shared", title=title, text=under, url=url, site="Facebook", **drawn)


def facebook(message: dict[str, Any]) -> list[Part]:
    if message.get("IsUnsent"):
        return [part("unreadable", text="This message was unsent")]
    if message.get("IsAdminMessage"):
        return [part("event", sort="admin", text=message.get("Text"))]
    seen: dict[Any, dict[str, Any]] = {}
    for index, held in enumerate(tables(message.get("BlobAttachments"))):
        seen.setdefault(held.get("AttachmentFbid") or index, held)
    stickers = [{**held, "AttachmentType": 1} for held in tables(message.get("Stickers"))]
    return [*map(facebook_file, [*seen.values(), *stickers]), *map(facebook_card, tables(message.get("XMAAttachments")))]
