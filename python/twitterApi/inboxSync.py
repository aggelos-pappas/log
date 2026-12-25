from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from platformKit import content

VERSION = 1
STORE = "xInbox"


def shown(m: dict[str, Any]) -> bool:
    return m.get("type", "Message") == "Message" and not (m.get("text") is None and not m.get("error") and m.get("kind") not in (None, "Text"))


def said_by_them(m: dict[str, Any]) -> bool:
    return shown(m) and m.get("kind") != "Happened"


def people_of(m: dict[str, Any]) -> list[str]:
    happened = m.get("happened")
    return [str(one) for one in happened.get("people") or []] if isinstance(happened, dict) else []


def named(m: dict[str, Any], me: str, handles: dict[str, Any]) -> dict[str, Any]:
    people = people_of(m)
    words = (m.get("happened") or {}).get("words") if people else None
    if not words:
        return m
    known = ["you" if one == me else f"@{handles[one]}" for one in people if one == me or handles.get(one)][:NAMES_SHOWN]
    if not known:
        return m
    left = len(people) - len(known)
    listed = [*known, *([f"{left} other{'' if left == 1 else 's'}"] if left else [])]
    told = words.replace("{people}", listed[0] if len(listed) == 1 else f"{', '.join(listed[:-1])} and {listed[-1]}")
    told = told[:1].upper() + told[1:]
    return {**m, "happened": {**m["happened"], "text": told}, "text": f"> *{told}*"}


NAMES_SHOWN = 4
KEPT = ("event_id", "sender_id", "time_ms", "text", "conversation_id", "kind", "error", "media", "shared", "call", "happened", "forwarded", "asked", "buttons", "unread", "key_version")
WAITING_FOR_KEY = "waitingForKey"
WAITING_FOR_UNLOCK = "waitingForUnlock"
WAITING_FOR_RETRY = "waitingForRetry"
NEVER_OPENS = "neverOpens"
OPEN_TRIES = 7
TRY_AGAIN_MS = 24 * 3600 * 1000


def failure_of(error: Any) -> str:
    text = str(error or "").lower()
    if "no matching key" in text:
        return "keyNeverShared"
    if text in ("", "no key") or "locked" in text:
        return "locked"
    if "corrupt" in text or "invalid key" in text or "decryption failed" in text:
        return "damaged"
    if "signature" in text:
        return "signatureRefused"
    return "unreadable"


def waiting_state(error: Any) -> str:
    return {"keyNeverShared": WAITING_FOR_KEY, "locked": WAITING_FOR_UNLOCK}.get(failure_of(error), WAITING_FOR_RETRY)


def unopened(m: dict[str, Any]) -> bool:
    return m.get("text") is None and shown(m)


def open_state(m: dict[str, Any]) -> str:
    return NEVER_OPENS if m.get("openState") == NEVER_OPENS else waiting_state(m.get("error"))


def tried(m: dict[str, Any], now: int) -> None:
    m["retriedAt"] = now
    m["tries"] = int(m.get("tries") or 0) + 1
    m["openState"] = waiting_state(m.get("error"))
    if m["tries"] >= OPEN_TRIES and m["openState"] != WAITING_FOR_UNLOCK:
        m["openState"] = NEVER_OPENS
        m["why"] = failure_of(m.get("error")) if m.get("original_b64") else "sourceGone"


def due(m: dict[str, Any], now: int) -> bool:
    return unopened(m) and m.get("openState") != NEVER_OPENS and now - int(m.get("retriedAt") or 0) > TRY_AGAIN_MS


def keep_progress(held: dict[str, Any], other: dict[str, Any]) -> None:
    if not held.get("original_b64") and other.get("original_b64"):
        held["original_b64"] = other["original_b64"]
        held["error"] = other.get("error") or held.get("error")
    if int(other.get("tries") or 0) > int(held.get("tries") or 0):
        for key in ("tries", "openState", "why", "error"):
            if other.get(key) is not None:
                held[key] = other[key]
    if int(other.get("retriedAt") or 0) > int(held.get("retriedAt") or 0):
        held["retriedAt"] = other["retriedAt"]


