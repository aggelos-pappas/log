from __future__ import annotations

from typing import Any

from .calls import discord_call
from .parts import FETCH, Part, file_kind, first, ms, part, table, tables, web, whole

DISCORD_VOICE = 8192
DISCORD_STICKERS = {1: "png", 2: "png", 4: "gif"}
DISCORD_EVENTS = {
    1: "Added someone to the group",
    2: "Someone left the group",
    4: "Changed the group's name",
    5: "Changed the group's picture",
    6: "Pinned a message",
    7: "Joined the server",
    8: "Boosted the server",
    9: "Boosted the server to level 1",
    10: "Boosted the server to level 2",
    11: "Boosted the server to level 3",
    12: "Followed another server's channel here",
    14: "The server left Server Discovery",
    15: "The server is back in Server Discovery",
    16: "The server may lose Server Discovery",
    17: "The server is about to lose Server Discovery",
    18: "Started a thread",
    22: "Reminder to invite people to the server",
    24: "AutoMod caught a message",
    25: "Subscribed to a role",
    26: "Suggested an app's paid features",
    27: "Started a stage",
    28: "Ended the stage",
    29: "Became a speaker on the stage",
    30: "Asked to speak on the stage",
    31: "Changed the stage's topic",
    32: "Subscribed the server to an app",
    36: "Turned on the server's security alert",
    37: "Turned off the server's security alert",
    38: "Reported a raid on the server",
    39: "Reported a false alarm on the server",
    35: "Shared a Nitro trial",
    40: "Discord's reminder to liven up the server",
    41: "Sent a gift",
    42: "Discord's prompt to share gaming stats",
    44: "Bought something in the server's shop",
    48: "A notice about Nitro",
    49: "Linked the channel to a game's lobby",
    50: "Discord's prompt to send a gift",
    51: "Messaged from a game",
    52: "Accepted a request to join",
    53: "Turned down a request to join",
    54: "Took back a request to join",
    55: "Turned on HD streaming",
    58: "A moderator deleted a reported message",
    59: "A moderator timed out a reported person",
    60: "A moderator kicked a reported person",
    61: "A moderator banned a reported person",
    62: "A moderator closed a report",
    64: "Invited you to share their Nitro",
    65: "Started a voice channel",
    66: "Discord's prompt to boost the server",
    67: "Accepted the friend request",
    68: "Mentioned someone in some media",
}
DISCORD_NAMED = {4: "Changed the group's name to", 12: "Followed a channel here:", 18: "Started a thread:", 27: "Started a stage:", 28: "Ended the stage:", 31: "Changed the stage's topic to"}
DISCORD_SAID = (0, 19, 20, 23, 47)
DISCORD_PLAY = {1: "Invited you to join", 2: "Invited you to watch", 3: "Invited you to listen along", 5: "Asked to join"}
DISCORD_LINK_BUTTON = 5


def discord_files(held: dict[str, Any]) -> list[Part]:
    out = []
    for one in tables(held.get("attachments")):
        mime = str(one.get("content_type") or "")
        spoken = bool(int(held.get("flags") or 0) & DISCORD_VOICE) or bool(one.get("waveform"))
        kind = "voiceNote" if spoken else file_kind(mime) if mime else "picture" if one.get("width") else "file"
        sized = {"width": whole(one.get("width")), "height": whole(one.get("height")), "text": one.get("description")} if kind in ("picture", "gif", "video") else {}
        shown = {FETCH: one.get("proxy_url")} if kind in ("picture", "gif", "video") else {}
        out.append(part(kind, name=one.get("filename"), mimeType=mime, size=whole(one.get("size")), durationMs=ms(one.get("duration_secs")) if kind in ("voiceNote", "audio", "video") else None, **sized, **shown))
    return out


def discord_embed(one: dict[str, Any]) -> Part:
    sort = str(one.get("type") or "")
    image = next((table(one.get(key)) for key in ("image", "thumbnail") if table(one.get(key)).get("proxy_url")), {})
    shape = {"width": whole(image.get("width")), "height": whole(image.get("height"))}
    if sort in ("gifv", "image"):
        return part("gif" if sort == "gifv" else "picture", **shape, **{FETCH: image.get("proxy_url")})
    fields = " \u00b7 ".join(f"{one_field.get('name')}: {one_field.get('value')}" for one_field in tables(one.get("fields")))
    return part("link", url=web(one.get("url")), title=first(one.get("title"), table(one.get("author")).get("name")), text=first(one.get("description"), fields), site=first(table(one.get("provider")).get("name"), table(one.get("footer")).get("text")), pictured=bool(image), **{FETCH: image.get("proxy_url")})


def discord_poll(poll: dict[str, Any]) -> Part:
    counts = {str(one.get("id")): one.get("count") for one in tables(table(poll.get("results")).get("answer_counts"))}
    options = [{"text": str(table(one.get("poll_media")).get("text") or ""), "votes": int(counts.get(str(one.get("answer_id"))) or 0)} for one in tables(poll.get("answers"))]
    return part("poll", title=table(poll.get("question")).get("text"), options=options, votes=sum(one["votes"] for one in options), closed=table(poll.get("results")).get("is_finalized") is True)


