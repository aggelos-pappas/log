from __future__ import annotations

import hashlib
import json
import os
import secrets
import sys
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import secretStore
from platformKit import engine as kit
from platformKit import media
from telegramApi import chats as tg
from telegramApi import schema as tl
from telegramApi import watch as live

PLATFORM = "telegram"
LIBRARY = "vendor/telegramClient"
WRITES: tuple[str, ...] = ("sendCode", "signIn", "password", "leave", "join", "apiWrite", "send")
WEB_APP_ID = "2496"
WEB_APP_API_HASH = "8da85b0d5bfe62527e5b244c209159c3"
DEAD_CODES = ("AUTH_KEY_UNREGISTERED", "AUTH_KEY_INVALID", "AUTH_KEY_PERM_EMPTY", "SESSION_REVOKED", "SESSION_EXPIRED", "USER_DEACTIVATED")


def message_of(message_id: str, at: str | None, sender: str | None, from_me: bool, text: str | None, attachments: list[dict[str, Any]]) -> dict[str, Any]:
    return {"id": message_id, "at": at, "from": sender, "fromMe": from_me, "text": media.text_with_audio(text, attachments), "attachments": [{k: v for k, v in a.items() if k != "url"} for a in attachments]}


def session_path(spec: dict[str, Any]) -> Path:
    folder = Path(spec["stateRoot"]) / spec["account"]
    folder.mkdir(parents=True, exist_ok=True)
    return folder / "telegramSession.json"


def client_module(path: Path) -> Any:
    os.environ["TELEGRAM_SCHEMA_PATH"] = str(tl.merged_schema(path.parent.parent / "schema"))
    os.environ["TELEGRAM_SESSION_PATH"] = str(path)
    os.environ.setdefault("TELEGRAM_APP_ID", WEB_APP_ID)
    os.environ.setdefault("TELEGRAM_APP_API_HASH", WEB_APP_API_HASH)
    import telegramClient

    telegramClient.SESSION_PATH = path
    telegramClient.Store.save = lambda store: live.merged_save(store, path, secretStore.write_private)()
    return telegramClient


def api_credentials(cookies: dict[str, str]) -> tuple[int, str] | None:
    app_id = os.environ.get("TELEGRAM_APP_ID") or cookies.get("TELEGRAM_APP_ID")
    api_hash = os.environ.get("TELEGRAM_APP_API_HASH") or cookies.get("TELEGRAM_APP_API_HASH")
    if not app_id or not api_hash:
        return None
    return int(app_id), api_hash


def user_answer(user: dict[str, Any]) -> dict[str, Any]:
    name = " ".join(part for part in (user.get("first_name"), user.get("last_name")) if part)
    return {"ok": True, "loginState": "loggedIn", "screenName": user.get("username") or name or str(user.get("id")), "userId": user.get("id"), "username": user.get("username"), "firstName": user.get("first_name"), "lastName": user.get("last_name")}


def rpc_answer(error: Any) -> dict[str, Any]:
    if any(code in error.message for code in DEAD_CODES):
        return {"ok": False, "code": "sessionDead", "detail": f"Telegram answered {error.code} {error.message}", "loginState": "loggedOut"}
    if error.message.startswith("FLOOD_WAIT"):
        return {"ok": False, "code": "rateLimited", "detail": f"Telegram answered {error.code} {error.message}", "event": "throttled", "loginState": "unknown"}
    return {"ok": False, "code": "platformError", "detail": f"Telegram answered {error.code} {error.message}", "loginState": "unknown"}


def me_answer(module: Any) -> dict[str, Any]:
    client = module.Client()
    return user_answer(client.call({"_": "users.getUsers", "id": [{"_": "inputUserSelf"}]})[0])


