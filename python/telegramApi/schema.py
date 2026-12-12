from __future__ import annotations

import hashlib
import re
from pathlib import Path

VENDOR = Path(__file__).resolve().parents[2] / "vendor"
WEB_A = VENDOR / "telegramWebA" / "api.tl"
CLIENT = VENDOR / "telegramClient" / "TelegramSchema.tl"
WEB_A_LAYER = 234
FUNCTIONS = "---functions---"

READ_VERBS = ("get", "search", "check", "resolve")
READ_REFUSED = frozenset({
    "messages.getBotCallbackAnswer",
    "messages.getMessagesViews",
    "messages.getInlineBotResults",
    "auth.exportAuthorization",
    "auth.exportLoginToken",
    "messages.exportChatInvite",
    "channels.exportMessageLink",
    "payments.getPaymentForm",
    "messages.getWebViewResult",
})
WRITE_REFUSED = frozenset({
    "account.deleteAccount",
    "auth.logOut",
    "auth.resetAuthorizations",
    "account.resetAuthorization",
    "auth.dropTempAuthKeys",
    "account.updatePasswordSettings",
    "account.changePhone",
    "account.sendChangePhoneCode",
    "auth.bindTempAuthKey",
    "auth.importAuthorization",
    "auth.acceptLoginToken",
    "account.resetPassword",
    "account.declinePasswordReset",
    "payments.sendPaymentForm",
    "payments.sendStarsForm",
    "payments.transferStarGift",
    "payments.convertStarGift",
    "channels.deleteChannel",
    "messages.deleteHistory",
    "messages.deleteChat",
})


def sections(path: Path) -> tuple[list[str], list[str]]:
    types: list[str] = []
    functions: list[str] = []
    target = types
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line == FUNCTIONS:
            target = functions
            continue
        if not line or line.startswith("//") or line.startswith("---"):
            continue
        target.append(line)
    return types, functions


def name_of(line: str) -> str:
    return line.split(" ", 1)[0].split("#", 1)[0]


def merged_text() -> str:
    web_types, web_functions = sections(WEB_A)
    client_types, client_functions = sections(CLIENT)
    type_names = {name_of(line) for line in web_types}
    function_names = {name_of(line) for line in web_functions}
    types = web_types + [line for line in client_types if name_of(line) not in type_names]
    functions = web_functions + [line for line in client_functions if name_of(line) not in function_names]
    return "\n".join([f"// LAYER {WEB_A_LAYER}", *types, FUNCTIONS, *functions, ""])


def merged_schema(folder: Path) -> Path:
    text = merged_text()
    digest = hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"telegramWebA{WEB_A_LAYER}-{digest}.tl"
    if not path.exists():
        path.write_text(text, encoding="utf-8")
    return path


def web_a_methods() -> dict[str, dict[str, object]]:
    _, functions = sections(WEB_A)
    out: dict[str, dict[str, object]] = {}
    for line in functions:
        head, result = line.rstrip(";").split(" = ", 1)
        parts = head.split(" ")
        name, cid = parts[0].split("#", 1)
        params = [p.split(":", 1)[0] for p in parts[1:] if ":" in p and not p.startswith("{") and not p.split(":", 1)[1] == "#"]
        out[name] = {"id": cid, "params": params, "result": result}
    return out


def is_read_method(name: str) -> bool:
    if name in READ_REFUSED:
        return False
    verb = name.rsplit(".", 1)[-1]
    return any(re.match(rf"{v}[A-Z]", verb) for v in READ_VERBS)