def discord_result(d: dict[str, Any]) -> Part:
    held = {str(one.get("name")): one.get("value") for embed in tables(d.get("embeds")) if embed.get("type") == "poll_result" for one in tables(embed.get("fields"))}
    won = first(held.get("victor_answer_text"), held.get("victor_answer_emoji_name"))
    return part("poll", title=held.get("poll_question_text"), options=[{"text": won, "votes": int(held.get("victor_answer_votes") or 0)}] if won else None, votes=whole(held.get("total_votes")), closed=True)


def discord_medium(found: dict[str, Any], name: str | None = None) -> Part:
    mime = str(found.get("content_type") or "")
    kind = file_kind(mime) if mime else "picture"
    shown = {"width": whole(found.get("width")), "height": whole(found.get("height")), FETCH: found.get("proxy_url")} if kind in ("picture", "gif", "video") else {}
    return part(kind, name=name, mimeType=mime, text=found.get("description"), **shown)


def discord_component(one: dict[str, Any]) -> list[Part]:
    sort = one.get("type")
    if sort == 2:
        return [part("link", url=web(one.get("url")), title=one.get("label"))] if one.get("style") == DISCORD_LINK_BUTTON else []
    if sort == 10:
        head, _, rest = str(one.get("content") or "").strip().partition("\n")
        return [part("link", title=head, text=rest.strip())] if head else []
    if sort == 11:
        return [discord_medium({"description": one.get("description"), **table(one.get("media"))})]
    if sort == 12:
        return [discord_medium({"description": item.get("description"), **table(item.get("media"))}) for item in tables(one.get("items"))]
    if sort == 13:
        return [part("file", name=one.get("name"), size=whole(one.get("size")), mimeType=table(one.get("file")).get("content_type"))]
    inside = [*tables(one.get("components")), *([one["accessory"]] if isinstance(one.get("accessory"), dict) else [])]
    return [made for held in inside for made in discord_component(held)]


def discord_held(held: dict[str, Any]) -> list[Part]:
    stickers = [part("sticker", name=one.get("name"), pictureUrl=f"https://{'media.discordapp.net' if ending == 'gif' else 'cdn.discordapp.com'}/stickers/{one.get('id')}.{ending}" if (ending := DISCORD_STICKERS.get(int(one.get("format_type") or 0))) else None) for one in tables(held.get("sticker_items") or held.get("stickers"))]
    return [*discord_files(held), *stickers, *[discord_embed(one) for one in tables(held.get("embeds"))], *([discord_poll(held["poll"])] if isinstance(held.get("poll"), dict) else []), *[made for one in tables(held.get("components")) for made in discord_component(one)]]


def discord_happened(d: dict[str, Any], sort: int) -> str:
    named = {
        25: ("Subscribed to", table(d.get("role_subscription_data")).get("tier_name")),
        32: ("Subscribed the server to", table(d.get("application")).get("name")),
        44: ("Bought", table(table(d.get("purchase_notification")).get("guild_product_purchase")).get("product_name")),
        51: ("Messaged from", table(d.get("application")).get("name")),
    }
    words, name = named.get(sort) or (DISCORD_NAMED.get(sort), d.get("content"))
    return f"{words} \u201c{name}\u201d" if words and name else DISCORD_EVENTS[sort]


def discord(d: dict[str, Any]) -> list[Part]:
    sort = int(d.get("type") or 0)
    if sort == 3:
        return [discord_call(d)]
    if sort == 46:
        return [discord_result(d)]
    if sort in DISCORD_EVENTS:
        return [part("event", sort=str(sort), text=discord_happened(d, sort))]
    started = table(d.get("referenced_message")) if sort == 21 else {}
    if started:
        return [part("forward", by=first(table(started.get("author")).get("global_name"), table(started.get("author")).get("username")), text=started.get("content"), parts=discord_held(started))]
    if isinstance(d.get("activity"), dict):
        return [part("event", sort="activity", text=" ".join(filter(None, (DISCORD_PLAY.get(d["activity"].get("type"), "Invited you to an activity"), table(d.get("application")).get("name")))))]
    if isinstance(d.get("shared_client_theme"), dict):
        return [part("event", sort="theme", text="Shared a Discord theme")]
    passed = [part("forward", text=shot.get("content"), parts=discord_held(shot)) for one in tables(d.get("message_snapshots")) if (shot := table(one.get("message")))]
    found = [*passed, *discord_held(d)]
    return found if found or d.get("content") or sort in DISCORD_SAID else [part("unknown", name=f"message type {sort}")]


def discord_words(d: dict[str, Any]) -> str | None:
    if d.get("content") or int(d.get("type") or 0) != 3:
        return d.get("content")
    return "> *Call ended*" if table(d.get("call")).get("ended_timestamp") else "> *Started a call.*"