def send_code(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    phone = str(spec.get("phone") or "").strip()
    if not (phone.startswith("+") and phone[1:].isdigit()):
        return {"ok": False, "code": "phoneInvalid", "detail": "give the phone as +<country><number>", "loginState": "unknown"}
    credentials = api_credentials(cookies)
    if credentials is None:
        return {"ok": False, "code": "apiCredentialsMissing", "detail": "set TELEGRAM_APP_ID and TELEGRAM_APP_API_HASH from https://my.telegram.org in the environment or the account's session", "loginState": "unknown"}
    app_id, api_hash = credentials
    module = client_module(session_path(spec))
    client = module.Client()
    try:
        sent = client.call({"_": "auth.sendCode", "phone_number": phone, "api_id": app_id, "api_hash": api_hash, "settings": {"_": "codeSettings"}})
    except module.RpcError as error:
        return rpc_answer(error)
    client.store.data["login"] = {"phone": phone, "phone_code_hash": sent["phone_code_hash"]}
    client.store.save()
    return {"ok": True, "loginState": "loggedOut", "phone": phone, "sent": sent.get("_")}


def sign_in(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    module = client_module(session_path(spec))
    login = module.Store().data.get("login") or {}
    if not login.get("phone"):
        return {"ok": False, "code": "noPendingLogin", "detail": "send the code first: sign-in --account <a> --phone +<number>", "loginState": "unknown"}
    code = str(spec.get("code") or "").strip()
    if not code:
        return {"ok": False, "code": "codeMissing", "detail": "give --code with the code Telegram sent", "loginState": "unknown"}
    client = module.Client()
    try:
        result = client.call({"_": "auth.signIn", "phone_number": login["phone"], "phone_code_hash": login["phone_code_hash"], "phone_code": code})
    except module.RpcError as error:
        if error.message == "SESSION_PASSWORD_NEEDED":
            return {"ok": False, "code": "passwordNeeded", "detail": "the account has 2FA: run again with --password", "loginState": "unknown"}
        return rpc_answer(error)
    client.store.data.pop("login", None)
    client.store.save()
    return user_answer(result.get("user") or {})


def password(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    secret = str(spec.get("password") or os.environ.get("TELEGRAM_USER_PASSWORD") or "")
    if not secret:
        return {"ok": False, "code": "passwordMissing", "detail": "give --password (or TELEGRAM_USER_PASSWORD)", "loginState": "unknown"}
    module = client_module(session_path(spec))
    client = module.Client()
    try:
        result = module.check_password(client, secret)
    except module.RpcError as error:
        return rpc_answer(error)
    return user_answer(result.get("user") or {})


async def ping(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    path = session_path(spec)
    if not path.exists():
        return {"ok": False, "code": "noPlatformSession", "detail": f"no Telegram session saved for {spec.get('account')}: sign in once with send-code, sign-in and password", "loginState": "unknown"}
    module = client_module(path)
    try:
        return me_answer(module)
    except module.RpcError as error:
        return rpc_answer(error)
    except module.TransportError as error:
        return {"ok": False, "code": "platformError", "detail": f"Telegram's connection failed: {error}", "loginState": "unknown"}
    except (OSError, ValueError) as error:
        return {"ok": False, "code": "platformError", "detail": f"Telegram's session could not be read: {error}", "loginState": "unknown"}


def key_id(auth_key: bytes) -> str:
    return hashlib.sha1(auth_key).hexdigest()[-16:]


def read_browser_import(cookies: dict[str, str]) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    raw = str(cookies.get("account1") or "").strip()
    if not raw:
        return None, {"ok": False, "code": "noPlatformSession", "detail": "the account store has no saved Telegram web session (web.telegram.org localStorage account1): open the account's browser once and sign in there", "loginState": "unknown"}
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as error:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": f"the saved Telegram web session is not readable JSON: {error}", "loginState": "unknown"}
    try:
        dc = int(data.get("dcId") or 0)
    except (TypeError, ValueError):
        dc = 0
    if dc < 1 or dc > 5:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": "the saved Telegram web session names no data centre (dcId)", "loginState": "unknown"}
    try:
        auth_key = bytes.fromhex(str(data.get(f"dc{dc}_auth_key") or "").strip())
    except ValueError:
        auth_key = b""
    if len(auth_key) != 256:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": f"the saved Telegram web session has no 256-byte key for DC {dc}", "loginState": "unknown"}
    return {"authKey": auth_key, "dc": dc, "salt": 0, "timeOffset": 0.0}, None


def read_import(source: str, cookies: dict[str, str] | None = None) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    if not source:
        return read_browser_import(cookies or {})
    path = Path(source)
    if not source or not path.is_file():
        return None, {"ok": False, "code": "sessionSourceMissing", "detail": f"{source or 'no file'} is not a session file: give --from with a JSON file holding authKey, dcId (and salt)", "loginState": "unknown"}
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": f"{path} is not readable JSON: {error}", "loginState": "unknown"}
    raw_key = str(payload.get("authKey") or payload.get("auth_key") or "").strip().lower()
    try:
        auth_key = bytes.fromhex(raw_key)
    except ValueError:
        auth_key = b""
    if len(auth_key) != 256:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": "authKey must be the 256-byte MTProto key as hex", "loginState": "unknown"}
    try:
        dc = int(payload.get("dcId") or payload.get("dc") or payload.get("dc_id") or 0)
    except (TypeError, ValueError):
        dc = 0
    if dc < 1 or dc > 5:
        return None, {"ok": False, "code": "sessionSourceInvalid", "detail": "dcId must be Telegram's data centre number, 1 to 5", "loginState": "unknown"}
    salt = payload.get("salt") or 0
    offset = payload.get("timeOffset") or 0
    return {"authKey": auth_key, "dc": dc, "salt": int(salt), "timeOffset": float(offset)}, None


def import_session(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    session, problem = read_import(str(spec.get("from") or "").strip(), cookies)
    if problem:
        return problem
    assert session is not None
    path = session_path(spec)
    module = client_module(path)
    store = module.Store()
    dc = str(session["dc"])
    store.data["dc"] = session["dc"]
    store.data["keys"][dc] = {"auth_key": session["authKey"].hex(), "salt": session["salt"], "time_offset": session["timeOffset"]}
    store.save()
    try:
        answer = me_answer(module)
    except module.RpcError as error:
        return rpc_answer(error)
    except module.TransportError as error:
        return {"ok": False, "code": "platformError", "detail": f"Telegram's connection failed with the imported key: {error}", "loginState": "unknown"}
    return {**answer, "imported": {"dcId": session["dc"], "authKeyId": key_id(session["authKey"]), "sessionPath": str(path)}}


def session_info(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    path = session_path(spec)
    if not path.exists():
        return {"ok": True, "loginState": "unknown", "saved": False, "dcId": None, "authKeyId": None, "sessionPath": str(path)}
    module = client_module(path)
    store = module.Store()
    dc = store.data.get("dc")
    saved = (store.data.get("keys") or {}).get(str(dc)) or {}
    try:
        auth_key = bytes.fromhex(str(saved.get("auth_key") or ""))
    except ValueError:
        auth_key = b""
    return {"ok": True, "loginState": "unknown", "saved": bool(auth_key), "dcId": dc, "authKeyId": key_id(auth_key) if auth_key else None, "sessionPath": str(path)}


async def sendCode(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return send_code(spec, cookies)


async def signIn(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return sign_in(spec, cookies)


async def passwordAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return password(spec, cookies)


async def importAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return import_session(spec, cookies)


async def sessionInfo(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return session_info(spec, cookies)


def refused(error: tg.ChatRefused) -> dict[str, Any]:
    return {"ok": False, "code": error.code, "detail": error.detail, **({"candidates": error.candidates} if error.candidates else {})}


def with_client(spec: dict[str, Any], work: Any) -> dict[str, Any]:
    path = session_path(spec)
    if not path.exists():
        return {"ok": False, "code": "noPlatformSession", "detail": f"no Telegram session saved for {spec.get('account')}: telegram session import or signIn first", "loginState": "unknown"}
    module = client_module(path)
    try:
        return work(module.Client())
    except tg.ChatRefused as error:
        return refused(error)
    except module.RpcError as error:
        return rpc_answer(error)
    except module.TransportError as error:
        return {"ok": False, "code": "platformError", "detail": f"Telegram's connection failed: {error}", "loginState": "unknown"}
    except SystemExit as error:
        return {"ok": False, "code": "platformError", "detail": str(error)}


def limit_of(spec: dict[str, Any], default: int, most: int) -> int:
    try:
        return max(1, min(int(spec.get("limit") or default), most))
    except (TypeError, ValueError):
        return default


def chats_with_photos(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    if spec.get("photos") is not True:
        return {"ok": True, "method": "messages.getDialogs", "chats": tg.chat_list(client, limit_of(spec, 100, 500), spec.get("archived") is True)}
    skip = {str(i) for i in spec.get("skipPhotos") or []}
    chats, people = tg.chat_list_with_photos(client, limit_of(spec, 100, 500), spec.get("archived") is True, skip)
    return {"ok": True, "method": "messages.getDialogs", "chats": chats, "people": people}


async def chatsAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: chats_with_photos(spec, client))


def read_chat(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    chat = tg.find_chat(client, str(spec.get("chat") or ""))
    messages = tg.history(client, chat["id"], limit_of(spec, 30, 100), int(spec.get("offsetId") or 0), tg.VoiceKeeper(client, spec))
    return {"ok": True, "method": "messages.getHistory", "chat": chat, "messages": messages}


async def readAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: read_chat(spec, client))


async def picturesAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    asked = [one for one in spec.get("messages") or [] if isinstance(one, dict)]
    return with_client(spec, lambda client: {"ok": True, "method": "upload.getFile", **tg.pictures(client, asked)})


async def facesAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    asked = [one for one in spec.get("messages") or [] if isinstance(one, dict)]
    return with_client(spec, lambda client: {"ok": True, "method": "upload.getFile", "faces": tg.faces(client, asked)})


async def infoAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: {"ok": True, "chat": tg.chat_info(client, tg.find_chat(client, str(spec.get("chat") or ""))["id"])})


def leave_chat(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    chat = tg.find_chat(client, str(spec.get("chat") or ""))
    key = chat["id"]
    if key.startswith("user:"):
        raise tg.ChatRefused("notAGroup", f"{chat['title']} is a person, not a group or channel: there is nothing to leave")
    expected = str(spec.get("expect") or "").strip()
    if expected and expected != key:
        raise tg.ChatRefused("chatChanged", f"--chat now names {key}, not {expected}: nothing was left")
    before = tg.left_state(client, key)
    if before["left"]:
        return {"ok": True, "chat": chat, "alreadyLeft": True, "confirmed": before}
    if key.startswith("channel:"):
        request = {"_": "channels.leaveChannel", "channel": tg.input_channel(client, key)}
    else:
        request = {"_": "messages.deleteChatUser", "chat_id": int(key.split(":")[1]), "user_id": {"_": "inputUserSelf"}}
    started = time.time()
    try:
        result = client.call(request)
    except Exception as error:
        tg.evidence(spec, "leave", {"chat": chat, "request": request["_"], "before": before, "error": str(error), "approvedBy": spec.get("approvedBy")}, secretStore.write_private)
        raise
    answered = tg.updates_shape(result)
    after = tg.left_state(client, key)
    record = {"chat": chat, "request": request["_"], "sentAt": started, "answeredInMs": round((time.time() - started) * 1000), "answer": answered, "before": before, "after": after, "approvedBy": spec.get("approvedBy")}
    path = tg.evidence(spec, "leave", record, secretStore.write_private)
    return {"ok": after["left"], **({} if after["left"] else {"code": "notConfirmed", "detail": f"Telegram answered {answered['constructor']} but still lists the account in {chat['title']}"}), "chat": chat, "method": request["_"], "answer": answered, "confirmed": after, "evidence": path}


async def leaveAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: leave_chat(spec, client))


def join_chat(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    said = str(spec.get("chat") or "").strip()
    invite = tg.INVITE.search(said)
    if invite:
        request = {"_": "messages.importChatInvite", "hash": invite.group(1)}
        chat = {"id": None, "title": said}
    else:
        chat = tg.find_chat(client, said)
        if not chat["id"].startswith("channel:"):
            raise tg.ChatRefused("notJoinable", f"{chat['title']} is not a public group or channel: join it with its invite link")
        request = {"_": "channels.joinChannel", "channel": tg.input_channel(client, chat["id"])}
    result = client.call(request)
    answered = tg.updates_shape(result.get("updates") if isinstance(result, dict) and isinstance(result.get("updates"), dict) else result)
    path = tg.evidence(spec, "join", {"chat": chat, "request": request["_"], "answer": answered, "approvedBy": spec.get("approvedBy")}, secretStore.write_private)
    return {"ok": True, "chat": chat, "method": request["_"], "answer": answered, "evidence": path}


async def joinAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: join_chat(spec, client))


def with_random_id(params: dict[str, Any], fields: Any) -> dict[str, Any]:
    if "random_id" not in fields:
        return params
    given = params.get("random_id")
    if isinstance(params.get("id"), list) and (given is None or isinstance(given, list)):
        return {**params, "random_id": [secrets.randbits(63) for _ in params["id"]]}
    if isinstance(given, str) and given.strip().lstrip("-").isdigit():
        return {**params, "random_id": int(given)}
    if not isinstance(given, int):
        return {**params, "random_id": secrets.randbits(63)}
    return params


def api_call(spec: dict[str, Any], client: Any, write: bool) -> dict[str, Any]:
    method = str(spec.get("method") or "").strip()
    known = tl.web_a_methods()
    if method not in known:
        raise tg.ChatRefused("methodUnknown", f"{method or 'no method'} is not a method in Telegram Web A's schema (vendor/telegramWebA/api.tl)")
    if not write and not tl.is_read_method(method):
        raise tg.ChatRefused("methodActs", f"{method} acts on Telegram: call it with --live --approvedBy <who> (rule 8)")
    if write and method in tl.WRITE_REFUSED:
        raise tg.ChatRefused("methodRefused", f"{method} touches the account itself or deletes for good: log does not call it")
    try:
        params = json.loads(str(spec.get("params") or "{}"))
    except json.JSONDecodeError as error:
        raise tg.ChatRefused("inputInvalid", f"--params is not JSON: {error}")
    if not isinstance(params, dict):
        raise tg.ChatRefused("inputInvalid", "--params must be a JSON object of the method's fields")
    for value in json.dumps(params).split('"'):
        if tg.PEER_KEY.match(value) and value not in client.store.data.get("peers", {}) and not value.startswith("chat:"):
            tg.find_chat(client, value)
    request = {"_": method, **with_random_id(tg.substitute(client, params), known[method]["params"])}
    result = client.call(request)
    if isinstance(result, dict):
        client.remember_peers(result.get("users", []) or [], result.get("chats", []) or [])
    module = sys.modules["telegramClient"]
    out = {"ok": True, "method": method, "id": known[method]["id"], "result": tg.without_private(module.to_json(result))}
    if write:
        out["evidence"] = tg.evidence(spec, "apiWrite", {"method": method, "params": params, "answer": tg.updates_shape(result), "approvedBy": spec.get("approvedBy")}, secretStore.write_private)
    return out


async def apiReadAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: api_call(spec, client, False))


async def apiWriteAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: api_call(spec, client, True))


def emit_live(event: dict[str, Any]) -> None:
    print(json.dumps({"liveEvent": event}, default=str, ensure_ascii=False), flush=True)


def sizes_wanted(spec: dict[str, Any]) -> list[str]:
    wanted = spec.get("sizesWanted")
    return [str(key) for key in wanted] if isinstance(wanted, list) else []


async def watchAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    seconds = float(spec.get("seconds") or 0)
    return with_client(spec, lambda client: live.watch(client, emit_live, seconds, sys.modules["telegramClient"].TransportError, sizes_wanted(spec), tg.VoiceKeeper(client, spec)))


async def catchUpAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    channels = spec.get("channels") if isinstance(spec.get("channels"), dict) else {}
    return with_client(spec, lambda client: live.catch_up(client, spec.get("state"), {str(k): str(v) for k, v in channels.items()}, sizes_wanted(spec), tg.VoiceKeeper(client, spec)))


async def findAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: {"ok": True, "chat": tg.find_chat(client, str(spec.get("chat") or ""))})


def send_lines(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    key = str(spec.get("chat") or "").strip()
    if not tg.PEER_KEY.match(key):
        raise tg.ChatRefused("inputInvalid", "send takes the chat's id (user:1, chat:1, channel:1), found first")
    if key not in client.store.data.get("peers", {}) and not key.startswith("chat:"):
        tg.find_chat(client, key)
    lines = [str(line) for line in (spec.get("lines") or []) if str(line).strip()]
    if not lines:
        raise tg.ChatRefused("inputInvalid", "nothing to send")
    sent = [live.send_text(client, key, line, spec.get("replyTo")) for line in lines]
    return {"ok": all(s["id"] for s in sent), "method": "messages.sendMessage", "chat": key, "sent": sent, **({} if all(s["id"] for s in sent) else {"code": "notConfirmed", "detail": "Telegram answered without the sent message's id"})}


async def sendAction(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return with_client(spec, lambda client: send_lines(spec, client))


ACTIONS = {"watch": watchAction, "catchUp": catchUpAction, "find": findAction, "send": sendAction, "chats": chatsAction, "read": readAction, "pictures": picturesAction, "faces": facesAction, "info": infoAction, "leave": leaveAction, "join": joinAction, "apiRead": apiReadAction, "apiWrite": apiWriteAction, "ping": ping, "sendCode": sendCode, "signIn": signIn, "password": passwordAction, "import": importAction, "sessionInfo": sessionInfo}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
