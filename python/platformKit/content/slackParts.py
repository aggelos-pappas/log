from __future__ import annotations

from typing import Any

from .calls import slack_call
from .parts import Part, file_kind, first, part, table, tables, web, whole

SLACK_EVENTS = {
    "channel_join": "Joined the channel",
    "group_join": "Joined the channel",
    "channel_leave": "Left the channel",
    "group_leave": "Left the channel",
    "channel_topic": "Changed the channel's topic",
    "group_topic": "Changed the channel's topic",
    "channel_purpose": "Changed the channel's description",
    "group_purpose": "Changed the channel's description",
    "channel_name": "Changed the channel's name",
    "group_name": "Changed the channel's name",
    "channel_archive": "Archived the channel",
    "group_archive": "Archived the channel",
    "channel_unarchive": "Reopened the channel",
    "group_unarchive": "Reopened the channel",
    "channel_convert_to_private": "Made the channel private",
    "channel_convert_to_public": "Made the channel public",
    "channel_posting_permissions": "Changed who can post in the channel",
    "pinned_item": "Pinned a message",
    "unpinned_item": "Unpinned a message",
    "reminder_add": "Set a reminder",
    "bot_add": "Added an app to the channel",
    "bot_remove": "Removed an app from the channel",
    "bot_enable": "Turned an app on",
    "bot_disable": "Turned an app off",
    "sh_room_created": "Started a huddle",
    "joiner_notification": "Joined the workspace",
    "channel_canvas_updated": "Changed the channel's canvas",
    "document_mention": "Mentioned someone in a canvas",
    "file_mention": "Mentioned a file",
    "message_deleted": "Deleted a message",
}
SLACK_NAMED = {"channel_topic": ("topic", "Changed the topic to"), "group_topic": ("topic", "Changed the topic to"), "channel_purpose": ("purpose", "Changed the description to"), "group_purpose": ("purpose", "Changed the description to"), "channel_name": ("name", "Renamed the channel to"), "group_name": ("name", "Renamed the channel to")}
SLACK_SAID = ("", "bot_message", "me_message", "file_share", "file_comment", "thread_broadcast", "reply_broadcast", "assistant_app_thread", "message_replied", "slackbot_response")


def slack_happened(m: dict[str, Any], sort: str) -> Part:
    key, words = SLACK_NAMED.get(sort, ("", ""))
    return part("event", sort=sort, text=f"{words} \u201c{m[key]}\u201d" if m.get(key) else SLACK_EVENTS[sort])


def slack_block(one: dict[str, Any]) -> list[Part]:
    sort = one.get("type")
    said = table(one.get("title")).get("text")
    if sort == "image":
        return [part("picture", name=said, text=one.get("alt_text"), url=web(one.get("image_url")), width=whole(one.get("image_width")), height=whole(one.get("image_height")))]
    if sort == "video":
        return [part("link", url=web(first(one.get("title_url"), one.get("video_url"))), title=said, text=table(one.get("description")).get("text"), site=one.get("provider_name"))]
    if sort == "call":
        held = table(table(one.get("call")).get("v1"))
        return [part("call", change="ended" if held.get("date_end") else "started")]
    return []


def slack(m: dict[str, Any]) -> list[Part]:
    sort = str(m.get("subtype") or "")
    if sort == "huddle_thread":
        return [slack_call(m)]
    if sort in SLACK_EVENTS:
        return [slack_happened(m, sort)]
    if sort == "message_changed":
        return [part("event", sort="edited", text="Edited"), *slack(table(m.get("message")))]
    if sort in ("ekm_access_denied", "tombstone"):
        return [part("unreadable", text="Hidden by the workspace's own encryption keys" if sort == "ekm_access_denied" else "This message was deleted")]
    out = []
    for one in tables(m.get("files")):
        mime = str(one.get("mimetype") or "")
        spoken = one.get("subtype") == "slack_audio" or (mime.startswith("audio/") and str(one.get("name") or "").startswith("audio_message"))
        out.append(part("voiceNote" if spoken else file_kind(mime), name=first(one.get("name"), one.get("title")), mimeType=mime, size=whole(one.get("size")), durationMs=whole(one.get("duration_ms")) if mime.startswith(("audio/", "video/")) else None, **({"width": whole(one.get("original_w")), "height": whole(one.get("original_h"))} if mime.startswith("image/") else {})))
    out += [part("link", url=web(one.get("title_link") or one.get("from_url")), title=first(one.get("title"), one.get("fallback")), text=one.get("text"), site=one.get("service_name")) for one in tables(m.get("attachments"))]
    out += [made for one in tables(m.get("blocks")) for made in slack_block(one)]
    return out if out or sort in SLACK_SAID else [part("unknown", name=sort)]
