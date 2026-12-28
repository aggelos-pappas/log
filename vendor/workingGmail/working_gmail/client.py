from __future__ import annotations

import html
import json
import mimetypes
import random
import re
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode, urljoin, urlparse

from . import shapes

ORIGIN = "https://mail.google.com"
PAGE = f"{ORIGIN}/mail/u/0/"
SYNC = f"{ORIGIN}/sync/u/0/i"
UPLOAD = f"{ORIGIN}/_/upload?authuser=0&dcp=asu-n"
ACCOUNTS = "https://accounts.google.com"
FILES_LIMIT = 25 * 1024 * 1024
HOPS = 12
CHANGES = ("read", "unread", "archive", "inbox", "trash", "star", "unstar", "notSpam")
BUTTONS = ("submit", "button", "image", "reset")
FORM = re.compile(r"<form\b([^>]*)>(.*?)</form>", re.I | re.S)
INPUT = re.compile(r"<input\b([^>]*)>", re.I)
ATTRIBUTE = re.compile(r"""([^\s"'>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))""")


class SignedOut(Exception):
    pass


class GmailRefused(Exception):
    def __init__(self, code: str, detail: str) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail


def attributes(tag: str) -> dict[str, str]:
    return {m[1].lower(): html.unescape(m[2] or m[3] or m[4] or "") for m in ATTRIBUTE.finditer(tag)}


def hand_back(page: str) -> tuple[str, dict[str, str]] | None:
    forms = FORM.findall(page)
    if len(forms) != 1:
        return None
    form = attributes(forms[0][0])
    action = urlparse(form.get("action", ""))
    if form.get("method", "").lower() != "post" or action.scheme != "https":
        return None
    if action.hostname != "mail.google.com" or action.path != "/accounts/SetOSID":
        return None
    inputs = map(attributes, INPUT.findall(forms[0][1]))
    fields = {a["name"]: a.get("value", "") for a in inputs if a.get("name") and a.get("type", "text").lower() not in BUTTONS}
    return (form["action"], fields) if "osidt" in fields else None


def on_google(url: str) -> bool:
    host = urlparse(url).hostname or ""
    return url.startswith("https://") and (host == "google.com" or host.endswith(".google.com"))


