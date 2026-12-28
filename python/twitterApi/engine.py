from __future__ import annotations

import asyncio
import contextvars
import json
import os
import random
import re
import sys
import time
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT.parent / "vendor"
for p in (str(ROOT), str(VENDOR / "twikit"), str(VENDOR / "fbk" / "src")):
    if p not in sys.path:
        sys.path.insert(0, p)

from platformKit import content, media as media_kit
from platformKit import reactions
from platformKit import timing
from logHome import log_home
import secretStore
from identity import accountRoute as _route

SECRET_KEYS = ("auth_token", "ct0", "twid", "kdt", "att", "password", "cookie")
READS = ("ping", "follows", "inbox", "followers", "userPosts", "notifications", "postEngagers", "webClient", "xchatContacts", "xchatUnlock", "xchatWatch", "lists", "ownActivity", "pictures", "faces")
WRITES = ("reply", "quote", "like", "repost", "delete", "dm", "follow", "post", "react", "listCreate", "listAdd", "xchatVoice")
ACTIONS = READS + WRITES


def state_root() -> Path:
    return Path(os.environ.get("LOG_TWITTER_STATE") or log_home() / "twitter")


def state_dir(account: str) -> Path:
    folder = state_root() / account
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _domain_rank(domain: Any) -> int:
    host = str(domain or "").lower()
    if "x.com" in host or "twitter.com" in host:
        return 0
    return 1 if host else 2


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
        return {k: v for k, v in out.items() if k != "__cf_bm"}
    if isinstance(raw, dict):
        return {str(k): str(v) for k, v in raw.items() if v is not None and k != "__cf_bm"}
    if isinstance(raw, (list, tuple)):
        pairs = sorted((i for i in raw if isinstance(i, dict) and "name" in i), key=lambda i: -_domain_rank(i.get("domain")))
        out = {str(i["name"]): str(i.get("value") or "") for i in pairs}
        for item in raw:
            if isinstance(item, (list, tuple)) and len(item) == 2:
                out[str(item[0])] = str(item[1])
        return {k: v for k, v in out.items() if k != "__cf_bm"}
    return {}


def has_session(cookies: dict[str, str]) -> bool:
    return bool(cookies.get("auth_token") and cookies.get("ct0"))


def own_user_id(cookies: dict[str, str]) -> str | None:
    match = re.search(r"u=(\d+)", unquote(cookies.get("twid", "")))
    return match.group(1) if match else None


def redact(text: Any, cookies: dict[str, str]) -> str:
    out = str(text or "")
    for value in cookies.values():
        if value and len(value) >= 8:
            out = out.replace(value, "***")
    for key in SECRET_KEYS:
        out = re.sub(rf'("{key}"\s*:\s*)"[^"]*"', r'\1"***"', out, flags=re.IGNORECASE)
        out = re.sub(rf"{key}=[^&;\s]+", f"{key}=***", out, flags=re.IGNORECASE)
    return out


def governor_for(account: str, writes_per_day: int | None = None, continues_send: bool = False) -> Any:
    from dataclasses import replace

    from governor import GOVERNOR_STATE_FILE, GovernorConfig, RequestGovernor

    config = GovernorConfig.from_env()
    if writes_per_day and "FBK_GOVERNOR_MUTATION_DAILY" not in os.environ:
        config = replace(config, mutation_daily_cap=int(writes_per_day))
    if continues_send:
        config = replace(config, mean_gap_s=config.min_gap_s)
    return RequestGovernor(config=config, state_path=state_dir(account) / GOVERNOR_STATE_FILE)


def count_forced(governor: Any, is_mutation: bool) -> None:
    with governor._lock:
        now = governor._clock()
        governor.state._roll(now)
        governor.state.last_request_ts = now
        governor.state.hour_count += 1
        governor.state.day_count += 1
        if is_mutation:
            governor.state.mutation_count += 1
        governor._persist()


def governor_status(account: str, writes_per_day: int | None = None) -> dict[str, Any]:
    return {"ok": True, "account": account, "governor": governor_for(account, writes_per_day).status()}


TRANSACTION_SECONDS = 3 * 3600
LOCK_WAIT_SECONDS = 900
SPACING_SECONDS = (4.0, 11.0)
READ_SPACING_SECONDS = (0.8, 2.5)
FOLLOWER_PAGES_MAX = 40
UNLOCKED = ("xchatWatch",)


def transaction_path(account: str) -> Path:
    return state_dir(account) / "clientTransaction.json"


def restore_transaction(client: Any, account: str, now: float | None = None) -> bool:
    path = transaction_path(account)
    try:
        saved = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return False
    if (now or time.time()) - float(saved.get("savedAt") or 0) > TRANSACTION_SECONDS:
        return False
    return bool(client.client_transaction.restore(saved.get("state")))


def keep_transaction(client: Any, account: str, now: float | None = None) -> None:
    state = client.client_transaction.state()
    if not state:
        return
    path = transaction_path(account)
    try:
        saved = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        saved = {}
    if saved.get("state") == state:
        return
    path.write_text(json.dumps({"savedAt": now or time.time(), "state": state}), encoding="utf-8")


def forget_transaction(client: Any, account: str) -> None:
    client.client_transaction.home_page_response = None
    try:
        transaction_path(account).unlink()
    except OSError:
        pass


async def act_rekeyed(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any = None) -> dict[str, Any]:
    from twikit.errors import NotFound

    try:
        return await act(client, cookies, spec, governor)
    except NotFound:
        if spec.get("action") not in READS or client.client_transaction.home_page_response != "restored":
            raise
        forget_transaction(client, str(spec.get("account") or ""))
        if governor is not None:
            governor.before_request(is_mutation=False, quiet=True)
        return await act(client, cookies, spec, governor)


class AccountBusy(Exception):
    pass


class AccountLock:
    def __init__(self, account: str, wait_seconds: float = LOCK_WAIT_SECONDS, name: str = "engine.lock", clock: Any = None, sleep: Any = None) -> None:
        self.path = state_dir(account) / name
        self.wait_seconds = wait_seconds
        self.handle: Any = None
        self.clock = clock or time.time
        self.sleep = sleep or asyncio.sleep

    def _try(self) -> bool:
        if os.name == "nt":
            import msvcrt
            try:
                self.handle.seek(0)
                msvcrt.locking(self.handle.fileno(), msvcrt.LK_NBLCK, 1)
                return True
            except OSError:
                return False
        import fcntl
        try:
            fcntl.flock(self.handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except OSError:
            return False

    async def __aenter__(self) -> "AccountLock":
        self.handle = open(self.path, "a+b")
        deadline = self.clock() + self.wait_seconds
        while not self._try():
            if self.clock() > deadline:
                self.handle.close()
                raise AccountBusy(f"another log twitter call held this account for over {int(self.wait_seconds)} s")
            await self.sleep(0.5)
        return self

    async def __aexit__(self, *_: Any) -> None:
        if os.name == "nt":
            import msvcrt
            try:
                self.handle.seek(0)
                msvcrt.locking(self.handle.fileno(), msvcrt.LK_UNLCK, 1)
            except OSError:
                pass
        self.handle.close()


SESSIONS: dict[str, Any] = {}


def operations_path() -> Path:
    return state_root() / "xOperations.json"


def live_operations_of(main_js: str, home_html: str) -> dict[str, Any]:
    operations = {}
    for m in re.finditer(r'queryId:"([A-Za-z0-9_-]+)",operationName:"(\w+)",operationType:"(\w+)",metadata:\{featureSwitches:\[([^\]]*)\]', main_js):
        operations[m.group(2)] = {"queryId": m.group(1), "type": m.group(3), "features": [f.strip('"') for f in m.group(4).split(",") if f.strip('"')]}
    wanted = {f for op in operations.values() for f in op["features"]}
    values = {}
    for m in re.finditer(r'"(\w+)":\{"value":(true|false)\}', home_html):
        if m.group(1) in wanted:
            values[m.group(1)] = m.group(2) == "true"
    return {"operations": operations, "featureValues": values}


LIVE_CHUNKS = re.compile(r"DirectMessages|directMessagesData|loader\.MessageHandler|NotificationHandler|bundle\.Notifications|bundle\.Chat\b|XChatEmbed|bundle\.TweetActivity")


def chunk_urls_of(home_html: str) -> dict[str, str]:
    start = home_html.find("t.u=e=>")
    if start < 0:
        return {}
    builder = home_html[start:home_html.find('a.js"', start)]
    maps = re.findall(r"\(\{([^}]*)\}\)\[e\]", builder)
    if len(maps) < 2:
        return {}
    names = dict(re.findall(r'(\d+):"([^"]+)"', maps[0]))
    hashes = dict(re.findall(r'(\d+):"([^"]+)"', maps[1]))
    return {names.get(k, k): f"https://abs.twimg.com/responsive-web/client-web/{names.get(k, k)}.{h}a.js" for k, h in hashes.items()}


XCHAT_EMBED_MANIFEST = "https://chat.x.com/embed-v1.json"
XCHAT_BUILD = re.compile(r"^https://abs\.twimg\.com/x-web/xchat/embed/[0-9a-f]{40}/$")


def xchat_build_of(manifest: Any) -> str | None:
    meta = (manifest or {}).get("metaData") or {}
    entry = str((meta.get("remoteEntry") or {}).get("name") or "")
    public = str(meta.get("publicPath") or "")
    found = re.match(r"([0-9a-f]{40})/", entry)
    build = f"{public}{found.group(1)}/" if found else None
    return build if build and XCHAT_BUILD.match(build) else None


XCHAT_LOCALE = re.compile(r"^assets/(ar|ar-x-fm|bg|bn|ca|cs|cy|da|de|el|en-gb|en-ss|en-xx|es|eu|fa|fi|fil|fr|ga|gl|gu|ha|he|hi|hr|hu|id|ig|it|ja|kk|kn|ko|mr|ms|msa|nb|nl|no|pl|pt|ro|ru|sk|sl|sq|sr|sv|sw|ta|te|th|tr|uk|ur|vi|yo|zh|zh-cn|zh-hk|zh-tw)-[A-Za-z0-9_-]{8}\.js$")


def xchat_scripts_of(build: str, manifest: Any) -> list[str]:
    names: set[str] = set()
    entry = str((((manifest or {}).get("metaData") or {}).get("remoteEntry") or {}).get("name") or "")
    if entry:
        names.add(entry)

    def walk(value: Any) -> None:
        if isinstance(value, str) and value.endswith(".js") and not value.startswith("http"):
            names.add(value.lstrip("./"))
        elif isinstance(value, dict):
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)

    walk((manifest or {}).get("exposes") or [])
    keep = [name for name in names if not XCHAT_LOCALE.match(name)]
    public = build.rstrip("/").rsplit("/", 1)[0] + "/"
    return sorted(public + name for name in keep)


XCHAT_MOST_FILES = 400


def xchat_imports_of(code: str, url: str) -> list[str]:
    base = url.rsplit("/", 1)[0] + "/"
    found = []
    for name in sorted(set(re.findall(r"[`'\"]\./([A-Za-z0-9_~.-]+-[A-Za-z0-9_-]{8}\.(?:js|wasm))[`'\"]", code))):
        if XCHAT_LOCALE.match("assets/" + name):
            continue
        found.append(base + name)
    return found


async def save_xchat_build(client: Any, folder: Path, spacing: tuple[float, float]) -> dict[str, Any]:
    headers = {"Referer": "https://x.com/", "Origin": "https://x.com", "User-Agent": client._user_agent}
    out = folder / "xchat"
    out.mkdir(parents=True, exist_ok=True)
    answer = await client.http.request("GET", XCHAT_EMBED_MANIFEST, headers=headers)
    if answer.status_code != 200:
        return {"ok": False, "status": answer.status_code, "detail": f"{XCHAT_EMBED_MANIFEST} answered {answer.status_code}"}
    (out / "embed-v1.json").write_bytes(answer.content)
    manifest = json.loads(answer.text)
    build = xchat_build_of(manifest)
    if not build:
        return {"ok": False, "status": 200, "detail": "embed-v1.json names no X Chat build"}
    public = build.rstrip("/").rsplit("/", 1)[0] + "/"
    saved = []
    wanted = list(xchat_scripts_of(build, manifest))
    seen = set(wanted)
    while wanted and len(seen) <= XCHAT_MOST_FILES:
        url = wanted.pop(0)
        await asyncio.sleep(random.uniform(*spacing))
        got = await client.http.request("GET", url, headers=headers)
        if got.status_code != 200:
            continue
        target = out / url[len(public):]
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(got.content)
        saved.append({"url": url, "file": str(target.relative_to(folder)), "bytes": len(got.content)})
        if url.endswith(".js"):
            for found in xchat_imports_of(got.text, url):
                if found not in seen:
                    seen.add(found)
                    wanted.append(found)
    return {"ok": True, "build": build, "saved": saved}


