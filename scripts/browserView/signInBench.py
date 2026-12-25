import asyncio
import json
import os
import sys
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python"))

from session import inspectSession
from session.inspectSession import Inspector

STYLE = "<style>body{margin:0;font-family:system-ui}input,button,iframe{position:absolute;left:60px;border:1px solid #888;font-size:18px}input{top:100px;width:300px;height:40px}button{top:200px;width:200px;height:50px}iframe{top:100px;width:400px;height:300px}</style>"
FIELD, NEXT, CAPTCHA = (200, 120), (150, 225), (200, 225)
EMAIL = STYLE + "<h1>Enter your email</h1><input id=f autocomplete=username><button onclick=\"if(f.value==='someone@example.com')location.href='/i/flow/login?step=check'\">Next</button><div id=clock></div><script>setInterval(()=>clock.textContent=Date.now(),50)</script>"
CHECK = STYLE + "<h1>Confirm you are a person</h1><iframe src='https://client-api.arkoselabs.com/check'></iframe><script>onmessage=()=>location.href='/i/flow/login?step=password'</script>"
FRAME = STYLE + "<button style='left:50px;top:90px;height:60px' onclick=\"parent.postMessage('ok','*')\">I am a person</button>"
PASSWORD = STYLE + "<h1>Enter your password</h1><input id=f type=password><button onclick=\"if(f.value==='notARealOne')location.href='/i/flow/login?step=code'\">Log in</button>"
CODE = STYLE + "<h1>Enter your code</h1><input id=f autocomplete=one-time-code><button onclick=\"if(f.value==='123456')location.href='/home?signed'\">Next</button>"
HOME = "<h1>Home</h1><p>Welcome back</p>"
PAGES = {"check": CHECK, "password": PASSWORD, "code": CODE}


async def answer(route):
    url = urlparse(route.request.url)
    if url.hostname == "client-api.arkoselabs.com":
        return await route.fulfill(status=200, content_type="text/html", body=FRAME)
    if url.hostname != "x.com":
        return await route.abort()
    if url.path == "/home" and url.query == "signed":
        return await route.fulfill(status=200, headers={"content-type": "text/html", "set-cookie": "auth_token=freshToken; Path=/; Secure\nct0=freshCsrf; Path=/; Secure"}, body=HOME)
    if url.path == "/home":
        return await route.fulfill(status=200, content_type="text/html", body="<script>location.href='/i/flow/login?step=email'</script>")
    return await route.fulfill(status=200, content_type="text/html", body=PAGES.get(url.query.removeprefix("step="), EMAIL))


@asynccontextmanager
async def local_browser(_config, **_options):
    from camoufox.async_api import AsyncCamoufox

    async with AsyncCamoufox(headless=True) as camoufox:
        context = await camoufox.new_context(viewport={"width": 1000, "height": 640})
        await context.route("**/*", answer)
        yield SimpleNamespace(context=context, driver="camoufox")


async def call(run, method, path, body=None):
    descriptor = json.loads((run / "browserViewer.json").read_text(encoding="utf8"))
    reader, writer = await asyncio.open_connection("127.0.0.1", descriptor["port"])
    data = json.dumps({**body, "generation": descriptor["generation"]}).encode() if body is not None else b""
    writer.write(f"{method} {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer {descriptor['token']}\r\nContent-Type: application/json\r\nContent-Length: {len(data)}\r\n\r\n".encode() + data)
    await writer.drain()
    raw = await reader.read()
    writer.close()
    header, _, payload = raw.partition(b"\r\n\r\n")
    return int(header.split(b" ")[1]), json.loads(payload)


async def reach(run, step, seconds=90):
    for _ in range(int(seconds / 0.25)):
        await asyncio.sleep(0.25)
        try:
            _status, state = await call(run, "GET", "/state")
        except (OSError, ValueError, IndexError):
            continue
        if step in str(state.get("url")) and not state.get("busy") and not state.get("settling"):
            return state
    raise RuntimeError(f"never reached {step}")


async def main():
    inspectSession.open_browser = local_browser
    seen = []
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        run = Path(folder)
        state_path = run / "state.json"
        config = {"captureDir": str(run / "capture"), "repliesPath": str(run / "replies.jsonl"), "commandsPath": str(run / "commands.jsonl"), "storageStatePath": str(state_path), "startUrl": "https://x.com/home", "idleMouse": False, "site": {"platform": "twitter", "domain": ".x.com", "hosts": ["x.com", "twitter.com"]}, "ownerSignsIn": os.environ.get("BENCH_OWNER_SIGNS_IN") != "0", "signInMarks": {"cookies": ["auth_token", "ct0"], "storage": None}}
        serving = asyncio.create_task(Inspector(config).serve())

        async def act(step, *events):
            state = await reach(run, step)
            taken = []
            for event in events:
                status, body = await call(run, "POST", "/input", {**event, "revision": state["revision"]})
                taken.append(status if status == 200 else body.get("error"))
            seen.append({"page": step, "state": state["state"], "signIn": state["signIn"], "input": taken})

        click = lambda at: {"type": "click", "x": at[0], "y": at[1]}
        closed = False
        problem = None
        try:
            await act("step=email", click(FIELD), {"type": "text", "text": "someone@example.com"}, click(NEXT))
            await act("step=check", click(CAPTCHA))
            await act("step=password", click(FIELD), {"type": "text", "text": "notARealOne"}, click(NEXT))
            await act("step=code", click(FIELD), {"type": "text", "text": "123456"}, click(NEXT))
            await asyncio.wait_for(serving, 40)
            closed = True
        except Exception as error:
            problem = f"{type(error).__name__}: {error}"
            serving.cancel()
        saved = json.loads(state_path.read_text(encoding="utf8")) if state_path.exists() else {}
        inputs = run / "inputs.jsonl"
        typed = inputs.read_text(encoding="utf8") if inputs.exists() else ""
        print(json.dumps({"steps": seen, "closedItself": closed, "savedCookies": sorted(c["name"] for c in saved.get("cookies", [])), "passwordInInputLog": "notARealOne" in typed, "problem": problem}, indent=2))
        return 0 if closed and problem is None else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