class GmailClient:
    def __init__(self, http: Any, user_agent: str, zone: str, headers: dict[str, str] | None = None) -> None:
        self.http = http
        self.user_agent = user_agent
        self.zone = zone
        self.headers = headers or {}
        self.config: dict[str, Any] = {}
        self.btai: list[Any] = []
        self.calls = 0
        self.ops = 1
        self.version = 0
        self.last_write = 0
        self.client = f"s:{random.getrandbits(64):016x}"

    @property
    def me(self) -> dict[str, str]:
        return {"email": self.config["email"], "name": self.config["name"]}

    def page_headers(self, site: str) -> dict[str, str]:
        return {
            **self.headers,
            "user-agent": self.user_agent,
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "accept-language": "en-US,en;q=0.9",
            "sec-fetch-dest": "document",
            "sec-fetch-mode": "navigate",
            "sec-fetch-site": site,
            "upgrade-insecure-requests": "1",
        }

    def fetch_headers(self) -> dict[str, str]:
        return {
            **self.headers,
            "user-agent": self.user_agent,
            "accept": "*/*",
            "accept-language": "en-US,en;q=0.9",
            "origin": ORIGIN,
            "referer": PAGE,
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
        }

    async def land(self, url: str) -> tuple[str, str]:
        posted = False
        answer = await self.http.get(url, headers=self.page_headers("none"), allow_redirects=False, timeout=20)
        for _ in range(HOPS):
            where = answer.headers.get("location")
            if answer.status_code in (301, 302, 303) and where:
                url = urljoin(url, where)
                if not on_google(url):
                    raise GmailRefused("gmailNotOpened", f"Gmail sent the page load to {urlparse(url).hostname}")
                answer = await self.http.get(url, headers=self.page_headers("same-site"), allow_redirects=False, timeout=20)
                continue
            page = answer.text
            form = hand_back(page) if urlparse(url).hostname == "accounts.google.com" and not posted else None
            if form is None:
                return url, page
            url, posted = form[0], True
            headers = {**self.page_headers("same-site"), "origin": ACCOUNTS, "referer": f"{ACCOUNTS}/"}
            answer = await self.http.post(url, data=form[1], headers=headers, allow_redirects=False, timeout=20)
        raise GmailRefused("gmailNotOpened", "Gmail's sign-in redirects did not end")

    async def open(self) -> dict[str, str]:
        url, page = await self.land(PAGE)
        host = urlparse(url).hostname
        if host != "mail.google.com":
            raise SignedOut(f"Gmail sent the saved login to {host}")
        try:
            self.config = shapes.page_config(page)
        except ValueError as e:
            raise GmailRefused("gmailChanged", str(e)) from e
        offset = (time.localtime().tm_gmtoff or 0) * 1000
        self.btai = shapes.btai(self.config, self.user_agent, offset, self.zone)
        return self.me

    async def call(self, kind: str, body: Any) -> Any:
        stamp = list(self.btai)
        stamp[18] = shapes.now_ms()
        query = urlencode({"hl": "en", "c": self.calls, "rt": "r", "pt": "ji"})
        self.calls += 1
        headers = {
            **self.fetch_headers(),
            "content-type": "application/json",
            "x-framework-xsrf-token": self.config["xsrf"],
            "x-gmail-btai": json.dumps(stamp, separators=(",", ":")),
            "x-google-btd": "1",
        }
        sent = json.dumps(body, separators=(",", ":"), ensure_ascii=False).encode()
        answer = await self.http.post(f"{SYNC}/{kind}?{query}", data=sent, headers=headers, allow_redirects=False, timeout=30 if kind == "s" else 20)
        if answer.status_code in (400, 401):
            raise SignedOut(f"Gmail refused the session (HTTP {answer.status_code})")
        if answer.status_code == 429:
            raise GmailRefused("gmailThrottled", "Gmail answered HTTP 429")
        if answer.status_code != 200:
            raise GmailRefused("gmailRefused", f"Gmail answered HTTP {answer.status_code}")
        out = shapes.parse_answer(answer.text)
        status = shapes.error_status(out)
        if status in (400, 401):
            raise SignedOut(f"Gmail refused the session (error {status})")
        if status is not None:
            raise GmailRefused("gmailRefused", f"Gmail answered error {status}")
        return out

    async def threads(self, query: str, size: int = 50, page: int = 0) -> dict[str, Any]:
        answer = await self.call("bv", shapes.list_request(query, size, page))
        self.version = max(self.version, int(shapes.at(answer, 4) or 0))
        return shapes.thread_page(answer)

    async def thread(self, thread: str) -> dict[str, Any]:
        return shapes.thread_detail(await self.call("fd", [[[thread, 1]], 2]), thread)

    async def several(self, threads: list[str]) -> dict[str, dict[str, Any]]:
        answer = await self.call("fd", [[[thread, 1] for thread in threads], 2])
        found: dict[str, dict[str, Any]] = {}
        for thread in threads:
            try:
                found[thread] = shapes.thread_detail(answer, thread)
            except (LookupError, ValueError):
                continue
        return found

    async def write(self, thread: str, op: list[Any], sends: bool = False) -> None:
        now = shapes.now_ms()
        earlier, self.last_write = self.last_write or now, now
        index, self.ops = self.ops, self.ops + 1
        body = [None, [[[index, [thread, op]]]], [1, self.version, None, None, [None, 0], None, 1], [earlier, 1, now, int(sends), 90], 2]
        results = shapes.items(await self.call("s", body), 0, 0)
        if not results:
            raise GmailRefused("gmailNotConfirmed", "Gmail did not confirm the change; check the mailbox before trying again")
        for result in results:
            self.version = max(self.version, int(shapes.at(result, 3) or 0))
            if shapes.at(result, 1) != 0:
                raise GmailRefused("gmailNotTaken", "Gmail did not take the change")

    async def change(self, thread: str, what: str) -> int:
        ids = [m["id"] for m in (await self.thread(thread))["messages"]]
        if not ids:
            raise GmailRefused("gmailThreadMissing", "Gmail has no emails in that thread")
        ops = {
            "read": (["^o"], ["^u", "^us"], ids),
            "unread": (["^u"], [], ids[-1:]),
            "archive": (["^a"], ["^i"], ids),
            "inbox": (["^i"], ["^a"], ids),
            "trash": (["^k"], ["^i"], ids),
            "star": (["^t"], [], ids[-1:]),
            "unstar": ([], ["^t"], ids),
            "notSpam": (["^i"], ["^s"], ids),
        }
        await self.write(thread, shapes.label_op(*ops[what]))
        return len(ids)

    async def upload(self, message_id: str, to: list[dict[str, str]], path: Path) -> list[Any]:
        data = path.read_bytes()
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        shared = {"x-goog-upload-file-name": path.name.encode().decode("latin-1"), "x-goog-metadata-proto-format": "b"}
        start = {
            **self.fetch_headers(),
            **shared,
            "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
            "x-goog-upload-protocol": "resumable",
            "x-goog-upload-command": "start",
            "x-goog-upload-header-content-length": str(len(data)),
            "x-goog-upload-header-content-type": mime,
        }
        started = await self.http.post(UPLOAD, data=shapes.upload_metadata(message_id, self.config["email"], to), headers=start, allow_redirects=False, timeout=30)
        target = started.headers.get("x-goog-upload-url") or ""
        if started.status_code != 200 or not on_google(target):
            raise GmailRefused("gmailUploadRefused", f"Gmail answered HTTP {started.status_code} to the upload of {path.name}")
        finish = {**self.fetch_headers(), **shared, "content-type": mime, "x-goog-upload-command": "upload, finalize", "x-goog-upload-offset": "0"}
        sent = await self.http.post(target, data=data, headers=finish, allow_redirects=False, timeout=300)
        token = sent.text.strip()
        if sent.status_code != 200 or not token or token.startswith("<"):
            raise GmailRefused("gmailUploadRefused", f"Gmail did not take {path.name}")
        return shapes.uploaded_file(mime, path.name, len(data), token)

    async def attach(self, message_id: str, to: list[dict[str, str]], files: list[Path]) -> list[Any]:
        missing = next((f for f in files if not f.is_file()), None)
        if missing:
            raise GmailRefused("fileMissing", f"no such file {missing}")
        if sum(f.stat().st_size for f in files) > FILES_LIMIT:
            raise GmailRefused("filesTooBig", "the files are over Gmail's 25 MB together")
        return [await self.upload(message_id, to, f) for f in files]

    async def compose(self, *, to: list[dict[str, str]], cc: list[dict[str, str]], bcc: list[dict[str, str]], subject: str, text: str, files: list[Path], send: bool) -> dict[str, Any]:
        shapes.check_recipients(to, cc, bcc)
        thread, message_id = shapes.new_id("thread"), shapes.new_id("msg")
        held = await self.attach(message_id, [*to, *cc, *bcc], files)
        message = shapes.sent_message(
            message_id=message_id,
            client=self.client,
            me=self.me,
            to=to,
            cc=cc,
            bcc=bcc,
            subject=subject.strip(),
            written=shapes.body_html(text),
            now=shapes.now_ms(),
            files=held,
        )
        return await self.deliver(message, thread, None, send, to, cc)

    async def reply(self, *, thread: str, text: str, files: list[Path], everyone: bool, send: bool) -> dict[str, Any]:
        detail = await self.thread(thread)
        answered = next((m for m in reversed(detail["messages"]) if not m["draft"]), None)
        if answered is None:
            raise GmailRefused("gmailThreadMissing", "there is no email to answer in that thread")
        to, cc = shapes.reply_recipients(answered, self.config["email"], everyone)
        shapes.check_recipients(to, cc)
        message_id = shapes.new_id("msg")
        held = await self.attach(message_id, [*to, *cc], files)
        message = shapes.sent_message(
            message_id=message_id,
            client=self.client,
            me=self.me,
            to=to,
            cc=cc,
            bcc=[],
            subject=shapes.reply_subject(detail["subject"]),
            written=shapes.body_html(text),
            now=shapes.now_ms(),
            quoted=shapes.quoted_html(answered),
            in_reply_to=answered["header"],
            files=held,
        )
        return await self.deliver(message, thread, answered["id"], send, to, cc)

    async def deliver(self, message: list[Any], thread: str, answered: str | None, send: bool, to: list[dict[str, str]], cc: list[dict[str, str]]) -> dict[str, Any]:
        await self.write(thread, shapes.draft_op(message, thread, answered))
        if send:
            try:
                await self.write(thread, shapes.send_op(message, answered, shapes.now_ms()), sends=True)
            except GmailRefused as e:
                raise GmailRefused(e.code, f"{e.detail}. The email is saved as a draft in {thread}") from e
        return {"thread": thread, "messageId": message[0], "subject": message[7], "to": to, "cc": cc, "sent": send}

    async def download(self, url: str) -> bytes:
        for _ in range(HOPS):
            if not on_google(url) and not (urlparse(url).hostname or "").endswith(".googleusercontent.com"):
                raise GmailRefused("gmailRefused", "that file is not kept in Gmail")
            answer = await self.http.get(url, headers=self.page_headers("same-origin"), allow_redirects=False, timeout=120)
            where = answer.headers.get("location")
            if answer.status_code in (301, 302, 303, 307) and where:
                url = urljoin(url, where)
                continue
            if answer.status_code != 200:
                raise GmailRefused("gmailRefused", f"Gmail answered HTTP {answer.status_code} to the file")
            return answer.content
        raise GmailRefused("gmailRefused", "the file's redirects did not end")
