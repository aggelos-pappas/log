from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from platformKit import content, media

PEER_KEY = re.compile(r"^(user|chat|channel):\d+$")
INVITE = re.compile(r"(?:t\.me/(?:\+|joinchat/)|^\+)([A-Za-z0-9_-]{8,})")
USERNAME = re.compile(r"^(?:@|https?://t\.me/|t\.me/)([A-Za-z][A-Za-z0-9_]{3,31})/?$")
PAGE = 100
FIND_LIMIT = 500


class ChatRefused(Exception):
    def __init__(self, code: str, detail: str, candidates: list[dict[str, Any]] | None = None):
        super().__init__(detail)
        self.code, self.detail, self.candidates = code, detail, candidates or []


def iso(stamp: int | None) -> str | None:
    if not stamp:
        return None
    return datetime.fromtimestamp(stamp, tz=timezone.utc).isoformat().replace("+00:00", "Z")


def peer_key(peer: dict[str, Any]) -> str:
    if peer["_"] == "peerUser":
        return f"user:{peer['user_id']}"
    if peer["_"] == "peerChat":
        return f"chat:{peer['chat_id']}"
    return f"channel:{peer['channel_id']}"


def person_name(user: dict[str, Any]) -> str:
    return " ".join(p for p in (user.get("first_name"), user.get("last_name")) if p) or user.get("username") or f"user:{user.get('id')}"


def kind_of(key: str, chat: dict[str, Any] | None, user: dict[str, Any] | None) -> str:
    if key.startswith("user"):
        return "bot" if user and user.get("bot") else "user"
    if key.startswith("chat"):
        return "group"
    if chat and chat.get("broadcast"):
        return "channel"
    return "supergroup"


def chat_row(key: str, users: dict[int, Any], chats: dict[int, Any]) -> dict[str, Any]:
    number = int(key.split(":")[1])
    user = users.get(number) if key.startswith("user") else None
    chat = chats.get(number) if not key.startswith("user") else None
    title = person_name(user) if user else (chat or {}).get("title") or key
    username = (user or chat or {}).get("username")
    row: dict[str, Any] = {"id": key, "kind": kind_of(key, chat, user), "title": title, "username": username}
    if chat:
        row["members"] = chat.get("participants_count")
        row["left"] = bool(chat.get("left")) or chat.get("_") in ("chatForbidden", "channelForbidden")
        row["creator"] = bool(chat.get("creator"))
    return row


def titles_of(page: dict[str, Any]) -> dict[str, str]:
    people = {f"user:{u['id']}": person_name(u) for u in page.get("users", []) if u.get("id")}
    rooms = {f"{kind}:{c['id']}": str(c["title"]) for c in page.get("chats", []) if c.get("title") for kind in ("chat", "channel")}
    return people | rooms


def content_of(message: dict[str, Any], titles: dict[str, str]) -> list[dict[str, Any]]:
    return content.told(content.telegram(message, titles.get, peer_key))


def voice_of(message: dict[str, Any]) -> dict[str, Any] | None:
    found = message.get("media") or {}
    document = found.get("document") if found.get("_") == "messageMediaDocument" else None
    if not isinstance(document, dict) or document.get("_") != "document":
        return None
    voice = any(a.get("_") == "documentAttributeAudio" and a.get("voice") for a in document.get("attributes") or [] if isinstance(a, dict))
    return document if voice else None


def voice_attachment(message_id: Any, document: dict[str, Any]) -> dict[str, Any]:
    seconds = next((a.get("duration") for a in document.get("attributes") or [] if a.get("_") == "documentAttributeAudio"), None)
    return {"name": f"voice_{message_id}.ogg", "type": str(document.get("mime_type") or "audio/ogg"), **({"duration": seconds} if seconds else {})}


class VoiceKeeper:
    def __init__(self, client: Any, spec: dict[str, Any]) -> None:
        self.client, self.spec, self.refused = client, spec, ""

    def keep(self, chat: str, message_id: Any, document: dict[str, Any]) -> dict[str, Any]:
        plain = voice_attachment(message_id, document)
        path = media.audio_path(self.spec, chat, str(message_id), plain["name"])
        if path.is_file() and path.stat().st_size:
            return {**plain, "path": str(path)}
        if self.refused:
            return {**plain, "error": self.refused}
        if int(document.get("size") or 0) > media.VISUAL_MAX_BYTES:
            return {**plain, "error": f"the voice note is over the {media.VISUAL_MAX_BYTES // 1024 // 1024} MB kept"}
        location = {"_": "inputDocumentFileLocation", "id": document["id"], "access_hash": document["access_hash"], "file_reference": document["file_reference"], "thumb_size": ""}
        try:
            data = self.client.download(location, int(document["dc_id"]))
        except (Exception, SystemExit) as error:
            said = f"Telegram didn't give the voice note: {str(error)[:160]}"
            if "FLOOD" in str(error).upper():
                self.refused = said
            return {**plain, "error": said}
        if not data:
            return {**plain, "error": "the voice note came back empty"}
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return {**plain, "path": str(path)}


