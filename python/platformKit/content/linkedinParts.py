from __future__ import annotations

from typing import Any

from .parts import Part, file_kind, first, part, table, tables, web, whole

LINKEDIN_CALLS = {"MISSED": "missed", "ENDED": "ended", "COMPLETED": "ended", "DECLINED": "declined", "STARTED": "started", "IN_PROGRESS": "started"}
LINKEDIN_SHARES = {"FEED_UPDATE": "post", "JOB_CARD": "shared", "PROFILE_CARD_COMPONENT": "profile"}


def linkedin_said(value: Any) -> str | None:
    return value.get("text") if isinstance(value, dict) else value if isinstance(value, str) else None


def linkedin_person(value: Any) -> str | None:
    member = table(table(table(value).get("participantType")).get("member"))
    return " ".join(filter(None, (linkedin_said(member.get("firstName")), linkedin_said(member.get("lastName"))))) or None


def linkedin_part(name: str, held: dict[str, Any]) -> Part | None:
    if name == "file":
        mime = str(held.get("mediaType") or "")
        return part(file_kind(mime), name=held.get("name"), mimeType=mime, size=whole(held.get("byteSize")))
    if name == "audio":
        return part("voiceNote", durationMs=whole(held.get("duration")))
    if name == "vectorImage":
        big = max(tables(held.get("artifacts")), key=lambda one: int(one.get("width") or 0), default={})
        return part("picture", width=whole(big.get("width")), height=whole(big.get("height")))
    if name == "video":
        stream = next(iter(tables(held.get("progressiveStreams"))), {})
        return part("video", durationMs=whole(held.get("duration")), width=whole(stream.get("width")), height=whole(stream.get("height")))
    if name == "externalMedia":
        return part("gif", text=held.get("title"), width=whole(table(held.get("media")).get("originalWidth")), height=whole(table(held.get("media")).get("originalHeight")))
    if name == "forwardedMessageContent":
        return part("forward", by=linkedin_person(held.get("originalSender")), text=linkedin_said(held.get("forwardedBody")))
    if name == "callMessageContent":
        return part("call", change=LINKEDIN_CALLS.get(str(held.get("callStatus") or ""), "started"))
    if name == "videoMeeting":
        return part("call", sort="video", change="planned")
    if name == "hostUrnData":
        urn = str(held.get("hostUrn") or "")
        sort = LINKEDIN_SHARES.get(str(held.get("type") or ""), "shared")
        return part("post", sort=sort, url=f"https://www.linkedin.com/feed/update/{urn}/" if sort == "post" and urn else None, site="LinkedIn")
    if name == "awayMessage":
        return part("event", sort=name, text=first(linkedin_said(held.get("text")), "Sent an away message"))
    if name == "unavailableContent":
        return part("unreadable", text=linkedin_said(held.get("unavailableReason")))
    return None if name == "repliedMessageContent" else part("unknown", name=name)


def linkedin(element: dict[str, Any]) -> list[Part]:
    style = element.get("messageBodyRenderFormat")
    if style == "RECALLED":
        return [part("unreadable", text="This message was deleted")]
    if style == "SYSTEM":
        return [part("event", sort="system", text=linkedin_said(element.get("body")))]
    held = [(name, value) for one in tables(element.get("renderContent")) for name, value in one.items() if isinstance(value, dict)]
    found = [made for name, value in held if (made := linkedin_part(name, value))]
    return [*([part("event", sort="edited", text="Edited")] if style == "EDITED" else []), *found]