def load_live_operations() -> None:
    from twikit.client import gql

    try:
        gql.set_live_operations(json.loads(operations_path().read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError):
        gql.set_live_operations(None)


def client_for(account: str, cookies: dict[str, str], make: Any) -> Any:
    held = SESSIONS.get(account)
    if held is not None and held.get_cookies().get("auth_token") == cookies.get("auth_token"):
        return held
    load_live_operations()
    client = make(language="en-US")
    client.set_cookies(cookies, clear_cookies=True)
    if own_user_id(cookies):
        client._user_id = own_user_id(cookies)
    restore_transaction(client, account)
    if HOSTING:
        SESSIONS[account] = client
    return client


HOSTING = False


def last_call_path(account: str) -> Path:
    return state_dir(account) / "lastCall.json"


def spacing_wait(account: str, now: float | None = None, draw: Any = None, action: str | None = None) -> float:
    from logDb import engineStore

    try:
        last = float((engineStore.load("xLastCall", last_call_path(account)) or {}).get("at") or 0)
    except (TypeError, ValueError):
        return 0.0
    gap = (draw or random.uniform)(*(READ_SPACING_SECONDS if action in READS else SPACING_SECONDS))
    return max(0.0, last + gap - (now or time.time()))


def later_call(into: dict[str, Any], held: dict[str, Any]) -> None:
    into["at"] = max(float(into.get("at") or 0), float(held.get("at") or 0))


def mark_call(account: str, now: float | None = None) -> None:
    from logDb import engineStore

    engineStore.save("xLastCall", last_call_path(account), {"at": now or time.time()}, later_call)


async def session_answer(client: Any) -> int:
    from twikit.constants import TOKEN

    cookies = client.get_cookies()
    resp = await client.http.request(
        "GET",
        "https://api.x.com/1.1/account/settings.json",
        headers={
            "authorization": f"Bearer {TOKEN}",
            "x-csrf-token": cookies.get("ct0", ""),
            "x-twitter-auth-type": "OAuth2Session",
            "x-twitter-active-user": "yes",
            "User-Agent": client._user_agent,
        },
    )
    client.set_cookies(cookies, clear_cookies=True)
    return resp.status_code


def page_title(text: str) -> str | None:
    match = re.search(r"<title>(.*?)</title>", text, re.S)
    return re.sub(r"\s+", " ", match.group(1)).strip() if match else None


def blocked_answer(error: Exception, step: str, state: str) -> dict[str, Any] | None:
    text = str(error)
    if "cloudflare" not in text.lower() and "you have been blocked" not in text.lower():
        return None
    return {"ok": False, "code": "cloudflareBlocked", "detail": f"Cloudflare answered the {step} with its block page ({page_title(text) or 'no title'}: you have been blocked, unable to access x.com)", "loginState": state, "step": step, "httpStatus": getattr(getattr(error, "response", None), "status_code", 403)}


def login_state_of(status: int) -> str:
    if status in (401, 403):
        return "loggedOut"
    if status in (200, 404):
        return "loggedIn"
    return "unknown"


async def ping(client: Any, cookies: dict[str, str]) -> dict[str, Any]:
    from twikit.errors import AccountLocked, AccountSuspended, Forbidden, Unauthorized

    status = await session_answer(client)
    state = login_state_of(status)
    if state != "loggedIn":
        return {"ok": False, "code": "sessionDead" if state == "loggedOut" else "sessionUnknown", "detail": f"X answered HTTP {status} to the session check", "loginState": state, "httpStatus": status}
    user_id = own_user_id(cookies)
    if not user_id:
        return {"ok": False, "code": "twidMissing", "detail": "the twid cookie is missing or malformed, so the account's id is unknown", "loginState": "unknown", "httpStatus": status}
    try:
        user = await client.get_user_by_id(user_id)
    except (AccountSuspended, AccountLocked) as e:
        return {"ok": False, "code": "accountRestricted", "detail": type(e).__name__, "loginState": "restricted", "httpStatus": status}
    except Unauthorized:
        return {"ok": False, "code": "sessionDead", "detail": "X rejected the session on the profile read", "loginState": "loggedOut", "httpStatus": status}
    except Forbidden as e:
        blocked = blocked_answer(e, "profileRead", "loggedIn")
        if blocked:
            return blocked
        return {"ok": False, "code": "forbidden", "detail": f"X answered 403 to the profile read ({page_title(str(e)) or str(e)[:120]})", "loginState": "unknown", "httpStatus": 403}
    return {"ok": True, "loginState": "loggedIn", "httpStatus": status, "userId": user_id, "screenName": getattr(user, "screen_name", None), "name": getattr(user, "name", None)}


def tweet_id_from_url(url: str) -> str:
    path = urlparse(url).path.rstrip("/")
    return path.split("/status/")[-1] if "/status/" in path else path.split("/")[-1]


def limits_of(response: Any) -> dict[str, str]:
    headers = getattr(response, "headers", None) or {}
    return {h: headers.get(h) for h in ("x-rate-limit-limit", "x-rate-limit-remaining", "x-rate-limit-reset") if headers.get(h) is not None}


def reset_of(limits: dict[str, str]) -> int | None:
    if str(limits.get("x-rate-limit-remaining")) == "0" and str(limits.get("x-rate-limit-reset", "")).isdigit():
        return int(limits["x-rate-limit-reset"])
    return None


def event_of(error: Exception) -> str:
    from twikit.errors import AccountLocked, AccountSuspended, DuplicateTweet, TooManyRequests, TweetNotAvailable, Unauthorized

    text = str(error)
    if isinstance(error, Unauthorized):
        return "sessionDead"
    if isinstance(error, (AccountSuspended, AccountLocked)):
        return "restricted"
    if re.search(r"\b344\b", text):
        return "dailyLimit"
    if re.search(r"\b226\b", text) or "automated" in text.lower():
        return "automated"
    if isinstance(error, TweetNotAvailable) or re.search(r"\b(385|433)\b", text):
        return "gone"
    if isinstance(error, DuplicateTweet) or re.search(r"\b187\b", text):
        return "duplicate"
    if isinstance(error, TooManyRequests) or "cloudflare" in text.lower() or "you have been blocked" in text.lower():
        return "throttled"
    return "failed"


MEDIA_CATEGORIES = {".mp4": "tweet_video", ".mov": "tweet_video", ".gif": "tweet_gif"}
MEDIA_PROCESSING_SECONDS = 300
LONG_VIDEO_MS = 140_000
LONG_VIDEO_CATEGORY = "amplify_video"
LONG_VIDEO_PROCESSING_SECONDS = 1800


def video_upload_plan(path: str) -> dict[str, Any]:
    category = MEDIA_CATEGORIES.get(Path(path).suffix.lower(), "tweet_image")
    if category != "tweet_video":
        return {"media_category": category, "timeout": MEDIA_PROCESSING_SECONDS}
    duration = media_kit.mp4_duration_ms(path)
    if duration is not None and duration > LONG_VIDEO_MS:
        return {"media_category": LONG_VIDEO_CATEGORY, "is_long_video": True, "video_duration_ms": duration, "timeout": LONG_VIDEO_PROCESSING_SECONDS}
    return {"media_category": category, "timeout": MEDIA_PROCESSING_SECONDS}


async def upload_post_media(client: Any, paths: list[str]) -> list[str]:
    ids = []
    for path in paths:
        plan = video_upload_plan(path)
        timeout = plan.pop("timeout")
        moving = plan["media_category"] != "tweet_image"
        media_id = await asyncio.wait_for(
            client.upload_media(path, wait_for_completion=moving, **plan),
            timeout=timeout,
        )
        if not str(media_id or ""):
            raise RuntimeError(f"x gave no media id for {Path(path).name}: nothing was posted")
        ids.append(str(media_id))
    return ids


DM_MEDIA_CATEGORIES = {".mp4": "dm_video", ".mov": "dm_video", ".gif": "dm_gif"}
MEDIA_LINK = re.compile(r"^https?://\S+?\.(mp4|mov|gif|jpe?g|png|webp)(\?\S*)?$", re.I)


def media_links_out(spec: dict[str, Any]) -> tuple[str, list[str]]:
    import hashlib

    kept, links = [], []
    for line in str(spec.get("text") or "").split("\n"):
        (links if MEDIA_LINK.match(line.strip()) else kept).append(line.strip() if MEDIA_LINK.match(line.strip()) else line)
    media = list(spec.get("media") or [])
    folder = state_dir(str(spec["account"])) / "media" / "outgoing"
    folder.mkdir(parents=True, exist_ok=True)
    for link in links:
        suffix = Path(link.split("?")[0]).suffix.lower()
        path = folder / f"{hashlib.sha1(link.encode()).hexdigest()[:16]}{suffix}"
        if not path.exists():
            path.write_bytes(_route.download(link, "twitter"))
        print(f"media link {link} sent as media, not as text ({path.stat().st_size} bytes)", file=sys.stderr, flush=True)
        media.append(str(path))
    return "\n".join(kept).strip(), media


def only_xchat_carries(media: list[str]) -> bool:
    return any(Path(str(path)).suffix.lower() == ".pdf" for path in media)


async def upload_dm_media(client: Any, path: str) -> str:
    category = DM_MEDIA_CATEGORIES.get(Path(path).suffix.lower(), "dm_image")
    media_id = await asyncio.wait_for(
        client.upload_media(path, wait_for_completion=category != "dm_image", media_category=category),
        timeout=MEDIA_PROCESSING_SECONDS,
    )
    if not str(media_id or ""):
        raise RuntimeError(f"x gave no media id for {Path(path).name}: nothing was sent")
    return str(media_id)


def typing_seconds(text: str) -> float:
    return random.uniform(min(12.0, 1.5 + len(text) / 9), min(20.0, 3.0 + len(text) / 6))


async def typed(action: str, text: str, sleep: Any = None) -> float:
    seconds = typing_seconds(text)
    with timing.span("typing", seconds=round(seconds, 2)):
        print(f"{action}: typing for {seconds:.1f}s first, as a person would, before x gets it", file=sys.stderr, flush=True)
        await (sleep or asyncio.sleep)(seconds)
    return seconds


def keep_create_answers(client: Any) -> dict[str, Any]:
    raw: dict[str, Any] = {}
    create = client.gql.create_tweet

    async def keep(*args: Any, **kwargs: Any) -> Any:
        answer = await create(*args, **kwargs)
        raw["body"] = answer[0]
        raw["limits"] = limits_of(answer[1])
        return answer

    client.gql.create_tweet = keep
    return raw


async def follows(client: Any, cookies: dict[str, str], handles: list[str]) -> dict[str, Any]:
    my_id = own_user_id(cookies)
    me = None
    checked = []
    for handle in handles:
        try:
            data, _ = await client.get(
                "https://x.com/i/api/1.1/friendships/show.json",
                params={"source_id": my_id, "target_screen_name": handle},
                headers=client._base_headers,
            )
            relationship = (data or {}).get("relationship") if isinstance(data, dict) else None
            if not relationship:
                checked.append({"handle": handle, "error": f"x gave no relationship: {json.dumps(data)[:200]}", "event": "failed"})
                continue
            source = relationship.get("source") or {}
            me = me or source.get("screen_name")
            checked.append({"handle": handle, "followsYou": bool(source.get("followed_by")), "youFollow": bool(source.get("following"))})
        except Exception as e:
            checked.append({"handle": handle, "error": redact(e, cookies)[:200], "event": event_of(e)})
        await asyncio.sleep(1.5)
    return {"ok": True, "loginState": "loggedIn", "screenName": me, "checked": checked}



INBOX_PARAMS = {
    "nsfw_filtering_enabled": "false",
    "filter_low_quality": "true",
    "include_quality": "all",
    "include_profile_interstitial_type": "1",
    "include_blocking": "1",
    "include_blocked_by": "1",
    "include_followed_by": "1",
    "include_want_retweets": "1",
    "include_mute_edge": "1",
    "include_can_dm": "1",
    "include_can_media_tag": "1",
    "include_ext_is_blue_verified": "1",
    "skip_status": "1",
    "dm_secret_conversations_enabled": "false",
    "krs_registration_enabled": "true",
    "cards_platform": "Web-12",
    "include_cards": "1",
    "include_ext_alt_text": "true",
    "include_quote_count": "true",
    "include_reply_count": "1",
    "tweet_mode": "extended",
    "include_ext_collab_control": "true",
    "dm_users": "true",
    "include_groups": "true",
    "include_inbox_timelines": "true",
    "supports_reactions": "true",
    "supports_edit": "true",
}

DM_INBOX = "https://x.com/i/api/1.1/dm/inbox_initial_state.json"
DM_TIMELINE = "https://x.com/i/api/1.1/dm/inbox_timeline/{}.json"
DM_CONVERSATION = "https://x.com/i/api/1.1/dm/conversation/{}.json"


def iso_of(ms: Any) -> str | None:
    from datetime import datetime, timezone

    return datetime.fromtimestamp(int(ms) / 1000, timezone.utc).isoformat().replace("+00:00", "Z") if str(ms or "").isdigit() else None


def id_key(value: Any) -> int:
    text = str(value or "")
    return int(text) if text.isdigit() else 0


def messages_of(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for entry in entries or []:
        message = entry.get("message") if isinstance(entry, dict) else None
        if not message:
            continue
        data = message.get("message_data") or {}
        out.append({"id": str(message.get("id") or data.get("id") or ""), "conversationId": str(message.get("conversation_id") or ""), "time": iso_of(message.get("time") or data.get("time")), "senderId": str(data.get("sender_id") or ""), "recipientId": str(data.get("recipient_id") or "") or None, "text": data.get("text") or ""})
    return out


def merge_state(into: dict[str, Any], state: dict[str, Any], box: str | None) -> int:
    added = 0
    for cid, c in (state.get("conversations") or {}).items():
        if cid not in into["conversations"]:
            added += 1
        into["conversations"][cid] = c
        into["boxes"][cid] = box or ("request" if c.get("trusted") is False else "inbox")
    into["users"].update(state.get("users") or {})
    into["messages"].extend(messages_of(state.get("entries") or []))
    return added


def user_of(users: dict[str, Any], user_id: str) -> dict[str, Any]:
    user = users.get(user_id) or {}
    return {"userId": user_id, "handle": user.get("screen_name"), "name": user.get("name"), "followsYou": user.get("followed_by"), "youFollow": user.get("following"), "pictureUrl": user.get("profile_image_url_https")}


def thread_of(conversation: dict[str, Any], messages: list[dict[str, Any]], users: dict[str, Any], me: str, box: str) -> dict[str, Any]:
    cid = str(conversation.get("conversation_id") or "")
    mine = sorted((m for m in messages if m["conversationId"] == cid), key=lambda m: id_key(m["id"]))
    last = mine[-1] if mine else None
    participants = conversation.get("participants") or []
    people = [user_of(users, str(p.get("user_id"))) for p in participants if str(p.get("user_id")) != me]
    read_up_to = next((str(p.get("last_read_event_id") or "") for p in participants if str(p.get("user_id")) == me), "")
    last_id = str(conversation.get("max_entry_id") or (last or {}).get("id") or "")
    last_from_me = bool(last and last["senderId"] == me)
    unread = id_key(last_id) > id_key(read_up_to) if read_up_to else bool(last and not last_from_me)
    their_read = max((str(p.get("last_read_event_id") or "") for p in participants if str(p.get("user_id")) != me and p.get("last_read_event_id")), key=id_key, default="")
    opened = bool(last_from_me and their_read and id_key(their_read) >= id_key(str(last["id"])))
    return {
        "conversationId": cid,
        "box": box,
        "type": "group" if conversation.get("type") == "GROUP_DM" else "oneToOne",
        "name": conversation.get("name"),
        "with": people,
        "lastAt": iso_of(conversation.get("sort_timestamp")) or (last or {}).get("time"),
        "lastFromMe": last_from_me,
        "lastText": (last or {}).get("text"),
        "unread": bool(unread and not last_from_me),
        "openedByThem": opened,
        "messagesLoaded": len(mine),
    }


def xchat_message(m: dict[str, Any], me: str, handles: dict[str, str]) -> dict[str, Any]:
    from twitterApi import inboxSync

    m = inboxSync.named(m, me, handles)
    sender = str(m.get("sender_id") or "")
    text = m.get("text") if m.get("text") is not None else f"(could not open: {m.get('error') or 'no key'})"
    extra = media_line(m)
    out = {"id": str(m.get("event_id") or ""), "conversationId": str(m.get("conversation_id") or ""), "time": iso_of(m.get("time_ms")), "senderId": sender, "recipientId": None, "text": f"{text} {extra}".strip() if extra else text, "fromMe": sender == me, "from": handles.get(sender)}
    if sent := content.x_chat(m):
        out["content"] = content.told(sent)
    if m.get("media"):
        out["media"] = [{**{k: a.get(k) for k in ("type", "filename", "path", "error") if a.get(k)}, "audio": media_kit.is_audio({"name": a.get("filename"), "type": "audio/" if str(a.get("type") or "").lower() == "audio" else a.get("type")})} for a in m["media"]]
    return out


async def xchat_read(client: Any, spec: dict[str, Any]) -> dict[str, list[dict[str, Any]]] | None:
    pin_path = spec.get("pinPath")
    if not pin_path:
        return None
    try:
        await xchat_read_keys(client, spec)
    except Exception as e:
        raise XChatLocked(str(e)) from e
    return await client.get_xchat_messages()


async def xchat_read_keys(client: Any, spec: dict[str, Any], fresh: bool = False) -> None:
    await client.unlock_xchat(Path(spec["pinPath"]).read_text(encoding="utf-8").strip(), **({"fresh": True} if fresh else {}))


class XChatLocked(Exception):
    pass


async def xchat_threads(client: Any, me: str, opened: dict[str, list[dict[str, Any]]] | None = None) -> list[dict[str, Any]]:
    convs = await client.get_xchat_conversations()
    out = []
    for conv in convs:
        people = [{"userId": uid, "handle": (conv.get("handles") or {}).get(uid), "pictureUrl": (conv.get("avatars") or {}).get(uid)} for uid in conv.get("participant_ids") or []]
        last_ms = conv.get("last_time_ms")
        from_me = bool(conv.get("last_from_me"))
        said = [m for m in (opened or {}).get(conv.get("conversation_id") or "", []) if m.get("text") is not None]
        if said:
            last = said[-1]
            last_ms, from_me = last.get("time_ms") or last_ms, str(last.get("sender_id")) == me
        out.append({
            "conversationId": conv.get("conversation_id"),
            "box": "xchat",
            "type": "group" if len(people) > 1 else "oneToOne",
            "name": None,
            "with": people,
            "lastAt": iso_of(last_ms),
            "lastFromMe": from_me,
            "lastText": None if last_ms is None else (said[-1]["text"] if said else ("(encrypted X Chat message)" if opened is None else "(could not open)")),
            "unread": bool(last_ms is not None and not from_me),
            "messagesLoaded": len(said),
        })
    return out


REQUEST_BOXES = ("untrusted", "untrusted_low_quality")


def reached_held(state: dict[str, Any], held: dict[str, Any], box: str) -> bool:
    for cid, c in (state.get("conversations") or {}).items():
        if (c.get("trusted") is False) != (box in REQUEST_BOXES):
            continue
        old = held.get(cid)
        if old is not None and id_key(c.get("sort_timestamp")) <= id_key(old.get("sort_timestamp")):
            return True
    return False


async def legacy_pool(client: Any, limit: int, max_pages: int = 8, held: dict[str, Any] | None = None) -> tuple[dict[str, Any], Any, int]:
    data, response = await client.get(DM_INBOX, params=INBOX_PARAMS, headers=client._base_headers)
    state = (data or {}).get("inbox_initial_state") or {}
    pool: dict[str, Any] = {"conversations": {}, "users": {}, "messages": [], "boxes": {}}
    merge_state(pool, state, None)
    timelines = state.get("inbox_timelines") or {}
    pages = 1
    for box, label in (("trusted", "inbox"), *((name, "request") for name in REQUEST_BOXES)):
        timeline = timelines.get(box) or {}
        cursor = timeline.get("min_entry_id")
        box_pages, page = 1, state
        while timeline.get("status") == "HAS_MORE" and cursor and box_pages < max_pages and sum(1 for b in pool["boxes"].values() if b == label) < limit:
            if held is not None and reached_held(page, held, box):
                break
            await asyncio.sleep(1.5)
            answer, _ = await client.get(DM_TIMELINE.format(box), params={**INBOX_PARAMS, "max_id": cursor}, headers=client._base_headers)
            timeline = (answer or {}).get("inbox_timeline") or {}
            page = timeline
            added = merge_state(pool, timeline, label)
            cursor = timeline.get("min_entry_id")
            pages += 1
            box_pages += 1
            if not added:
                break
    return pool, response, pages


def is_xchat_id(conversation_id: str) -> bool:
    return ":" in conversation_id or bool(re.fullmatch(r"g\d+", conversation_id))


REOPEN_PER_SYNC = 3
OPENER = "heldKeys2"
UNOPENED_DAYS = 14


def rate_limited(error: Any) -> bool:
    return bool(re.search(r"\b429\b|rate limit", str(error), re.IGNORECASE)) or type(error).__name__ == "TooManyRequests"


def reopen_held(client: Any, state: dict[str, Any]) -> dict[str, Any]:
    from twitterApi import inboxSync

    opener = getattr(client, "open_xchat_held", None)
    out: dict[str, Any] = {"opened": 0, "conversations": []}
    if opener is None or getattr(client, "_xchat", None) is None:
        return out
    for cid, conv in state["xchat"].items():
        said = []
        for m in conv["messages"]:
            if not inboxSync.unopened(m) or not m.get("original_b64"):
                continue
            opened = opener(m["original_b64"])
            if opened is not None and not inboxSync.unopened(opened):
                said.append({**opened, "event_id": str(m["event_id"]), "conversation_id": cid})
        if not said:
            continue
        inboxSync.add_messages(conv, said)
        for m in said:
            if m.get("text") is not None and inboxSync.said_by_them(m):
                inboxSync.mark_last(conv, m.get("time_ms"), m.get("sender_id"))
        out["opened"] += sum(1 for m in said if m.get("text") is not None)
        out["conversations"].append(cid)
    return out


async def reopen_kept(client: Any, spec: dict[str, Any], state: dict[str, Any]) -> dict[str, Any]:
    from twitterApi import inboxSync

    due = {cid: [m for m in conv["messages"] if m.get("text") is None and m.get("error") and m.get("original_b64") and m.get("opener") != OPENER] for cid, conv in state["xchat"].items()}
    due = {cid: messages for cid, messages in due.items() if messages}
    if not due:
        return {"opened": 0, "conversations": []}
    if getattr(client, "_xchat", None) is None:
        await xchat_read_keys(client, spec)
    got = await client.open_xchat_events([m["original_b64"] for messages in due.values() for m in messages], list(due))
    opened = 0
    for cid, messages in due.items():
        for m in messages:
            m["opener"] = OPENER
        conv = state["xchat"][cid]
        said = [m for m in got["messages"].get(cid) or [] if m.get("text") is not None]
        inboxSync.add_messages(conv, said)
        opened += len(said)
        for m in [one for one in said if inboxSync.said_by_them(one)]:
            inboxSync.mark_last(conv, m.get("time_ms"), m.get("sender_id"))
    return {"opened": opened, "conversations": list(due)}


def unopened_in(state: dict[str, Any], me: str) -> dict[str, int]:
    from twitterApi import inboxSync

    since = (time.time() - UNOPENED_DAYS * 86400) * 1000
    missed = {cid: sum(1 for m in conv["messages"] if m.get("text") is None and m.get("error") and inboxSync.shown(m) and str(m.get("sender_id")) != me and int(m.get("time_ms") or 0) >= since) for cid, conv in state["xchat"].items()}
    missed = {cid: n for cid, n in missed.items() if n}
    waiting: dict[str, int] = {}
    why: dict[str, int] = {}
    for conv in state["xchat"].values():
        for m in conv["messages"]:
            if not inboxSync.unopened(m) or not m.get("error"):
                continue
            name = inboxSync.open_state(m)
            waiting[name] = waiting.get(name, 0) + 1
            if name == inboxSync.NEVER_OPENS:
                reason = str(m.get("why") or "unreadable")
                why[reason] = why.get(reason, 0) + 1
    return {"unopenedMessages": sum(missed.values()), "unopenedChats": len(missed), "unopenedStates": waiting, "neverOpensWhy": why}


async def reopen_unopened(client: Any, spec: dict[str, Any], state: dict[str, Any], unlocked: bool) -> dict[str, Any]:
    from twitterApi import inboxSync

    now = int(time.time() * 1000)
    due = []
    for cid, conv in state["xchat"].items():
        ids = [str(m["event_id"]) for m in conv["messages"] if m.get("event_id") and inboxSync.due(m, now)]
        if ids:
            due.append((int(conv.get("lastMs") or 0), cid, ids[-5:]))
    due.sort(reverse=True)
    out = {"opened": 0, "conversations": []}
    if not due:
        return out
    if not unlocked:
        await xchat_read_keys(client, spec)
    for _, cid, ids in due[:REOPEN_PER_SYNC]:
        conv = state["xchat"][cid]
        try:
            page = await client.get_xchat_conversation(cid, older_pages=0, reopen=ids)
        except Exception as e:
            if rate_limited(e):
                raise
            continue
        before = sum(1 for m in conv["messages"] if m.get("text") is None and inboxSync.shown(m))
        inboxSync.add_messages(conv, [{k: m.get(k) for k in (*inboxSync.KEPT, "original_b64") if m.get(k) is not None} | {"conversation_id": cid} | inboxSync.sent_along(m) for m in page["messages"]])
        errors = {str(m.get("event_id")): m.get("error") for m in page["messages"] if m.get("error")}
        for m in conv["messages"]:
            if str(m.get("event_id")) in ids and inboxSync.unopened(m):
                m["error"] = errors.get(str(m["event_id"])) or m.get("error") or "X no longer returns this message"
                inboxSync.tried(m, now)
        out["opened"] += before - sum(1 for m in conv["messages"] if m.get("text") is None and inboxSync.shown(m))
        out["conversations"].append(cid)
    return out


async def read_requests(client: Any, spec: dict[str, Any], state: dict[str, Any], me: str, full: bool) -> dict[str, Any]:
    from twikit.xchat import decode_event
    from twitterApi import inboxSync

    try:
        answer = await client.get_xchat_message_requests(None if full else set(state["xchat"]))
        requests = answer["requests"]
        held = {cid: {str(m.get("event_id")) for m in conv["messages"] if m.get("text") is not None} for cid, conv in state["xchat"].items()}
        fresh, events, heads = [], [], []
        for cid, request in requests.items():
            decoded = [decode_event(e) for e in request["events"]]
            if cid in held and all(str(h.get("event_id")) in held[cid] for h in decoded if h.get("time_ms") is not None):
                continue
            fresh.append(cid)
            events += request["events"]
            heads += [{**h, "original_b64": e} for h, e in zip(decoded, request["events"])]
        added = 0
        if fresh:
            opened, details = {}, {}
            if spec.get("pinPath"):
                await xchat_read_keys(client, spec)
                got = await client.open_xchat_events(events, fresh)
                opened, details = got["messages"], got["conversations"]
            added = inboxSync.merge_xchat(state, me, heads, opened, details, bool(spec.get("pinPath")))
        inboxSync.mark_requests(state, requests, answer["finished"])
        return {"requests": len(requests), "requestMessages": added, "requestPages": answer["pages"], "touched": fresh}
    except Exception as e:
        if not network_only(str(e)):
            raise
        return {"requestsError": str(e)[:200], "touched": []}


def sync_path(spec: dict[str, Any]) -> Path:
    return state_dir(str(spec["account"])) / "inboxSync.json"


async def synced_inbox(client: Any, cookies: dict[str, str], spec: dict[str, Any], limit: int, export: bool) -> dict[str, Any]:
    from twikit.xchat import decode_event
    from twitterApi import inboxSync

    started = time.perf_counter()
    me = own_user_id(cookies) or ""
    path = sync_path(spec)
    decrypted = bool(spec.get("pinPath"))
    held = None if spec.get("full") is True else inboxSync.read_state(path)
    if held is None:
        opened = await xchat_read(client, spec)
        pool, response, pages = await legacy_pool(client, limit)
        state = inboxSync.empty_state()
        try:
            convs = await client.get_xchat_conversations()
        except Exception:
            convs = []
        inboxSync.seed_xchat(state, convs, opened)
        items = getattr(client, "_xchat_items", None) or []
        heads = [decode_event(e) for item in items for e in (item.get("latest_message_events") or []) + (item.get("latest_conversation_key_change_events") or [])]
        state["maxSequenceId"] = inboxSync.max_sequence(heads)
        inboxSync.merge_pool(state["legacy"], pool)
        touched = None
        sync = {"mode": "full", "newEvents": sum(len(c["messages"]) for c in state["xchat"].values()), "xchatConversations": len(items), "legacyPages": pages}
    else:
        state = held
        since = str(held["maxSequenceId"])
        updates, (pool, response, pages) = await asyncio.gather(client.get_xchat_updates(state["maxSequenceId"], max_pages=40), legacy_pool(client, limit, held=dict(state["legacy"]["conversations"])))
        heads = [{**decode_event(e), "original_b64": e} for e in updates["events"]]
        opened, details = {}, {}
        if updates["events"] and decrypted:
            try:
                await xchat_read_keys(client, spec)
            except Exception as e:
                raise XChatLocked(str(e)) from e
            got = await client.open_xchat_events(updates["events"], sorted({h["conversation_id"] for h in heads if h.get("conversation_id")}))
            opened, details = got["messages"], got["conversations"]
        added = inboxSync.merge_xchat(state, me, heads, opened, details, decrypted)
        touched = {h["conversation_id"] for h in heads if h.get("conversation_id")} | set(opened)
        state["maxSequenceId"] = updates["max_sequence_id"]
        inboxSync.merge_pool(state["legacy"], pool)
        pool_messages = pool.get("messages") or []
        pool_items = pool_messages.values() if isinstance(pool_messages, dict) else pool_messages
        touched |= {str(c) for c in (pool.get("conversations") or {})} | {str(m.get("conversation_id")) for m in pool_items if isinstance(m, dict) and m.get("conversation_id")}
        sync = {"mode": "delta", "newEvents": len(updates["events"]), "newMessages": added, "xchatPages": updates["pages"], "xchatFinished": updates["finished"], "legacyPages": pages, "since": since}
        if decrypted:
            from_held = reopen_held(client, state)
            repaired = await reopen_unopened(client, spec, state, bool(updates["events"]))
            touched |= set(repaired["conversations"]) | set(from_held["conversations"])
            sync["reopened"] = repaired["opened"] + from_held["opened"]
    asked = await read_requests(client, spec, state, me, held is None)
    touched = None if touched is None else touched | set(asked.pop("touched"))
    asked.pop("touched", None)
    sync.update(asked)
    if decrypted:
        kept_open = await reopen_kept(client, spec, state)
        touched = None if touched is None else touched | set(kept_open["conversations"])
        sync["reopened"] = int(sync.get("reopened") or 0) + kept_open["opened"]
    sync.update(unopened_in(state, me))
    from datetime import datetime, timezone

    state["syncedAt"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    state["userId"] = me
    inboxSync.write_state(path, state)
    legacy = state["legacy"]
    threads = [thread_of(c, legacy["messages"], legacy["users"], me, legacy["boxes"].get(cid, "inbox")) for cid, c in legacy["conversations"].items()]
    threads += inboxSync.xchat_threads(state, me, decrypted)
    threads.sort(key=lambda t: t["lastAt"] or "", reverse=True)
    everything = threads
    threads = threads[:limit]
    sync["named"] = await name_people(client, spec, state, threads)
    sync["seconds"] = round(time.perf_counter() - started, 2)
    sync["maxSequenceId"] = state["maxSequenceId"]
    out = {"ok": True, "loginState": "loggedIn", "userId": me, "screenName": (legacy["users"].get(me) or {}).get("screen_name"), "pages": pages, "limits": limits_of(response), "threads": threads, "waitingOnYou": sum(1 for t in threads if not t["lastFromMe"] and t["lastText"] is not None), "sync": sync}
    if export:
        kept = [t for t in everything if touched is None or t["conversationId"] in touched]
        out["conversations"] = conversations_of(kept, legacy, inboxSync.opened_of(state), me)
    return out


async def name_people(client: Any, spec: dict[str, Any], state: dict[str, Any] | None, threads: list[dict[str, Any]]) -> int:
    known: dict[str, str | None] = {}
    for conv in ((state or {}).get("xchat") or {}).values():
        known.update({u: h for u, h in (conv.get("handles") or {}).items() if h})
    for uid, user in (((state or {}).get("legacy") or {}).get("users") or {}).items():
        if (user or {}).get("screen_name"):
            known[str(uid)] = user["screen_name"]
    named = 0
    for thread in threads:
        found: dict[str, str | None] = {}
        for person in thread.get("with") or []:
            uid = str(person.get("userId") or "")
            if person.get("handle") or not uid.isdigit():
                continue
            handle = known.get(uid) or await handle_of(client, uid, known)
            if handle:
                person["handle"] = handle
                found[uid] = handle
                named += 1
        if found:
            remember_handles(spec, str(thread.get("conversationId")), found)
    return named


async def inbox(client: Any, cookies: dict[str, str], limit: int, opened: dict[str, list[dict[str, Any]]] | None = None, export: bool = False) -> dict[str, Any]:
    me = own_user_id(cookies) or ""
    pool, response, pages = await legacy_pool(client, limit)
    threads = [thread_of(c, pool["messages"], pool["users"], me, pool["boxes"].get(cid, "inbox")) for cid, c in pool["conversations"].items()]
    try:
        threads += await xchat_threads(client, me, opened)
    except Exception:
        pass
    threads.sort(key=lambda t: t["lastAt"] or "", reverse=True)
    threads = threads[:limit]
    await name_people(client, {}, {"legacy": {"users": pool["users"]}}, threads)
    out = {"ok": True, "loginState": "loggedIn", "userId": me, "screenName": (pool["users"].get(me) or {}).get("screen_name"), "pages": pages, "limits": limits_of(response), "threads": threads, "waitingOnYou": sum(1 for t in threads if not t["lastFromMe"] and t["lastText"] is not None)}
    if export:
        out["conversations"] = conversations_of(threads, pool, opened, me)
    return out


def conversations_of(threads: list[dict[str, Any]], pool: dict[str, Any], opened: dict[str, list[dict[str, Any]]] | None, me: str) -> list[dict[str, Any]]:
    handles = {uid: (u.get("screen_name") or "") for uid, u in pool["users"].items()}
    for t in threads:
        for p in t["with"]:
            if p.get("handle"):
                handles[p["userId"]] = p["handle"]
    out = []
    for t in threads:
        cid = t["conversationId"]
        if t["box"] == "xchat":
            messages = [xchat_message(m, me, handles) for m in (opened or {}).get(cid, []) if m.get("text") is not None]
        else:
            messages = [{**m, "fromMe": m["senderId"] == me, "from": handles.get(m["senderId"])} for m in pool["messages"] if m["conversationId"] == cid]
        messages.sort(key=lambda m: m.get("time") or "")
        out.append({"conversationId": cid, "box": t["box"], "with": t["with"], "messages": messages})
    return out


NEW_PEOPLE_PER_READ = 10


async def xchat_conversation(client: Any, cookies: dict[str, str], spec: dict[str, Any], conversation_id: str, limit: int) -> dict[str, Any]:
    from twitterApi import inboxSync

    me = own_user_id(cookies) or ""
    if not spec.get("pinPath"):
        return {"ok": False, "code": "xchatPinMissing", "detail": "this is an X Chat conversation and its text is encrypted: save the account's X Chat PIN with `log twitter chat pin --account <a>` (a masked prompt, kept in Twenty)", "loginState": "loggedIn"}
    try:
        await xchat_read_keys(client, spec)
    except Exception as e:
        return {"ok": False, "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {redact(e, cookies)[:200]}", "loginState": "loggedIn"}
    stored = stored_xchat(spec, conversation_id)
    unopened = [str(m.get("event_id")) for m in stored if m.get("text") is None and m.get("event_id") and inboxSync_shown(m)][-5:]
    unfetched = [str(m.get("event_id")) for m in stored if m.get("event_id") and (not m.get("media") and MEDIA_TEXT.search(m.get("text") or "") or not m.get("content") and CARD_TEXT in (m.get("text") or ""))][-3:]
    asked = [str(i) for i in spec.get("mediaEvents") or [] if str(i).isdigit()][:MEDIA_EVENTS_PER_READ]
    reopen = list(dict.fromkeys(unopened + unfetched + asked))
    page = await client.get_xchat_conversation(conversation_id, older_pages=max(0, min(int(spec.get("olderPages") if spec.get("olderPages") is not None else 5), 10)), reopen=reopen)
    handles: dict[str, str | None] = dict(stored_handles(spec, conversation_id))
    senders = [str(m.get("sender_id") or "") for m in page["messages"] + stored]
    for user_id in dict.fromkeys([p for p in conversation_id.split(":") if p.isdigit()] + [u for u in senders if u.isdigit()] + [u for m in page["messages"] for u in inboxSync.people_of(m)][:NEW_PEOPLE_PER_READ]):
        if user_id != me:
            await handle_of(client, user_id, handles)
    remember_handles(spec, conversation_id, handles)
    page["messages"] = [inboxSync.named(m, me, handles) for m in page["messages"]]
    fetched = {str(m.get("event_id") or ""): m for m in page["messages"]}
    await save_xchat_media(client, spec, conversation_id, page["messages"], set(asked))
    keep_opened(spec, conversation_id, page["messages"])
    held = stored_xchat(spec, conversation_id)
    for m in held:
        key = str(m.get("event_id") or "")
        if key and (key not in fetched or (fetched[key].get("text") is None and m.get("text") is not None)):
            fetched[key] = m
    merged = sorted(fetched.values(), key=lambda m: int(m.get("time_ms") or 0))
    shown = [m for m in merged if inboxSync.shown(m)]
    messages = [xchat_shown(m, me, handles) for m in shown if m.get("text") is not None or m.get("media") or m.get("error")][-limit:]
    unnamed = {u: HANDLE_ERRORS.get(u, "no screen_name in X's answer") for u in dict.fromkeys(m["senderId"] for m in messages) if u and u != me and not handles.get(u)}
    unopened = sum(1 for m in messages if m.get("unopened"))
    return {"ok": True, "loginState": "loggedIn", "userId": me, "conversationId": conversation_id, "box": "xchat", "hasMore": page.get("has_more"), "olderPages": page.get("older_pages") or [], "fromStore": len(held), "messages": messages, **({"unopened": unopened} if unopened else {}), **({"unnamed": unnamed} if unnamed else {})}


def xchat_shown(m: dict[str, Any], me: str, handles: dict[str, str]) -> dict[str, Any]:
    out = xchat_message(m, me, handles)
    if m.get("text") is None and not m.get("media"):
        out["unopened"] = True
        out["error"] = str(m.get("error") or "no key")[:200]
    return out


MEDIA_PER_READ = 8
MEDIA_EVENTS_PER_READ = 9
CARD_TEXT = "(a card)"
MEDIA_TEXT = re.compile(r"\((image|gif|video|audio|media|file)[:)]")


def media_path(spec: dict[str, Any], conversation_id: str, attachment: dict[str, Any]) -> Path:
    name = str(attachment.get("filename") or "")
    suffix = Path(name).suffix.lower() if re.fullmatch(r"\.[A-Za-z0-9]{1,5}", Path(name).suffix) else ".bin"
    stem = re.sub(r"[^0-9A-Za-z_-]", "_", str(attachment["media_hash_key"]))[-48:]
    return state_dir(str(spec["account"])) / "media" / re.sub(r"[^0-9A-Za-z_-]", "_", conversation_id) / f"{stem}{suffix}"


async def save_xchat_media(client: Any, spec: dict[str, Any], conversation_id: str, messages: list[dict[str, Any]], asked: set[str] | None = None) -> None:
    if not spec.get("account"):
        return
    every = [(m, a) for m in messages for a in (m.get("media") or [])]
    latest = every[-MEDIA_PER_READ:]
    wanted = latest + [(m, a) for m, a in every if str(m.get("event_id") or "") in (asked or set()) and (m, a) not in latest]
    for m, attachment in wanted:
        path = media_path(spec, conversation_id, attachment)
        if not path.is_file():
            if not m.get("key_version"):
                attachment["error"] = "no key version on its message"
                continue
            try:
                data = await client.get_xchat_media(conversation_id, attachment["media_hash_key"], m["key_version"], **({"sealed": attachment["sealed"]} if attachment.get("sealed") else {}))
            except Exception as e:
                attachment["error"] = str(e)[:160]
                continue
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        attachment["path"] = str(path)


PICTURES_PER_RUN = 12
PICTURE_BYTES = 12 * 1024 * 1024
PICTURE_KINDS = ("image", "gif", "video")


def pictured_attachment(messages: list[dict[str, Any]], event_id: str, n: int = 0) -> tuple[dict[str, Any], dict[str, Any]] | None:
    for m in messages:
        if str(m.get("event_id") or "") != event_id or not m.get("key_version"):
            continue
        files = [one for one in m.get("media") or [] if one.get("type") in PICTURE_KINDS]
        a = files[n] if n < len(files) else {}
        if a.get("type") in PICTURE_KINDS and a.get("media_hash_key") and int(a.get("filesize_bytes") or 0) <= PICTURE_BYTES:
            return m, a
    return None


FACES_PER_RUN = 6


async def faces(client: Any, cookies: dict[str, str], spec: dict[str, Any]) -> dict[str, Any]:
    from twikit.errors import NotFound, UserNotFound, UserUnavailable

    out: list[dict[str, Any]] = []
    people = [str(one.get("user") or "") for one in spec.get("messages") or [] if isinstance(one, dict)]
    for turn, user_id in enumerate([one for one in dict.fromkeys(people) if one.isdigit()][:FACES_PER_RUN]):
        if turn:
            await asyncio.sleep(random.uniform(*READ_SPACING_SECONDS))
        try:
            user = await client.get_user_by_id(user_id)
        except (NotFound, UserNotFound, UserUnavailable):
            out.append({"userId": user_id})
            continue
        url = str(getattr(user, "profile_image_url", None) or "")
        drawn = url.startswith("https://") and not getattr(user, "default_profile_image", False)
        out.append({"userId": user_id, **({"pictureUrl": url.replace("_normal.", "_200x200.")} if drawn else {})})
    return {"ok": True, "loginState": "loggedIn", "faces": out}


async def pictures(client: Any, cookies: dict[str, str], spec: dict[str, Any]) -> dict[str, Any]:
    import base64

    from twikit.errors import TooManyRequests

    if not spec.get("pinPath"):
        return {"ok": False, "code": "xchatPinMissing", "detail": "X Chat pictures are encrypted and no PIN is saved", "loginState": "loggedIn"}
    chats: dict[str, list[tuple[str, int]]] = {}
    for one in (spec.get("messages") or [])[:PICTURES_PER_RUN]:
        chat, event_id = str(one.get("chat") or ""), str(one.get("id") or "")
        if is_xchat_id(chat) and event_id.isdigit():
            chats.setdefault(chat, []).append((event_id, int(one.get("n") or 0)))
    if not chats:
        return {"ok": True, "loginState": "loggedIn", "pictures": []}
    try:
        await xchat_read_keys(client, spec)
    except Exception as e:
        return {"ok": False, "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {redact(e, cookies)[:200]}", "loginState": "loggedIn"}
    out: list[dict[str, Any]] = []
    contents: list[dict[str, Any]] = []
    held = 0
    for chat, wanted in chats.items():
        page = await client.get_xchat_conversation(chat, older_pages=0, reopen=[event_id for event_id, _ in wanted])
        known = page["messages"] + stored_xchat(spec, chat)
        contents.extend({"chat": chat, "id": event_id, "content": content.told(content.x_chat(m))} for event_id in {event_id for event_id, _ in wanted} if (m := next((m for m in page["messages"] if str(m.get("event_id") or "") == event_id and m.get("text") is not None), None)))
        for event_id, n in wanted:
            found = pictured_attachment(known, event_id, n)
            if not found:
                continue
            m, attachment = found
            try:
                data = await client.get_xchat_media(chat, attachment["media_hash_key"], m["key_version"], **({"sealed": attachment["sealed"]} if attachment.get("sealed") else {}))
            except TooManyRequests:
                raise
            except Exception as e:
                if "status: 429" in str(e):
                    raise TooManyRequests(str(e)) from e
                continue
            held += len(data)
            if held > PICTURE_BYTES:
                return {"ok": True, "loginState": "loggedIn", "pictures": out, "contents": contents}
            out.append({"chat": chat, "id": event_id, "n": n, "pictureData": base64.b64encode(data).decode("ascii")})
    return {"ok": True, "loginState": "loggedIn", "pictures": out, "contents": contents}


def media_line(m: dict[str, Any]) -> str:
    saved = [f"({a.get('type') or 'media'} saved: {a['path']})" for a in m.get("media") or [] if a.get("path")]
    failed = [f"({a.get('type') or 'media'} not downloaded: {a['error']})" for a in m.get("media") or [] if a.get("error") and not a.get("path")]
    return " ".join(saved + failed)


def inboxSync_shown(m: dict[str, Any]) -> bool:
    from twitterApi import inboxSync

    return inboxSync.shown(m)


def keep_opened(spec: dict[str, Any], conversation_id: str, messages: list[dict[str, Any]]) -> None:
    from twitterApi import inboxSync

    if not spec.get("account") or not messages:
        return
    path = sync_path(spec)
    state = inboxSync.read_state(path)
    conv = (state or {}).get("xchat", {}).get(conversation_id)
    if conv is None:
        return
    inboxSync.add_messages(conv, [{k: m.get(k) for k in inboxSync.KEPT if m.get(k) is not None} | {"conversation_id": conversation_id} | inboxSync.sent_along(m) for m in messages])
    inboxSync.write_state(path, state)


def stored_handles(spec: dict[str, Any], conversation_id: str) -> dict[str, str]:
    from twitterApi import inboxSync

    if not spec.get("account"):
        return {}
    state = inboxSync.read_state(sync_path(spec))
    return dict(((state or {}).get("xchat", {}).get(conversation_id) or {}).get("handles") or {})


def remember_handles(spec: dict[str, Any], conversation_id: str, handles: dict[str, str | None]) -> None:
    from twitterApi import inboxSync

    named = {u: h for u, h in handles.items() if h}
    if spec.get("account") and named:
        inboxSync.remember_handles(sync_path(spec), conversation_id, named)


def stored_xchat(spec: dict[str, Any], conversation_id: str) -> list[dict[str, Any]]:
    from twitterApi import inboxSync

    if not spec.get("account"):
        return []
    state = inboxSync.read_state(sync_path(spec))
    conv = (state or {}).get("xchat", {}).get(conversation_id) or {}
    return [{**m, "conversation_id": m.get("conversation_id") or conversation_id} for m in conv.get("messages") or []]


async def with_person(client: Any, cookies: dict[str, str], spec: dict[str, Any], handle: str, limit: int) -> dict[str, Any]:
    from twikit.errors import TooManyRequests
    me = own_user_id(cookies) or ""
    user = await client.get_user_by_screen_name(handle)
    them = str(getattr(user, "id", "") or "")
    if not them:
        return {"ok": False, "code": "targetMissing", "detail": f"@{handle} wasn't found on X", "loginState": "loggedIn"}
    pair = sorted([them, me], key=lambda i: int(i) if i.isdigit() else 0)
    ids, messages, limits = [], [], None
    try:
        legacy = await conversation(client, cookies, "-".join(pair), limit)
        ids.append(legacy["conversationId"])
        messages += legacy["messages"]
        limits = legacy.get("limits")
    except TooManyRequests:
        raise
    except Exception:
        pass
    chat = await xchat_conversation(client, cookies, spec, ":".join(pair), limit)
    older_pages = chat.get("olderPages") or []
    if chat.get("ok"):
        if chat["messages"]:
            ids.append(chat["conversationId"])
        messages += chat["messages"]
    elif chat.get("code") != "xchatPinMissing":
        return chat
    for m in messages:
        m["fromMe"] = m["senderId"] == me
        m["from"] = m.get("from") or (handle if m["senderId"] == them else None)
    messages.sort(key=lambda m: m.get("time") or "")
    shown = messages[-limit:]
    unopened = sum(1 for m in shown if m.get("unopened"))
    return {"ok": True, "loginState": "loggedIn", "userId": me, "with": {"userId": them, "handle": handle}, "conversationId": " + ".join(ids), "limits": limits, "olderPages": older_pages, "messages": shown, **({"unopened": unopened} if unopened else {})}


async def conversation(client: Any, cookies: dict[str, str], conversation_id: str, limit: int) -> dict[str, Any]:
    me = own_user_id(cookies) or ""
    params = {**INBOX_PARAMS, "context": "FETCH_DM_CONVERSATION_HISTORY", "include_conversation_info": "true"}
    data, response = await client.get(DM_CONVERSATION.format(conversation_id), params=params, headers=client._base_headers)
    timeline = (data or {}).get("conversation_timeline") or {}
    users = dict(timeline.get("users") or {})
    messages = messages_of(timeline.get("entries") or [])
    while timeline.get("status") == "HAS_MORE" and timeline.get("min_entry_id") and len(messages) < limit:
        await asyncio.sleep(1.5)
        data, _ = await client.get(DM_CONVERSATION.format(conversation_id), params={**params, "max_id": timeline["min_entry_id"]}, headers=client._base_headers)
        timeline = (data or {}).get("conversation_timeline") or {}
        users.update(timeline.get("users") or {})
        older = messages_of(timeline.get("entries") or [])
        if not older:
            break
        messages.extend(older)
    messages.sort(key=lambda m: id_key(m["id"]))
    messages = messages[-limit:]
    for m in messages:
        m["fromMe"] = m["senderId"] == me
        m["from"] = (users.get(m["senderId"]) or {}).get("screen_name")
    return {"ok": True, "loginState": "loggedIn", "userId": me, "conversationId": conversation_id, "limits": limits_of(response), "messages": messages}


def links_of(entries: Any) -> dict[str, str]:
    return {str(e["url"]): str(e["expanded_url"]) for e in entries or [] if isinstance(e, dict) and e.get("url") and e.get("expanded_url")}


def follower_of(user: Any) -> dict[str, Any]:
    in_bio = links_of(getattr(user, "description_urls", None))
    in_website = links_of(getattr(user, "urls", None))
    bio = getattr(user, "description", "") or ""
    for short, full in in_bio.items():
        bio = bio.replace(short, full)
    website = getattr(user, "url", None) or None
    row = {
        "userId": str(getattr(user, "id", "") or ""),
        "handle": getattr(user, "screen_name", None),
        "name": getattr(user, "name", None),
        "bio": bio,
        "website": in_website.get(website, website) if website else None,
        "bioLinks": list(in_bio.values()),
        "location": getattr(user, "location", "") or "",
        "followers": getattr(user, "followers_count", 0),
        "following": getattr(user, "following_count", 0),
        "posts": getattr(user, "statuses_count", 0),
        "canDm": bool(getattr(user, "can_dm", False)),
        "protected": bool(getattr(user, "protected", False)),
        "createdAt": getattr(user, "created_at", None),
        "pictureUrl": getattr(user, "profile_image_url", None) or getattr(user, "profile_image_url_https", None),
    }
    if getattr(user, "profile_given", True):
        return row
    return {**row, "profileMissing": True, **{key: None for key in ("followers", "following", "posts", "canDm", "protected")}}


async def followers(client: Any, cookies: dict[str, str], limit: int, cursor: str | None = None, governor: Any = None) -> dict[str, Any]:
    from governor import GovernorBlockedError
    from twikit.errors import TooManyRequests

    me = own_user_id(cookies) or ""
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    pages = 0
    at = cursor
    base = {"loginState": "loggedIn", "userId": me}
    while pages < FOLLOWER_PAGES_MAX:
        try:
            if pages:
                await asyncio.sleep(random.uniform(*READ_SPACING_SECONDS))
                if governor is not None:
                    governor.before_request(is_mutation=False, quiet=True)
            page = await client.get_user_followers(me, count=100, cursor=at)
        except TooManyRequests as e:
            return {**base, "ok": False, "code": "rateLimited", "event": "throttled", "detail": f"X answered 429 to page {pages + 1} of the followers: the read stopped there with {len(out)} read ({redact(e, cookies)[:160]})", "rateLimitReset": getattr(e, "rate_limit_reset", None), "pages": pages, "followers": out, "complete": False, "nextCursor": at}
        except GovernorBlockedError as e:
            return {**base, "ok": False, "code": "governorBlocked", "detail": f"the governor stopped the followers read between pages with {len(out)} read: {e}", "pages": pages, "followers": out, "complete": False, "nextCursor": at}
        pages += 1
        fresh = [row for row in (follower_of(user) for user in page) if row["userId"] and row["userId"] not in seen]
        seen.update(row["userId"] for row in fresh)
        out.extend(fresh)
        following = getattr(page, "next_cursor", None)
        if not fresh or not following:
            return {**base, "ok": True, "pages": pages, "followers": out, "complete": True, "nextCursor": None}
        at = following
        if len(out) >= limit:
            break
    return {**base, "ok": True, "pages": pages, "followers": out, "complete": False, "nextCursor": at}


def media_of(item: Any) -> dict[str, Any]:
    data = getattr(item, "_data", None) or {}
    kind = data.get("type") or type(item).__name__.lower()
    out: dict[str, Any] = {"type": kind, "url": data.get("media_url_https")}
    info = data.get("video_info") or {}
    mp4 = [v for v in info.get("variants") or [] if str(v.get("content_type", "")).startswith("video/mp4")]
    if mp4:
        best = max(mp4, key=lambda v: int(v.get("bitrate") or 0))
        out["videoUrl"] = best.get("url")
        out["durationMs"] = info.get("duration_millis")
    return out


def post_of(tweet: Any, handle: str) -> dict[str, Any]:
    reposted = getattr(tweet, "retweeted_tweet", None)
    source = reposted or tweet
    author = getattr(getattr(source, "user", None), "screen_name", None) or handle
    return {
        "id": str(tweet.id),
        "url": f"https://x.com/{author}/status/{source.id}",
        "createdAt": getattr(tweet, "created_at", None),
        "text": getattr(source, "full_text", None) or getattr(source, "text", "") or "",
        "repostOf": author if reposted else None,
        "isQuote": bool(getattr(tweet, "is_quote_status", False)),
        "likes": getattr(source, "favorite_count", 0) or 0,
        "reposts": getattr(source, "retweet_count", 0) or 0,
        "replies": getattr(source, "reply_count", 0) or 0,
        "quotes": getattr(source, "quote_count", 0) or 0,
        "views": int(getattr(source, "view_count", 0) or 0),
        "media": [media_of(m) for m in (getattr(source, "media", None) or [])],
    }


async def user_posts(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    handle = str(spec.get("user") or "").strip().lstrip("@")
    limit = max(1, min(int(spec.get("limit") or 20), 200))
    kind = "Media" if spec.get("mediaOnly") else "Tweets"
    user = await client.get_user_by_screen_name(handle)
    profile = follower_of(user)
    page = await client.get_user_tweets(user.id, kind, count=min(40, limit))
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    pages = 1
    while True:
        added = 0
        for tweet in page:
            row = post_of(tweet, handle)
            if row["id"] not in seen:
                seen.add(row["id"])
                out.append(row)
                added += 1
        if len(out) >= limit or not added or not getattr(page, "next_cursor", None) or pages >= 10:
            break
        await asyncio.sleep(1.5)
        page = await page.next()
        pages += 1
    return {"ok": True, "loginState": "loggedIn", "user": profile, "kind": kind, "pages": pages, "posts": out[:limit]}


async def xchat_contacts(client: Any, cookies: dict[str, str]) -> dict[str, Any]:
    me = own_user_id(cookies) or ""
    convs = await client.get_xchat_conversations()
    contacts: set[str] = set()
    for conv in convs:
        for rest in conv.get("participant_ids") or []:
            if rest and rest != me:
                contacts.add(str(rest))
    return {"ok": True, "loginState": "loggedIn", "userId": me, "conversations": len(convs), "contacts": sorted(contacts)}


def notifications_path(account: str) -> Path:
    return state_dir(account) / "notifications.json"


async def notifications(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any) -> dict[str, Any]:
    from governor import GovernorBlockedError
    from twikit.errors import TooManyRequests

    from twitterApi.notifications import PAGE_SIZE, read_store, sync_notifications

    me = own_user_id(cookies) or ""
    path = notifications_path(str(spec["account"]))
    full = spec.get("full") is True
    max_pages = max(1, min(int(spec.get("pages") or (25 if full else 5)), 200))

    async def fetch(cursor: str | None) -> dict[str, Any]:
        return await client.get_notifications_page("All", PAGE_SIZE, cursor)

    async def pace() -> None:
        await asyncio.sleep(random.uniform(*READ_SPACING_SECONDS))
        if governor is not None:
            governor.before_request(is_mutation=False, quiet=True)

    def log(line: str) -> None:
        print(f"notifications: {line}", file=sys.stderr, flush=True)

    base = {"loginState": "loggedIn", "userId": me, "storePath": str(path)}
    try:
        sync = await sync_notifications(fetch, pace, path, me, spec.get("screenName"), full, max_pages, log)
    except TooManyRequests as e:
        held = read_store(path) or {"rows": {}}
        return {**base, "ok": False, "code": "rateLimited", "event": "throttled", "detail": f"X answered 429 to a notifications page: the read stopped there, {len(held['rows'])} rows are kept ({redact(e, cookies)[:160]})", "rateLimitReset": getattr(e, "rate_limit_reset", None)}
    except GovernorBlockedError as e:
        held = read_store(path) or {"rows": {}}
        return {**base, "ok": False, "code": "governorBlocked", "detail": f"the governor stopped the notifications read between pages: {e}; {len(held['rows'])} rows are kept"}
    return {**base, "ok": True, "notificationSync": sync}


ENGAGER_OPERATIONS = {"like": "Favoriters", "repost": "Retweeters"}
ENGAGER_NOUNS = {"like": "likers", "repost": "reposters"}
ENGAGER_CALL_PAGES = 5
ENGAGER_CALL_PAGES_MAX = 50


async def post_engagers(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any) -> dict[str, Any]:
    from governor import GovernorBlockedError
    from twikit.client import gql
    from twikit.errors import TooManyRequests

    from twitterApi.notifications import ENGAGER_PAGE_SIZE, engager_counts, read_store, unroll_engagers

    me = own_user_id(cookies) or ""
    path = notifications_path(str(spec["account"]))
    post_id = str(spec["postId"])
    kind = str(spec["kind"])
    noun = ENGAGER_NOUNS[kind]
    operation = ENGAGER_OPERATIONS[kind]
    base = {"loginState": "loggedIn", "userId": me, "storePath": str(path), "postId": post_id, "kind": kind}
    if operation not in (gql.LIVE_OPERATIONS.get("operations") or {}):
        return {**base, "ok": False, "code": "engagersOperationUnknown", "detail": f"X's live {operation} operation isn't in xOperations.json, so the {noun} of post {post_id} weren't asked for and X was not called. Run log twitter session webClient for this account, then read again"}
    max_pages = max(1, min(int(spec.get("pages") or ENGAGER_CALL_PAGES), ENGAGER_CALL_PAGES_MAX))
    read = client.get_favoriters if kind == "like" else client.get_retweeters

    async def fetch(cursor: str | None) -> Any:
        return await read(post_id, ENGAGER_PAGE_SIZE, cursor)

    async def pace() -> None:
        await asyncio.sleep(random.uniform(*READ_SPACING_SECONDS))
        if governor is not None:
            governor.before_request(is_mutation=False, quiet=True)

    def log(line: str) -> None:
        print(f"postEngagers: {line}", file=sys.stderr, flush=True)

    def kept() -> int:
        return engager_counts(read_store(path) or {"rows": {}}, post_id, kind)["total"]

    try:
        sync = await unroll_engagers(fetch, pace, path, me, spec.get("screenName"), post_id, kind, max_pages, log)
    except TooManyRequests as e:
        return {**base, "ok": False, "code": "rateLimited", "event": "throttled", "detail": f"X answered 429 to a page of the {noun} of post {post_id}: the read stopped there, {kept()} {noun} of it are kept and its place is held ({redact(e, cookies)[:160]})", "rateLimitReset": getattr(e, "rate_limit_reset", None)}
    except GovernorBlockedError as e:
        return {**base, "ok": False, "code": "governorBlocked", "detail": f"the governor stopped the read of the {noun} of post {post_id} between pages: {e}; {kept()} {noun} of it are kept and its place is held"}
    return {**base, "ok": True, "engagerSync": sync}


LIVE_WRITER: contextvars.ContextVar[Any] = contextvars.ContextVar("liveWriter", default=None)


def live_line(event: dict[str, Any]) -> None:
    line = json.dumps({"liveEvent": event}, default=str)
    writer = LIVE_WRITER.get()
    try:
        if writer is not None:
            writer.write((line + chr(10)).encode("utf-8"))
            return
        print(line, flush=True)
    except Exception as e:
        print(f"a live line didn't reach the watcher ({type(e).__name__}): {line[:200]}", file=sys.stderr, flush=True)


HANDLE_ERRORS: dict[str, str] = {}


async def handle_of(client: Any, user_id: str, handles: dict[str, str | None]) -> str | None:
    if user_id and not handles.get(user_id):
        try:
            found = getattr(await client.get_user_by_id(user_id), "screen_name", None)
            if found:
                handles[user_id] = found
                HANDLE_ERRORS.pop(user_id, None)
        except Exception as e:
            HANDLE_ERRORS[user_id] = f"{type(e).__name__}: {str(e)[:160]}"
    return handles.get(user_id)


async def web_client(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    from datetime import datetime, timezone

    folder = state_dir(str(spec["account"])) / "webClient" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    folder.mkdir(parents=True, exist_ok=True)
    page_headers = {"Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": f"{client.language},{client.language.split('-')[0]};q=0.9", "Cache-Control": "no-cache", "Referer": "https://x.com", "User-Agent": client._user_agent}
    home = await client.http.request("GET", "https://x.com/home", headers=page_headers)
    html = home.text
    (folder / "home.html").write_text(html, encoding="utf-8")
    scripts = sorted(set(re.findall(r"https://abs\.twimg\.com/[^\"'\s]+?\.js", html)))
    chunks = sorted(url for name, url in chunk_urls_of(html).items() if LIVE_CHUNKS.search(name))
    scripts = scripts + [url for url in chunks if url not in scripts]
    saved = []
    for url in scripts:
        await asyncio.sleep(random.uniform(*READ_SPACING_SECONDS))
        answer = await client.http.request("GET", url, headers={"Referer": "https://x.com/", "User-Agent": client._user_agent})
        if answer.status_code == 200:
            name = url.rsplit("/", 1)[-1]
            (folder / name).write_bytes(answer.content)
            saved.append({"url": url, "file": name, "bytes": len(answer.content)})
    main = next((folder / f["file"] for f in saved if f["file"].startswith("main.")), None)
    code = "\n".join((folder / f["file"]).read_text(encoding="utf-8") for f in saved if f["file"].endswith(".js"))
    live = live_operations_of(code, html) if main else None
    if live and live["operations"]:
        live["savedAt"] = datetime.now(timezone.utc).isoformat()
        live["from"] = main.name
        operations_path().write_text(json.dumps(live, indent=1), encoding="utf-8")
        load_live_operations()
    xchat = await save_xchat_build(client, folder, READ_SPACING_SECONDS)
    return {"ok": True, "loginState": "loggedIn", "folder": str(folder), "homeStatus": home.status_code, "scripts": scripts, "chunks": chunks, "saved": saved, "xchat": {"ok": xchat["ok"], "build": xchat.get("build"), "files": len(xchat.get("saved", [])), **({"detail": xchat["detail"]} if not xchat["ok"] else {})}, "operations": len(live["operations"]) if live else 0, "featureValues": len(live["featureValues"]) if live else 0}


VIEWER_BADGE_COUNTS = "https://x.com/i/api/graphql/q4Npr1-FYRWyXsRzPckwEA/ViewerBadgeCounts"
POLLING_HEADERS = {"x-twitter-polling": "true"}
BADGE_POLL_SECONDS = 120.0


def badge_counts_of(answer: Any) -> dict[str, Any] | None:
    result = (((answer or {}).get("data") or {}).get("viewer_v2") or {}).get("user_results", {}).get("result") or {}
    counts = result.get("badge_counts") if result.get("__typename") == "User" else None
    return counts if isinstance(counts, dict) else None


def notification_rose(before: dict[str, Any] | None, after: dict[str, Any]) -> bool:
    return int(after.get("ntab_unread_count") or 0) > int((before or {}).get("ntab_unread_count") or 0)


async def new_notifications(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any) -> list[dict[str, Any]]:
    from twitterApi.notifications import read_store, write_store

    path = notifications_path(str(spec["account"]))
    before = set((read_store(path) or {"rows": {}})["rows"])
    answer = await notifications(client, cookies, {**spec, "full": False, "pages": 1}, governor)
    if not answer.get("ok"):
        return [{"type": "notificationsRefused", "code": answer.get("code"), "detail": answer.get("detail")}]
    store = read_store(path) or {"rows": {}}
    fresh = [row for key, row in store["rows"].items() if key not in before and live_worthy(row, before)]
    await threads_of(client, cookies, spec, governor, fresh)
    if any(row.get("thread") for row in fresh) and store.get("version"):
        write_store(path, store)
    return [{"type": "notification", **row} for row in fresh]


async def threads_of(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any, rows: list[dict[str, Any]]) -> None:
    from twitterApi import thread

    if not any(thread.start_of(row) for row in rows):
        return
    account = str(spec["account"])
    me = own_user_id(cookies) or ""
    posts = thread.read_posts(account)

    def count() -> None:
        if governor is not None:
            governor.before_request(is_mutation=False, quiet=True)

    try:
        await thread.add_threads(rows, posts, client.get_tweet_by_id, count, me, spec.get("screenName"))
    finally:
        thread.write_posts(account, posts)


LIVE_KINDS = ("like", "repost", "reply", "quote", "mention", "follow")
LIVE_WINDOW_SECONDS = 24 * 3600


def live_worthy(row: dict[str, Any], before: set[str], now: float | None = None) -> bool:
    from datetime import datetime

    if not before or row.get("kind") not in LIVE_KINDS:
        return False
    try:
        at = datetime.fromisoformat(str(row.get("at")).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return False
    return (now if now is not None else time.time()) - at <= LIVE_WINDOW_SECONDS


BADGE_POLL_TIMEOUT_SECONDS = 45

NETWORK_ERROR = re.compile(r"curl: \(\d+\)|Connection (was )?reset|timed out|Recv failure|Could not resolve|TimeoutError", re.IGNORECASE)


def network_only(error: str) -> bool:
    return bool(NETWORK_ERROR.search(error)) and not re.search(r"\b429\b", error)


def tick(beat: dict[str, float] | None, name: str) -> None:
    if beat is not None:
        beat[name] = time.monotonic()


WATCH_SHARE = 0.5
WATCH_POLLS = 3
REST_TICK_SECONDS = 30.0
DAILY_CAP_REACHED = "daily cap reached"


def seconds_to_midnight(now: float | None = None) -> float:
    now = time.time() if now is None else now
    t = time.localtime(now)
    midnight = time.mktime((t.tm_year, t.tm_mon, t.tm_mday + 1, 0, 0, 0, 0, 0, -1))
    return max(60.0, midnight - now)


def paced_wait(governor: Any, base: float, cost: int = 1, now: float | None = None) -> float:
    if governor is None:
        return base
    try:
        status = governor.status()
        cap, used = int(status["daily_cap"]), int(status["day_count"])
    except Exception:
        return base
    left = seconds_to_midnight(now)
    budget = int(cap * WATCH_SHARE) - used
    if budget <= 0:
        return left + random.uniform(60, 300)
    return max(base, left * cost * WATCH_POLLS / budget)


def seconds_to_next_hour(now: float | None = None) -> float:
    now = time.time() if now is None else now
    t = time.localtime(now)
    return max(1.0, 3600.0 - t.tm_min * 60 - t.tm_sec)


def watch_budget_wait(governor: Any, now: float | None = None) -> float:
    if governor is None:
        return 0.0
    try:
        status = governor.status()
        if int(status["day_count"]) >= int(int(status["daily_cap"]) * WATCH_SHARE):
            return seconds_to_midnight(now)
        if int(status.get("hour_count") or 0) >= int(int(status.get("hourly_cap") or sys.maxsize) * WATCH_SHARE):
            return seconds_to_next_hour(now)
    except Exception:
        return 0.0
    return 0.0


async def rest(seconds: float, beat: dict[str, float] | None, name: str) -> None:
    end = time.monotonic() + seconds
    while True:
        tick(beat, name)
        remaining = end - time.monotonic()
        if remaining <= 0:
            return
        await asyncio.sleep(min(REST_TICK_SECONDS, remaining))


async def wait_for_budget(governor: Any, beat: dict[str, float] | None, name: str) -> None:
    while wait := watch_budget_wait(governor):
        await rest(wait + random.uniform(60, 300), beat, name)


async def badge_poll(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any, every: float = BADGE_POLL_SECONDS, beat: dict[str, float] | None = None) -> str | None:
    account = str(spec["account"])
    last: dict[str, Any] | None = None
    while True:
        tick(beat, "badge")
        await wait_for_budget(governor, beat, "badge")
        try:
            if governor is not None:
                governor.before_request(is_mutation=False, quiet=True)
            answer, _ = await asyncio.wait_for(client.gql.gql_get(VIEWER_BADGE_COUNTS, {}, headers={**client._base_headers, **POLLING_HEADERS}), timeout=BADGE_POLL_TIMEOUT_SECONDS)
            counts = badge_counts_of(answer)
            if counts is not None and counts != last:
                live_line({"type": "badge", **counts})
                if notification_rose(last, counts):
                    refused = False
                    for event in await asyncio.wait_for(new_notifications(client, cookies, spec, governor), timeout=BADGE_POLL_TIMEOUT_SECONDS * 2):
                        live_line(event)
                        refused = refused or event.get("type") == "notificationsRefused"
                    if refused:
                        return POLL_STOPPED
                last = counts
        except asyncio.CancelledError:
            raise
        except Exception as e:
            error = (redact(e, cookies) or type(e).__name__)[:200]
            if isinstance(e, asyncio.TimeoutError):
                error = f"TimeoutError: no answer from x in {BADGE_POLL_TIMEOUT_SECONDS}s"
            if DAILY_CAP_REACHED in error:
                await rest(seconds_to_midnight() + random.uniform(60, 300), beat, "badge")
                continue
            live_line({"type": "pollRefused", "error": error})
            if not network_only(error):
                return POLL_STOPPED
        await rest(paced_wait(governor, every) * random.uniform(0.95, 1.05), beat, "badge")


def own_activity_path(account: str) -> Path:
    return state_dir(account) / "ownActivity.json"


async def own_activity(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any = None) -> dict[str, Any]:
    from twitterApi.ownActivity import KINDS, new_activity, reader_for

    me = own_user_id(cookies) or ""
    kinds = tuple(k for k in (spec.get("kinds") or KINDS) if k in KINDS) or KINDS

    def count() -> None:
        if governor is not None:
            governor.before_request(is_mutation=False, quiet=True)

    found = await new_activity(reader_for(client, me), own_activity_path(str(spec["account"])), count, kinds)
    return {"ok": True, "loginState": "loggedIn", "userId": me, "kinds": list(kinds), **found}


def replies_every() -> float:
    return max(30.0, float(os.environ.get("LOG_X_REPLY_POLL_SECONDS") or 120))


async def replies_poll(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any, beat: dict[str, float] | None = None) -> str | None:
    every = replies_every()
    tick(beat, "replies")
    await asyncio.sleep(15)
    while True:
        tick(beat, "replies")
        await wait_for_budget(governor, beat, "replies")
        try:
            answer = await asyncio.wait_for(own_activity(client, cookies, {**spec, "kinds": ["replies"]}, governor), timeout=BADGE_POLL_TIMEOUT_SECONDS * 2)
            for item in answer["items"]:
                live_line({"type": "ownActivity", **item})
        except asyncio.CancelledError:
            raise
        except Exception as e:
            error = (redact(e, cookies) or type(e).__name__)[:200]
            if DAILY_CAP_REACHED in error:
                await rest(seconds_to_midnight() + random.uniform(60, 300), beat, "replies")
                continue
            live_line({"type": "ownActivityRefused", "error": error})
            if any(code in error for code in ("401", "403", "429", "challenge", "suspended", "locked", "unauthorized")):
                return POLL_STOPPED
        await rest(paced_wait(governor, every) * random.uniform(0.9, 1.1), beat, "replies")


async def own_poll(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any, beat: dict[str, float] | None = None) -> str | None:
    from twitterApi.ownActivity import next_wait

    step = 0
    tick(beat, "own")
    await asyncio.sleep(60)
    while True:
        tick(beat, "own")
        await wait_for_budget(governor, beat, "own")
        found = False
        try:
            answer = await asyncio.wait_for(own_activity(client, cookies, {**spec, "kinds": ["likes", "following"]}, governor), timeout=BADGE_POLL_TIMEOUT_SECONDS * 3)
            for item in answer["items"]:
                live_line({"type": "ownActivity", **item})
            found = bool(answer["items"])
        except asyncio.CancelledError:
            raise
        except Exception as e:
            error = (redact(e, cookies) or type(e).__name__)[:200]
            if DAILY_CAP_REACHED in error:
                await rest(seconds_to_midnight() + random.uniform(60, 300), beat, "own")
                continue
            live_line({"type": "ownActivityRefused", "error": error})
            if any(code in error for code in ("401", "403", "429", "challenge", "suspended", "locked", "unauthorized")):
                return POLL_STOPPED
        wait, step = next_wait(step, found)
        await rest(paced_wait(governor, wait, cost=2), beat, "own")


POLL_STOPPED = "stopped"

POLL_CHECK_SECONDS = 30.0


def poll_deadlines() -> dict[str, float]:
    from twitterApi.ownActivity import POLL_STEPS_SECONDS

    return {
        "badge": BADGE_POLL_SECONDS * 1.05 + BADGE_POLL_TIMEOUT_SECONDS * 3 + 120,
        "replies": replies_every() * 1.1 + BADGE_POLL_TIMEOUT_SECONDS * 2 + 120,
        "own": max(POLL_STEPS_SECONDS) * 1.1 + BADGE_POLL_TIMEOUT_SECONDS * 3 + 120,
    }


async def supervise_polls(starters: dict[str, Any], deadlines: dict[str, float], beat: dict[str, float], check_every: float = POLL_CHECK_SECONDS) -> None:
    tasks: dict[str, asyncio.Task[Any]] = {}

    def start(name: str) -> None:
        beat[name] = time.monotonic()
        tasks[name] = asyncio.ensure_future(starters[name]())

    for name in starters:
        start(name)
    try:
        while tasks:
            await asyncio.sleep(check_every)
            for name, task in list(tasks.items()):
                if task.done():
                    error = None if task.cancelled() else task.exception()
                    if error is None and not task.cancelled() and task.result() == POLL_STOPPED:
                        tasks.pop(name)
                        continue
                    reason = f"it ended on {type(error).__name__}: {str(error)[:160]}" if error is not None else "it ended"
                elif time.monotonic() - beat.get(name, 0.0) > deadlines[name]:
                    task.cancel()
                    reason = f"no tick for {int(time.monotonic() - beat.get(name, 0.0))}s, past its {int(deadlines[name])}s deadline"
                else:
                    continue
                live_line({"type": "pollRestarted", "poll": name, "reason": reason})
                start(name)
    finally:
        for task in tasks.values():
            task.cancel()


async def xchat_watch(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any = None) -> dict[str, Any]:
    live = spec.get("live") is not False
    beat: dict[str, float] = {}
    starters = {
        "badge": lambda: badge_poll(client, cookies, spec, governor, beat=beat),
        "replies": lambda: replies_poll(client, cookies, spec, governor, beat=beat),
        "own": lambda: own_poll(client, cookies, spec, governor, beat=beat),
    }
    supervisor = asyncio.ensure_future(supervise_polls(starters, poll_deadlines(), beat)) if live else None
    try:
        return await xchat_stream(client, cookies, spec)
    finally:
        if supervisor is not None:
            supervisor.cancel()


async def xchat_stream(client: Any, cookies: dict[str, str], spec: dict[str, Any]) -> dict[str, Any]:
    from twitterApi import inboxSync

    me = own_user_id(cookies) or ""
    has_pin = bool(spec.get("pinPath"))
    lock: dict[str, Any] = {"open": False, "tries": 0, "due": None}

    def unlocked() -> bool:
        return lock["open"] or (has_pin and getattr(client, "_xchat", None) is not None)

    async def unlock() -> None:
        try:
            await xchat_read_keys(client, spec)
            lock["open"] = True
            if lock["tries"]:
                live_line({"type": "socket", "state": "unlocked", "tries": lock["tries"] + 1})
        except Exception as e:
            again = network_only(str(e)) and lock["tries"] < len(XCHAT_UNLOCK_AFTER)
            lock["due"] = time.time() + XCHAT_UNLOCK_AFTER[lock["tries"]] if again else None
            lock["tries"] += 1
            live_line({"type": "socket", "state": "locked", "error": redact(e, cookies)[:200], "triesAgain": again, **({} if again or network_only(str(e)) else {"ownerNeeded": "X Chat stays locked: check its PIN with `log twitter chat pin` in a terminal"})})

    if has_pin:
        await unlock()
    seconds = spec.get("seconds")
    handles: dict[str, str | None] = {}
    messages = 0
    unopened: dict[str, dict[str, Any]] = stored_unopened(spec) if has_pin else {}

    async def deliver(event: dict[str, Any], late: dict[str, Any] | None = None) -> None:
        nonlocal messages
        sender = str(event.get("sender_id") or "")
        messages += 1
        if any(one != me and not handles.get(one) for one in (sender, *inboxSync.people_of(event)) if one):
            handles.update({u: h for u, h in stored_handles(spec, str(event.get("conversation_id"))).items() if h})
        handle = await handle_of(client, sender, handles) if sender != me else None
        named_now = {one: await handle_of(client, one, handles) for one in inboxSync.people_of(event)[:NEW_PEOPLE_PER_READ] if one != me}
        found = {one: h for one, h in {sender: handle, **named_now}.items() if one and h}
        if found:
            remember_handles(spec, str(event.get("conversation_id")), found)
        if unlocked() and event.get("media"):
            await save_xchat_media(client, spec, str(event.get("conversation_id")), [event])
        if unlocked() and event.get("text") is not None:
            inboxSync.push_message(sync_path(spec), me, event, handle)
        live_line({"type": "message", **xchat_message(event, me, {**named_now, sender: handle or ""}), "box": "xchat", "encrypted": not unlocked(), **({"openedLate": late} if late else {})})

    def hold(event: dict[str, Any], state: str, error: str) -> None:
        key = str(event.get("event_id") or event["original_b64"][:40])
        if key in unopened:
            return
        unopened[key] = {"event": event, "tries": 0, "since": time.time(), "error": error, "due": None if rate_limited(error) else time.time() + XCHAT_REOPEN_AFTER[0]}
        if spec.get("account"):
            inboxSync.push_message(sync_path(spec), me, {**event, "error": error, "original_b64": event["original_b64"]}, None)
        live_line({"type": "unopened", "state": state, "eventId": key, "conversationId": event.get("conversation_id"), "error": error})

    async def try_held(key: str, held: dict[str, Any], now: float) -> None:
        opened = opened_locally(client, held["event"])
        if opened is None and held["due"] is not None and held["due"] <= now:
            opened, refused = await reopened(client, held["event"])
            held["tries"] += 1
            if refused:
                for other in unopened.values():
                    other["due"] = None
                live_line({"type": "unopened", "state": "refused", "eventId": key, "conversationId": held["event"].get("conversation_id"), "error": redact(refused, cookies)[:200]})
                return
            held["due"] = now + XCHAT_REOPEN_AFTER[held["tries"]] if held["tries"] < len(XCHAT_REOPEN_AFTER) else None
            if opened is None and held["due"] is None:
                live_line({"type": "unopened", "state": "leftToSync", "eventId": key, "conversationId": held["event"].get("conversation_id"), "tries": held["tries"], "error": held["error"]})
        if opened is None:
            return
        unopened.pop(key, None)
        if opened.get("kind") in XCHAT_SILENT_KINDS:
            return
        late = {"tries": max(1, held["tries"]), "waitedSeconds": round(now - held["since"]), "firstError": held["error"]}
        live_line({"type": "unopened", "state": "opened", "eventId": key, "conversationId": held["event"].get("conversation_id"), **late})
        await deliver(opened, late)

    async def reopen_due() -> None:
        while True:
            await asyncio.sleep(XCHAT_REOPEN_TICK)
            now = time.time()
            if not unlocked():
                if lock["due"] is not None and lock["due"] <= now:
                    await unlock()
                if not unlocked():
                    continue
            for key, held in list(unopened.items()):
                try:
                    await try_held(key, held, now)
                except Exception as e:
                    live_line({"type": "unopened", "state": "retryFailed", "eventId": key, "conversationId": held["event"].get("conversation_id"), "error": redact(e, cookies)[:200]})

    reopener = asyncio.create_task(reopen_due()) if has_pin else None
    try:
        async for event in client.watch_xchat(seconds=float(seconds) if seconds else None):
            if event.get("type") == "socket":
                live_line({**event, "error": redact(event["error"], cookies)[:200]} if event.get("error") else event)
                continue
            if event.get("type") not in ("Message", None) or (event.get("text") is None and event.get("kind") in XCHAT_SILENT_KINDS) or not event.get("conversation_id"):
                continue
            if has_pin and event.get("text") is None and event.get("original_b64"):
                sealed = event.get("encrypted") is True
                hold(event, inboxSync.WAITING_FOR_UNLOCK if sealed else inboxSync.waiting_state(event.get("error")), "X Chat is locked" if sealed else redact(str(event.get("error") or "no error given"), cookies)[:200])
                continue
            await deliver(event)
    finally:
        if reopener:
            reopener.cancel()
    return {"ok": True, "loginState": "loggedIn", "userId": me, "messages": messages, "unlocked": unlocked()}


XCHAT_REOPEN_AFTER = (5, 30, 120, 600, 1800)
XCHAT_REOPEN_TICK = 5
XCHAT_UNLOCK_AFTER = (60, 600, 3600)
XCHAT_SILENT_KINDS = ("MarkRead", "ReactionRemoved", "Quiet")


def stored_unopened(spec: dict[str, Any]) -> dict[str, dict[str, Any]]:
    from twitterApi import inboxSync

    state = inboxSync.read_state(sync_path(spec)) if spec.get("account") else None
    since = (time.time() - UNOPENED_DAYS * 86400) * 1000
    out: dict[str, dict[str, Any]] = {}
    for cid, conv in ((state or {}).get("xchat") or {}).items():
        for m in conv["messages"]:
            if inboxSync.unopened(m) and m.get("original_b64") and m.get("event_id") and int(m.get("time_ms") or 0) >= since:
                out[str(m["event_id"])] = {"event": {**m, "conversation_id": cid}, "tries": 0, "since": int(m["time_ms"]) / 1000, "error": str(m.get("error") or "no key")[:200], "due": None}
    return out


def opened_locally(client: Any, event: dict[str, Any]) -> dict[str, Any] | None:
    opener = getattr(client, "open_xchat_held", None)
    opened = opener(event["original_b64"]) if opener else None
    return opened if opened is not None and (opened.get("text") is not None or opened.get("media") or opened.get("kind") in XCHAT_SILENT_KINDS) else None


async def reopened(client: Any, event: dict[str, Any]) -> tuple[dict[str, Any] | None, str | None]:
    try:
        opened = await client._xchat_open(event["original_b64"])
    except Exception as e:
        return None, str(e) if rate_limited(e) else None
    if opened.get("text") is None and not opened.get("media") and opened.get("kind") not in XCHAT_SILENT_KINDS:
        return None, str(opened["error"]) if rate_limited(opened.get("error")) else None
    return opened, None


async def send(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    action = spec["action"]
    raw = keep_create_answers(client)
    if action == "like":
        tweet_id = tweet_id_from_url(spec["tweetUrl"])
        data, _ = await client.gql.favorite_tweet(tweet_id)
        errors = data.get("errors") if isinstance(data, dict) else None
        if errors and any(e.get("code") == 139 for e in errors):
            return {"ok": True, "event": "sent", "liked": True, "already": True, "tweetId": tweet_id}
        if errors or ((data or {}).get("data") or {}).get("favorite_tweet") != "Done":
            raise RuntimeError(f"x did not like the post: {json.dumps(data)[:300]}")
        return {"ok": True, "event": "sent", "liked": True, "tweetId": tweet_id}
    if action == "repost":
        tweet_id = tweet_id_from_url(spec["tweetUrl"])
        data, _ = await client.gql.retweet(tweet_id)
        errors = data.get("errors") if isinstance(data, dict) else None
        if errors and any(e.get("code") == 327 for e in errors):
            return {"ok": True, "event": "sent", "reposted": True, "already": True, "tweetId": tweet_id}
        if errors or not ((data or {}).get("data") or {}).get("create_retweet"):
            raise RuntimeError(f"x did not repost the post: {json.dumps(data)[:300]}")
        return {"ok": True, "event": "sent", "reposted": True, "tweetId": tweet_id}
    if action == "delete":
        tweet_id = tweet_id_from_url(spec["tweetUrl"])
        data, _ = await client.gql.delete_tweet(tweet_id)
        errors = data.get("errors") if isinstance(data, dict) else None
        if errors and any(e.get("code") == 144 for e in errors):
            return {"ok": True, "event": "sent", "deleted": True, "already": True, "tweetId": tweet_id}
        if errors or "delete_tweet" not in ((data or {}).get("data") or {}):
            raise RuntimeError(f"x did not delete the post: {json.dumps(data)[:300]}")
        return {"ok": True, "event": "sent", "deleted": True, "tweetId": tweet_id}
    if action == "react":
        return await react(client, spec)
    if action == "xchatVoice":
        return await xchat_voice(client, spec)
    if action == "listCreate":
        return await list_create(client, spec)
    if action == "listAdd":
        return await list_add(client, spec)
    if action == "follow":
        user_id = str(spec["userId"])
        before = await client.get_user_by_id(user_id)
        if getattr(before, "following", False):
            return {"ok": True, "event": "sent", "followed": True, "already": True, "userId": user_id, "handle": getattr(before, "screen_name", None)}
        user = await client.follow_user(user_id)
        if not str(getattr(user, "id", "") or ""):
            return {"ok": False, "event": "dropped", "code": "xSentNothing", "detail": "x answered the follow with no user: nobody was followed"}
        return {"ok": True, "event": "sent", "followed": True, "userId": user_id, "handle": getattr(user, "screen_name", None) or getattr(before, "screen_name", None)}
    if action in ("dm", "post", "reply", "quote"):
        text, media = media_links_out(spec)
        spec = {**spec, "text": text, "media": media}
    if action == "dm" and re.fullmatch(r"g\d+", str(spec.get("userId") or "")):
        return await xchat_group_text(client, spec)
    if action == "dm":
        media = list(spec.get("media") or [])
        if str(spec["userId"]) in XCHAT_DIRECT or only_xchat_carries(media):
            return await xchat_direct_text(client, spec)
        dm_media_id = await upload_dm_media(client, str(media[0])) if media else None
        try:
            typed_seconds = await typed("dm", spec["text"])
            message = await client.send_dm(str(spec["userId"]), spec["text"], media_id=dm_media_id)
        except Exception as refused:
            if not spec.get("pinPath") or not re.search(r'"code"\s*:\s*349|cannot send messages to this user', str(refused), re.I):
                raise
            print(f"dm {spec['userId']}: X refused the old DM route (code 349), so it goes through X Chat{' with its file' if media else ''}, as X's own app sends it", file=sys.stderr, flush=True)
            return await xchat_direct_text(client, spec)
        message_id = str(getattr(message, "id", "") or "") or None
        if not message_id:
            return {"ok": False, "event": "dropped", "code": "xSentNothing", "detail": "x answered the dm with no message id: nothing was sent"}
        pair = sorted([str(getattr(message, "sender_id", "") or ""), str(getattr(message, "recipient_id", "") or "")], key=lambda i: int(i) if i.isdigit() else 0)
        return {"ok": True, "event": "sent", "mode": "dm", "messageId": message_id, "conversationId": "-".join(pair), "userId": str(spec["userId"]), "typedSeconds": round(typed_seconds, 1), **({"mediaIds": [dm_media_id]} if dm_media_id else {})}
    media_ids: list[str] = []
    followed: dict[str, Any] | None = None
    liked: dict[str, Any] | None = None
    if action == "post":
        media_ids = await upload_post_media(client, list(spec.get("media") or []))
        typed_seconds = await typed("post", spec["text"])
        tweet = await client.create_tweet(text=spec["text"], media_ids=media_ids or None)
    elif action == "reply":
        too_big = await author_too_big(client, spec)
        if too_big:
            print(f"reply to {spec.get('tweetUrl')}: skipped, {too_big['detail']}", file=sys.stderr, flush=True)
            return too_big
        liked = await like_post_first(client, spec)
        followed = await follow_author_first(client, spec)
        print(f"reply to {spec.get('tweetUrl')}: like first {json.dumps(liked)}, follow first {json.dumps(followed)}", file=sys.stderr, flush=True)
        media_ids = await upload_post_media(client, list(spec.get("media") or []))
        typed_seconds = await typed("reply", spec["text"])
        tweet = await client.create_tweet(text=spec["text"], media_ids=media_ids or None, reply_to=tweet_id_from_url(spec["tweetUrl"]))
    else:
        media_ids = await upload_post_media(client, list(spec.get("media") or []))
        typed_seconds = await typed("quote", spec["text"])
        tweet = await client.create_tweet(text=spec["text"], media_ids=media_ids or None, attachment_url=spec["tweetUrl"])
    tweet_id = getattr(tweet, "id", None) or created_id_of(raw.get("body"))
    if not tweet_id:
        limits = raw.get("limits") or {}
        return {"ok": False, "event": "dropped", "code": "xSentNothing", "detail": f"x created no tweet (empty result): nothing was posted. x said: {json.dumps(raw.get('body'))[:300]}", "limits": limits, "rateLimitReset": reset_of(limits)}
    return {"ok": True, "event": "sent", "mode": action, "tweetId": tweet_id, "target": spec.get("tweetUrl") or "newPost", "typedSeconds": round(typed_seconds, 1), **({"mediaIds": media_ids} if media_ids else {}), **({"likedPost": liked} if liked else {}), **({"followedAuthor": followed} if followed else {}), "limits": raw.get("limits") or {}}


def list_row(found: Any) -> dict[str, Any]:
    return {"id": str(found.id), "name": found.name, "mode": found.mode, "memberCount": found.member_count, "description": found.description}


async def lists_of(client: Any) -> list[dict[str, Any]]:
    me = str(await client.user_id())
    return [list_row(found) for found in await client.get_lists(count=100) if getattr(found, "owner_id", None) in (None, me)]


async def list_create(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    name = str(spec["name"]).strip()
    for found in await lists_of(client):
        if found["name"].lower() == name.lower():
            return {"ok": True, "event": "sent", "mode": "listCreate", "already": True, "list": found}
    made = await client.create_list(name, str(spec.get("description") or ""), is_private=spec.get("private") is True)
    if not str(getattr(made, "id", "") or ""):
        return {"ok": False, "event": "dropped", "code": "listRefused", "detail": f"x made no list called {name}"}
    return {"ok": True, "event": "sent", "mode": "listCreate", "list": list_row(made)}


async def list_add(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    user_id = str(spec.get("userId") or "")
    handle = str(spec.get("screenName") or "").lstrip("@")
    if not user_id:
        user = await client.get_user_by_screen_name(handle)
        user_id = str(getattr(user, "id", "") or "")
        if not user_id:
            return {"ok": False, "event": "dropped", "code": "targetMissing", "detail": f"x has no user @{handle}"}
    added = await client.add_list_member(str(spec["listId"]), user_id)
    if not str(getattr(added, "id", "") or ""):
        return {"ok": False, "event": "dropped", "code": "listRefused", "detail": f"x didn't add {handle or user_id} to list {spec['listId']}"}
    return {"ok": True, "event": "sent", "mode": "listAdd", "list": list_row(added), "userId": user_id, **({"handle": handle} if handle else {})}


async def react(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    conversation_id = str(spec["conversationId"]).replace(":", "-")
    message_id = str(spec["messageId"])
    emoji = str(reactions.unicode_of(str(spec["emoji"])))
    remove = spec.get("remove") is True
    call = client.gql.user_dm_reaction_mutation_remove_mutation if remove else client.gql.user_dm_reaction_mutation_add_mutation
    data, _ = await call(message_id, conversation_id, emoji)
    errors = data.get("errors") if isinstance(data, dict) else None
    if errors or not (isinstance(data, dict) and data.get("data")):
        return {"ok": False, "event": "dropped", "code": "reactRefused", "detail": f"x didn't take the reaction: {json.dumps(data)[:300]}"}
    return {"ok": True, "event": "sent", "mode": "react", "removed": remove, "emoji": emoji, "messageId": message_id, "conversationId": conversation_id}


def created_id_of(body: Any) -> str | None:
    data = (body or {}).get("data") or {} if isinstance(body, dict) else {}
    made = data.get("create_tweet") or data.get("notetweet_create") or {}
    result = ((made.get("tweet_results") or {}).get("result")) or {}
    if result.get("__typename") == "TweetWithVisibilityResults":
        result = result.get("tweet") or {}
    rest_id = result.get("rest_id")
    return str(rest_id) if rest_id else None


def handle_from_post_url(url: str) -> str | None:
    match = re.match(r"https?://(?:www\.)?(?:x|twitter)\.com/([A-Za-z0-9_]{1,15})/status/\d+", str(url or ""))
    return match.group(1) if match and match.group(1).lower() not in ("i", "home") else None


MAX_AUTHOR_FOLLOWERS = 1500


async def author_too_big(client: Any, spec: dict[str, Any]) -> dict[str, Any] | None:
    cap = spec.get("maxAuthorFollowers", MAX_AUTHOR_FOLLOWERS)
    if cap is None or cap is False or spec.get("force") is True:
        return None
    screen_name = handle_from_post_url(spec["tweetUrl"])
    if not screen_name:
        return None
    try:
        author = await client.get_user_by_screen_name(screen_name)
    except (KeyError, IndexError, TypeError):
        return None
    count = getattr(author, "followers_count", None)
    if not isinstance(count, int) or count <= int(cap):
        return None
    return {"ok": False, "event": "tooBig", "code": "authorTooBig", "detail": f"@{screen_name} has {count} followers, over {int(cap)}: too big to reply to yet, so nothing was liked, followed or sent", "followers": count}


async def like_post_first(client: Any, spec: dict[str, Any]) -> dict[str, Any] | None:
    if spec.get("likeFirst") is False:
        return None
    tweet_id = tweet_id_from_url(spec["tweetUrl"])
    data, _ = await client.gql.favorite_tweet(tweet_id)
    errors = data.get("errors") if isinstance(data, dict) else None
    if errors and any(e.get("code") == 139 for e in errors):
        return {"tweetId": tweet_id, "already": True}
    if errors or ((data or {}).get("data") or {}).get("favorite_tweet") != "Done":
        return {"tweetId": tweet_id, "skipped": f"x did not like the post: {json.dumps(data)[:200]}"}
    return {"tweetId": tweet_id, "already": False}


async def follow_author_first(client: Any, spec: dict[str, Any]) -> dict[str, Any] | None:
    if spec.get("followFirst") is False:
        return None
    screen_name = handle_from_post_url(spec["tweetUrl"])
    try:
        author = await client.get_user_by_screen_name(screen_name) if screen_name else getattr(await client.get_tweet_by_id(tweet_id_from_url(spec["tweetUrl"])), "user", None)
    except (KeyError, IndexError, TypeError) as error:
        return {"skipped": f"the author could not be read ({type(error).__name__}: {error}), so they were not followed"}
    user_id = str(getattr(author, "id", "") or "")
    if not user_id or user_id == str(getattr(client, "_user_id", "") or ""):
        return None
    handle = getattr(author, "screen_name", None)
    if getattr(author, "following", False):
        return {"userId": user_id, "handle": handle, "already": True}
    await client.follow_user(user_id)
    return {"userId": user_id, "handle": handle, "already": False}


XCHAT_VOICE_FILENAME = "voice-note-{stamp}.m4a"


XCHAT_DIRECT: set[str] = set()


async def xchat_direct_text(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    user_id = str(spec["userId"])
    if getattr(client, "_xchat", None) is None:
        if not spec.get("pinPath"):
            return {"ok": False, "event": "dropped", "code": "xchatPinMissing", "detail": "X Chat has to be opened with the account's saved PIN to send"}
        try:
            await xchat_read_keys(client, spec)
        except Exception as e:
            return {"ok": False, "event": "dropped", "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {str(e)[:200]}"}
    me = str(await client.user_id())
    low, high = sorted([int(me), int(user_id)])
    conversation_id = f"{low}:{high}"
    started = False
    try:
        key = await client.xchat_latest_key(conversation_id)
    except Exception:
        conversation_id, version, raw = await client.start_xchat_conversation(user_id)
        key = (version, raw)
        started = True
    media = [str(m) for m in spec.get("media") or []]
    if media:
        typed_seconds = await typed("dm", str(spec["text"]))
        shape = xchat_media_shape(media[0])
        sent = await client.send_xchat_media(conversation_id, Path(media[0]).read_bytes(), Path(media[0]).name, shape["mediaType"], text=str(spec["text"]), width=shape["width"], height=shape["height"], duration_ms=shape["durationMs"], key=key)
    else:
        typed_seconds = await typed("dm", str(spec["text"]))
        sent = await client.send_xchat_message(conversation_id, str(spec["text"]), key=key)
    XCHAT_DIRECT.add(user_id)
    sent_media = {"mediaHashKey": sent["media"]["media_hash_key"], "mediaType": sent["media_type"], "parts": sent["media"]["parts"]} if media else {}
    return {"ok": True, "event": "sent", "mode": "xchat", "messageId": sent["message_id"], "conversationId": conversation_id, "userId": user_id, "keyVersion": sent["key_version"], "startedChat": started, "typedSeconds": round(typed_seconds, 1), **sent_media}


XCHAT_MEDIA_TYPES = {".jpg": 1, ".jpeg": 1, ".png": 1, ".webp": 1, ".gif": 2, ".mp4": 3, ".mov": 3, ".m4a": 4, ".mp3": 4}


def xchat_media_shape(path: str) -> dict[str, Any]:
    media_type = XCHAT_MEDIA_TYPES.get(Path(path).suffix.lower(), 5)
    width, height = media_kit.media_size(path)
    duration = media_kit.mp4_duration_ms(path) if media_type in (3, 4) else None
    return {"mediaType": media_type, "width": width, "height": height, "durationMs": duration}


async def xchat_group_text(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    conversation_id = str(spec["userId"])
    if getattr(client, "_xchat", None) is None:
        if not spec.get("pinPath"):
            return {"ok": False, "event": "dropped", "code": "xchatPinMissing", "detail": "X Chat has to be opened with the account's saved PIN to send in a group"}
        try:
            await xchat_read_keys(client, spec)
        except Exception as e:
            return {"ok": False, "event": "dropped", "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {str(e)[:200]}"}
    typed_seconds = await typed("dm", str(spec["text"]))
    sent = await client.send_xchat_message(conversation_id, str(spec["text"]))
    return {"ok": True, "event": "sent", "mode": "xchatGroup", "messageId": sent["message_id"], "conversationId": conversation_id, "keyVersion": sent["key_version"], "typedSeconds": round(typed_seconds, 1)}


async def xchat_voice(client: Any, spec: dict[str, Any]) -> dict[str, Any]:
    path = media_kit.voice_note_path(spec.get("path"), ".m4a")
    if not path:
        return {"ok": False, "event": "dropped", "code": "voiceNoteInvalid", "detail": "xchatVoice sends only a voice note log made itself (an .m4a under ~/.logCli/voiceNotes): no other audio is sent"}
    if getattr(client, "_xchat", None) is None:
        if not spec.get("pinPath"):
            return {"ok": False, "event": "dropped", "code": "xchatPinMissing", "detail": "X Chat has to be opened with the account's saved PIN to send"}
        try:
            await xchat_read_keys(client, spec)
        except Exception as e:
            return {"ok": False, "event": "dropped", "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {str(e)[:200]}"}
    named = str(spec.get("screenName") or spec.get("userId") or "")
    if re.fullmatch(r"g\d+", named):
        user_id, conversation_id = "", named
    else:
        user_id = str(spec.get("userId") or "")
        if not user_id and spec.get("screenName"):
            user = await client.get_user_by_screen_name(str(spec["screenName"]))
            user_id = str(getattr(user, "id", "") or "")
        if not user_id.isdigit():
            return {"ok": False, "event": "dropped", "code": "targetMissing", "detail": f"no X user found for {spec.get('screenName') or spec.get('userId')}"}
        me = str(await client.user_id())
        conversation_id = ":".join(sorted([me, user_id], key=int))
    seconds = float(spec.get("seconds") or 0)
    stamp = int(time.time() * 1000)
    sent = await client.send_xchat_voice(conversation_id, path.read_bytes(), int(round(seconds * 1000)), XCHAT_VOICE_FILENAME.format(stamp=stamp))
    return {"ok": True, "event": "sent", "mode": "xchatVoice", "messageId": sent["message_id"], "conversationId": conversation_id, "userId": user_id, "seconds": seconds, "keyVersion": sent["key_version"], "mediaHashKey": sent["media"]["media_hash_key"], "parts": sent["media"]["parts"]}


def refusal_of(spec: dict[str, Any]) -> dict[str, Any] | None:
    action = spec["action"]
    if action in WRITES and spec.get("live") is not True:
        return {"ok": False, "code": "notLive", "detail": f"{action} sends on X: the engine only sends with live set (rule 8)"}
    if action in WRITES and not str(spec.get("approvedBy") or "").strip():
        return {"ok": False, "code": "notApproved", "detail": f"{action} needs the name of who approved it"}
    if action in ("reply", "quote", "like", "repost", "delete") and not spec.get("tweetUrl"):
        return {"ok": False, "code": "targetMissing", "detail": f"{action} needs the post's url"}
    if action == "react" and not (spec.get("conversationId") and spec.get("messageId") and reactions.unicode_of(str(spec.get("emoji") or ""))):
        return {"ok": False, "code": "reactInvalid", "detail": "react needs the conversation id, the message id and an emoji"}
    if action == "listCreate" and not str(spec.get("name") or "").strip():
        return {"ok": False, "code": "listInvalid", "detail": "listCreate needs the list's name"}
    if action == "listAdd" and not (str(spec.get("listId") or "").strip() and (spec.get("userId") or spec.get("screenName"))):
        return {"ok": False, "code": "listInvalid", "detail": "listAdd needs the list's id and the person's user id or handle"}
    if action == "xchatVoice" and not (spec.get("userId") or spec.get("screenName")):
        return {"ok": False, "code": "targetMissing", "detail": "xchatVoice needs the person's user id or handle"}
    if action == "xchatVoice" and not spec.get("path"):
        return {"ok": False, "code": "voiceNoteInvalid", "detail": "xchatVoice needs the voice note log made"}
    if action in ("dm", "follow") and not spec.get("userId"):
        return {"ok": False, "code": "targetMissing", "detail": f"{action} needs the person's user id"}
    if action == "post" and any(not Path(str(m)).is_file() for m in (spec.get("media") or [])):
        return {"ok": False, "code": "mediaInvalid", "detail": "post: a media file isn't there"}
    if action in ("reply", "quote", "dm", "post") and not str(spec.get("text") or "").strip():
        return {"ok": False, "code": "textMissing", "detail": f"{action} needs its text"}
    if action == "postEngagers" and not (re.fullmatch(r"\d+", str(spec.get("postId") or "")) and spec.get("kind") in ENGAGER_OPERATIONS):
        return {"ok": False, "code": "targetMissing", "detail": "postEngagers needs the post's id and a kind of like or repost"}
    if action == "follows" and not spec.get("handles"):
        return {"ok": False, "code": "targetMissing", "detail": "follows needs the handles to check"}
    return None


async def act(client: Any, cookies: dict[str, str], spec: dict[str, Any], governor: Any = None) -> dict[str, Any]:
    action = spec["action"]
    if action == "ping":
        return await ping(client, cookies)
    status = await session_answer(client)
    state = login_state_of(status)
    if state != "loggedIn":
        dead = state == "loggedOut"
        return {"ok": False, "code": "sessionDead" if dead else "sessionUnknown", "event": "sessionDead" if dead else "failed", "detail": f"X answered HTTP {status} to the session check before the {action}", "loginState": state, "httpStatus": status}
    if action == "lists":
        return {"ok": True, "loginState": "loggedIn", "lists": await lists_of(client)}
    if action == "follows":
        return await follows(client, cookies, [h.strip().lstrip("@") for h in spec["handles"] if h.strip()])
    if action == "followers":
        return await followers(client, cookies, max(1, min(int(spec.get("limit") or 200), 4000)), str(spec.get("cursor") or "") or None, governor)
    if action == "userPosts":
        if not str(spec.get("user") or "").strip().lstrip("@"):
            return {"ok": False, "code": "targetMissing", "detail": "userPosts needs the person's handle", "loginState": "loggedIn"}
        return await user_posts(client, spec)
    if action == "notifications":
        return await notifications(client, cookies, spec, governor)
    if action == "postEngagers":
        return await post_engagers(client, cookies, spec, governor)
    if action == "webClient":
        return await web_client(client, spec)
    if action == "xchatContacts":
        return await xchat_contacts(client, cookies)
    if action == "ownActivity":
        return await own_activity(client, cookies, spec, governor)
    if action == "xchatUnlock":
        if not spec.get("pinPath"):
            return {"ok": False, "code": "xchatPinMissing", "detail": "no PIN was given to check", "loginState": "loggedIn"}
        try:
            await xchat_read_keys(client, spec, fresh=True)
        except Exception as e:
            return {"ok": False, "code": "xchatLocked", "detail": f"X Chat didn't unlock with that PIN: {redact(e, cookies)[:200]}", "loginState": "loggedIn"}
        return {"ok": True, "loginState": "loggedIn", "userId": own_user_id(cookies)}
    if action == "pictures":
        return await pictures(client, cookies, spec)
    if action == "faces":
        return await faces(client, cookies, spec)
    if action == "xchatWatch":
        return await xchat_watch(client, cookies, spec, governor)
    if action == "inbox":
        from twikit.errors import TooManyRequests
        limit = max(1, min(int(spec.get("limit") or 20), 200))
        conversation_id = str(spec.get("conversationId") or "")
        if is_xchat_id(conversation_id):
            return await xchat_conversation(client, cookies, spec, conversation_id, limit)
        if conversation_id:
            return await conversation(client, cookies, conversation_id, limit)
        if str(spec.get("withHandle") or "").strip():
            return await with_person(client, cookies, spec, str(spec["withHandle"]).strip().lstrip("@"), limit)
        try:
            if spec.get("sync") is not False:
                return await synced_inbox(client, cookies, spec, limit, spec.get("export") is True)
            opened = await xchat_read(client, spec)
        except XChatLocked as e:
            return {"ok": False, "code": "xchatLocked", "detail": f"X Chat didn't unlock with the saved PIN: {redact(e, cookies)[:200]}", "loginState": "loggedIn"}
        except TooManyRequests:
            raise
        except Exception as e:
            return {"ok": False, "code": "xchatReadFailed", "detail": f"X Chat unlocked but its messages didn't open: {redact(e, cookies)[:200]}", "loginState": "loggedIn"}
        return await inbox(client, cookies, limit, opened, spec.get("export") is True)
    return {**(await send(client, spec)), "loginState": "loggedIn"}


async def run(spec: dict[str, Any]) -> dict[str, Any]:
    action = spec.get("action")
    if action not in ACTIONS:
        return {"ok": False, "code": "actionUnknown", "detail": f"{action} is not one of {', '.join(ACTIONS)}"}
    try:
        _route.arm("twitter", spec)
    except _route.RouteError as e:
        return {"ok": False, "code": e.code, "detail": e.detail}
    try:
        cookies = normalize_cookies(secretStore.load_session(spec)[0])
    except secretStore.SecretStoreError as e:
        return {"ok": False, "code": e.code, "detail": str(e)}
    if not has_session(cookies):
        return {"ok": False, "code": "noSession", "detail": "the saved cookies have no auth_token + ct0", "loginState": "loggedOut"}
    refused = refusal_of(spec)
    if refused:
        return refused
    account = spec["account"]
    if action in UNLOCKED:
        return await run_locked(spec, cookies, action, account)
    lock = AccountLock(account)
    try:
        with timing.span("account.lock"):
            await lock.__aenter__()
    except AccountBusy as e:
        return {"ok": False, "code": "accountBusy", "detail": str(e)}
    try:
        wait = spacing_wait(account, action=action)
        if wait:
            with timing.span("spacing", seconds=round(wait, 2)):
                await asyncio.sleep(wait)
        try:
            return await run_locked(spec, cookies, action, account)
        finally:
            mark_call(account)
    finally:
        await lock.__aexit__()


async def run_locked(spec: dict[str, Any], cookies: dict[str, str], action: str, account: str) -> dict[str, Any]:
    from governor import governor_caller

    with governor_caller(str(spec.get("caller") or action)):
        return await counted_run(spec, cookies, action, account)


async def counted_run(spec: dict[str, Any], cookies: dict[str, str], action: str, account: str) -> dict[str, Any]:
    from governor import GovernorBlockedError
    from twikit import Client
    from twikit.errors import TooManyRequests

    governor = governor_for(account, spec.get("writesPerDay"), continues_send=action in WRITES and spec.get("continuesSend") is True)
    forced_past = None
    try:
        with timing.span("governor", write=action in WRITES):
            governor.before_request(is_mutation=action in WRITES, quiet=True)
    except GovernorBlockedError as e:
        if spec.get("force") is not True:
            return {"ok": False, "code": "governorBlocked", "detail": str(e)}
        forced_past = str(e)
        count_forced(governor, action in WRITES)
    with timing.span("client", reused=SESSIONS.get(account) is not None):
        client = client_for(account, cookies, Client)
    try:
        with timing.span(f"action {action}"):
            out = await act_rekeyed(client, cookies, spec, governor)
    except TooManyRequests as e:
        out = {"ok": False, "code": "rateLimited", "event": "throttled", "detail": redact(e, cookies), "rateLimitReset": getattr(e, "rate_limit_reset", None)}
    except (_route.RouteError, _route.RouteRefused) as e:
        out = {"ok": False, "code": e.code, "detail": redact(e.detail, cookies)[:300]}
    except Exception as e:
        text = redact(e, cookies)
        out = blocked_answer(e, "request", "unknown") or {"ok": False, "code": type(e).__name__, "detail": (page_title(text) or text)[:300]}
        out.setdefault("event", event_of(e))
        if out["event"] == "sessionDead":
            out.setdefault("loginState", "loggedOut")
        if out["event"] == "restricted":
            out.setdefault("loginState", "restricted")
    if out.get("code") == "cloudflareBlocked":
        out["event"] = "throttled"
    if out.get("event") in ("throttled", "dropped", "automated", "dailyLimit"):
        governor.observe_soft_block()
    with timing.span("session.keep"):
        keep_transaction(client, account)
        refreshed = client.get_cookies()
        if spec.get("refreshedPath") and refreshed:
            secretStore.write_private(spec["refreshedPath"], json.dumps({k: v for k, v in refreshed.items() if k != "__cf_bm"}))
    if forced_past:
        out["forcedPast"] = forced_past
    out["governor"] = governor.status()
    return out


def main() -> int:
    if os.name == "nt":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    timing.begin(spec.get("trace"))
    timing.record_since("python.imports", timing.BOOT)
    if spec.get("governorStatus"):
        out = governor_status(spec["account"], spec.get("writesPerDay"))
    elif os.environ.get("LOG_TWITTER_HOST") == "inline":
        out = asyncio.run(run(spec))
    else:
        from twitterApi import host
        out = host.call(spec)
    print(json.dumps(timing.attach(out, boot=True), default=str))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
