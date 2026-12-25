from __future__ import annotations

import asyncio
import base64
import json
import random
import re
import threading
import time
import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT.parent / "vendor"
for p in (str(ROOT), str(VENDOR / "endcord")):
    if p not in sys.path:
        sys.path.insert(0, p)

from platformKit import content, engine as kit
from platformKit import media
from platformKit import reactions
from discordApi import browserGateway, browserIdentity, browserRest, voiceRoom
from logHome import log_home
from identity import accountRoute

PLATFORM = "discord"
LIBRARY = "vendor/endcord"
WRITES: tuple[str, ...] = ("send", "delete", "react", "voice", "openDm", "friend", "room")
SEARCH_PAGE = 25


identity: dict[str, Any] | None = None
launched = browserIdentity.launch()


CLIENTS: dict[str, Any] = {}
CLIENTS_LOCK = threading.Lock()


def client_of(token: str) -> Any:
    if identity is None:
        raise SystemExit("templateStale: no recording of this account's browser")
    key = f"{token}\u0000{json.dumps(identity, sort_keys=True, default=str)}"
    with CLIENTS_LOCK:
        held = CLIENTS.get(key)
        if held is not None:
            return held
        client = browserRest.browser_discord(token, identity, launched)
        CLIENTS.clear()
        CLIENTS[key] = client
        return client


