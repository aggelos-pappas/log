from __future__ import annotations

from typing import Any

from .parts import Part, file_kind, first, part, table, whole

REDDIT_WORDS = ("m.text", "m.notice", "m.emote")
REDDIT_FILES = {"m.image": "image/jpeg", "m.video": "video/mp4", "m.audio": "audio/mpeg", "m.file": ""}
REDDIT_MEMBERS = {"join": ("joined", "{who} joined the chat"), "leave": ("left", "{who} left the chat"), "invite": ("invited", "Invited {who}")}


def reddit_reaction(content: dict[str, Any]) -> Part:
    key = first(table(content.get("m.relates_to")).get("key"), content.get("key")) or ""
    if not key or "." in key:
        return part("unknown", name="m.reaction", text="Reacted with one of Reddit's own pictures")
    return part("reaction", emoji=key)


def reddit_event(name: str, content: dict[str, Any]) -> Part:
    if name == "m.reaction":
        return reddit_reaction(content)
    if name == "m.room.member":
        sort, words = REDDIT_MEMBERS.get(str(content.get("membership") or ""), ("member", "{who}'s place in the chat changed"))
        return part("event", sort=sort, text=words.format(who=first(content.get("displayname"), "Someone")))
    if name == "m.room.name":
        return part("event", sort="renamed", text=f"Changed the name to “{content.get('name') or ''}”")
    if name == "m.room.topic":
        return part("event", sort="topic", text=f"Changed the topic to “{content.get('topic') or ''}”")
    if name == "m.room.avatar":
        return part("event", sort="picture", text="Changed the chat's picture")
    return part("unknown", name=name)


def reddit(message: dict[str, Any]) -> list[Part]:
    name, content = str(message.get("type") or "m.room.message"), table(message.get("content"))
    if name != "m.room.message":
        return [reddit_event(name, content)]
    kind, info = str(content.get("msgtype") or ""), table(content.get("info"))
    if kind in REDDIT_WORDS:
        return []
    if kind not in REDDIT_FILES:
        return [part("unknown", name=kind or name)]
    mime = str(info.get("mimetype") or REDDIT_FILES[kind])
    size = {"size": whole(info.get("size"))}
    shape = {"width": whole(info.get("w")), "height": whole(info.get("h"))} if kind in ("m.image", "m.video") else {}
    length = {"durationMs": whole(info.get("duration"))} if kind in ("m.video", "m.audio") else {}
    return [part(file_kind(mime), name=first(content.get("filename"), content.get("body")), mimeType=mime, **size, **shape, **length)]