def file_attachment(message: dict[str, Any]) -> dict[str, Any] | None:
    found = message.get("media") or {}
    number = message.get("id")
    if found.get("_") == "messageMediaPhoto" and (found.get("photo") or {}).get("_") == "photo":
        return {"name": f"photo_{number}.jpg", "type": "image/jpeg"}
    document = found.get("document") if found.get("_") == "messageMediaDocument" else None
    if not isinstance(document, dict) or document.get("_") != "document":
        return None
    kind = str(document.get("mime_type") or "application/octet-stream")
    if kind.startswith("audio/"):
        return None
    named = next((a.get("file_name") for a in document.get("attributes") or [] if a.get("_") == "documentAttributeFilename"), None)
    return {"name": str(named or f"{kind.split('/')[0]}_{number}"), "type": kind}


PICTURE_SIDE = 800
PICTURE_BYTES = 380 * 1024
PICTURES_PER_RUN = 12


def size_bytes(size: dict[str, Any]) -> int:
    return int(max(size.get("sizes") or [size.get("size") or 0]))


def best_size(sizes: list[dict[str, Any]] | None) -> str | None:
    drawn = [s for s in sizes or [] if s.get("_") in ("photoSize", "photoSizeProgressive") and size_bytes(s) <= PICTURE_BYTES]
    fitting = [s for s in drawn if max(int(s["w"]), int(s["h"])) <= PICTURE_SIDE]
    if fitting:
        return str(max(fitting, key=lambda s: int(s["w"]) * int(s["h"]))["type"])
    return str(min(drawn, key=lambda s: int(s["w"]) * int(s["h"]))["type"]) if drawn else None


def picture_place(message: dict[str, Any]) -> tuple[dict[str, Any], int] | None:
    found = message.get("media") or {}
    shown = found.get("webpage") if found.get("_") == "messageMediaWebPage" else found if found.get("_") == "messageMediaPhoto" else None
    photo = (shown or {}).get("photo")
    if isinstance(photo, dict) and photo.get("_") == "photo":
        size = best_size(photo.get("sizes"))
        return ({"_": "inputPhotoFileLocation", "id": photo["id"], "access_hash": photo["access_hash"], "file_reference": photo["file_reference"], "thumb_size": size}, int(photo["dc_id"])) if size else None
    document = found.get("document") if found.get("_") == "messageMediaDocument" else None
    if not isinstance(document, dict) or document.get("_") != "document":
        return None
    whole = document.get("mime_type") in ("image/jpeg", "image/png", "image/webp", "image/gif") and int(document.get("size") or 0) <= PICTURE_BYTES
    size = "" if whole else best_size(document.get("thumbs"))
    if size is None:
        return None
    return {"_": "inputDocumentFileLocation", "id": document["id"], "access_hash": document["access_hash"], "file_reference": document["file_reference"], "thumb_size": size}, int(document["dc_id"])


def page_named(client: Any, key: str, numbers: list[int]) -> dict[str, Any]:
    wanted = [{"_": "inputMessageID", "id": number} for number in numbers]
    if key.startswith("channel:"):
        return client.call({"_": "channels.getMessages", "channel": input_channel(client, key), "id": wanted})
    return client.call({"_": "messages.getMessages", "id": wanted})


