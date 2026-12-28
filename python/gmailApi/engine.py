from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Awaitable, Callable

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = "vendor/workingGmail"
for folder in (str(ROOT), str(ROOT.parent / LIBRARY)):
    if folder not in sys.path:
        sys.path.insert(0, folder)

import secretStore
from platformKit import engine as kit
from platformKit import content, media
from platformKit import pollWatch

from gmailApi import transport
from working_gmail import CHANGES, GmailClient, GmailRefused, SignedOut, shapes

PLATFORM = "gmail"
WRITES: tuple[str, ...] = ("send", "reply", "change")
PERSON = re.compile(r"^\s*(.*?)\s*<([^<>]+)>\s*$")

WATCH_QUERY = "in:inbox OR in:sent"
WATCH_EVERY_S = 300
WATCH_REOPEN_MS = 60 * 60 * 1000
WATCH_THREADS = 50
OPEN_AT_ONCE = 20
WATCH_LOOK_BACK_MS = 10 * 60 * 1000
WATCH_TEXT_CHARS = 20_000
CATCH_UP_PAGES = 4
QUIET_TABS = ("promotions", "social", "forums", "updates")
AUTOMATED = re.compile(r"(^|[._+-])(no-?reply|do-?not-?reply|donotreply|notifications?|notify|mailer(-daemon)?|postmaster|bounces?|alerts?|newsletters?|receipts?|invoices?|updates?|digest)([._+-]|@|$)", re.I)

Work = Callable[[GmailClient], Awaitable[dict[str, Any]]]


def message_of(message_id: str, at: str | None, sender: str | None, from_me: bool, text: str | None, attachments: list[dict[str, Any]]) -> dict[str, Any]:
    return {"id": message_id, "at": at, "from": sender, "fromMe": from_me, "text": media.text_with_audio(text, attachments), "attachments": [{k: v for k, v in a.items() if k != "url"} for a in attachments]}


def iso(ms: Any) -> str | None:
    return datetime.fromtimestamp(ms / 1000, timezone.utc).isoformat().replace("+00:00", "Z") if isinstance(ms, (int, float)) else None


def people(raw: Any) -> list[dict[str, str]]:
    out = []
    for entry in raw or []:
        found = PERSON.match(str(entry))
        out.append({"name": found[1].strip('"'), "email": found[2].strip()} if found else {"name": "", "email": str(entry).strip()})
    return out


def shown(person: dict[str, str]) -> str:
    return f"{person['name']} <{person['email']}>" if person["name"] else person["email"]


async def opened(spec: dict[str, Any], work: Work) -> dict[str, Any]:
    raw, _ = secretStore.load_session(spec)
    async with transport.new_session(raw) as session:
        client = GmailClient(session, transport.USER_AGENT, transport.zone(), transport.headers())
        try:
            me = await client.open()
            answer = await work(client)
        except SignedOut as e:
            return {"ok": False, "code": "sessionDead", "detail": str(e), "loginState": "loggedOut"}
        except GmailRefused as e:
            return {"ok": False, "code": e.code, "detail": e.detail, **({"event": "throttled"} if e.code == "gmailThrottled" else {})}
        except LookupError as e:
            return {"ok": False, "code": "gmailThreadMissing", "detail": str(e)}
        except ValueError as e:
            return {"ok": False, "code": "gmailRequestInvalid", "detail": str(e)}
        return {"ok": True, "loginState": "loggedIn", "screenName": me["email"], "refreshedCookies": transport.refreshed(session, raw), **answer}