def with_identity(action: Any) -> Any:
    async def run(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
        global identity
        driver = str(spec.get("browserDriver") or "") or None
        identity = browserIdentity.load(str(spec.get("stateRoot") or ""), str(spec.get("account") or ""), driver=driver) if spec.get("stateRoot") and spec.get("account") else None
        if identity is None:
            return {"ok": False, "code": "templateStale", "detail": f"no recording of {spec.get('account') or 'this account'}'s own browser{f' ({driver})' if driver else ''} to talk to Discord as: sign in once in its browser (log inspect start --account <a>, then close it), so its headers are recorded", "loginState": "unknown"}
        mismatched = browserIdentity.problems(identity, driver)
        if mismatched:
            identity = None
            return {"ok": False, "code": "identityMismatch", "detail": f"the engine would not talk to Discord as {spec.get('account') or 'this account'}'s own browser{f' ({driver})' if driver else ''}: {'; '.join(mismatched)}", "loginState": "unknown"}
        return await action(spec, cookies)
    return run


def me_of(token: str) -> tuple[int | None, Any]:
    try:
        client = client_of(token)
    except SystemExit as e:
        return (401 if str(e).startswith("Unauthorized") else None), str(e).splitlines()[0]
    data, status = client.request("GET", "/api/v9/users/@me", None, client.header)
    if status == 200:
        return status, json.loads(data)
    return status, data


async def ping(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account (discord.com localStorage token)", "loginState": "unknown"}
    status, me = await asyncio.to_thread(me_of, token)
    if status in (401, 403):
        return {"ok": False, "code": "sessionDead", "detail": f"Discord's /api/v9/users/@me answered {status}", "loginState": "loggedOut", "httpStatus": status}
    if status == 429:
        return {"ok": False, "code": "rateLimited", "detail": "Discord's /api/v9/users/@me answered 429", "loginState": "unknown", "httpStatus": 429, "event": "throttled"}
    if status != 200 or not isinstance(me, dict):
        return {"ok": False, "code": "platformError", "detail": f"Discord's /api/v9/users/@me answered {status}", "loginState": "unknown", "httpStatus": status}
    return {"ok": True, "loginState": "loggedIn", "httpStatus": 200, "screenName": me.get("username"), "userId": me.get("id"), "globalName": me.get("global_name"), "verified": me.get("verified"), "mfaEnabled": me.get("mfa_enabled"), "avatar": me.get("avatar")}


def open_client(token: str) -> tuple[Any, dict[str, Any] | None]:
    try:
        return client_of(token), None
    except SystemExit as e:
        if str(e).startswith("Unauthorized"):
            return None, {"ok": False, "code": "sessionDead", "detail": "Discord answered 401 to the session", "loginState": "loggedOut", "httpStatus": 401}
        return None, {"ok": False, "code": "platformError", "detail": str(e).splitlines()[0], "loginState": "unknown"}


CHAT_CLOSED = ("50001", "10003")


def chat_closed(status: int, said: str) -> bool:
    return status in (403, 404) and any(re.search(rf'"code": ?{code}\b', said) for code in CHAT_CLOSED)


def refusal_of(status: int, answer: Any, where: str) -> dict[str, Any]:
    said = (answer.decode("utf-8", "replace") if isinstance(answer, bytes) else str(answer or "")).strip()[:300]
    detail = f"Discord answered {status} to {where}{f': {said}' if said else ''}: the read stopped there, nothing more was read and nothing retried (rule 94)"
    if status == 429:
        return {"ok": False, "code": "rateLimited", "detail": detail, "loginState": "loggedIn", "httpStatus": status, "event": "throttled", "answer": said}
    if status == 401:
        return {"ok": False, "code": "sessionDead", "detail": detail, "loginState": "loggedOut", "httpStatus": status, "answer": said}
    return {"ok": False, "code": "platformError", "detail": detail, "loginState": "loggedIn", "httpStatus": status, "answer": said}


def picture_of(user_id: Any, avatar: Any) -> str | None:
    if not user_id or not isinstance(avatar, str) or not re.fullmatch(r"(a_)?[0-9a-f]{32}", avatar):
        return None
    return f"https://cdn.discordapp.com/avatars/{user_id}/{avatar}.png?size=128"


def with_avatars(page: list[dict[str, Any]], raw: Any) -> list[dict[str, Any]]:
    avatars = {str(m.get("id")): (m.get("author") or {}).get("avatar") for m in raw or [] if isinstance(m, dict)}
    for m in page:
        if isinstance(m, dict) and not m.get("avatar") and avatars.get(str(m.get("id"))):
            m["avatar"] = avatars[str(m.get("id"))]
    return page


def avatar_in(d: dict[str, Any]) -> Any:
    return d.get("avatar") or (d.get("author") or {}).get("avatar")


def attachments_of(embeds: Any) -> list[dict[str, Any]]:
    return [{k: e.get(k) for k in ("name", "type", "url", "duration", "size") if e.get(k) is not None} for e in embeds or [] if isinstance(e, dict) and e.get("name") and e.get("url")]


def with_content(page: list[dict[str, Any]], raw: Any) -> list[dict[str, Any]]:
    sent = {str(d.get("id")): content.told(content.discord(d)) for d in raw or [] if isinstance(d, dict)}
    for m in page:
        if sent.get(str(m.get("id"))):
            m["sentContent"] = sent[str(m["id"])]
    return page


def forwarded_of(d: dict[str, Any]) -> dict[str, Any]:
    snapshot = ((d.get("message_snapshots") or [{}])[0] or {}).get("message") or {}
    if not snapshot or d.get("content") or d.get("attachments"):
        return d
    return {**d, "content": f"[Forwarded]: {snapshot.get('content') or ''}".strip(), "attachments": snapshot.get("attachments") or [], "embeds": snapshot.get("embeds") or d.get("embeds") or []}


def sticker_text(d: dict[str, Any]) -> str:
    return " ".join(f"(sticker: {s['name']})" for s in (d.get("sticker_items") or d.get("stickers") or []) if isinstance(s, dict) and s.get("name"))


def with_stickers(text: str, d: dict[str, Any]) -> str:
    return " ".join(part for part in (text, sticker_text(d)) if part)


def raw_attachments_of(d: dict[str, Any]) -> list[dict[str, Any]]:
    return [{k: v for k, v in raw_fields(a) if v is not None} for a in d.get("attachments") or [] if isinstance(a, dict) and a.get("filename") and a.get("url")]


def raw_fields(a: dict[str, Any]) -> tuple[tuple[str, Any], ...]:
    return (("name", a.get("filename")), ("type", a.get("content_type")), ("url", a.get("url")), ("size", a.get("size")), ("duration", round(a["duration_secs"]) if a.get("duration_secs") else None), ("waveform", True if a.get("waveform") else None))


def is_audio(attachment: dict[str, Any], flags: int | None = None) -> bool:
    return media.is_audio(attachment, flags)


def text_of(content: str | None, attachments: list[dict[str, Any]], flags: int | None = None) -> str:
    return media.text_with_audio(content, attachments, flags)


def plain_embeds(embeds: Any) -> list[dict[str, Any]]:
    return [{k: e.get(k) for k in ("title", "description", "url") if e.get(k)} for e in embeds or [] if isinstance(e, dict) and not e.get("name")]


def audio_file_of(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachment: dict[str, Any]) -> dict[str, Any]:
    path = media.audio_path(spec, channel_id, message_id, str(attachment.get("name") or "audio"))
    if path.is_file() and path.stat().st_size:
        return {**attachment, "path": str(path)}
    saved = client.get_file(str(attachment["url"]), str(path.parent), path.name)
    if not saved or not Path(saved).is_file():
        return {**attachment, "error": "Discord's CDN didn't send the file"}
    return {**attachment, "path": str(saved)}


def visual_file_of(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachment: dict[str, Any]) -> dict[str, Any]:
    kept = audio_file_of(client, spec, channel_id, message_id, attachment)
    path = Path(str(kept.get("path") or ""))
    if kept.get("path") and path.is_file() and path.stat().st_size > media.VISUAL_MAX_BYTES:
        path.unlink()
        return {**attachment, "error": f"the file is over the {media.VISUAL_MAX_BYTES // 1024 // 1024} MB kept"}
    return media.checked(kept, media.visual_problem)


def text_file_of(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachment: dict[str, Any]) -> dict[str, Any]:
    if attachment.get("size") and int(attachment["size"]) > media.TEXT_MAX_BYTES:
        return media.not_opened(attachment) | {"error": f"the file is over the {media.TEXT_MAX_BYTES // 1024 // 1024} MB a text file may be"}
    kept = media.checked(audio_file_of(client, spec, channel_id, message_id, attachment), media.text_problem)
    out = {k: v for k, v in kept.items() if k != "url"}
    return out | {"preview": media.text_preview(Path(kept["path"]))} if kept.get("path") else out


def saved_files(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachments: list[dict[str, Any]], flags: int | None = None) -> list[dict[str, Any]]:
    return [text_file_of(client, spec, channel_id, message_id, a) if media.is_text_file(a) else media.not_opened(a) for a in attachments if not is_audio(a, flags) and not media.is_visual(a)]


def with_visuals(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [visual_file_of(client, spec, channel_id, message_id, a) if media.is_visual(a) else a for a in attachments]


def saved_audio(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachments: list[dict[str, Any]], flags: int | None = None) -> list[dict[str, Any]]:
    return [audio_file_of(client, spec, channel_id, message_id, a) for a in attachments if is_audio(a, flags)]


def dms_of(client: Any) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    data, status = client.request("GET", f"/api/v9/users/{client.my_id}/channels", None, client.header)
    if not status:
        return [], {"ok": False, "code": "platformError", "detail": "Discord didn't answer /users/@me/channels (the network dropped)", "loginState": "unknown"}
    if status != 200:
        return [], refusal_of(status, data, "/users/@me/channels")
    dms = []
    for dm in json.loads(data):
        recipients = [{"id": r["id"], "username": r["username"], "global_name": r.get("global_name"), **({"picture": p} if (p := picture_of(r["id"], r.get("avatar"))) else {})} for r in dm.get("recipients") or []]
        name = dm["name"] if "name" in dm else (recipients[0].get("global_name") if recipients else None)
        dms.append({"id": dm["id"], "type": dm["type"], "recipients": recipients, "name": name, "lastMessageId": str(dm.get("last_message_id") or "") or None})
    return dms, None


SERVERS_FRESH_SECONDS = 24 * 3600
SERVER_READ_SPACING = 1.5
TEXT_CHANNELS = (0, 5, 15, 16)


def servers_path(spec: dict[str, Any]) -> Path:
    return log_home() / "discord" / re.sub(r"[^0-9A-Za-z_-]", "_", str(spec.get("account") or "account")) / "servers.json"


def server_channels_of(client: Any, spec: dict[str, Any]) -> tuple[list[dict[str, Any]], str | None]:
    from logDb import engineStore

    path = servers_path(spec)
    kept = engineStore.load("discordServers", path) or {}
    try:
        if time.time() - float(kept.get("savedAt") or 0) < SERVERS_FRESH_SECONDS:
            return kept.get("channels") or [], None
    except (TypeError, ValueError):
        kept = {}
    data, status = client.request("GET", "/api/v9/users/@me/guilds", None, client.header)
    if status != 200:
        return (kept.get("channels") or []), f"Discord answered {status or 'nothing'} to /users/@me/guilds"
    channels: list[dict[str, Any]] = []
    skipped: list[str] = []
    for number, guild in enumerate(json.loads(data)):
        if number:
            time.sleep(SERVER_READ_SPACING)
        found = client.get_channels(guild["id"])
        if found is None:
            skipped.append(str(guild.get("name")))
            continue
        channels += [{"id": c["id"], "kind": "channel", "name": f"{guild.get('name')} #{c['name']}", "members": [], "server": guild.get("name"), "serverId": guild["id"], "serverIcon": guild.get("icon")} for c in found if c.get("type") in TEXT_CHANNELS]
    engineStore.save("discordServers", path, {"savedAt": time.time() if not skipped else 0, "channels": channels})
    return channels, (f"Discord didn't answer the channels of {', '.join(skipped)}, so those servers are left out until the next read" if skipped else None)


def save_servers_from(socket: Any, spec: dict[str, Any]) -> int:
    channels = [{"id": str(c["id"]), "kind": "channel", "name": f"{g.get('name')} #{c['name']}", "members": [], "server": g.get("name"), "serverId": str(g.get("guild_id")), "serverIcon": g.get("icon")} for g in (getattr(socket, "guilds", None) or []) for c in (g.get("channels") or []) if c.get("type") in TEXT_CHANNELS]
    if not channels:
        return 0
    from logDb import engineStore

    engineStore.save("discordServers", servers_path(spec), {"savedAt": time.time(), "from": "gateway", "channels": channels})
    return len(channels)


def chats_of(token: str, spec: dict[str, Any] | None = None) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    dms, refused = dms_of(client)
    if refused:
        return refused
    kinds = {1: "dm", 3: "group"}
    chats = [{"id": d["id"], "kind": kinds.get(d["type"], str(d["type"])), "name": d["name"], "members": [r.get("global_name") or r["username"] for r in d["recipients"]], "people": [{"userId": str(r["id"]), "handle": r["username"], "name": r.get("global_name"), "pictureUrl": r["picture"]} for r in d["recipients"] if r.get("picture")], "lastMessageId": d.get("lastMessageId")} for d in dms]
    if (spec or {}).get("dmsOnly") is True:
        return {"ok": True, "loginState": "loggedIn", "chats": chats}
    channels, problem = server_channels_of(client, spec or {})
    return {"ok": True, "loginState": "loggedIn", "chats": chats + channels + kept_threads(spec or {}), **({"serversProblem": problem} if problem else {})}


MEDIA_LINK = re.compile(r"^https?://\S+?\.(mp4|mov|gif|jpe?g|png|webp)(\?\S*)?$", re.I)
OUTGOING_MEDIA = log_home() / "discord" / "media" / "outgoing"


def media_file_of(link: str) -> Path:
    import hashlib

    OUTGOING_MEDIA.mkdir(parents=True, exist_ok=True)
    path = OUTGOING_MEDIA / f"{hashlib.sha1(link.encode()).hexdigest()[:16]}{Path(link.split('?')[0]).suffix.lower()}"
    if not path.exists():
        path.write_bytes(accountRoute.download(link, "discord"))
    return path


def attached_media(client: Any, channel: str, text: str) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    link = text.strip()
    if not MEDIA_LINK.match(link):
        return [], None
    path = media_file_of(link)
    slot, code = client.request_attachment_url(channel, str(path), f"meme{path.suffix}")
    if code or not slot:
        return [], {"ok": False, "code": "sendFailed", "detail": f"Discord gave no upload slot for {path.name} (code {code}): nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
    if not client.upload_attachment(slot["upload_url"], str(path)):
        return [], {"ok": False, "code": "sendFailed", "detail": f"the upload of {path.name} to Discord failed: nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
    print(f"media link {link} sent as an attachment, not as text ({path.stat().st_size} bytes)", file=sys.stderr, flush=True)
    return [{"upload_url": slot["upload_url"], "upload_filename": slot["upload_filename"], "name": f"meme{path.suffix}"}], None


FILE_ROOTS = [Path(os.environ.get("LOG_OUTBOX") or log_home() / "outbox"), log_home()]
FILE_MAX_BYTES = 10 * 1024 * 1024


def file_allowed(path: Path) -> str | None:
    resolved = path.resolve()
    if not any(resolved.is_relative_to(root.resolve()) for root in FILE_ROOTS):
        return f"{path} isn't in OUTBOX or ~/.logCli, so it isn't sent"
    if not resolved.is_file():
        return f"{path} isn't a file"
    if resolved.stat().st_size > FILE_MAX_BYTES:
        return f"{path.name} is over Discord's {FILE_MAX_BYTES // 1024 // 1024} MB upload limit"
    return None


def attached_files(client: Any, channel: str, paths: list[str]) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    out: list[dict[str, Any]] = []
    for raw in paths:
        path = Path(raw)
        problem = file_allowed(path)
        if problem:
            return [], {"ok": False, "code": "fileRefused", "detail": f"{problem}: nothing was sent", "loginState": "loggedIn", "channelId": channel}
        slot, code = client.request_attachment_url(channel, str(path), path.name)
        if code or not slot:
            return [], {"ok": False, "code": "sendFailed", "detail": f"Discord gave no upload slot for {path.name} (code {code}): nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
        if not client.upload_attachment(slot["upload_url"], str(path)):
            return [], {"ok": False, "code": "sendFailed", "detail": f"the upload of {path.name} to Discord failed: nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
        print(f"file {path.name} uploaded ({path.stat().st_size} bytes)", file=sys.stderr, flush=True)
        out.append({"upload_url": slot["upload_url"], "upload_filename": slot["upload_filename"], "name": path.name})
    return out, None


TYPING_REFRESH_SECONDS = 8.0


def typing_seconds(text: str) -> float:
    return random.uniform(min(12.0, 1.5 + len(text) / 9), min(20.0, 3.0 + len(text) / 6))


def heard_in(log: str, offset: int, chat: str) -> Any:
    marker = f" chat {chat} · "

    def heard() -> str:
        try:
            with open(log, "rb") as f:
                f.seek(max(0, offset))
                lines = f.read().decode("utf-8", errors="replace").splitlines()
        except OSError:
            return ""
        return next((line for line in lines if marker in line), "")

    return heard


def typed(client: Any, channel: str, text: str, sleep: Any = time.sleep, heard: Any = None) -> dict[str, Any] | None:
    left = typing_seconds(text)
    while left > 0:
        answer = client.send_typing(channel)
        if answer is None:
            return {"ok": False, "code": "platformError", "detail": f"Discord didn't answer the typing signal in channel {channel}, so nothing was sent", "loginState": "unknown", "event": "dropped", "channelId": channel}
        if answer is False:
            return {"ok": False, "code": "sendFailed", "detail": f"Discord refused the typing signal in channel {channel}, so nothing was sent; nothing is retried (rule 94)", "loginState": "loggedIn", "event": "throttled", "channelId": channel}
        step = min(left, TYPING_REFRESH_SECONDS)
        sleep(step)
        left -= step
        said = heard() if heard else ""
        if said:
            return {"ok": False, "code": "chatMovedOn", "detail": f"they wrote while this was being typed, so it wasn't sent: {said.strip()}", "loginState": "loggedIn", "event": "held", "channelId": channel}
    return None


def send_refusal(status: int, said: str) -> dict[str, Any]:
    if "captcha" in said:
        return {"ok": False, "code": "captchaRequired", "detail": f"Discord asked for a captcha before taking the message ({status}): the owner sends this one from the app; nothing retried (rule 94)", "loginState": "loggedIn", "httpStatus": status, "event": "throttled", "answer": said}
    closed = next((c for c in ("50007", "50278") if f'"code": {c}' in said or f'"code":{c}' in said), None)
    if closed:
        return {"ok": False, "code": "dmClosed", "detail": f"Discord won't deliver a DM to this person ({status} {closed}: {said[:160]}): a friend request is the way in", "loginState": "loggedIn", "httpStatus": status, "answer": said}
    return {**refusal_of(status, said.encode(), "the message"), "code": "rateLimited" if status == 429 else "sendRefused"}


def send_of(token: str, channel: str, text: str, paths: list[str] | None = None, sleep: Any = time.sleep, heard: Any = None, reply_to: str | None = None) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    target = channel
    if not channel.isdigit():
        dms, refused = dms_of(client)
        if refused:
            return refused
        named = [d for d in dms if (d["name"] or "").strip().lower() == channel.strip().lower()]
        if len(named) != 1:
            return {"ok": False, "code": "chatNotFound" if not named else "chatAmbiguous", "detail": f"{len(named)} of the account's DMs and groups are called {channel!r}", "loginState": "loggedIn"}
        target = named[0]["id"]
    files, failed = attached_media(client, target, text)
    if failed:
        return failed
    documents, failed = attached_files(client, target, paths or [])
    if failed:
        return failed
    content = "" if files and not documents else text
    if content.strip():
        refused = typed(client, target, content, sleep, heard)
        if refused:
            return refused
    sent = client.send_message(target, content, reply_id=reply_to or None, reply_channel_id=target if reply_to else None, attachments=(files + documents) or None)
    if not sent:
        status, body = getattr(client, "last_answer", None) or (None, None)
        said = (body.decode("utf-8", "replace") if isinstance(body, bytes) else str(body or "")).strip()[:300]
        if status and status >= 400:
            return {**send_refusal(status, said), "channelId": target}
        return {"ok": False, "code": "sendFailed", "detail": f"Discord didn't take the message in channel {target}", "loginState": "loggedIn", "event": "dropped", "channelId": target}
    return {"ok": True, "loginState": "loggedIn", "event": "sent", "channelId": sent["channel_id"], "messageId": sent["id"], "timestamp": sent["timestamp"], "content": sent["content"]}


def history_of(client: Any, channel_id: str, limit: int, pause: float, before: str | None = None, after: str | None = None) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    from endcord.message import prepare_messages

    out: list[dict[str, Any]] = []
    while len(out) < limit:
        asked = min(100, limit - len(out))
        url = f"/api/v9/channels/{channel_id}/messages?limit={asked}" + (f"&after={after}" if after else f"&before={before}" if before else "")
        data, status = client.request("GET", url, None, client.header)
        if not status:
            return out, {"refused": False, "detail": f"channel {channel_id} messages: the network dropped, Discord didn't answer"}
        if status != 200:
            said = (data.decode("utf-8", "replace") if isinstance(data, bytes) else str(data or "")).strip()[:300]
            if chat_closed(status, said):
                return out, {"refused": False, "code": "chatClosed", "detail": f"this account can't read channel {channel_id} any more (Discord answered {status}: {said}): only this chat is closed, so go on with the others"}
            return out, {"refused": True, **refusal_of(status, data, f"channel {channel_id} messages")}
        raw = json.loads(data)
        page = with_content(with_avatars(prepare_messages(raw), raw), raw)
        out = page + out if after else out + page
        if len(page) < asked:
            break
        if after:
            after = page[0]["id"]
        else:
            before = page[-1]["id"]
        time.sleep(pause)
    return out, None


def exported_message(m: dict[str, Any], me: str) -> dict[str, Any]:
    attachments = attachments_of(m.get("embeds"))
    out = {"id": m["id"], "at": m["timestamp"], "from": m.get("global_name") or m["username"], "fromMe": str(m["user_id"]) == me, "text": with_stickers(text_of(m["content"], attachments), m)}
    if attachments:
        out["attachments"] = [{k: v for k, v in a.items() if k != "url"} for a in attachments]
    return out


def exported_of(d: dict[str, Any], messages: list[dict[str, Any]], me: str) -> dict[str, Any]:
    kinds = {1: "dm", 3: "group"}
    return {
        "id": d["id"],
        "kind": kinds.get(d["type"], str(d["type"])),
        "name": d["name"],
        "members": [r.get("global_name") or r["username"] for r in d["recipients"]],
        "messages": [exported_message(m, me) for m in reversed(messages)],
    }


def export_of(token: str, per_chat: int, pause: float) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    dms, refused = dms_of(client)
    if refused:
        return refused
    me = str(client.my_id)
    conversations, problems = [], []
    for index, d in enumerate(dms, 1):
        messages, stop = history_of(client, d["id"], per_chat, pause)
        conversations.append(exported_of(d, messages, me))
        if stop and stop["refused"]:
            answer = {k: v for k, v in stop.items() if k != "refused"}
            print(json.dumps({"liveEvent": "progress", "line": f"discord export {index}/{len(dms)}: stopped, {answer['detail']}"}), file=sys.stderr, flush=True)
            return {**answer, "stopped": {"conversationId": d["id"], "name": d["name"], "httpStatus": answer["httpStatus"], "answer": answer["answer"], "read": len(messages), "conversationsLeft": len(dms) - index}, "conversations": conversations, "problems": problems}
        if stop:
            problems.append({"id": d["id"], "problem": stop["detail"]})
        print(json.dumps({"liveEvent": "progress", "line": f"discord export {index}/{len(dms)}: {len(messages)} message(s)"}), file=sys.stderr, flush=True)
        time.sleep(pause)
    return {"ok": True, "loginState": "loggedIn", "conversations": conversations, "problems": problems}


async def export(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(export_of, token, int(spec.get("limit") or 200), float(spec.get("pause") or 0.4))


def read_of(token: str, channel: str, limit: int, after: str | None, spec: dict[str, Any] | None = None, before: str | None = None) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    spec = spec or {}
    messages, stop = history_of(client, channel, limit, 0.4, before, after)
    refused = {k: v for k, v in stop.items() if k != "refused"} if stop and stop["refused"] else None
    if refused and not messages:
        return refused
    if stop and not messages:
        return {"ok": False, "code": stop.get("code") or "platformError", "detail": stop["detail"], "loginState": "loggedIn" if stop.get("code") else "unknown"}
    me = str(client.my_id)
    picked = list(reversed(messages))
    said = {"httpStatus": refused["httpStatus"], **({"event": refused["event"]} if refused.get("event") else {})} if refused else {}
    return {"ok": True, "loginState": "loggedIn", "channelId": channel, **({"stopped": stop["detail"], **said} if stop else {}), "messages": [read_message(client, spec, channel, m, me) for m in picked]}


def mentioned_of(mentions: Any) -> dict[str, Any]:
    named = {str(u["id"]): u.get("global_name") or u.get("username") for u in mentions or [] if isinstance(u, dict) and u.get("id") and (u.get("global_name") or u.get("username"))}
    return {"mentioned": named} if named else {}


def replied_of(referenced: Any, me: str) -> dict[str, Any]:
    if not isinstance(referenced, dict):
        return {}
    author = referenced.get("author") or {}
    who = author.get("global_name") or author.get("username") or referenced.get("global_name") or referenced.get("username")
    sender = str(author.get("id") or referenced.get("user_id") or "")
    return {"replyFrom": "you" if sender and sender == me else who, "replyText": str(referenced.get("content") or "")[:200]} if who or sender else {}


def read_message(client: Any, spec: dict[str, Any], channel: str, m: dict[str, Any], me: str) -> dict[str, Any]:
    attachments = attachments_of(m.get("embeds"))
    flags = m.get("flags")
    out = {"id": m["id"], "at": m["timestamp"], "from": m.get("global_name") or m["username"], "fromId": str(m["user_id"]), **({"fromPicture": p} if (p := picture_of(m["user_id"], avatar_in(m))) else {}), "bot": bool(m.get("bot")), "fromMe": str(m["user_id"]) == me, "replyTo": (m.get("referenced_message") or {}).get("id") or (m.get("message_reference") or {}).get("message_id"), **replied_of(m.get("referenced_message"), me), **mentioned_of(m.get("mentions")), "text": with_stickers(text_of(m["content"], attachments, flags), m), "embeds": plain_embeds(m.get("embeds")), "attachments": attachments, **({"content": m["sentContent"]} if m.get("sentContent") else {})}
    if spec.get("saveAudio") is not False and any(is_audio(a, flags) for a in attachments):
        out["audio"] = saved_audio(client, spec, channel, str(m["id"]), attachments, flags)
    if spec.get("saveImages") is not False and any(media.is_visual(a) for a in attachments):
        out["images"] = saved_images(client, spec, channel, str(m["id"]), attachments)
    if spec.get("saveImages") is not False and any(not is_audio(a, flags) and not media.is_visual(a) for a in attachments):
        out["files"] = saved_files(client, spec, channel, str(m["id"]), attachments, flags)
    return out


def saved_images(client: Any, spec: dict[str, Any], channel_id: str, message_id: str, attachments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{k: v for k, v in kept.items() if k != "url"} for kept in with_visuals(client, spec, channel_id, message_id, attachments) if media.is_visual(kept)]


async def read(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    channel = str(spec.get("channel") or "").strip()
    if not channel.isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "read needs a channel id"}
    after = str(spec.get("after") or "").strip() or None
    before = str(spec.get("before") or "").strip() or None
    if before and after:
        return {"ok": False, "code": "inputInvalid", "detail": "give before or after, not both", "loginState": "unknown"}
    return await asyncio.to_thread(read_of, token, channel, int(spec.get("limit") or 20), after, spec, before)


PICTURE_SIDE = 800
PICTURE_BYTES = 760 * 1024
PICTURE_PAGE = 50
PICTURE_READS = 4
PICTURES_PER_RUN = 12


def fitted(url: str, wide: Any, tall: Any) -> str:
    try:
        shrink = min(1.0, PICTURE_SIDE / max(int(wide), int(tall)))
        size = f"&width={max(1, round(int(wide) * shrink))}&height={max(1, round(int(tall) * shrink))}"
    except (TypeError, ValueError, ZeroDivisionError):
        size = ""
    return f"{url}{'' if '?' in url else '?'}&format=webp{size}"


def drawn_url(d: dict[str, Any], n: int) -> str | None:
    drawn = content.pictured(content.discord(d))
    shown = drawn[n] if 0 <= n < len(drawn) else {}
    url = shown.get(content.FETCH)
    return fitted(str(url), shown.get("width"), shown.get("height")) if url and "/attachments/" in str(url) else url


def named_in_channel(client: Any, channel: str, wanted: set[str]) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    found: list[dict[str, Any]] = []
    left = set(wanted)
    for turn in range(PICTURE_READS):
        if not left:
            break
        if turn:
            time.sleep(0.4)
        newest = max(left, key=int)
        data, status = client.request("GET", f"/api/v9/channels/{channel}/messages?limit={PICTURE_PAGE if len(left) > 1 else 1}&before={int(newest) + 1}", None, client.header)
        if not status:
            return found, None
        if status != 200:
            said = data.decode("utf-8", "replace") if isinstance(data, bytes) else str(data or "")
            return found, None if chat_closed(status, said) else refusal_of(status, data, f"channel {channel} messages")
        for d in json.loads(data):
            if str(d.get("id")) in left:
                left.discard(str(d["id"]))
                found.append(d)
        left.discard(newest)
    return found, None


def picture_bytes(client: Any, url: str) -> bytes:
    import tempfile

    with tempfile.TemporaryDirectory(prefix="logPicture") as folder:
        saved = client.get_file(url, folder, "picture.webp")
        return Path(saved).read_bytes() if saved else b""


def pictures_of_messages(token: str, asked: list[dict[str, Any]]) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    channels: dict[str, dict[str, list[int]]] = {}
    for one in asked[:PICTURES_PER_RUN]:
        chat, message = str(one.get("chat") or ""), str(one.get("id") or "")
        if chat.isdigit() and message.isdigit():
            channels.setdefault(chat, {}).setdefault(message, []).append(int(one.get("n") or 0))
    out: list[dict[str, Any]] = []
    contents: list[dict[str, Any]] = []
    for channel, wanted in channels.items():
        named, refused = named_in_channel(client, channel, set(wanted))
        if refused:
            return refused
        for d in named:
            message = str(d["id"])
            contents.append({"chat": channel, "id": message, "content": content.told(content.discord(d))})
            for n in wanted[message]:
                url = drawn_url(d, n)
                data = picture_bytes(client, url) if url else b""
                if 0 < len(data) <= PICTURE_BYTES:
                    out.append({"chat": channel, "id": message, "n": n, "pictureData": base64.b64encode(data).decode("ascii")})
    return {"ok": True, "loginState": "loggedIn", "pictures": out, "contents": contents}


def faces_of_people(token: str, asked: list[dict[str, Any]]) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    channels: dict[str, dict[str, str]] = {}
    for one in asked[:PICTURES_PER_RUN]:
        chat, message, user = str(one.get("chat") or ""), str(one.get("id") or ""), str(one.get("user") or "")
        if chat.isdigit() and message.isdigit() and user:
            channels.setdefault(chat, {})[message] = user
    out: list[dict[str, Any]] = []
    for channel, wanted in channels.items():
        named, refused = named_in_channel(client, channel, set(wanted))
        if refused:
            return refused
        for d in named:
            author = d.get("author") or {}
            user = wanted[str(d["id"])]
            if user.isdigit() and str(author.get("id")) != user:
                continue
            url = picture_of(author.get("id"), author.get("avatar"))
            out.append({"userId": user, **({"pictureUrl": url} if url else {})})
    return {"ok": True, "loginState": "loggedIn", "faces": out}


async def faces(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(faces_of_people, token, [one for one in spec.get("messages") or [] if isinstance(one, dict)])


async def pictures(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(pictures_of_messages, token, [one for one in spec.get("messages") or [] if isinstance(one, dict)])


def live(event: dict[str, Any]) -> None:
    print(json.dumps({"liveEvent": event}, default=str), flush=True)


def watch_of(token: str, seconds: float, spec: dict[str, Any]) -> dict[str, Any]:
    socket = browserGateway.BrowserGateway(token, identity, launched)
    threading.Thread(target=socket.connect, daemon=True).start()
    started = time.time()
    while not socket.get_ready():
        if socket.get_state() == 0:
            closed = socket.get_messages() or {}
            detail = str((closed.get("d") or {}).get("detail") or "")
            if socket.dead():
                return {"ok": False, "code": "sessionDead", "detail": f"Discord's gateway closed with 4004 (authentication failed) before READY{f': {detail}' if detail else ''}", "loginState": "loggedOut"}
            return {"ok": False, "code": "platformError", "detail": f"Discord's gateway closed before READY{f': {detail}' if detail else ''}", "loginState": "unknown"}
        if time.time() - started > 45:
            socket.stop()
            return {"ok": False, "code": "platformError", "detail": "Discord's gateway didn't send READY within 45 s", "loginState": "unknown"}
        time.sleep(0.2)
    me = str(socket.get_my_id())
    save_servers_from(socket, spec)
    live({"kind": "open", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "detail": "wss://gateway.discord.gg open, every message pushed as it lands"})
    room = voiceRoom.Room(socket, log_home(), str(spec.get("account") or "account"), str(((identity or {}).get("headers") or {}).get("user-agent") or ""), live, lambda user: room_name_of(token, user))
    try:
        return watched(token, seconds, spec, socket, room, me, started)
    finally:
        room.close()


def room_name_of(token: str, user: str) -> str:
    found = member_of(token, {"user": user})
    row = (found.get("members") or [{}])[0] if found.get("ok") else {}
    return str(row.get("globalName") or row.get("username") or "")


def watched(token: str, seconds: float, spec: dict[str, Any], socket: Any, room: Any, me: str, started: float) -> dict[str, Any]:
    count = 0
    rest = None
    while not seconds or time.time() - started < seconds:
        room.tick()
        event = socket.get_messages()
        if event is None:
            if socket.get_state() == 0:
                live({"kind": "closed", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "detail": "the gateway closed"})
                break
            time.sleep(0.05)
            continue
        if event.get("op") == "CLOSED":
            live({"kind": "closed", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "detail": str((event.get("d") or {}).get("detail") or "the gateway closed")})
            if socket.dead():
                return {"ok": False, "code": "sessionDead", "detail": "Discord's gateway closed with 4004 (authentication failed)", "loginState": "loggedOut", "messages": count}
            break
        if event.get("op") in ("VOICE_STATE_UPDATE", "VOICE_SERVER_UPDATE", "CALL_CREATE", "CALL_UPDATE", "CALL_DELETE"):
            room.on_event(event)
            continue
        if event.get("op") == "TYPING_START":
            t = event.get("d") or {}
            if str(t.get("user_id")) != me and not t.get("guild_id") and t.get("channel_id"):
                live({"kind": "typing", "channelId": t.get("channel_id"), "fromId": str(t.get("user_id")), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(float(t.get("timestamp") or time.time())))})
            continue
        if event.get("op") != "MESSAGE_CREATE":
            continue
        sent = content.told(content.discord(event.get("d") or {}))
        d = forwarded_of(event.get("d") or {})
        count += 1
        attachments = raw_attachments_of(d)
        audio: list[dict[str, Any]] = []
        flags = d.get("flags")
        if any(is_audio(a, flags) for a in attachments):
            rest = rest or open_client(token)[0]
            audio = saved_audio(rest, spec, str(d.get("channel_id")), str(d.get("id")), attachments, flags) if rest else [{**a, "error": "no REST session to fetch it"} for a in attachments if is_audio(a, flags)]
        to_me = not d.get("guild_id") or any(str(u.get("id")) == me for u in (d.get("mentions") or []) if isinstance(u, dict)) or str((d.get("referenced_message") or {}).get("user_id")) == me
        if to_me and str(d.get("user_id")) != me and any(media.is_visual(a) for a in attachments):
            rest = rest or open_client(token)[0]
            attachments = with_visuals(rest, spec, str(d.get("channel_id")), str(d.get("id")), attachments) if rest else [{**a, "error": "no REST session to fetch it"} if media.is_visual(a) else a for a in attachments]
        live({"kind": "message", "channelId": d.get("channel_id"), "guildId": d.get("guild_id"), "id": d.get("id"), "at": d.get("timestamp"), "from": d.get("global_name") or d.get("username"), "fromId": str(d.get("user_id")), **({"fromPicture": p} if (p := picture_of(d.get("user_id"), avatar_in(d))) else {}), "fromMe": str(d.get("user_id")) == me, "bot": bool(d.get("bot")), "replyTo": (d.get("referenced_message") or {}).get("id"), "mentionsMe": any(str(u.get("id")) == me for u in (d.get("mentions") or []) if isinstance(u, dict)), "repliesToMe": str((d.get("referenced_message") or {}).get("user_id")) == me, "text": with_stickers(text_of(content.discord_words(d), attachments, d.get("flags")), d), **({"attachments": attachments} if attachments else {}), **({"audio": audio} if audio else {}), **({"content": sent} if sent else {})})
    return {"ok": True, "loginState": "loggedIn", "messages": count, "seconds": round(time.time() - started)}


async def watch(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(watch_of, token, float(spec.get("seconds") or 0), spec)


async def chats(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(chats_of, token, spec)


async def send(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    channel, text = str(spec.get("channel") or "").strip(), str(spec.get("text") or "")
    if not channel or not text.strip():
        return {"ok": False, "code": "sendInvalid", "detail": "send needs a channel and text"}
    paths = [str(p) for p in spec.get("files") or []]
    hold = spec.get("holdIf") if isinstance(spec.get("holdIf"), dict) else None
    heard = heard_in(str(hold.get("log") or ""), int(hold.get("offset") or 0), str(hold.get("chat") or channel)) if hold and hold.get("log") else None
    reply_to = str(spec.get("replyTo") or "").strip()
    if reply_to and not reply_to.isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "replyTo must be a Discord message id"}
    return await asyncio.to_thread(send_of, token, channel, text, paths, time.sleep, heard, reply_to or None)


def delete_of(token: str, channel: str, message: str) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    data, status = client.request("GET", f"/api/v9/channels/{channel}/messages?around={message}&limit=1", None, client.header)
    if not status:
        return {"ok": False, "code": "platformError", "detail": f"Discord didn't answer the read of message {message}", "loginState": "unknown", "event": "dropped"}
    if status != 200:
        return refusal_of(status, data, f"channel {channel} message {message}")
    found = [m for m in json.loads(data) if str(m.get("id")) == message]
    if not found:
        return {"ok": False, "code": "messageNotFound", "detail": f"message {message} isn't in channel {channel}", "loginState": "loggedIn"}
    if str((found[0].get("author") or {}).get("id")) != str(client.my_id):
        return {"ok": False, "code": "notOwnMessage", "detail": f"message {message} was sent by someone else; only the account's own messages are deleted", "loginState": "loggedIn"}
    deleted = client.delete_message(channel, message)
    if deleted is None:
        return {"ok": False, "code": "deleteFailed", "detail": f"Discord didn't answer the delete of message {message}", "loginState": "unknown", "event": "dropped"}
    if not deleted:
        return {"ok": False, "code": "deleteFailed", "detail": f"Discord refused the delete of message {message}", "loginState": "loggedIn", "event": "throttled"}
    return {"ok": True, "loginState": "loggedIn", "event": "deleted", "channelId": channel, "messageId": message, "content": found[0].get("content") or ""}


async def delete(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    channel, message = str(spec.get("channel") or "").strip(), str(spec.get("message") or "").strip()
    if not channel.isdigit() or not message.isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "delete needs a channel id and a message id"}
    return await asyncio.to_thread(delete_of, token, channel, message)


def react_of(token: str, channel: str, message: str, emoji: str, remove: bool) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    done = client.remove_reaction(channel, message, emoji) if remove else client.send_reaction(channel, message, emoji)
    if done is None:
        return {"ok": False, "code": "reactFailed", "detail": f"Discord didn't answer the reaction on message {message}", "loginState": "unknown", "event": "dropped"}
    if not done:
        return {"ok": False, "code": "reactRefused", "detail": f"Discord refused the reaction {emoji} on message {message}", "loginState": "loggedIn", "event": "throttled"}
    return {"ok": True, "loginState": "loggedIn", "event": "sent", "mode": "react", "removed": remove, "channelId": channel, "messageId": message, "emoji": emoji}


async def react(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    channel, message = str(spec.get("channel") or "").strip(), str(spec.get("message") or "").strip()
    raw = str(spec.get("emoji") or "").strip()
    emoji = raw if ":" in raw.strip(":") else reactions.unicode_of(raw)
    if not channel.isdigit() or not message.isdigit() or not emoji:
        return {"ok": False, "code": "reactInvalid", "detail": "react needs a channel id, a message id and an emoji (unicode, a known name, or a custom one as name:id)"}
    return await asyncio.to_thread(react_of, token, channel, message, emoji, spec.get("remove") is True)


def context_header(location: str | None) -> dict[str, str]:
    said = json.dumps({"location": location} if location else {}, separators=(",", ":"))
    return {"Content-Type": "application/json", "X-Context-Properties": base64.b64encode(said.encode()).decode()}


def open_dm_of(token: str, user: str) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    data, status = client.request("POST", "/api/v9/users/@me/channels", json.dumps({"recipients": [user]}, separators=(",", ":")), context_header(None))
    if not status:
        return {"ok": False, "code": "platformError", "detail": f"Discord didn't answer opening a DM with {user}", "loginState": "unknown", "event": "dropped"}
    if status != 200:
        return refusal_of(status, data, f"opening a DM with {user}")
    answer = json.loads(data)
    recipients = answer.get("recipients") or []
    who = recipients[0] if recipients else {}
    return {"ok": True, "loginState": "loggedIn", "event": "opened", "channelId": str(answer.get("id")), "userId": user, "username": who.get("username"), "globalName": who.get("global_name")}


async def open_dm(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    user = str(spec.get("user") or "").strip()
    if not user.isdigit():
        return {"ok": False, "code": "userInvalid", "detail": "opening a DM needs a Discord user id"}
    return await asyncio.to_thread(open_dm_of, token, user)


def friend_of(token: str, user: str) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    data, status = client.request("PUT", f"/api/v9/users/@me/relationships/{user}", "{}", context_header("User Profile"))
    if not status:
        return {"ok": False, "code": "platformError", "detail": f"Discord didn't answer the friend request to {user}", "loginState": "unknown", "event": "dropped"}
    if status in (200, 204):
        return {"ok": True, "loginState": "loggedIn", "event": "sent", "mode": "friend", "userId": user}
    said = (data.decode("utf-8", "replace") if isinstance(data, bytes) else str(data or ""))
    if "captcha" in said:
        return {"ok": False, "code": "captchaRequired", "detail": f"Discord asked for a captcha before the friend request to {user}: the owner sends this one from the app; nothing retried (rule 94)", "loginState": "loggedIn", "httpStatus": status, "event": "throttled"}
    return refusal_of(status, data, f"the friend request to {user}")


async def friend(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    user = str(spec.get("user") or "").strip()
    if not user.isdigit():
        return {"ok": False, "code": "userInvalid", "detail": "a friend request needs a Discord user id"}
    return await asyncio.to_thread(friend_of, token, user)


def voice_of(token: str, channel: str, path: Path, seconds: float, waveform: str) -> dict[str, Any]:
    from endcord.discord import generate_nonce

    client, failed = open_client(token)
    if failed:
        return failed
    slot, code = client.request_attachment_url(channel, str(path), custom_name="voice-message.ogg")
    if code or not slot:
        return {"ok": False, "code": "voiceNoteRefused", "detail": f"Discord gave no upload slot for the voice note (code {code}): nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
    if not client.upload_attachment(slot["upload_url"], str(path)):
        return {"ok": False, "code": "voiceNoteRefused", "detail": "the upload of the voice note to Discord failed: nothing was sent", "loginState": "loggedIn", "event": "dropped", "channelId": channel}
    body = json.dumps({"channel_id": channel, "content": "", "attachments": [{"id": "0", "filename": "voice-message.ogg", "uploaded_filename": slot["upload_filename"], "duration_secs": seconds, "waveform": waveform}], "message_reference": None, "flags": media.DISCORD_VOICE_FLAG, "type": 0, "sticker_ids": [], "nonce": generate_nonce()})
    data, status = client.request("POST", f"/api/v9/channels/{channel}/messages", body, client.header)
    if not status:
        return {"ok": False, "code": "voiceNoteFailed", "detail": f"Discord didn't answer the voice note in channel {channel}: whether it landed is unknown", "loginState": "unknown", "event": "dropped", "channelId": channel}
    if status != 200:
        refusal = refusal_of(status, data, f"the voice note in channel {channel}")
        return {**refusal, "code": refusal["code"] if refusal["code"] in ("rateLimited", "sessionDead") else "voiceNoteRefused", "event": "throttled"}
    sent = json.loads(data)
    return {"ok": True, "loginState": "loggedIn", "event": "sent", "mode": "voice", "channelId": sent.get("channel_id") or channel, "messageId": sent.get("id"), "timestamp": sent.get("timestamp"), "seconds": seconds, "flags": sent.get("flags")}


async def voice(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    channel = str(spec.get("channel") or "").strip()
    path = media.voice_note_path(spec.get("path"), ".ogg")
    seconds = float(spec.get("seconds") or 0)
    waveform = str(spec.get("waveform") or "")
    if not channel.isdigit() or not path or seconds <= 0 or not waveform:
        return {"ok": False, "code": "voiceNoteInvalid", "detail": "voice needs a channel id and a voice note log made itself (an .ogg under ~/.logCli/voiceNotes, with its seconds and waveform): no other audio is sent"}
    return await asyncio.to_thread(voice_of, token, channel, path, seconds, waveform)


def sound_search_of(client: Any, channel_id: str, pause: float) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    from endcord.message import prepare_messages

    found: list[dict[str, Any]] = []
    offset = 0
    while True:
        url = f"/api/v9/channels/{channel_id}/messages/search?has=sound" + (f"&offset={offset}" if offset else "")
        data, status = client.request("GET", url, None, client.header)
        if not status:
            return found, {"refused": False, "detail": f"channel {channel_id} sound search: the network dropped, Discord didn't answer"}
        if status == 202:
            return found, {"refused": False, "detail": f"channel {channel_id} sound search: Discord answered 202, its search index for this chat isn't built yet"}
        if status != 200:
            return found, {"refused": True, **refusal_of(status, data, f"channel {channel_id} sound search")}
        body = json.loads(data)
        page = with_avatars(prepare_messages([hit[0] for hit in body.get("messages") or [] if hit], have_channel_id=True), [hit[0] for hit in body.get("messages") or [] if hit])
        found.extend(page)
        offset += SEARCH_PAGE
        if not page or offset >= int(body.get("total_results") or 0):
            return found, None
        time.sleep(pause)


def voice_notes_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    pause = float(spec.get("pause") or 1.5)
    wanted = [str(c) for c in spec.get("channels") or [] if str(c).isdigit()]
    if not wanted:
        dms, refused = dms_of(client)
        if refused:
            return refused
        wanted = [d["id"] for d in dms]
    me = str(client.my_id)
    notes: list[dict[str, Any]] = []
    searched: list[str] = []
    problems: list[dict[str, Any]] = []
    for index, channel_id in enumerate(wanted, 1):
        messages, stop = sound_search_of(client, channel_id, pause)
        for m in messages:
            attachments = attachments_of(m.get("embeds"))
            for a in saved_audio(client, spec, channel_id, str(m["id"]), attachments):
                notes.append({"channelId": channel_id, "messageId": str(m["id"]), "at": m["timestamp"], "from": m.get("global_name") or m["username"], "fromMe": str(m["user_id"]) == me, "text": text_of(m["content"], attachments), **{k: v for k, v in a.items() if k != "url"}})
        if stop and stop["refused"]:
            answer = {k: v for k, v in stop.items() if k != "refused"}
            print(json.dumps({"liveEvent": "progress", "line": f"discord voice notes {index}/{len(wanted)}: stopped, {answer['detail']}"}), file=sys.stderr, flush=True)
            return {**answer, "stopped": {"channelId": channel_id, "httpStatus": answer["httpStatus"], "answer": answer["answer"], "channelsLeft": len(wanted) - index}, "notes": notes, "searched": searched, "problems": problems}
        if stop:
            problems.append({"channelId": channel_id, "problem": stop["detail"]})
        else:
            searched.append(channel_id)
        print(json.dumps({"liveEvent": "progress", "line": f"discord voice notes {index}/{len(wanted)}: channel {channel_id}, {len(messages)} with sound"}), file=sys.stderr, flush=True)
        time.sleep(pause)
    return {"ok": True, "loginState": "loggedIn", "notes": notes, "searched": searched, "problems": problems}


async def voice_notes(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    token = cookies.get("token")
    if not token:
        return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
    return await asyncio.to_thread(voice_notes_of, token, spec)


CHANNEL_KINDS = {0: "text", 2: "voice", 4: "category", 5: "announcement", 10: "announcementThread", 11: "thread", 12: "privateThread", 13: "stage", 15: "forum", 16: "media"}
POST_PAGE = 25


def snowflake_time(snowflake: Any) -> str | None:
    try:
        seconds = ((int(snowflake) >> 22) + 1420070400000) / 1000
    except (TypeError, ValueError):
        return None
    return time.strftime("%Y-%m-%dT%H:%M:%S+00:00", time.gmtime(seconds))


def threads_path(spec: dict[str, Any]) -> Path:
    return servers_path(spec).with_name("threads.json")


KEPT_THREADS = 5000


def kept_threads(spec: dict[str, Any]) -> list[dict[str, Any]]:
    from logDb import engineStore

    return list((engineStore.load("discordThreads", threads_path(spec)) or {}).get("threads") or [])


def merge_threads(into: dict[str, Any], held: dict[str, Any]) -> None:
    fresh = {t["id"] for t in into.get("threads") or []}
    into["threads"] = ([t for t in held.get("threads") or [] if t.get("id") not in fresh] + list(into.get("threads") or []))[-KEPT_THREADS:]


def keep_threads(spec: dict[str, Any], found: list[dict[str, Any]]) -> None:
    from logDb import engineStore

    fresh = {t["id"]: t for t in found}
    merged = [t for t in kept_threads(spec) if t["id"] not in fresh] + list(fresh.values())
    engineStore.save("discordThreads", threads_path(spec), {"savedAt": time.time(), "threads": merged[-KEPT_THREADS:]}, merge_threads)


def get_json(client: Any, url: str, where: str) -> tuple[Any, dict[str, Any] | None]:
    data, status = client.request("GET", url, None, client.header)
    if not status:
        return None, {"ok": False, "code": "platformError", "detail": f"Discord didn't answer {where} (the network dropped)", "loginState": "unknown"}
    if status == 202:
        return None, {"ok": False, "code": "platformError", "detail": f"Discord answered 202 to {where}: its search index for this server isn't built yet, try again in a minute", "loginState": "loggedIn"}
    if status != 200:
        return None, refusal_of(status, data, where)
    return json.loads(data), None


def servers_of(token: str) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    guilds, refused = get_json(client, "/api/v9/users/@me/guilds", "/users/@me/guilds")
    if refused:
        return refused
    return {"ok": True, "loginState": "loggedIn", "servers": [{"id": g["id"], "name": g.get("name"), "owner": bool(g.get("owner")), "icon": g.get("icon")} for g in guilds]}


MEMBER_PAGE = 1000
MEMBER_SPACING = 0.35


def member_row(raw: dict[str, Any]) -> dict[str, Any] | None:
    user = raw.get("user") if isinstance(raw.get("user"), dict) else raw
    if not isinstance(user, dict) or not user.get("id"):
        return None
    return {"id": str(user["id"]), "bot": user.get("bot") is True, "username": user.get("username"), "globalName": user.get("global_name")}


def members_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    server = str(spec.get("server") or "")
    if not server.isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "members needs a server id", "loginState": "unknown"}
    pages = max(1, min(int(spec.get("pages") or 1), 20))
    client, failed = open_client(token)
    if failed:
        return failed
    found: list[dict[str, Any]] = []
    after = str(spec.get("after") or "0") or "0"
    read = 0
    stopped = None
    for page in range(pages):
        body, refused = get_json(client, f"/api/v9/guilds/{server}/members?limit={MEMBER_PAGE}&after={after}", f"server {server} members")
        if refused:
            if not found:
                return refused
            stopped = str(refused.get("detail") or "the platform refused the next page")
            break
        read += 1
        rows = [r for r in (member_row(m) for m in (body or []) if isinstance(m, dict)) if r]
        found += rows
        if len(body or []) < MEMBER_PAGE or not rows:
            break
        after = rows[-1]["id"]
        if page + 1 < pages:
            time.sleep(MEMBER_SPACING)
    else:
        stopped = f"the member list is longer than {len(found)}; the next run reads on from the last id"
    return {"ok": True, "loginState": "loggedIn", "serverId": server, "members": found, "requests": read, "stopped": stopped}


def member_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    user = str(spec.get("user") or "")
    if not user.isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "member needs a user id", "loginState": "unknown"}
    client, failed = open_client(token)
    if failed:
        return failed
    body, refused = get_json(client, f"/api/v9/users/{user}", f"user {user}")
    if refused:
        return refused
    row = member_row(body or {})
    if not row:
        return {"ok": False, "code": "platformError", "detail": f"Discord answered nothing readable for user {user}", "loginState": "loggedIn"}
    return {"ok": True, "loginState": "loggedIn", "members": [row], "requests": 1, "stopped": None}


def channels_of(token: str, server: str) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    raw, refused = get_json(client, f"/api/v9/guilds/{server}/channels", f"server {server} channels")
    if refused:
        return refused
    categories = {c["id"]: c.get("name") for c in raw if c.get("type") == 4}
    channels = [{
        "id": c["id"],
        "name": c.get("name"),
        "kind": CHANNEL_KINDS.get(c.get("type"), str(c.get("type"))),
        "category": categories.get(c.get("parent_id")),
        "topic": c.get("topic"),
        "position": c.get("position"),
        "lastMessageAt": snowflake_time(c.get("last_message_id")),
        **({"tags": [t.get("name") for t in c.get("available_tags") or []]} if c.get("available_tags") else {}),
    } for c in raw if c.get("type") != 4]
    channels.sort(key=lambda c: (c["category"] or "", c["position"] or 0))
    return {"ok": True, "loginState": "loggedIn", "serverId": server, "channels": channels}


def post_of(t: dict[str, Any], tags: dict[str, str], first: dict[str, Any] | None, owners: dict[str, str]) -> dict[str, Any]:
    meta = t.get("thread_metadata") or {}
    author = (first or {}).get("author") or {}
    return {
        "id": t["id"],
        "title": t.get("name"),
        "kind": CHANNEL_KINDS.get(t.get("type"), str(t.get("type"))),
        "author": author.get("global_name") or author.get("username") or owners.get(str(t.get("owner_id"))),
        "authorId": str(t.get("owner_id")),
        "createdAt": meta.get("create_timestamp") or snowflake_time(t["id"]),
        "lastMessageAt": snowflake_time(t.get("last_message_id")),
        "replies": t.get("message_count"),
        "tags": [tags.get(str(x), str(x)) for x in t.get("applied_tags") or []],
        "archived": bool(meta.get("archived")),
        "locked": bool(meta.get("locked")),
        "opening": ((first or {}).get("content") or "")[:600],
    }


def posts_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    client, failed = open_client(token)
    if failed:
        return failed
    channel = str(spec["channel"])
    limit = max(1, min(int(spec.get("limit") or POST_PAGE), 200))
    parent, refused = get_json(client, f"/api/v9/channels/{channel}", f"channel {channel}")
    if refused:
        return refused
    tags = {str(t["id"]): t.get("name") for t in parent.get("available_tags") or []}
    archived = spec.get("archived")
    posts: list[dict[str, Any]] = []
    total = 0
    offset = 0
    while len(posts) < limit:
        url = f"/api/v9/channels/{channel}/threads/search?sort_by=last_message_time&sort_order=desc&limit={min(POST_PAGE, limit - len(posts))}&tag_setting=match_some&offset={offset}" + (f"&archived={'true' if archived else 'false'}" if archived is not None else "")
        body, refused = get_json(client, url, f"channel {channel} posts")
        if refused:
            if posts:
                return {"ok": True, "loginState": "loggedIn", "channelId": channel, "total": total, "posts": posts, "stopped": refused.get("detail"), **({"httpStatus": refused["httpStatus"]} if refused.get("httpStatus") else {})}
            return refused
        total = int(body.get("total_results") or 0)
        firsts = {str(m.get("channel_id") or m.get("id")): m for m in body.get("first_messages") or []}
        owners = {str(m.get("user_id")): (m.get("member") or {}).get("nick") for m in body.get("members") or [] if isinstance(m, dict)}
        page = [post_of(t, tags, firsts.get(str(t["id"])), {k: v for k, v in owners.items() if v}) for t in body.get("threads") or []]
        posts += page
        offset += len(page)
        if not page or not body.get("has_more") or offset >= total:
            break
        time.sleep(SERVER_READ_SPACING)
    server_name = str(spec.get("serverName") or "")
    parent_name = f"{server_name} #{parent.get('name')}" if server_name else f"#{parent.get('name')}"
    keep_threads(spec, [{"id": p["id"], "kind": "channel", "name": f"{parent_name} > {p['title']}", "members": [], "server": server_name or None, "serverId": str(parent.get("guild_id")), "parentId": channel} for p in posts])
    return {"ok": True, "loginState": "loggedIn", "channelId": channel, "channel": parent_name, "channelKind": CHANNEL_KINDS.get(parent.get("type"), str(parent.get("type"))), "total": total, "posts": posts}


def search_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    from urllib.parse import quote

    client, failed = open_client(token)
    if failed:
        return failed
    chat = str(spec.get("chat") or "")
    server = str(spec.get("server") or "")
    base, where = (f"/api/v9/channels/{chat}", f"chat {chat} search") if chat else (f"/api/v9/guilds/{server}", f"server {server} search")
    searched = {"chatId": chat} if chat else {"serverId": server}
    limit = max(1, min(int(spec.get("limit") or POST_PAGE), 200))
    query = "".join(f"&{key}={quote(str(value))}" for key, value in (("content", spec.get("query")), ("channel_id", spec.get("channel")), ("author_id", spec.get("author"))) if value)
    me = str(client.my_id)
    found: list[dict[str, Any]] = []
    places: dict[str, str] = {}
    total = 0
    offset = 0
    while len(found) < limit:
        body, refused = get_json(client, f"{base}/messages/search?{query.lstrip('&')}" + (f"&offset={offset}" if offset else ""), where)
        if refused:
            if chat and chat_closed(int(refused.get("httpStatus") or 0), str(refused.get("answer") or "")):
                refused = {**refused, "code": "chatClosed"}
            if found:
                return {"ok": True, "loginState": "loggedIn", **searched, "total": total, "messages": found, "places": places, "stopped": refused.get("detail")}
            return refused
        total = int(body.get("total_results") or 0)
        for t in body.get("threads") or []:
            places[str(t["id"])] = str(t.get("name"))
        page = [hit[0] for hit in body.get("messages") or [] if hit]
        for m in page:
            author = m.get("author") or {}
            found.append({"id": m["id"], "at": m.get("timestamp"), "channelId": str(m.get("channel_id")), "from": author.get("global_name") or author.get("username"), "fromId": str(author.get("id")), "fromMe": str(author.get("id")) == me, "replyTo": (m.get("referenced_message") or {}).get("id") or (m.get("message_reference") or {}).get("message_id"), "text": m.get("content") or "", "attachments": [a.get("filename") for a in m.get("attachments") or []]})
        offset += SEARCH_PAGE
        if not page or offset >= total:
            break
        time.sleep(SERVER_READ_SPACING)
    return {"ok": True, "loginState": "loggedIn", **searched, "total": total, "messages": found[:limit], "places": places}


def with_token(work: Any) -> Any:
    async def action(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
        token = cookies.get("token")
        if not token:
            return {"ok": False, "code": "noPlatformSession", "detail": "no Discord token saved for this account", "loginState": "unknown"}
        return await asyncio.to_thread(work, token, spec)
    return action


servers = with_token(lambda token, spec: servers_of(token))
members = with_token(lambda token, spec: members_of(token, spec))
member = with_token(lambda token, spec: member_of(token, spec))
channels = with_token(lambda token, spec: channels_of(token, str(spec.get("server") or "")) if str(spec.get("server") or "").isdigit() else {"ok": False, "code": "sendInvalid", "detail": "channels needs a server id"})
posts = with_token(lambda token, spec: posts_of(token, spec) if str(spec.get("channel") or "").isdigit() else {"ok": False, "code": "sendInvalid", "detail": "posts needs a channel id"})
search = with_token(lambda token, spec: search_of(token, spec) if str(spec.get("server") or spec.get("chat") or "").isdigit() else {"ok": False, "code": "sendInvalid", "detail": "search needs a server or chat id"})


def room_of(token: str, spec: dict[str, Any]) -> dict[str, Any]:
    account = str(spec.get("account") or "account")
    do = str(spec.get("do") or "")
    if do == "leave":
        return voiceRoom.asked_of(log_home(), account, {"action": "leave"})
    if do == "join" and spec.get("kind") == "call" and str(spec.get("channel") or "").isdigit():
        return voiceRoom.asked_of(log_home(), account, {"action": "join", "kind": "call", "channelId": str(spec["channel"]), "room": spec.get("roomName")})
    if do != "join" or not str(spec.get("server") or "").isdigit() or not str(spec.get("channel") or "").isdigit():
        return {"ok": False, "code": "sendInvalid", "detail": "room needs do join with a server id and a voice channel id, do join with kind call and a chat id, or do leave", "loginState": "unknown"}
    return voiceRoom.asked_of(log_home(), account, {"action": "join", "serverId": str(spec["server"]), "channelId": str(spec["channel"]), "server": spec.get("serverName"), "room": spec.get("roomName")})


room = with_token(room_of)
room_status = with_token(lambda token, spec: voiceRoom.status_of(log_home(), str(spec.get("account") or "account")))


ACTIONS = {name: with_identity(action) for name, action in {"room": room, "roomStatus": room_status, "ping": ping, "chats": chats, "export": export, "read": read, "pictures": pictures, "faces": faces, "send": send, "delete": delete, "react": react, "openDm": open_dm, "friend": friend, "voice": voice, "watch": watch, "voiceNotes": voice_notes, "servers": servers, "members": members, "member": member, "channels": channels, "posts": posts, "search": search}.items()}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