def empty_state() -> dict[str, Any]:
    return {"version": VERSION, "maxSequenceId": "0", "syncedAt": None, "xchat": {}, "legacy": {"conversations": {}, "users": {}, "messages": [], "boxes": {}}}


def valid_state(state: Any) -> bool:
    return isinstance(state, dict) and state.get("version") == VERSION and str(state.get("maxSequenceId") or "").isdigit()


def read_state(path: Path | None) -> dict[str, Any] | None:
    if path is None:
        return None
    from logDb import engineStore

    used, held = engineStore.read(STORE, path.parent.name, path, merge_states, valid_state)
    if used:
        return held
    return read_file(path)


def read_file(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        state = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return state if valid_state(state) else None


def write_state(path: Path | None, state: dict[str, Any]) -> None:
    if path is None:
        return
    from logDb import engineStore

    if engineStore.write(STORE, path.parent.name, state, path, merge_states, valid_state):
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    on_disk = read_file(path)
    if on_disk is not None:
        merge_states(state, on_disk)
    temp = path.with_name(f"{path.name}.{os.getpid()}.tmp")
    temp.write_text(json.dumps(state), encoding="utf-8")
    os.replace(temp, path)


def seq(value: Any) -> int:
    text = str(value or "")
    return int(text) if text.isdigit() else 0


def merge_states(into: dict[str, Any], other: dict[str, Any]) -> None:
    if seq(other.get("maxSequenceId")) > seq(into.get("maxSequenceId")):
        into["maxSequenceId"] = str(other["maxSequenceId"])
    for cid, conv in (other.get("xchat") or {}).items():
        mine = into["xchat"].setdefault(cid, {"participants": conv.get("participants") or [], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
        for uid, handle in (conv.get("handles") or {}).items():
            mine["handles"].setdefault(uid, handle)
        if "request" in conv and "request" not in mine:
            mine["request"] = conv["request"]
        add_messages(mine, conv.get("messages") or [])
        mark_last(mine, conv.get("lastMs"), conv.get("lastSender"))
    merge_pool(into["legacy"], other.get("legacy") or {}, keep_newer=False)


def add_messages(conv: dict[str, Any], messages: list[dict[str, Any]]) -> int:
    held = {str(m.get("event_id")): i for i, m in enumerate(conv["messages"])}
    added = 0
    for m in messages:
        key = str(m.get("event_id") or "")
        if not key:
            continue
        if key in held:
            old = conv["messages"][held[key]]
            if (old.get("text") is None and (m.get("text") is not None or (m.get("kind") and not old.get("kind")))) or (m.get("media") and not old.get("media")):
                conv["messages"][held[key]] = m
            elif m.get("content") and m.get("text") is not None and not old.get("content"):
                conv["messages"][held[key]] = {**old, **{k: v for k, v in m.items() if v is not None}}
            elif unopened(old) and unopened(m):
                keep_progress(old, m)
            continue
        held[key] = len(conv["messages"])
        conv["messages"].append(m)
        added += 1
    conv["messages"].sort(key=lambda m: (m.get("time_ms") or 0, seq(m.get("event_id"))))
    return added


def mark_last(conv: dict[str, Any], time_ms: Any, sender: Any) -> None:
    if time_ms is not None and (conv.get("lastMs") is None or int(time_ms) >= int(conv["lastMs"])):
        conv["lastMs"], conv["lastSender"] = int(time_ms), (str(sender) if sender else conv.get("lastSender"))


def max_sequence(heads: list[dict[str, Any]], current: Any = "0") -> str:
    best = seq(current)
    for head in heads:
        best = max(best, seq(head.get("event_id")))
    return str(best)


def seed_xchat(state: dict[str, Any], conversations: list[dict[str, Any]], opened: dict[str, list[dict[str, Any]]] | None) -> None:
    for c in conversations:
        cid = str(c.get("conversation_id") or "")
        if not cid:
            continue
        conv = state["xchat"].setdefault(cid, {"participants": [], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
        conv["participants"] = list(c.get("participant_ids") or conv["participants"])
        conv["handles"].update(c.get("handles") or {})
        mark_last(conv, c.get("last_time_ms"), c.get("last_sender_id"))
    for cid, messages in (opened or {}).items():
        conv = state["xchat"].setdefault(cid, {"participants": [], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
        add_messages(conv, [named(m, str(state.get("userId") or ""), conv["handles"]) for m in messages if m.get("type", "Message") == "Message"])
        for m in messages:
            if said_by_them(m) and m.get("text") is not None:
                mark_last(conv, m.get("time_ms"), m.get("sender_id"))


def merge_xchat(state: dict[str, Any], me: str, heads: list[dict[str, Any]], opened: dict[str, list[dict[str, Any]]], details: dict[str, dict[str, Any]], decrypted: bool) -> int:
    added = 0
    for cid, detail in details.items():
        conv = state["xchat"].setdefault(cid, {"participants": [], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
        conv["participants"] = list(detail.get("participant_ids") or conv["participants"])
        conv["handles"].update(detail.get("handles") or {})
    for cid, messages in opened.items():
        conv = state["xchat"].setdefault(cid, {"participants": [p for p in cid.split(":") if p.isdigit() and p != me], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
        said = [named(m, me, conv["handles"]) for m in messages if m.get("type", "Message") == "Message"]
        added += add_messages(conv, said)
        for m in said:
            if said_by_them(m):
                mark_last(conv, m.get("time_ms"), m.get("sender_id"))
    if not decrypted:
        for head in heads:
            cid = str(head.get("conversation_id") or "")
            if not cid:
                continue
            conv = state["xchat"].setdefault(cid, {"participants": [p for p in cid.split(":") if p.isdigit() and p != me], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
            added += add_messages(conv, [{**head, "text": None, "error": "no key", "openState": WAITING_FOR_UNLOCK}])
            mark_last(conv, head.get("time_ms"), head.get("sender_id"))
    return added


def mark_requests(state: dict[str, Any], requests: dict[str, dict[str, Any]], finished: bool) -> None:
    for cid, conv in state["xchat"].items():
        if cid in requests:
            conv["request"] = str(requests[cid]["type"])
        elif finished and conv.get("request"):
            conv["request"] = None


def merge_pool(into: dict[str, Any], fresh: dict[str, Any], keep_newer: bool = True) -> int:
    added = 0
    for cid, c in (fresh.get("conversations") or {}).items():
        held = into["conversations"].get(cid)
        if held is None:
            added += 1
        if held is None or keep_newer or seq(c.get("sort_timestamp")) > seq(held.get("sort_timestamp")):
            into["conversations"][cid] = c
            if cid in (fresh.get("boxes") or {}):
                into["boxes"][cid] = fresh["boxes"][cid]
    for uid, user in (fresh.get("users") or {}).items():
        into["users"][uid] = user
    seen = {m.get("id") for m in into["messages"]}
    for m in fresh.get("messages") or []:
        if m.get("id") and m["id"] not in seen:
            seen.add(m["id"])
            into["messages"].append(m)
    return added


def xchat_threads(state: dict[str, Any], me: str, decrypted: bool) -> list[dict[str, Any]]:
    from datetime import datetime, timezone

    def iso(ms: Any) -> str | None:
        return datetime.fromtimestamp(int(ms) / 1000, timezone.utc).isoformat().replace("+00:00", "Z") if str(ms or "").isdigit() else None

    out = []
    for cid, conv in state["xchat"].items():
        people = [{"userId": uid, "handle": conv["handles"].get(uid)} for uid in conv.get("participants") or []]
        visible = [m for m in conv["messages"] if said_by_them(m)]
        changes = [m for m in conv["messages"] if m.get("kind") == "Happened"]
        said = [m for m in visible if m.get("text") is not None]
        last_ms, sender = conv.get("lastMs"), conv.get("lastSender")
        newest = visible[-1] if visible else None
        markers = {m.get("time_ms") for m in conv["messages"] if not said_by_them(m)}
        held = {m.get("time_ms") for m in conv["messages"]}
        if newest is not None and (last_ms in markers or (last_ms is not None and last_ms not in held and int(last_ms) > int(newest.get("time_ms") or 0))):
            last_ms, sender = newest.get("time_ms"), newest.get("sender_id")
        if said and (last_ms is None or (said[-1].get("time_ms") or 0) >= int(last_ms)):
            last_ms, sender = said[-1].get("time_ms"), said[-1].get("sender_id")
        from_me = str(sender or "") == me
        read_by_them = [int(m.get("time_ms") or 0) for m in conv["messages"] if m.get("kind") in ("Unknown", "MarkRead") and m.get("text") is None and str(m.get("sender_id") or "") not in ("", me)]
        opened = bool(from_me and last_ms is not None and read_by_them and max(read_by_them) >= int(last_ms))
        if last_ms is None:
            text = None
        elif said and said[-1].get("time_ms") == last_ms:
            text = said[-1]["text"]
        elif newest is not None and newest.get("time_ms") == last_ms and newest.get("text") is None:
            text = f"(could not open: {newest.get('error') or 'no key'})" if decrypted else "(encrypted X Chat message)"
        else:
            text = "(could not open)" if decrypted else "(encrypted X Chat message)"
        only_changes = bool(changes and newest is None and (last_ms is None or last_ms in markers))
        if only_changes:
            last_ms, text, from_me = changes[-1].get("time_ms"), changes[-1]["text"], str(changes[-1].get("sender_id") or "") == me
        out.append({
            "conversationId": cid,
            "box": "xchat",
            "type": "group" if len(people) > 1 else "oneToOne",
            "name": None,
            "with": people,
            "lastAt": iso(last_ms),
            "lastFromMe": from_me,
            "lastText": text,
            "unread": bool(last_ms is not None and not from_me and not only_changes),
            **({"request": conv["request"]} if conv.get("request") else {}),
            "openedByThem": opened,
            "messagesLoaded": len(said),
        })
    return out


def remember_handles(path: Path | None, conversation_id: str, handles: dict[str, str]) -> None:
    state = read_state(path)
    if state is None or not handles:
        return
    conv = state.setdefault("xchat", {}).setdefault(conversation_id, {"participants": [], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
    known = conv.setdefault("handles", {})
    if all(known.get(u) == h for u, h in handles.items()):
        return
    known.update(handles)
    write_state(path, state)


def push_message(path: Path | None, me: str, event: dict[str, Any], handle: str | None) -> bool:
    state = read_state(path)
    cid = str(event.get("conversation_id") or "")
    if state is None or not cid or not event.get("event_id"):
        return False
    conv = state["xchat"].setdefault(cid, {"participants": [p for p in cid.split(":") if p.isdigit() and p != me], "handles": {}, "lastMs": None, "lastSender": None, "messages": []})
    sender = str(event.get("sender_id") or "")
    if handle and sender and sender != me:
        conv["handles"].setdefault(sender, handle)
    event = named(event, me, conv["handles"])
    kept = {k: event.get(k) for k in ("event_id", "sender_id", "time_ms", "text", "conversation_id")} | {k: event[k] for k in (*KEPT, "original_b64") if event.get(k) is not None and (k != "original_b64" or event.get("text") is None)} | sent_along(event)
    added = add_messages(conv, [kept])
    if said_by_them(kept):
        mark_last(conv, event.get("time_ms"), sender)
    write_state(path, state)
    return bool(added)


def sent_along(message: dict[str, Any]) -> dict[str, Any]:
    sent = content.told(content.x_chat(message))
    return {"content": sent} if sent else {}


def opened_of(state: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    return {cid: [m for m in conv["messages"] if shown(m)] for cid, conv in state["xchat"].items()}
