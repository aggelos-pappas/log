from __future__ import annotations

from typing import Any, Awaitable, Callable

STORE = "xThreads"
TURNS = 4
TEXT_MAX = 1000
KEEP = 3000
READS_PER_POLL = 3
THREAD_KINDS = ("reply", "mention", "quote")


def valid_store(store: Any) -> bool:
    return isinstance(store, dict) and isinstance(store.get("posts"), dict)


def read_posts(account: str) -> dict[str, dict[str, Any]]:
    from logDb import engineStore

    used, store = engineStore.read(STORE, account, None, None, valid_store)
    return dict(store["posts"]) if used and store else {}


def write_posts(account: str, posts: dict[str, dict[str, Any]]) -> bool:
    from logDb import engineStore

    kept = dict(sorted(posts.items(), key=lambda kv: int(kv[0]) if str(kv[0]).isdigit() else 0)[-KEEP:])
    return engineStore.write(STORE, account, {"posts": kept}, None, None, valid_store)


def post_url(handle: Any, post_id: Any) -> str:
    return f"https://x.com/{handle or 'i'}/status/{post_id}"


def post_row(post_id: Any, user_id: Any, handle: Any, text: Any, at: Any, in_reply_to: Any) -> dict[str, Any]:
    return {
        "id": str(post_id),
        "userId": str(user_id or ""),
        "handle": handle or None,
        "text": str(text or "")[:TEXT_MAX],
        "at": at or None,
        "inReplyTo": str(in_reply_to) if in_reply_to else None,
        "url": post_url(handle, post_id),
    }


def row_of_tweet(tweet: Any) -> dict[str, Any]:
    user = getattr(tweet, "user", None)
    legacy = getattr(tweet, "_legacy", None) or {}
    text = getattr(tweet, "full_text", None) or getattr(tweet, "text", "") or ""
    return post_row(tweet.id, getattr(user, "id", ""), getattr(user, "screen_name", None), text, getattr(tweet, "created_at", None), legacy.get("in_reply_to_status_id_str") or getattr(tweet, "in_reply_to", None))


def rows_of_detail(tweet: Any) -> list[dict[str, Any]]:
    return [row_of_tweet(t) for t in [*(getattr(tweet, "reply_to", None) or []), tweet]]


def rows_of_notification(row: dict[str, Any], me: str, my_handle: str | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    if row.get("tweetId"):
        out.append(post_row(row["tweetId"], row.get("userId"), row.get("handle"), row.get("text"), row.get("at"), row.get("inReplyTo")))
    if row.get("postId") and row.get("postKnown"):
        owner = str(row.get("postUserId") or "") == me
        out.append(post_row(row["postId"], row.get("postUserId"), my_handle if owner else None, row.get("postText"), row.get("postAt"), row.get("postReplyTo")))
    return out


def start_of(row: dict[str, Any]) -> str | None:
    if row.get("kind") not in THREAD_KINDS:
        return None
    start = row.get("inReplyTo") or (row.get("postId") if row.get("kind") in ("reply", "quote") else None)
    return str(start) if start else None


def chain_from(posts: dict[str, dict[str, Any]], start: str, depth: int = TURNS) -> tuple[list[dict[str, Any]], str | None, bool]:
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    current: str | None = start
    while current and current not in seen and len(out) < depth:
        seen.add(current)
        row = posts.get(current)
        if row is None:
            return list(reversed(out)), current, False
        out.append(row)
        current = row.get("inReplyTo")
    return list(reversed(out)), None, bool(current)


def turn_of(row: dict[str, Any], me: str) -> dict[str, Any]:
    return {"id": row["id"], "handle": row.get("handle"), "fromOwner": bool(me) and row.get("userId") == me, "text": row.get("text") or "", "at": row.get("at"), "url": row.get("url")}


Fetch = Callable[[str], Awaitable[Any]]


async def thread_for(start: str, posts: dict[str, dict[str, Any]], fetch: Fetch, count: Callable[[], None], me: str, budget: list[int], depth: int = TURNS) -> dict[str, Any]:
    chain, missing, earlier = chain_from(posts, start, depth)
    note = None
    reads = 0
    if missing:
        if budget[0] <= 0:
            note = "not read this poll (thread reads per poll are capped)"
        else:
            try:
                count()
                budget[0] -= 1
                reads = 1
                for row in rows_of_detail(await fetch(missing)):
                    posts[row["id"]] = row
            except Exception as e:
                name = type(e).__name__
                note = f"the governor refused the read: {str(e)[:160]}" if name == "GovernorBlockedError" else f"{name}: {str(e)[:160]}"
            chain, missing, earlier = chain_from(posts, start, depth)
    out: dict[str, Any] = {"turns": [turn_of(r, me) for r in chain], "complete": missing is None, "earlier": earlier, "reads": reads}
    if missing:
        out["missing"] = missing
    if note:
        out["note"] = note
    return out


async def add_threads(rows: list[dict[str, Any]], posts: dict[str, dict[str, Any]], fetch: Fetch, count: Callable[[], None], me: str, my_handle: str | None, reads: int = READS_PER_POLL) -> int:
    for row in rows:
        for post in rows_of_notification(row, me, my_handle):
            posts.setdefault(post["id"], post)
    budget = [reads]
    used = 0
    for row in rows:
        start = start_of(row)
        if not start:
            continue
        thread = await thread_for(start, posts, fetch, count, me, budget)
        used += thread["reads"]
        row["thread"] = thread
    return used
