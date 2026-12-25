from __future__ import annotations

import json
import secrets
import select
import time
from pathlib import Path
from typing import Any, Callable

from telegramApi import chats as tg

PING_EVERY_S = 30
STATE_EVERY_S = 600
WAIT_FOR_DATA_S = 1
CALL_TIMEOUT_S = 20
DIFFERENCE_PAGES = 20
CHANNEL_DIALOGS = 100
CHANNEL_READ = 100
MESSAGE_KINDS = ("message", "messageService")
SIZE_LOOKUPS = 20
VOICE = "voiceDocument"
NO_SIZE = ("CHANNEL_PRIVATE", "CHANNEL_INVALID", "CHAT_ID_INVALID", "PEER_ID_INVALID", "CHAT_ADMIN_REQUIRED")


class Names:
    def __init__(self) -> None:
        self.titles: dict[str, str] = {}
        self.kinds: dict[str, str] = {}
        self.members: dict[str, int] = {}
        self.asked: set[str] = set()

    def absorb(self, users: list[dict[str, Any]] | None, chats: list[dict[str, Any]] | None) -> None:
        for user in users or []:
            if isinstance(user, dict) and user.get("_") == "user":
                key = f"user:{user['id']}"
                self.titles[key] = tg.person_name(user)
                self.kinds[key] = "bot" if user.get("bot") else "user"
        for chat in chats or []:
            if not isinstance(chat, dict) or "id" not in chat:
                continue
            key = f"channel:{chat['id']}" if chat.get("_", "").startswith("channel") else f"chat:{chat['id']}"
            if chat.get("title"):
                self.titles[key] = chat["title"]
            if isinstance(chat.get("participants_count"), int):
                self.members[key] = chat["participants_count"]
            self.kinds[key] = "group" if key.startswith("chat:") else ("channel" if chat.get("broadcast") else "supergroup")

    def kind(self, key: str) -> str:
        if key in self.kinds:
            return self.kinds[key]
        return "user" if key.startswith("user:") else "group" if key.startswith("chat:") else "supergroup"


def learn_size(client: Any, key: str, names: Names) -> int | None:
    if key in names.members:
        return names.members[key]
    if key.startswith("user:") or names.kind(key) == "channel" or key in names.asked or len(names.asked) >= SIZE_LOOKUPS:
        return None
    names.asked.add(key)
    if key.startswith("channel:") and key not in (client.store.data.get("peers") or {}):
        return None
    try:
        size = tg.chat_info(client, key).get("members")
    except Exception as error:
        if getattr(error, "message", None) in NO_SIZE:
            return None
        raise
    if isinstance(size, int) and size > 0:
        names.members[key] = size
    return names.members.get(key)


def learn_sizes(client: Any, wanted: list[str], names: Names) -> dict[str, int]:
    found = {key: learn_size(client, key, names) for key in wanted}
    return {key: size for key, size in found.items() if size}


def merged_save(store: Any, path: Path, writer: Callable[[Path, str], None]) -> Callable[[], None]:
    def save() -> None:
        try:
            disk = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        except (OSError, json.JSONDecodeError):
            disk = {}
        merged = dict(store.data)
        merged["peers"] = {**(disk.get("peers") or {}), **(store.data.get("peers") or {})}
        merged["keys"] = {**(disk.get("keys") or {}), **(store.data.get("keys") or {})}
        merged["authorized_dcs"] = sorted(set(disk.get("authorized_dcs") or []) | set(store.data.get("authorized_dcs") or []))
        store.data["peers"] = merged["peers"]
        writer(path, json.dumps(merged, indent=2))

    return save


def message_event(message: dict[str, Any], names: Names, pts: int | None = None) -> dict[str, Any] | None:
    if message.get("_") not in MESSAGE_KINDS or "peer_id" not in message:
        return None
    chat = tg.peer_key(message["peer_id"])
    sender = tg.peer_key(message["from_id"]) if message.get("from_id") else chat
    out = bool(message.get("out"))
    voice = tg.voice_of(message)
    file = None if voice else tg.file_attachment(message)
    return {
        **({VOICE: voice, "attachments": [tg.voice_attachment(message["id"], voice)]} if voice else {}),
        **({"attachments": [file]} if file else {}),
        "type": "message",
        "chat": chat,
        "kind": names.kind(chat),
        "title": names.titles.get(chat),
        "members": names.members.get(chat),
        "id": str(message["id"]),
        "at": tg.iso(message.get("date")),
        "from": "me" if out else names.titles.get(sender, sender),
        "fromId": sender,
        "fromMe": out,
        "text": tg.text_of(message),
        "mentioned": bool(message.get("mentioned")),
        "replyTo": (message.get("reply_to") or {}).get("reply_to_msg_id"),
        "pts": pts,
        "date": message.get("date"),
        **({"content": sent} if (sent := tg.content_of(message, names.titles)) else {}),
    }


