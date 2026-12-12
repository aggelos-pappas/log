from __future__ import annotations

import asyncio
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Awaitable, Callable

import secretStore
from identity import accountRoute
from platformKit import timing

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT.parent / "vendor"
for p in (str(ROOT), str(VENDOR / "fbk" / "src")):
    if p not in sys.path:
        sys.path.insert(0, p)

SECRET_KEYS = ("password", "cookie", "token", "session", "secret")

Action = Callable[[dict[str, Any], dict[str, str]], Awaitable[dict[str, Any]]]


def normalize_cookies(raw: Any) -> dict[str, str]:
    if isinstance(raw, str):
        text = raw.strip()
        if text[:1] in "[{":
            try:
                return normalize_cookies(json.loads(text))
            except json.JSONDecodeError:
                pass
        out: dict[str, str] = {}
        for part in re.split(r";\s*", text):
            if "=" in part:
                name, _, value = part.partition("=")
                out[name.strip()] = value.strip()
        return out
    if isinstance(raw, dict):
        return {str(k): str(v) for k, v in raw.items() if v is not None}
    if isinstance(raw, (list, tuple)):
        out = {str(i["name"]): str(i.get("value") or "") for i in raw if isinstance(i, dict) and "name" in i}
        for item in raw:
            if isinstance(item, (list, tuple)) and len(item) == 2:
                out[str(item[0])] = str(item[1])
        return out
    return {}


def redact(text: Any, cookies: dict[str, str]) -> str:
    out = str(text or "")
    for value in cookies.values():
        if value and len(value) >= 8:
            out = out.replace(value, "***")
    for key in SECRET_KEYS:
        out = re.sub(rf'("{key}"\s*:\s*)"[^"]*"', r'\1"***"', out, flags=re.IGNORECASE)
    return out


READ_MIN_GAP_S = 0.8
READ_MEAN_GAP_S = 1.6
POISONED_CODES = ("ImportError", "ModuleNotFoundError")


def poisoned(out: dict[str, Any]) -> bool:
    return out.get("code") in POISONED_CODES or "DLL load failed" in str(out.get("detail") or "")


def governor_for(state_root: str, account: str, writes_per_day: int | None = None, continues_send: bool = False, read: bool = False) -> Any:
    from dataclasses import replace

    from governor import GOVERNOR_STATE_FILE, GovernorConfig, RequestGovernor

    folder = Path(state_root) / account
    folder.mkdir(parents=True, exist_ok=True)
    config = GovernorConfig.from_env()
    if writes_per_day and "FBK_GOVERNOR_MUTATION_DAILY" not in os.environ:
        config = replace(config, mutation_daily_cap=int(writes_per_day))
    config = replace(config, write_gap_from_writes=True)
    if continues_send:
        config = replace(config, mean_gap_s=config.min_gap_s)
    if read:
        config = replace(config, min_gap_s=READ_MIN_GAP_S, mean_gap_s=READ_MEAN_GAP_S, warmup_requests=0)
    return RequestGovernor(config=config, state_path=folder / GOVERNOR_STATE_FILE)


def not_built(platform: str, action: str) -> dict[str, Any]:
    return {"ok": False, "code": "engineNotBuilt", "detail": f"{platform}'s {action} has no client wired in yet: vendor its client and fill in python/{platform}Api/engine.py"}


async def run(spec: dict[str, Any], actions: dict[str, Action], writes: tuple[str, ...]) -> dict[str, Any]:
    from governor import governor_caller

    with governor_caller(str(spec.get("caller") or spec.get("action") or "")):
        return await counted_run(spec, actions, writes)


async def counted_run(spec: dict[str, Any], actions: dict[str, Action], writes: tuple[str, ...]) -> dict[str, Any]:
    from governor import GovernorBlockedError

    action = spec.get("action")
    if action not in actions:
        return {"ok": False, "code": "actionUnknown", "detail": f"{action} is not one of {', '.join(actions)}"}
    if action in writes and spec.get("live") is not True:
        return {"ok": False, "code": "notLive", "detail": f"{action} acts on {spec.get('platform')}: the engine only acts with live set (rule 8)"}
    if action in writes and not str(spec.get("approvedBy") or "").strip():
        return {"ok": False, "code": "notApproved", "detail": f"{action} needs the name of who approved it"}
    try:
        accountRoute.arm(spec.get("platform"), spec)
    except accountRoute.RouteError as e:
        return {"ok": False, "code": e.code, "detail": e.detail}
    try:
        raw_cookies, storage = secretStore.load_session(spec)
    except secretStore.SecretStoreError as e:
        return {"ok": False, "code": e.code, "detail": str(e)}
    cookies = normalize_cookies(raw_cookies)
    if storage:
        cookies.update({str(k): str(v) for k, v in storage.items() if v})
    governor = governor_for(spec["stateRoot"], spec["account"], spec.get("writesPerDay"), continues_send=action in writes and spec.get("continuesSend") is True, read=action not in writes)
    try:
        with timing.span("governor", write=action in writes):
            governor.before_request(is_mutation=action in writes, quiet=True)
    except GovernorBlockedError as e:
        return {"ok": False, "code": "governorBlocked", "detail": str(e)}
    try:
        with timing.span(f"action {action}"):
            out = await actions[action](spec, cookies)
    except (accountRoute.RouteError, accountRoute.RouteRefused) as e:
        out = {"ok": False, "code": e.code, "detail": redact(e.detail, cookies)[:300]}
    except Exception as e:
        out = {"ok": False, "code": type(e).__name__, "detail": redact(e, cookies)[:300]}
    refreshed = out.pop("refreshedCookies", None)
    if spec.get("refreshedPath") and refreshed:
        secretStore.write_private(spec["refreshedPath"], json.dumps(refreshed))
    if out.get("event") in ("throttled", "dropped", "automated", "dailyLimit"):
        governor.observe_soft_block()
    out["governor"] = governor.status()
    return out


def main(actions: dict[str, Action], writes: tuple[str, ...] = (), library: str | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="backslashreplace")
    if library:
        path = str(VENDOR.parent / library)
        if path not in sys.path:
            sys.path.insert(0, path)
    if os.name == "nt":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    timing.begin(spec.get("trace"))
    timing.record_since("python.imports", timing.BOOT)
    out = asyncio.run(run(spec, actions, writes))
    print(json.dumps(timing.attach(out, boot=True), default=str))
    return 0 if out.get("ok") else 1