def pictures(client: Any, asked: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    import base64

    chats: dict[str, list[int]] = {}
    for one in asked[:PICTURES_PER_RUN]:
        key, number = str(one.get("chat") or ""), str(one.get("id") or "")
        if PEER_KEY.match(key) and number.isdigit():
            chats.setdefault(key, []).append(int(number))
    out: list[dict[str, Any]] = []
    contents: list[dict[str, Any]] = []
    for key, numbers in chats.items():
        if key.startswith("channel:") and key not in (client.store.data.get("peers") or {}):
            continue
        page = page_named(client, key, numbers)
        titles = titles_of(page)
        for message in page.get("messages", []):
            if message.get("_") == "messageEmpty" or (message.get("peer_id") and peer_key(message["peer_id"]) != key):
                continue
            contents.append({"chat": key, "id": str(message["id"]), "content": content_of(message, titles)})
            place = picture_place(message)
            if not place:
                continue
            try:
                data = client.download(*place)
            except SystemExit:
                continue
            if data:
                out.append({"chat": key, "id": str(message["id"]), "pictureData": base64.b64encode(data).decode("ascii")})
    return {"pictures": out, "contents": contents}


def text_of(message: dict[str, Any]) -> str:
    voice = voice_of(message)
    if voice:
        return media.text_with_audio(message.get("message"), [voice_attachment(message.get("id"), voice)])
    if message.get("message"):
        return message["message"]
    if message.get("media"):
        return f"[{message['media'].get('_', 'media')}]"
    if message.get("action"):
        return f"[{message['action'].get('_', 'action')}]"
    return ""


def dialogs(client: Any, limit: int, archived: bool = False) -> tuple[list[dict[str, Any]], dict[int, Any], dict[int, Any], dict[tuple[str, int], Any]]:
    users: dict[int, Any] = {}
    chats: dict[int, Any] = {}
    messages: dict[tuple[str, int], Any] = {}
    rows: list[dict[str, Any]] = []
    offset_date, offset_id, offset_peer = 0, 0, {"_": "inputPeerEmpty"}
    while len(rows) < limit:
        method: dict[str, Any] = {"_": "messages.getDialogs", "offset_date": offset_date, "offset_id": offset_id, "offset_peer": offset_peer, "limit": min(PAGE, limit - len(rows)), "hash": 0}
        if archived:
            method["folder_id"] = 1
        page = client.call(method)
        client.remember_peers(page.get("users", []), page.get("chats", []))
        users.update({u["id"]: u for u in page.get("users", [])})
        chats.update({c["id"]: c for c in page.get("chats", [])})
        for m in page.get("messages", []):
            if "peer_id" in m:
                messages[(peer_key(m["peer_id"]), m["id"])] = m
        listed = [d for d in page.get("dialogs", []) if d.get("_") == "dialog"]
        rows.extend(listed)
        if page.get("_") != "messages.dialogsSlice" or not listed:
            break
        last = listed[-1]
        top = messages.get((peer_key(last["peer"]), last["top_message"]))
        if not top:
            break
        offset_date, offset_id = top.get("date", 0), top["id"]
        offset_peer = client.input_peer(peer_key(last["peer"]))
    return rows, users, chats, messages


def chat_list(client: Any, limit: int, archived: bool = False) -> list[dict[str, Any]]:
    rows, users, chats, messages = dialogs(client, limit, archived)
    return chat_rows(rows, users, chats, messages)


def chat_rows(rows: list[dict[str, Any]], users: dict[int, Any], chats: dict[int, Any], messages: dict[tuple[str, int], Any]) -> list[dict[str, Any]]:
    out = []
    for dialog in rows:
        key = peer_key(dialog["peer"])
        row = chat_row(key, users, chats)
        top = messages.get((key, dialog["top_message"]))
        row["unread"] = dialog.get("unread_count", 0)
        row["pinned"] = bool(dialog.get("pinned"))
        row["lastAt"] = iso(top.get("date")) if top else None
        row["last"] = text_of(top)[:160] if top else None
        out.append(row)
    return out


PHOTOS_PER_RUN = 20


def profile_photos(client: Any, users: dict[int, Any], skip: set[str], most: int = PHOTOS_PER_RUN, first: set[int] | None = None) -> list[dict[str, Any]]:
    import base64

    out: list[dict[str, Any]] = []
    for user_id, user in sorted(users.items(), key=lambda pair: 0 if pair[0] in (first or set()) else 1):
        if len(out) >= most:
            break
        photo = user.get("photo") or {}
        if user.get("self") or user.get("bot") or photo.get("_") != "userProfilePhoto" or f"user:{user_id}" in skip:
            continue
        location = {"_": "inputPeerPhotoFileLocation", "peer": client.input_peer(f"user:{user_id}"), "photo_id": photo["photo_id"]}
        try:
            data = client.download(location, int(photo["dc_id"]))
        except Exception as error:
            if "FLOOD" in str(error).upper():
                break
            continue
        if data:
            out.append({"userId": f"user:{user_id}", "handle": user.get("username"), "name": person_name(user), "pictureData": base64.b64encode(data).decode("ascii")})
    return out


def face_peer(client: Any, chat: str, number: int, key: str, who: dict[str, Any]) -> dict[str, Any]:
    if who.get("_") == "user" and who.get("min"):
        return {"_": "inputPeerUserFromMessage", "peer": client.input_peer(chat), "msg_id": number, "user_id": who["id"]}
    if key in (client.store.data.get("peers") or {}):
        return client.input_peer(key)
    if who.get("_") == "user":
        return {"_": "inputPeerUser", "user_id": who["id"], "access_hash": who["access_hash"]}
    return {"_": "inputPeerChannel", "channel_id": who["id"], "access_hash": who["access_hash"]}


def faces(client: Any, asked: list[dict[str, Any]]) -> list[dict[str, Any]]:
    import base64

    chats: dict[str, dict[int, str]] = {}
    for one in asked[:PICTURES_PER_RUN]:
        key, number, user = str(one.get("chat") or ""), str(one.get("id") or ""), str(one.get("user") or "")
        if PEER_KEY.match(key) and PEER_KEY.match(user) and number.isdigit():
            chats.setdefault(key, {})[int(number)] = user
    out: list[dict[str, Any]] = []
    for chat, wanted in chats.items():
        if chat.startswith("channel:") and chat not in (client.store.data.get("peers") or {}):
            continue
        page = page_named(client, chat, list(wanted))
        known = {f"user:{u['id']}": u for u in page.get("users", [])} | {f"channel:{c['id']}": c for c in page.get("chats", [])}
        for number, user in wanted.items():
            who = known.get(user)
            if not who:
                continue
            photo = who.get("photo") or {}
            if photo.get("_") not in ("userProfilePhoto", "chatPhoto"):
                out.append({"userId": user})
                continue
            try:
                data = client.download({"_": "inputPeerPhotoFileLocation", "peer": face_peer(client, chat, number, user, who), "photo_id": photo["photo_id"]}, int(photo["dc_id"]))
            except SystemExit:
                continue
            except Exception as error:
                if "FLOOD" in str(error).upper():
                    raise
                continue
            if data:
                out.append({"userId": user, "pictureData": base64.b64encode(data).decode("ascii")})
    return out


def chat_list_with_photos(client: Any, limit: int, archived: bool, skip: set[str]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    rows, users, chats, messages = dialogs(client, limit, archived)
    dm_users = {d["peer"]["user_id"] for d in rows if d.get("peer", {}).get("_") == "peerUser"}
    return chat_rows(rows, users, chats, messages), profile_photos(client, users, skip, first=dm_users)


def normalized(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip().casefold()


def find_chat(client: Any, said: str) -> dict[str, Any]:
    said = said.strip()
    if not said:
        raise ChatRefused("inputInvalid", "give --chat: its id (channel:123), @username, t.me link or its title")
    if PEER_KEY.match(said):
        if said.startswith("chat:") or said in client.store.data.get("peers", {}):
            return {"id": said, "kind": "group" if said.startswith("chat:") else ("user" if said.startswith("user:") else "supergroup"), "title": said}
        listed = chat_list(client, FIND_LIMIT)
        for row in listed:
            if row["id"] == said:
                return row
        raise ChatRefused("chatNotFound", f"{said} is not among the account's {len(listed)} newest chats, so Telegram gave no access hash for it")
    named = USERNAME.match(said)
    if named:
        resolved = client.call({"_": "contacts.resolveUsername", "username": named.group(1)})
        client.remember_peers(resolved.get("users", []), resolved.get("chats", []))
        key = peer_key(resolved["peer"])
        return chat_row(key, {u["id"]: u for u in resolved.get("users", [])}, {c["id"]: c for c in resolved.get("chats", [])})
    listed = chat_list(client, FIND_LIMIT)
    wanted = normalized(said)
    exact = [r for r in listed if normalized(r["title"]) == wanted]
    found = exact or [r for r in listed if wanted in normalized(r["title"])]
    if len(found) == 1:
        return found[0]
    if not found:
        raise ChatRefused("chatNotFound", f"no chat among the account's {len(listed)} newest is titled \"{said}\"")
    raise ChatRefused("chatAmbiguous", f"{len(found)} chats match \"{said}\": give its id", [{"id": r["id"], "kind": r["kind"], "title": r["title"]} for r in found[:12]])


def history(client: Any, key: str, limit: int, offset_id: int = 0, keeper: VoiceKeeper | None = None) -> list[dict[str, Any]]:
    result = client.call({"_": "messages.getHistory", "peer": client.input_peer(key), "offset_id": offset_id, "offset_date": 0, "add_offset": 0, "limit": min(limit, PAGE), "max_id": 0, "min_id": 0, "hash": 0})
    client.remember_peers(result.get("users", []), result.get("chats", []))
    users = {u["id"]: u for u in result.get("users", [])}
    chats = {c["id"]: c for c in result.get("chats", [])}
    titles = titles_of(result)
    out = []
    for m in reversed(result.get("messages", [])):
        if m.get("_") == "messageEmpty":
            continue
        sender_key = peer_key(m["from_id"]) if m.get("from_id") else peer_key(m["peer_id"])
        sender = "me" if m.get("out") else chat_row(sender_key, users, chats)["title"]
        voice = voice_of(m)
        file = None if voice else file_attachment(m)
        heard = {"attachments": [keeper.keep(key, m["id"], voice) if keeper else voice_attachment(m["id"], voice)]} if voice else {"attachments": [file]} if file else {}
        out.append({"id": str(m["id"]), "at": iso(m.get("date")), "from": sender, "fromId": sender_key, "fromMe": bool(m.get("out")), "text": text_of(m), "replyTo": (m.get("reply_to") or {}).get("reply_to_msg_id"), "media": (m.get("media") or {}).get("_"), "action": (m.get("action") or {}).get("_"), **({"content": sent} if (sent := content_of(m, titles)) else {}), **heard})
    return out


def input_channel(client: Any, key: str) -> dict[str, Any]:
    peer = client.input_peer(key)
    return {"_": "inputChannel", "channel_id": peer["channel_id"], "access_hash": peer["access_hash"]}


def chat_info(client: Any, key: str) -> dict[str, Any]:
    if key.startswith("channel:"):
        full = client.call({"_": "channels.getFullChannel", "channel": input_channel(client, key)})
    elif key.startswith("chat:"):
        full = client.call({"_": "messages.getFullChat", "chat_id": int(key.split(":")[1])})
    else:
        raise ChatRefused("notAGroup", f"{key} is a person, not a group or channel")
    client.remember_peers(full.get("users", []), full.get("chats", []))
    chats = {c["id"]: c for c in full.get("chats", [])}
    row = chat_row(key, {u["id"]: u for u in full.get("users", [])}, chats)
    body = full.get("full_chat", {})
    row["about"] = body.get("about")
    row["members"] = body.get("participants_count") or row.get("members") or len((body.get("participants") or {}).get("participants", []) or [])
    return row


def left_state(client: Any, key: str) -> dict[str, Any]:
    if key.startswith("channel:"):
        answer = client.call({"_": "channels.getChannels", "id": [input_channel(client, key)]})
    else:
        answer = client.call({"_": "messages.getChats", "id": [int(key.split(":")[1])]})
    chat = next(iter(answer.get("chats", [])), {})
    return {"method": "channels.getChannels" if key.startswith("channel:") else "messages.getChats", "constructor": chat.get("_"), "left": bool(chat.get("left")) or chat.get("_") in ("chatForbidden", "channelForbidden"), "deactivated": bool(chat.get("deactivated"))}


def updates_shape(result: Any) -> dict[str, Any]:
    if not isinstance(result, dict):
        return {"constructor": type(result).__name__}
    return {"constructor": result.get("_"), "updates": [u.get("_") for u in result.get("updates", []) if isinstance(u, dict)], "chats": [{"id": c.get("id"), "constructor": c.get("_"), "left": bool(c.get("left"))} for c in result.get("chats", []) if isinstance(c, dict)]}


def evidence(spec: dict[str, Any], action: str, record: dict[str, Any], writer: Any) -> str:
    folder = Path(spec["stateRoot"]) / spec["account"] / "runs"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())}-{action}.json"
    writer(path, json.dumps(record, indent=1, ensure_ascii=False, default=str))
    return str(path)


def substitute(client: Any, value: Any) -> Any:
    if isinstance(value, dict):
        if set(value) == {"$peer"}:
            return client.input_peer(str(value["$peer"]))
        if set(value) == {"$channel"}:
            return input_channel(client, str(value["$channel"]))
        if set(value) == {"$user"}:
            peer = client.input_peer(str(value["$user"]))
            return {"_": "inputUserSelf"} if peer["_"] == "inputPeerSelf" else {"_": "inputUser", "user_id": peer["user_id"], "access_hash": peer["access_hash"]}
        return {k: substitute(client, v) for k, v in value.items()}
    if isinstance(value, list):
        return [substitute(client, v) for v in value]
    return value


PRIVATE_FIELDS = frozenset({"phone", "access_hash", "file_reference"})


def without_private(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: without_private(v) for k, v in value.items() if k not in PRIVATE_FIELDS}
    if isinstance(value, list):
        return [without_private(v) for v in value]
    return value
