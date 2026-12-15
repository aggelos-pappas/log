from __future__ import annotations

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
from platformKit import media

from gmailApi import transport
from working_gmail import CHANGES, GmailClient, GmailRefused, SignedOut, shapes

PLATFORM = "gmail"
WRITES: tuple[str, ...] = ("send", "reply", "change")
PERSON = re.compile(r"^\s*(.*?)\s*<([^<>]+)>\s*$")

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
            messages.append({**base, "to": [shown(p) for p in m["to"]], "cc": [shown(p) for p in m["cc"]], "replyTo": [shown(p) for p in m["replyTo"]], "unread": m["unread"], "draft": m["draft"], "spam": m["spam"]})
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


ACTIONS = {"ping": ping, "threads": threads, "read": read, "send": send, "reply": reply, "change": change}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