def with_voice(event: dict[str, Any], keeper: tg.VoiceKeeper | None) -> dict[str, Any]:
    document = event.pop(VOICE, None)
    if document and keeper:
        event["attachments"] = [keeper.keep(event["chat"], event["id"], document)]
    return event


def short_event(update: dict[str, Any], names: Names, own: str) -> dict[str, Any]:
    if update["_"] == "updateShortMessage":
        peer = {"_": "peerUser", "user_id": update["user_id"]}
        sender = {"_": "peerUser", "user_id": int(own.split(":")[1])} if update.get("out") else peer
    else:
        peer = {"_": "peerChat", "chat_id": update["chat_id"]}
        sender = {"_": "peerUser", "user_id": update["from_id"]}
    message = {"_": "message", "id": update["id"], "peer_id": peer, "from_id": sender, "out": update.get("out"), "mentioned": update.get("mentioned"), "date": update.get("date"), "message": update.get("message", ""), "reply_to": update.get("reply_to")}
    return message_event(message, names, update.get("pts")) or {}


def events_of(update: dict[str, Any], names: Names, own: str) -> list[dict[str, Any]]:
    kind = update.get("_")
    if kind in ("updates", "updatesCombined"):
        names.absorb(update.get("users"), update.get("chats"))
        return [e for inner in update.get("updates", []) for e in events_of(inner, names, own)]
    if kind == "updateShort":
        return events_of(update.get("update") or {}, names, own)
    if kind in ("updateShortMessage", "updateShortChatMessage"):
        event = short_event(update, names, own)
        return [event] if event else []
    if kind == "updateNewMessage":
        event = message_event(update.get("message") or {}, names, update.get("pts"))
        return [event] if event else []
    if kind == "updateNewChannelMessage":
        event = message_event(update.get("message") or {}, names)
        return [event] if event else []
    if kind == "updatesTooLong":
        return [{"type": "closed", "reason": "updatesTooLong"}, {"type": "open", "reason": "updatesTooLong"}]
    return []


def own_person(client: Any) -> dict[str, Any]:
    me = client.call({"_": "users.getUsers", "id": [{"_": "inputUserSelf"}]})[0]
    active = [u.get("username") for u in me.get("usernames") or [] if isinstance(u, dict) and u.get("active")]
    return {"own": f"user:{me['id']}", "ownHandle": me.get("username") or (active[0] if active else None), "ownName": " ".join(p for p in (me.get("first_name"), me.get("last_name")) if p) or None}


def primed(client: Any) -> Names:
    names = Names()
    _, users, chats, _ = tg.dialogs(client, CHANNEL_DIALOGS)
    names.absorb(list(users.values()), list(chats.values()))
    return names


def watch(client: Any, emit: Callable[[dict[str, Any]], None], seconds: float, transport_error: type[Exception], wanted: list[str] | None = None, keeper: tg.VoiceKeeper | None = None) -> dict[str, Any]:
    names = primed(client)
    sizes = learn_sizes(client, wanted or [], names)
    person = own_person(client)
    own = person["own"]
    state = client.call({"_": "updates.getState"})
    session = client.session
    emit({"type": "open", "pts": state.get("pts"), "date": state.get("date"), **person})
    if sizes:
        emit({"type": "sizes", "sizes": sizes})
    sock = session.conn.sock
    sock.settimeout(CALL_TIMEOUT_S)
    started = time.time()
    deadline = started + seconds if seconds else None
    last_ping = last_state = started
    heard = 0
    try:
        while deadline is None or time.time() < deadline:
            now = time.time()
            if now - last_ping > PING_EVERY_S:
                session._send(tg_ping(), True)
                last_ping = now
            if now - last_state > STATE_EVERY_S:
                client.call({"_": "updates.getState"})
                last_state = now
            readable, _, _ = select.select([sock], [], [], WAIT_FOR_DATA_S)
            if readable:
                session._receive(None, None)
            session._flush_acks()
            while session.updates:
                for event in events_of(session.updates.pop(0), names, own):
                    heard += event.get("type") == "message"
                    if event.get("fromMe") and event.get("members") is None:
                        event["members"] = learn_size(client, event["chat"], names)
                    emit(with_voice(event, keeper))
    except (OSError, transport_error) as error:
        emit({"type": "closed", "reason": str(error)[:200]})
        return {"ok": False, "code": "platformError", "detail": f"Telegram's connection dropped: {error}", "heard": heard, "watchedSeconds": round(time.time() - started)}
    return {"ok": True, "heard": heard, "watchedSeconds": round(time.time() - started)}


