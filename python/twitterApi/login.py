from __future__ import annotations
import asyncio
import json
import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT.parent / "vendor"
for p in (str(ROOT), str(VENDOR / "twikit")):
    if p not in sys.path:
        sys.path.insert(0, p)

KEEP = ("auth_token", "ct0", "twid")
CHALLENGE_TEXT = {
    "alternate": "X wants the email or phone number on this account.",
    "code": "X sent a code to your email. Enter it here.",
    "twoFactor": "Enter the code from your authenticator app.",
    "captcha": "X wants a captcha for this sign-in. Paste cookies instead.",
}


def kept(cookies: dict[str, Any]) -> dict[str, str]:
    return {name: str(cookies[name]) for name in KEEP if cookies.get(name)}


async def step(spec: dict[str, Any], client: Any) -> dict[str, Any]:
    from twikit.errors import TwitterException

    try:
        if spec.get("step") == "continue":
            answer = await client.login_continue(spec["state"], str(spec.get("answer") or ""), spec.get("password"))
        else:
            answer = await client.login_begin(str(spec["username"]), str(spec["password"]))
    except TwitterException as error:
        return {"ok": False, "code": "signInRefused", "detail": str(error).splitlines()[0][:300] or "X refused the sign-in"}
    except Exception as error:
        return {"ok": False, "code": "signInRefused", "detail": f"X didn't answer the sign-in: {type(error).__name__}"}
    if answer.get("done"):
        cookies = kept(answer.get("cookies") or {})
        if "auth_token" not in cookies or "ct0" not in cookies:
            return {"ok": False, "code": "signInRefused", "detail": "X finished without a session"}
        return {"ok": True, "done": True, "cookies": cookies}
    challenge = answer.get("challenge") or "code"
    if challenge == "captcha":
        return {"ok": False, "code": "signInRefused", "detail": CHALLENGE_TEXT["captcha"]}
    return {"ok": True, "done": False, "challenge": challenge, "prompt": answer.get("prompt") or CHALLENGE_TEXT.get(challenge, ""), "state": answer.get("state")}


def main() -> int:
    if os.name == "nt":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    from twikit import Client

    out = asyncio.run(step(spec, Client(language="en-US")))
    print(json.dumps(out))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