async def ping(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async def work(client: GmailClient) -> dict[str, Any]:
        return {"userId": client.me["email"], "displayName": client.me["name"]}

    return await opened(spec, work)


async def threads(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async def work(client: GmailClient) -> dict[str, Any]:
        page = await client.threads(str(spec.get("query") or "in:inbox"), int(spec.get("limit") or 25), int(spec.get("page") or 0))
        listed = [{**t, "at": iso(t.pop("time")), "from": [shown(p) for p in t["from"]]} for t in page["threads"]]
        return {**page, "threads": listed[: int(spec.get("limit") or 25)]}

    return await opened(spec, work)


async def read(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async def work(client: GmailClient) -> dict[str, Any]:
        detail = await client.thread(str(spec["thread"]))
        me = client.me["email"].lower()
        saved = await save_files(client, detail, spec.get("saveTo"))
        messages = []
        for m in detail["messages"]:
            source = m["html"] if spec.get("quotes") else shapes.without_quote(m["html"])
            files = [{"name": f["name"], "mime": f["mime"], "size": f["size"], **({"path": saved[f["url"]]} if f["url"] in saved else {})} for f in m["attachments"]]
            base = message_of(m["id"], iso(m["time"]), shown(m["from"]), m["from"]["email"].lower() == me, shapes.html_text(source), files)
            messages.append({**base, **({"content": sent} if (sent := content.mail(files)) else {}), "to": [shown(p) for p in m["to"]], "cc": [shown(p) for p in m["cc"]], "replyTo": [shown(p) for p in m["replyTo"]], "unread": m["unread"], "draft": m["draft"], "spam": m["spam"]})
        return {"thread": detail["id"], "subject": detail["subject"], "messages": messages}

    return await opened(spec, work)


async def save_files(client: GmailClient, detail: dict[str, Any], folder: Any) -> dict[str, str]:
    saved: dict[str, str] = {}
    if not folder:
        return saved
    target = Path(str(folder))
    target.mkdir(parents=True, exist_ok=True)
    for attachment in (a for m in detail["messages"] for a in m["attachments"]):
        name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", attachment["name"]).strip(". ") or "file"
        path, n = target / name, 1
        while path.exists():
            path, n = target / f"{Path(name).stem} ({n}){Path(name).suffix}", n + 1
        path.write_bytes(await client.download(attachment["url"]))
        saved[attachment["url"]] = str(path)
    return saved


def delivered(answer: dict[str, Any]) -> dict[str, Any]:
    return {**answer, "to": [shown(p) for p in answer["to"]], "cc": [shown(p) for p in answer["cc"]]}


def files(spec: dict[str, Any]) -> list[Path]:
    return [Path(str(f)) for f in spec.get("files") or []]


async def send(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async def work(client: GmailClient) -> dict[str, Any]:
        return delivered(await client.compose(to=people(spec.get("to")), cc=people(spec.get("cc")), bcc=people(spec.get("bcc")), subject=str(spec.get("subject") or ""), text=str(spec["text"]), files=files(spec), send=not spec.get("draft")))

    return await opened(spec, work)


async def reply(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async def work(client: GmailClient) -> dict[str, Any]:
        return delivered(await client.reply(thread=str(spec["thread"]), text=str(spec["text"]), files=files(spec), everyone=bool(spec.get("everyone")), send=not spec.get("draft")))

    return await opened(spec, work)


async def change(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    what = str(spec.get("change") or "")
    if what not in CHANGES:
        return {"ok": False, "code": "gmailRequestInvalid", "detail": f"a change is one of {', '.join(CHANGES)}, not {what}"}

    async def work(client: GmailClient) -> dict[str, Any]:
        return {"thread": str(spec["thread"]), "change": what, "emails": await client.change(str(spec["thread"]), what)}

    return await opened(spec, work)


def state_of(thread: dict[str, Any]) -> tuple[int, int]:
    return int(thread["time"] or 0), int(thread["messages"] or 0)


def automated(address: str) -> bool:
    return bool(AUTOMATED.search(address.split("@")[0] + "@"))


def live_message(detail: dict[str, Any], m: dict[str, Any], me: str, joined: bool) -> dict[str, Any]:
    names = [{"name": f["name"], "type": f["mime"]} for f in m["attachments"]]
    mine = m["from"]["email"].lower() == me
    base = message_of(m["id"], iso(m["time"]), m["from"]["name"] or m["from"]["email"], mine, shapes.html_text(shapes.without_quote(m["html"]))[:WATCH_TEXT_CHARS], names)
    by_machine = automated(m["from"]["email"])
    crowd = not joined and any(t in QUIET_TABS for t in m["tabs"])
    sent = content.mail(m["attachments"])
    return {**base, **({"content": sent} if sent else {}), "chat": detail["id"], "title": detail["subject"], "fromId": m["from"]["email"].lower(), "bot": by_machine or crowd, "quiet": by_machine or crowd}


async def details(client: GmailClient, wanted: list[str], count: Callable[[], None]) -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for start in range(0, len(wanted), OPEN_AT_ONCE):
        together = wanted[start : start + OPEN_AT_ONCE]
        count()
        found.update(await client.several(together))
        left = [thread for thread in together if thread not in found]
        for thread in left if len(together) > 1 else []:
            count()
            try:
                found[thread] = await client.thread(thread)
            except LookupError:
                continue
    return found


async def changed(client: GmailClient, since: int, count: Callable[[], None], pages: int = 1, seen: dict[str, tuple[int, int]] | None = None, told: set[str] | None = None) -> dict[str, Any]:
    me = client.me["email"].lower()
    seen, told = {} if seen is None else seen, set() if told is None else told
    floor = since - WATCH_LOOK_BACK_MS
    found: list[tuple[int, dict[str, Any]]] = []
    read: dict[str, tuple[int, int]] = {}
    position, more = since, False
    for page in range(pages):
        if page:
            count()
        listed = await client.threads(WATCH_QUERY, WATCH_THREADS, page)
        newer = [t for t in listed["threads"] if int(t["time"] or 0) > floor]
        fresh = {t["id"]: t for t in newer if t["id"] not in read and seen.get(t["id"]) != state_of(t)}
        opened_now = await details(client, list(fresh), count)
        for thread, t in fresh.items():
            detail = opened_now.get(thread)
            if detail is None:
                read[thread] = state_of(t)
                continue
            joined = any(m["from"]["email"].lower() == me and not m["draft"] for m in detail["messages"])
            for m in detail["messages"]:
                at = int(m["time"] or 0)
                if at > floor and m["id"] not in told and not m["draft"] and not m["spam"] and not m["trash"]:
                    found.append((at, live_message(detail, m, me, joined)))
            read[t["id"]] = state_of(t)
            position = max(position, int(t["time"] or 0))
        more = bool(listed["more"]) and len(newer) == len(listed["threads"]) and bool(newer)
        if not more:
            break
    seen.update(read)
    told.update(m["id"] for _, m in found)
    return {"messages": [m for _, m in sorted(found, key=lambda pair: pair[0])], "position": position, "more": more}


async def watch(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    count = pollWatch.reader(spec)
    raw, _ = secretStore.load_session(spec)

    async def work(client: GmailClient) -> dict[str, Any]:
        opened_at = shapes.now_ms()
        seen: dict[str, tuple[int, int]] = {}
        told: set[str] = set()

        async def changes(since: int) -> dict[str, Any]:
            nonlocal opened_at
            count()
            if shapes.now_ms() - opened_at > WATCH_REOPEN_MS:
                await client.open()
                opened_at = shapes.now_ms()
                fresh = transport.refreshed(client.http, raw)
                if fresh and spec.get("refreshedPath"):
                    secretStore.write_private(spec["refreshedPath"], json.dumps(fresh))
                    pollWatch.emit_live({"type": "sessionRefreshed"})
                count()
            return await changed(client, since, count, seen=seen, told=told)

        since = int(spec.get("since") or 0) or shapes.now_ms()
        me = client.me
        return await pollWatch.watch(changes, (SignedOut, GmailRefused), WATCH_EVERY_S, since, float(spec.get("seconds") or 0), opened={"own": me["email"], "ownName": me["name"], "position": since})

    return await watched(spec, work)


async def watched(spec: dict[str, Any], work: Work) -> dict[str, Any]:
    from governor import GovernorBlockedError

    try:
        return await opened(spec, work)
    except GovernorBlockedError as e:
        return {"ok": False, "code": "governorBlocked", "detail": str(e)}


async def catch_up(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    count = pollWatch.reader(spec)

    async def work(client: GmailClient) -> dict[str, Any]:
        since = int(spec.get("since") or 0)
        if not since:
            return {"messages": [], "position": shapes.now_ms(), "more": False, "hadPosition": False}
        return {**await changed(client, since, count, CATCH_UP_PAGES), "hadPosition": True}

    return await watched(spec, work)


ACTIONS = {"watch": watch, "catchUp": catch_up, "ping": ping, "threads": threads, "read": read, "send": send, "reply": reply, "change": change}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
