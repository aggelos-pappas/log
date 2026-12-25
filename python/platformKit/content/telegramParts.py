from __future__ import annotations

from typing import Any, Callable

from .calls import TELEGRAM_CALLS, telegram_call
from .parts import Named, Part, file_kind, first, ms, part, table, tables, web, whole

TELEGRAM_EVENTS = {
    "Empty": "Left an empty service message",
    "ChatCreate": "Created the group",
    "ChannelCreate": "Created the channel",
    "ChatEditTitle": "Changed the chat's name",
    "ChatEditPhoto": "Changed the chat's picture",
    "ChatDeletePhoto": "Removed the chat's picture",
    "ChatJoinedByLink": "Joined the chat",
    "ChatJoinedByRequest": "Joined the chat",
    "ChatJoinedViaCommunity": "Joined the chat",
    "ChatMigrateTo": "Upgraded the group",
    "ChannelMigrateFrom": "Upgraded the group",
    "ChangeCreator": "Handed the group to a new owner",
    "NewCreatorPending": "Picked the group's next owner",
    "PinMessage": "Pinned a message",
    "HistoryClear": "Cleared the chat's history",
    "ScreenshotTaken": "Took a screenshot",
    "SetChatTheme": "Changed the chat's theme",
    "SetChatWallPaper": "Changed the chat's wallpaper",
    "NoPaidMessagesTokenUsed": "Wrote without the usual charge",
    "ContactSignUp": "Joined Telegram",
    "BotAllowed": "Let a bot message them",
    "BotInvite": "Invited a bot",
    "ManagedBotCreated": "Created a bot",
    "SecureValuesSent": "Shared their Telegram Passport documents",
    "SecureValuesSentMe": "Shared their Telegram Passport documents",
    "SuggestProfilePhoto": "Suggested a profile picture",
    "SuggestBirthday": "Suggested a birthday",
    "SuggestedPostRefund": "Refunded a suggested post",
    "GiveawayLaunch": "Started a giveaway",
    "StarGift": "Sent a gift",
    "WebViewDataSent": "Sent something to a bot",
    "WebViewDataSentMe": "Sent something to a bot",
    "WalletTonConnectRequest": "Asked to connect a wallet",
}
WHOLE_COINS = ("CLP", "ISK", "JPY", "KRW", "PYG", "UGX", "VND")
TON_PARTS = 1_000_000_000
DAY = 86_400
SPANS = ((DAY, "day"), (3_600, "hour"), (60, "minute"), (1, "second"))


def worded(value: Any) -> str | None:
    return value.get("text") if isinstance(value, dict) else value if isinstance(value, str) else None


def telegram_people(numbers: list[Any], named: Named) -> str:
    names = [named(f"user:{one}") for one in numbers]
    known = [one for one in names if one]
    return ", ".join(known) if known and len(known) == len(names) else f"{len(names)} people" if len(names) > 1 else "someone"


def many(count: Any, word: str) -> str:
    number = int(count or 0)
    return f"{number} {word}{'' if number == 1 else 's'}"


