from __future__ import annotations

import base64
import html
import json
import random
import re
import time
from datetime import datetime
from typing import Any

from . import templates

SENT_LABELS = ["^all", "^pfg", "^f_bt", "^f_btns", "^f_cl", "^io_im", "^io_imc3"]
DRAFT_LABELS = ["^all", "^r", "^r_bt", "^io_im", "^io_imc3"]
SENT_SLOTS = 78
OP_SAVE_DRAFT = 1
OP_CREATE = 2
OP_LABELS = 6
OP_SEND = 13
QUOTE = re.compile(r'(?:<br>\s*)?<div[^>]*class="[^"]*gmail_quote', re.I)
DROPPED = re.compile(r"<(style|script|head|title)\b[^>]*>.*?</\1\s*>", re.I | re.S)
BREAKS = re.compile(r"<br\s*/?>|</(?:div|p|tr|li|h[1-6]|blockquote|table)\s*>", re.I)
LINK = re.compile(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', re.I | re.S)
TAG = re.compile(r"<[^>]+>")
EMAIL = re.compile(r'[^\s@<>,;"()\[\]]+@[^\s@<>,;"()\[\].]+(?:\.[^\s@<>,;"()\[\].]+)+')


TABS = {"^smartlabel_personal": "primary", "^smartlabel_promo": "promotions", "^smartlabel_social": "social", "^smartlabel_notification": "updates", "^smartlabel_group": "forums"}


def now_ms() -> int:
    return int(time.time() * 1000)


def at(value: Any, *path: int) -> Any:
    for index in path:
        if not isinstance(value, list) or index >= len(value):
            return None
        value = value[index]
    return value


def items(value: Any, *path: int) -> list[Any]:
    found = at(value, *path)
    return found if isinstance(found, list) else []


def positional(length: int, fields: dict[int, Any]) -> list[Any]:
    return [fields.get(i) for i in range(length)]


def first_json(text: str) -> Any:
    try:
        return json.JSONDecoder().raw_decode(text.lstrip())[0]
    except ValueError:
        return None


def parse_answer(text: str) -> Any:
    text = text.lstrip()
    return json.loads(text[4:] if text.startswith(")]}'") else text)


def error_status(answer: Any) -> int | None:
    return int(at(answer, 5) or 0) if at(answer, 0) == "er" else None


def minted(prefix: str) -> str:
    return prefix + "".join(random.choice("0123456789abcdefghijklmnopqrstuvwxyz") for _ in range(9))


def new_id(kind: str) -> str:
    return f"{kind}-a:r{random.randrange(-(2**63), 2**63)}"


def page_config(page: str) -> dict[str, Any]:
    data: dict[str, Any] = {}
    for call in re.finditer(r"_GM_setData\(", page):
        found = first_json(page[call.end() :])
        if isinstance(found, dict):
            data.update(found)
    start = page.find("GLOBALS=")
    shared = first_json(page[start + 8 :]) if start >= 0 else None
    tokens = data.get("w43KIf")
    if not at(tokens, 1) or not at(tokens, 2) or not at(shared, 3):
        raise ValueError("the Gmail page has no session token; Gmail may have changed")
    identity = at(data.get("sBEv4c"), 6, 1, 0)
    return {"xsrf": tokens[1], "idKey": tokens[2], "number": at(shared, 2), "build": shared[3], "email": at(identity, 0) or at(shared, 10), "name": at(identity, 4) or ""}


def btai(config: dict[str, Any], user_agent: str, offset_ms: int, zone: str) -> list[Any]:
    out = json.loads(templates.BTAI)
    out[2][37] = user_agent
    out[4], out[7], out[11], out[12], out[15] = config["idKey"], config["build"], offset_ms, zone, config["number"]
    return out


def list_request(query: str, size: int, page: int) -> list[Any]:
    out = json.loads(templates.LIST)
    out[0][1], out[0][3], out[0][9] = size, query, page
    return out


def clean_name(raw: Any) -> str:
    name = str(raw or "").strip()
    if name[:1] not in ("'", '"'):
        return name
    quote, rest = name[0], name[1:]
    close = rest.rfind(quote)
    return (rest if close < 0 else rest[:close] + rest[close + 1 :]).strip()


def address(value: Any) -> dict[str, str] | None:
    email = at(value, 1)
    return {"email": email, "name": clean_name(at(value, 2))} if isinstance(email, str) else None


def addresses(value: Any, *path: int) -> list[dict[str, str]]:
    return [a for a in map(address, items(value, *path)) if a]


def link_text(found: re.Match[str]) -> str:
    target = html.unescape(found[1])
    shown = html.unescape(TAG.sub("", found[2])).strip()
    return target if not shown or shown in target else f"{found[2]} ({html.escape(target)})"


def html_text(source: str) -> str:
    text = LINK.sub(link_text, DROPPED.sub("", source))
    text = TAG.sub("", BREAKS.sub("\n", re.sub(r"\s*\n\s*", " ", text)))
    text = html.unescape(text).replace("\xa0", " ").replace("‌", "").replace("͏", "")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def without_quote(source: str) -> str:
    cut = QUOTE.search(source)
    return source[: cut.start()] if cut else source


def files_of(value: Any, *path: int) -> list[dict[str, Any]]:
    return [
        {"name": at(e, 0, 3, 2) or "", "mime": at(e, 0, 3, 3) or "", "size": at(e, 0, 3, 4) or 0, "url": at(e, 0, 3, 1)}
        for e in items(value, *path)
        if at(e, 0, 0) == 1 and at(e, 0, 3, 1)
    ]


def tabs_of(labels: Any) -> list[str]:
    return sorted(TABS[label] for label in labels if label in TABS)


def listed_thread(entry: Any) -> dict[str, Any]:
    messages = items(entry, 0, 4)
    if not isinstance(at(entry, 0, 3), str):
        raise ValueError("Gmail answered a thread in an unknown shape")
    labels = {label for m in messages for label in items(m, 10)}
    people = {a["email"]: a for a in (address(at(m, 1)) for m in messages) if a}
    return {
        "id": at(entry, 0, 3),
        "subject": at(entry, 0, 0) or "",
        "snippet": html.unescape(at(entry, 0, 1) or ""),
        "time": at(entry, 0, 2),
        "from": list(people.values()),
        "messages": len(messages),
        "unread": "^u" in labels,
        "starred": "^t" in labels,
        "spam": "^s" in labels,
        "draft": "^r" in labels,
        "tabs": tabs_of(labels),
        "files": sum(1 for m in messages for f in items(m, 11) if at(f, 0, 0) == 1),
    }


def thread_page(answer: Any) -> dict[str, Any]:
    counts = {at(row, 0): at(row, 1) for row in items(answer, 6, 0)}
    own = [{"id": at(row, 0, 0), "name": at(row, 0, 1)} for row in items(answer, 1) if at(row, 0, 17) == 2]
    return {"threads": [listed_thread(e) for e in items(answer, 2)], "more": at(answer, 11, 0) == 1, "inboxUnread": counts.get("^i"), "labels": own}


def thread_detail(answer: Any, thread: str) -> dict[str, Any]:
    entry = next((e for e in items(answer, 1) if at(e, 0) == thread), None)
    if entry is None:
        raise LookupError("Gmail did not answer this thread")
    details = {at(d, 0): at(d, 1) for d in items(entry, 2)}
    messages = []
    for summary in items(entry, 1, 1):
        detail = details.get(at(summary, 0))
        sender = address(at(summary, 1))
        if detail is None or sender is None:
            raise ValueError("Gmail answered an email in an unknown shape")
        parts = [at(part, 2, 1) for part in items(detail, 5, 1)]
        labels = items(summary, 3)
        messages.append(
            {
                "id": at(summary, 0),
                "from": sender,
                "to": addresses(detail, 0),
                "cc": addresses(detail, 1),
                "bcc": addresses(detail, 2),
                "replyTo": addresses(detail, 3),
                "time": at(summary, 2),
                "html": "".join(p for p in parts if isinstance(p, str)),
                "unread": "^u" in labels,
                "draft": "^r" in labels,
                "spam": "^s" in labels,
                "trash": "^k" in labels,
                "tabs": tabs_of(labels),
                "header": at(detail, 7),
                "attachments": files_of(detail, 13),
            }
        )
    return {"id": thread, "subject": at(entry, 1, 0, 1) or "", "messages": messages}


def check_recipients(*groups: list[dict[str, str]]) -> None:
    everyone = [a for group in groups for a in group]
    if not everyone:
        raise ValueError("there is no one to send it to")
    for person in everyone:
        if not EMAIL.fullmatch(person["email"]):
            raise ValueError(f"{person['email']} is not an email address")


def reply_recipients(message: dict[str, Any], me: str, everyone: bool) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    mine = message["from"]["email"].lower() == me.lower()
    to = message["to"] if mine else (message["replyTo"] or [message["from"]])
    cc = [*([] if mine else message["to"]), *message["cc"]] if everyone else []
    seen: set[str] = set() if mine else {me.lower()}
    out: list[list[dict[str, str]]] = []
    for group in (to, cc):
        kept = []
        for person in group:
            if person["email"].lower() not in seen:
                seen.add(person["email"].lower())
                kept.append(person)
        out.append(kept)
    return (out[0] or [message["from"]]), out[1]


def reply_subject(subject: str) -> str:
    subject = subject.strip()
    return subject if subject[:3].lower() == "re:" else f"Re: {subject}"


def escape(text: str) -> str:
    return html.escape(text, quote=True).replace("&#x27;", "&#39;")


def body_html(text: str) -> str:
    text = text.replace("\r\n", "\n").strip()
    lines = text.split("\n") if text else []
    inside = "".join(f"<div>{escape(line)}</div>" if line.strip() else "<div><br></div>" for line in lines)
    return f'<div dir="ltr">{inside}</div>'


def quoted_html(message: dict[str, Any]) -> str:
    when = datetime.fromtimestamp((message["time"] or 0) / 1000)
    date = f"{when:%a, %b} {when.day}, {when.year} at {when.hour % 12 or 12}:{when:%M} {'AM' if when.hour < 12 else 'PM'}"
    sender = message["from"]
    who = (escape(sender["name"]) + " " if sender["name"] else "") + f"&lt;{escape(sender['email'])}&gt;"
    style = "margin:0px 0px 0px 0.8ex;border-left:1px solid rgb(204,204,204);padding-left:1ex"
    return (
        '<br><div class="gmail_quote gmail_quote_container"><div dir="ltr" class="gmail_attr">'
        f"On {date} {who} wrote:<br></div>"
        f'<blockquote class="gmail_quote" style="{style}">{message["html"]}</blockquote></div>'
    )


def address_value(person: dict[str, str]) -> list[Any]:
    return [1, person["email"], person["name"]] if person.get("name") else [1, person["email"]]


def sent_message(
    *,
    message_id: str,
    client: str,
    me: dict[str, str],
    to: list[dict[str, str]],
    cc: list[dict[str, str]],
    bcc: list[dict[str, str]],
    subject: str,
    written: str,
    now: int,
    quoted: str | None = None,
    in_reply_to: str | None = None,
    files: list[Any] | None = None,
) -> list[Any]:
    mine = any(p["email"].lower() == me["email"].lower() for p in [*to, *cc, *bcc])
    token = f"{client}|#{message_id}|0"
    reply = quoted is not None
    fields: dict[int, Any] = {
        0: message_id,
        1: [1, me["email"], me["name"], None, None, None, None, None, None, me["email"]],
        2: [address_value(p) for p in to],
        6: now,
        7: subject,
        8: [None, [[0, written], [2, quoted]] if reply else [[0, written]], None, None, None, None, 1],
        10: [*SENT_LABELS, *(["^i"] if mine else [])],
        17: now,
        41: 0,
        42: [0, 0, 0 if reply else 1, None, 0],
        51: token,
        74: 2 if reply else 1,
        76: [None, None, None, None, None, None, token],
        77: [],
    }
    if cc:
        fields[3] = [address_value(p) for p in cc]
    if bcc:
        fields[4] = [address_value(p) for p in bcc]
    if in_reply_to:
        fields[15] = in_reply_to
    if files:
        fields[11] = files
    return positional(SENT_SLOTS, fields)


def draft_of(message: list[Any]) -> list[Any]:
    out = list(message)
    out[10], out[74] = list(DRAFT_LABELS), None
    return out


def draft_op(message: list[Any], thread: str, answered: str | None) -> list[Any]:
    saved = draft_of(message)
    if answered:
        return positional(OP_SAVE_DRAFT + 1, {OP_SAVE_DRAFT: [saved]})
    return positional(OP_CREATE + 1, {OP_CREATE: [[message[7], None, message[6], thread, [saved]]]})


def send_op(message: list[Any], answered: str | None, now: int) -> list[Any]:
    payload = [message, answered, 1, None, [now]] if answered else [message, None, 1]
    return positional(OP_SEND + 1, {OP_SEND: payload})


def label_op(add: list[str], remove: list[str], ids: list[str]) -> list[Any]:
    return positional(OP_LABELS + 1, {OP_LABELS: [add, remove or None, ids]})


def uploaded_file(mime: str, name: str, size: int, token: str) -> list[Any]:
    return [mime, name, size, None, minted("f_"), None, 0, None, None, token]


def proto_text(tag: int, value: str) -> bytes:
    raw = value.encode()
    size, out = len(raw), bytearray([tag])
    while size >= 0x80:
        out.append(size & 0x7F | 0x80)
        size >>= 7
    return bytes(out) + bytes([size]) + raw


def upload_metadata(message_id: str, sender: str, to: list[dict[str, str]]) -> bytes:
    people = b"".join(proto_text(0x42, p["email"]) for p in to)
    body = proto_text(0x0A, message_id) + bytes([0x18, 0, 0x20, 0]) + proto_text(0x3A, sender) + people + bytes([0x58, 0])
    return base64.urlsafe_b64encode(body).rstrip(b"=")
