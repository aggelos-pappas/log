from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Awaitable, Callable

from platformKit import engine as kit

LEAST_SECONDS = 5.0
DROPS_ALLOWED = 3

Changes = Callable[[int], Awaitable[dict[str, Any]]]
Emit = Callable[[dict[str, Any]], None]
Sleep = Callable[[float], Awaitable[None]]


def emit_live(event: dict[str, Any]) -> None:
    print(json.dumps({"liveEvent": event}, default=str, ensure_ascii=False), flush=True)


def reader(spec: dict[str, Any]) -> Callable[[], None]:
    governor = kit.governor_for(spec["stateRoot"], spec["account"], spec.get("writesPerDay"), read=True)
    return lambda: governor.before_request(is_mutation=False, quiet=True)


async def watch(
    changes: Changes,
    refusals: tuple[type[BaseException], ...],
    every_s: float,
    since: int,
    seconds: float = 0,
    emit: Emit = emit_live,
    opened: dict[str, Any] | None = None,
    sleep: Sleep = asyncio.sleep,
    clock: Callable[[], float] = time.time,
) -> dict[str, Any]:
    started = clock()
    deadline = started + seconds if seconds else None
    position, heard, drops = since, 0, 0
    emit({"type": "open", **(opened or {})})
    while deadline is None or clock() < deadline:
        try:
            found = await changes(position)
        except refusals:
            raise
        except (OSError, asyncio.TimeoutError) as error:
            drops += 1
            if drops >= DROPS_ALLOWED:
                emit({"type": "closed", "reason": str(error)[:200]})
                return {"ok": False, "code": "platformError", "detail": f"the connection dropped {drops} times in a row: {error}"[:300], "heard": heard, "watchedSeconds": round(clock() - started)}
        else:
            drops = 0
            for message in found["messages"]:
                emit({"type": "message", **message})
                heard += 1
            position = max(position, int(found["position"]))
        left = deadline - clock() if deadline is not None else every_s
        if left <= 0:
            break
        await sleep(max(LEAST_SECONDS, min(every_s, left)) if deadline is None else min(every_s, left))
    return {"ok": True, "heard": heard, "watchedSeconds": round(clock() - started)}