def span(seconds: Any) -> str:
    left = int(seconds or 0)
    size, word = next((one for one in SPANS if left >= one[0] and left % one[0] == 0), SPANS[-1])
    return many(left // size, word)


def money(currency: Any, amount: Any) -> str:
    coin, count = str(currency or ""), int(amount or 0)
    if coin == "XTR":
        return many(count, "Star")
    if coin == "TON":
        return f"{count / TON_PARTS:g} TON"
    return f"{count:,} {coin}" if coin in WHOLE_COINS else f"{count / 100:,.2f} {coin}"


def price(value: Any) -> str:
    held = table(value)
    return money("TON" if held.get("_") == "starsTonAmount" else "XTR", held.get("amount"))


def said_after(words: str, name: Any) -> str | None:
    return f"{words} \u201c{name}\u201d" if name else None


def peer_name(peer: Any, named: Named) -> str:
    held = table(peer)
    kind = next((one for one in ("user", "chat", "channel") if held.get(f"{one}_id")), None)
    return (named(f"{kind}:{held[f'{kind}_id']}") if kind else None) or "someone"


def gift_name(gift: Any) -> str:
    held = table(gift)
    return " #".join(str(one) for one in (held.get("title"), held.get("num")) if one)


def topic_change(action: dict[str, Any]) -> str:
    if action.get("title"):
        return f"Renamed the topic to \u201c{action['title']}\u201d"
    if "closed" in action:
        return "Closed the topic" if action["closed"] else "Reopened the topic"
    if "hidden" in action:
        return "Hid the topic" if action["hidden"] else "Showed the topic again"
    return "Changed a topic"


def offer_change(action: dict[str, Any], cost: str) -> str:
    state = next((words for sign, words in (("accepted", "Accepted an offer of"), ("declined", "Turned down an offer of"), ("cancelled", "Took back an offer of"), ("expired", "Let an offer expire:"), ("settled", "Completed an offer of")) if action.get(sign)), "Offered")
    return f"{state} {cost} for {gift_name(action.get('gift')) or 'a gift'}"


def telegram_story(name: str, action: dict[str, Any], sender: str | None, named: Named) -> str | None:
    if name == "ChatAddUser":
        joined = [f"user:{one}" for one in action.get("users") or []]
        return "Joined the chat" if joined == [sender] else f"Added {telegram_people(action.get('users') or [], named)}"
    if name == "ChatDeleteUser":
        return "Left the chat" if f"user:{action.get('user_id')}" == sender else f"Removed {telegram_people([action.get('user_id')], named)}"
    if name in ("ChatEditTitle", "ChannelCreate", "ChatCreate", "TopicCreate"):
        return said_after({"ChatEditTitle": "Changed the name to", "TopicCreate": "Started the topic"}.get(name) or TELEGRAM_EVENTS[name], action.get("title")) or ("Started a topic" if name == "TopicCreate" else None)
    if name == "TopicEdit":
        return topic_change(action)
    if name == "CustomAction":
        return action.get("message")
    if name == "ChangeCreator" or name == "NewCreatorPending":
        owner = named(f"user:{action.get('new_creator_id')}")
        return (f"Made {owner} the owner" if name == "ChangeCreator" else f"Picked {owner} as the next owner") if owner else None
    if name == "ChangeCommunity":
        return "Moved the chat into a community" if action.get("community_id") else "Took the chat out of its community"
    if name == "SetMessagesTTL":
        return f"Set messages to disappear after {span(action['period'])}" if action.get("period") else "Turned off disappearing messages"
    if name in ("NoForwardsToggle", "NoForwardsRequest"):
        return f"{'Asked to turn' if name == 'NoForwardsRequest' else 'Turned'} copying and forwarding {'off' if action.get('new_value') is True else 'on'}"
    if name == "GeoProximityReached":
        return f"{peer_name(action.get('from_id'), named)} is within {many(action.get('distance'), 'metre')} of {peer_name(action.get('to_id'), named)}"
    if name == "GameScore":
        return f"Scored {action.get('score') or 0} in a game"
    if name == "BoostApply":
        return "Boosted the group" + (f" {action['boosts']} times" if int(action.get("boosts") or 0) > 1 else "")
    if name == "BotAllowed":
        return f"Signed in to {action['domain']} with Telegram" if action.get("domain") else None
    if name in ("RequestedPeer", "RequestedPeerSentMe"):
        return f"Shared {many(len(action.get('peers') or []), 'chat')} with a bot"
    if name in ("WebViewDataSent", "WebViewDataSentMe"):
        return said_after("Pressed", action.get("text"))
    if name == "WalletTonConnectRequest":
        asked = "Connected a wallet to" if action.get("accepted") else "Refused to connect a wallet to" if action.get("declined") else "Asked to connect a wallet to"
        return f"{asked} {action['dapp_name']}" if action.get("dapp_name") else None
    if name == "TodoCompletions":
        done, undone = len(action.get("completed") or []), len(action.get("incompleted") or [])
        return f"Ticked {many(done, 'thing')} on the to-do list" if done else f"Unticked {many(undone, 'thing')} on the to-do list"
    if name == "TodoAppendTasks":
        return f"Added to the to-do list: {', '.join(filter(None, (worded(one.get('title')) for one in tables(action.get('list')))))}"
    if name in ("PollAppendAnswer", "PollDeleteAnswer"):
        answer = worded(table(action.get("answer")).get("text")) or "an answer"
        return f"{'Added' if name == 'PollAppendAnswer' else 'Removed'} \u201c{answer}\u201d {'to' if name == 'PollAppendAnswer' else 'from'} the poll"
    return telegram_gift(name, action)


def telegram_gift(name: str, action: dict[str, Any]) -> str | None:
    if name == "GiftPremium":
        return f"Sent {many(action.get('days'), 'day')} of Telegram Premium"
    if name == "GiftCode":
        return f"Sent a code for {many(action.get('days'), 'day')} of Telegram Premium"
    if name == "GiftStars":
        return f"Sent {many(action.get('stars'), 'Star')}"
    if name == "GiftTon":
        return f"Sent {money('TON', action.get('crypto_amount'))}"
    if name == "PrizeStars":
        return f"Won {many(action.get('stars'), 'Star')} in a giveaway"
    if name == "GiveawayResults":
        return f"Finished a giveaway with {many(action.get('winners_count'), 'winner')}"
    if name == "StarGift":
        return f"Sent a gift worth {many(action['gift']['stars'], 'Star')}" if table(action.get("gift")).get("stars") else None
    if name == "StarGiftUnique":
        verb = "Upgraded a gift to" if action.get("upgrade") else "Passed on" if action.get("transferred") else "Sent"
        return f"{verb} the collectible {gift_name(action.get('gift'))}".strip()
    if name == "StarGiftPurchaseOffer":
        return offer_change(action, price(action.get("price")))
    if name == "StarGiftPurchaseOfferDeclined":
        return offer_change({**action, "declined": not action.get("expired")}, price(action.get("price")))
    if name == "StarGiftOnchainOffer":
        return offer_change(action, money("TON", action.get("amount")))
    if name == "PaidMessagesPrice":
        return f"Set each message to cost {many(action['stars'], 'Star')}" if action.get("stars") else "Made messages free"
    if name == "SuggestedPostApproval":
        return f"Turned down the suggested post{': ' + action['reject_comment'] if action.get('reject_comment') else ''}" if action.get("rejected") else "Not enough balance for the suggested post" if action.get("balance_too_low") else "Approved the suggested post"
    if name == "SuggestedPostSuccess":
        return f"The suggested post earned {price(action.get('price'))}"
    return None


def telegram_paid(name: str, action: dict[str, Any]) -> str | None:
    if name in ("PaymentSent", "PaymentSentMe"):
        return f"Paid {money(action.get('currency'), action.get('total_amount'))}"
    if name == "PaymentRefunded":
        return f"Refunded {money(action.get('currency'), action.get('total_amount'))}"
    if name == "PaidMessagesRefunded":
        return f"Refunded {many(action.get('stars'), 'Star')} for {many(action.get('count'), 'message')}"
    if name == "GramTransfer":
        return " \u00b7 ".join(filter(None, (f"Sent {money('TON', action.get('amount'))}", action.get("comment"))))
    return None


def telegram_event(action: dict[str, Any], sender: str | None, named: Named) -> Part:
    name = str(action.get("_") or "").removeprefix("messageAction")
    if name in TELEGRAM_CALLS:
        return telegram_call(name, action)
    if paid := telegram_paid(name, action):
        return part("payment", text=paid)
    told = telegram_story(name, action, sender, named) or TELEGRAM_EVENTS.get(name)
    sort = {"ChatAddUser": "joined", "ChatDeleteUser": "left"}.get(name, name)
    return part("event", sort=sort, text=told) if told else part("unknown", name=name, text="Changed something in the chat")


def telegram_document(document: dict[str, Any], once: bool) -> Part:
    marks = {str(one.get("_")).removeprefix("documentAttribute"): one for one in tables(document.get("attributes"))}
    mime = str(document.get("mime_type") or "")
    sized = marks.get("Video") or marks.get("ImageSize") or {}
    base = {"mimeType": mime, "size": whole(document.get("size"))}
    shape = {"width": whole(sized.get("w")), "height": whole(sized.get("h"))}
    name = table(marks.get("Filename")).get("file_name")
    if "Sticker" in marks or "CustomEmoji" in marks:
        return part("sticker", emoji=(marks.get("Sticker") or marks["CustomEmoji"]).get("alt"), **shape, **base)
    if "Audio" in marks:
        heard = marks["Audio"]
        return part("voiceNote", durationMs=ms(heard.get("duration")), **base) if heard.get("voice") else part("audio", name=name, title=heard.get("title"), by=heard.get("performer"), durationMs=ms(heard.get("duration")), **base)
    if "Animated" in marks:
        return part("gif", **shape, **base)
    if "Video" in marks:
        return part("video", name=name, durationMs=ms(sized.get("duration")), round=sized.get("round_message") is True, once=once, **shape, **base)
    kind = file_kind(mime)
    return part(kind, name=name, **base, **(shape if kind == "picture" else {}), **({"pictured": bool(document.get("thumbs"))} if kind == "file" else {}))


def telegram_place(found: dict[str, Any], live: bool) -> Part:
    point = table(found.get("geo"))
    spot = f"https://www.google.com/maps?q={point['lat']},{point['long']}" if "lat" in point and "long" in point else None
    return part("place", sort="live" if live else None, title=found.get("title"), text=found.get("address"), url=spot)


def telegram_paid_media(found: dict[str, Any]) -> list[Part]:
    held = []
    for one in tables(found.get("extended_media")):
        if one.get("_") == "messageExtendedMedia":
            held += telegram_media(table(one.get("media")))
        else:
            held.append(part("video" if one.get("video_duration") else "picture", width=whole(one.get("w")), height=whole(one.get("h")), durationMs=ms(one.get("video_duration"))))
    return [*held, part("payment", text=f"{many(found.get('stars_amount'), 'Star')} to open")]


def telegram_gone(found: dict[str, Any]) -> Part:
    what = "voice note" if found.get("voice") else "video message" if found.get("round") else "video" if found.get("video") else "picture" if str(found.get("_")).endswith("Photo") else "file"
    return part("unreadable", text=f"A {what} that has disappeared")


def telegram_media(found: dict[str, Any]) -> list[Part]:
    name = str(found.get("_") or "").removeprefix("messageMedia")
    once = bool(found.get("ttl_seconds"))
    held = table(found.get(name.lower()))
    if name in ("Photo", "Document") and (not held or str(held.get("_") or "").endswith("Empty")):
        return [telegram_gone(found)]
    if name == "PaidMedia":
        return telegram_paid_media(found)
    if name == "Photo":
        sizes = [one for one in tables(table(found.get("photo")).get("sizes")) if one.get("w")]
        big = max(sizes, key=lambda one: int(one["w"]), default={})
        return [part("picture", width=whole(big.get("w")), height=whole(big.get("h")), once=once)]
    if name == "Document":
        return [telegram_document(table(found.get("document")), once)]
    if name == "WebPage":
        page = table(found.get("webpage"))
        return [part("link", url=web(page.get("url")), title=page.get("title"), text=page.get("description"), site=page.get("site_name"), pictured=isinstance(page.get("photo"), dict))] if page.get("_") == "webPage" else []
    if name == "Poll":
        poll, results = table(found.get("poll")), table(found.get("results"))
        votes = {str(one.get("option")): one.get("voters") for one in tables(results.get("results"))}
        return [part("poll", title=worded(poll.get("question")), options=[{"text": worded(one.get("text")) or "", **({"votes": int(votes.get(str(one.get("option"))) or 0)} if votes else {})} for one in tables(poll.get("answers"))], votes=whole(results.get("total_voters")), closed=poll.get("closed") is True), *telegram_media(table(found.get("attached_media")))]
    if name == "ToDo":
        todo, done = table(found.get("todo")), {one.get("id") for one in tables(found.get("completions"))}
        return [part("checklist", title=worded(todo.get("title")), options=[{"text": worded(one.get("title")) or "", "done": one.get("id") in done} for one in tables(todo.get("list"))])]
    if name in ("Geo", "GeoLive", "Venue"):
        return [telegram_place(found, name == "GeoLive")]
    if name == "Contact":
        return [part("contact", name=" ".join(filter(None, (found.get("first_name"), found.get("last_name")))) or "Someone")]
    if name == "Dice":
        return [part("event", sort="dice", text=f"{found.get('emoticon') or 'Dice'} landed on {found.get('value')}")]
    if name == "Story":
        return [part("post", sort="story")]
    if name == "Game":
        return [part("link", title=table(found.get("game")).get("title"), text=table(found.get("game")).get("description"), site="Game")]
    if name == "Invoice":
        cost = money(found.get("currency"), found.get("total_amount")) if found.get("currency") else None
        return [part("payment", text=" \u00b7 ".join(filter(None, (first(found.get("title"), found.get("description")), cost))))]
    if name in ("Giveaway", "GiveawayResults"):
        return [part("event", sort=name, text="Started a giveaway" if name == "Giveaway" else "Finished a giveaway")]
    if name == "VideoStream":
        return [part("event", sort=name, text="Started a live stream")]
    if name == "Widget":
        return [part("event", sort=name, text="Sent a mini app")]
    if name == "Unsupported":
        return [part("unreadable", text="Only Telegram's own app can show this")]
    return [part("unknown", name=name)] if name and name != "Empty" else []


def telegram(message: dict[str, Any], named: Named, key_of: Callable[[dict[str, Any]], str]) -> list[Part]:
    sender = key_of(message["from_id"]) if message.get("from_id") else None
    if message.get("action"):
        return [telegram_event(message["action"], sender, named)]
    passed = table(message.get("fwd_from"))
    source = first(passed.get("from_name"), named(key_of(passed["from_id"])) if passed.get("from_id") else None)
    return [*([part("forward", by=source)] if passed else []), *telegram_media(table(message.get("media")))]