def tg_ping() -> bytes:
    import telegramClient

    return telegramClient.encode({"_": "ping", "ping_id": secrets.randbits(63)}, "X")


def difference(client: Any, saved: dict[str, Any], names: Names) -> tuple[list[dict[str, Any]], bool]:
    pts, date = int(saved.get("pts") or 0), int(saved.get("date") or 0)
    found: list[dict[str, Any]] = []
    for _ in range(DIFFERENCE_PAGES):
        answer = client.call({"_": "updates.getDifference", "pts": pts, "date": date, "qts": 0})
        kind = answer.get("_")
        if kind == "updates.differenceEmpty":
            return found, False
        if kind == "updates.differenceTooLong":
            return found, True
        client.remember_peers(answer.get("users", []), answer.get("chats", []))
        names.absorb(answer.get("users"), answer.get("chats"))
        found.extend(e for e in (message_event(m, names) for m in answer.get("new_messages", [])) if e)
        for update in answer.get("other_updates", []):
            found.extend(e for e in events_of(update, names, "") if e.get("type") == "message")
        state = answer.get("state") if kind == "updates.difference" else answer.get("intermediate_state")
        if not state:
            return found, False
        pts, date = state.get("pts", pts), state.get("date", date)
        if kind == "updates.difference":
            return found, False
    return found, False


def channel_reads(client: Any, rows: list[dict[str, Any]], saved: dict[str, str], names: Names) -> tuple[list[dict[str, Any]], dict[str, str]]:
    found: list[dict[str, Any]] = []
    positions: dict[str, str] = {}
    for dialog in rows:
        key = tg.peer_key(dialog["peer"])
        if not key.startswith("channel:") or key not in saved:
            continue
        after = int(saved[key] or 0)
        if dialog.get("top_message", 0) <= after:
            continue
        result = client.call({"_": "messages.getHistory", "peer": client.input_peer(key), "offset_id": 0, "offset_date": 0, "add_offset": 0, "limit": CHANNEL_READ, "max_id": 0, "min_id": after, "hash": 0})
        names.absorb(result.get("users"), result.get("chats"))
        got = [e for e in (message_event(m, names) for m in reversed(result.get("messages", []))) if e]
        found.extend(got)
        if got:
            positions[key] = max((e["id"] for e in got), key=int)
    return found, positions


def catch_up(client: Any, saved_state: str | None, saved_channels: dict[str, str], wanted: list[str] | None = None, keeper: tg.VoiceKeeper | None = None) -> dict[str, Any]:
    names = Names()
    rows, users, chats, _ = tg.dialogs(client, CHANNEL_DIALOGS)
    names.absorb(list(users.values()), list(chats.values()))
    sizes = learn_sizes(client, wanted or [], names)
    try:
        saved = json.loads(saved_state) if saved_state else None
    except json.JSONDecodeError:
        saved = None
    found: list[dict[str, Any]] = []
    too_long = False
    if isinstance(saved, dict) and saved.get("pts"):
        found, too_long = difference(client, saved, names)
    channel_found, channels = channel_reads(client, rows, saved_channels, names)
    state = client.call({"_": "updates.getState"})
    return {"ok": True, "method": "updates.getDifference", "messages": [with_voice(e, keeper) for e in found + channel_found], "state": {"pts": state.get("pts"), "date": state.get("date")}, "channels": channels, "sizes": sizes, "tooLong": too_long, "hadPosition": bool(saved)}


def send_text(client: Any, key: str, text: str, reply_to: int | None = None) -> dict[str, Any]:
    request: dict[str, Any] = {"_": "messages.sendMessage", "peer": client.input_peer(key), "message": text, "random_id": secrets.randbits(63)}
    if reply_to:
        request["reply_to"] = {"_": "inputReplyToMessage", "reply_to_msg_id": int(reply_to)}
    result = client.call(request)
    sent_id = result.get("id") if result.get("_") == "updateShortSentMessage" else None
    for update in result.get("updates", []) if isinstance(result, dict) else []:
        if update.get("_") in ("updateNewMessage", "updateNewChannelMessage"):
            sent_id = (update.get("message") or {}).get("id", sent_id)
        elif update.get("_") == "updateMessageID" and sent_id is None:
            sent_id = update.get("id")
    return {"id": str(sent_id) if sent_id is not None else None, "at": tg.iso(result.get("date") or int(time.time())), "answer": result.get("_")}
