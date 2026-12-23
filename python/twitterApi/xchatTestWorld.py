from __future__ import annotations

import base64
import struct
import sys
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
for part in (str(ROOT), str(ROOT.parent / "vendor" / "twikit")):
    if part not in sys.path:
        sys.path.insert(0, part)

ME = "100"
FIRST_SEQUENCE = 2135000000000000000


def text_field(field: int, value: str) -> bytes:
    data = value.encode("utf-8")
    return b"\x0b" + struct.pack(">h", field) + struct.pack(">i", len(data)) + data


def envelope(sequence: int, message_id: str, sender: str, conversation: str, time_ms: int, kind: int, body: bytes, signature: bytes) -> str:
    raw = text_field(1, str(sequence)) + text_field(2, message_id) + text_field(3, sender) + text_field(4, conversation) + text_field(6, str(time_ms))
    raw += b"\x0c\x00\x07\x0c" + struct.pack(">h", kind) + body + b"\x00\x0c\x00\x09" + signature + b"\x00"
    return base64.b64encode(raw).decode("ascii")


class Unlocked:
    def __init__(self, world: World, chat: Any) -> None:
        self.world, self.chat = world, chat

    def unlock(self, pin: str) -> None:
        self.world.unlocks += 1
        if self.world.locked:
            raise RuntimeError("curl: (28) Operation timed out")
        if pin != self.world.pin:
            raise RuntimeError("invalid PIN")
        self.chat.import_keys(self.world.blobs[ME], version="1")

    def __getattr__(self, name: str) -> Any:
        return getattr(self.chat, name)


class World:
    def __init__(self, monkeypatch: Any, others: tuple[str, ...] = ("7", "8", "9")) -> None:
        import chat_xdk

        real = chat_xdk.Chat
        self.pin, self.locked, self.unlocks = "2580", False, 0
        self.people: dict[str, Any] = {}
        self.keys: dict[str, dict[str, str]] = {}
        self.blobs: dict[str, bytes] = {}
        for user in (ME, *others):
            chat = real()
            made = chat.generate_keypairs().public_key
            self.blobs[user] = bytes(chat.export_keys())
            chat.import_keys(self.blobs[user], version="1")
            chat.set_identity(user, "1")
            self.people[user] = chat
            self.keys[user] = {"public_key": made.public_key, "signing_public_key": made.signing_public_key, "identity_public_key_signature": made.identity_public_key_signature}
        self.changes: dict[str, list[tuple[int, str, str]]] = {}
        self.messages: dict[str, list[tuple[int, str]]] = {}
        self.current: dict[str, tuple[str, bytes]] = {}
        self.withheld: set[str] = set()
        self.asked: list[str] = []
        self.sequence = FIRST_SEQUENCE
        monkeypatch.setattr(chat_xdk, "Chat", lambda config=None: Unlocked(self, real()))

    def following(self) -> int:
        self.sequence += 1000
        return self.sequence

    def rotate(self, conversation: str, by: str | None = None) -> str:
        members = [ME, *(p for p in conversation.split(":") if p != ME)]
        sender = by or members[1]
        time.sleep(0.003)
        made = self.people[sender].prepare_conversation_key_change([{"user_id": u, "public_key": self.keys[u]["public_key"], "key_version": "1"} for u in members], conversation_id=conversation)
        version = str(made["conversation_key_version"])
        entries = b"".join(text_field(1, k["user_id"]) + text_field(2, k["encrypted_key"]) + text_field(3, k["public_key_version"]) + b"\x00" for k in made["participant_keys"])
        body = text_field(1, version) + b"\x0f\x00\x02\x0c" + struct.pack(">i", len(made["participant_keys"])) + entries + b"\x00"
        signed = made["action_signatures"][0]
        signature = text_field(1, signed["signature"]) + text_field(2, signed["public_key_version"]) + text_field(3, str(signed["signature_version"])) + b"\x00"
        event = envelope(self.following(), signed["message_id"], sender, conversation, int(time.time() * 1000), 3, body, signature)
        self.changes.setdefault(conversation, []).append((self.sequence, version, event))
        self.current[conversation] = (version, bytes(made["conversation_key"]))
        return version

    def say(self, conversation: str, text: str, by: str | None = None, damaged: bool = False) -> tuple[str, str]:
        sender = by or next(p for p in conversation.split(":") if p != ME)
        version, key = self.current[conversation]
        sent = self.people[sender].encrypt_message(conversation, text, conversation_key=bytes(32) if damaged else key, conversation_key_version=version)
        event = envelope(self.following(), sent.message_id, sender, conversation, int(time.time() * 1000), 1, base64.b64decode(sent.encrypted_content), base64.b64decode(sent.encoded_event_signature))
        self.messages.setdefault(conversation, []).append((self.sequence, event))
        return str(self.sequence), event

    def item(self, conversation: str) -> dict[str, Any]:
        shared = [c for c in self.changes.get(conversation, []) if c[1] not in self.withheld]
        return {
            "conversation_detail": {"conversation_id": conversation, "participants_results": [{"rest_id": p, "result": {"core": {"screen_name": f"user{p}"}}} for p in conversation.split(":")]},
            "latest_conversation_key_change_events": [e for _, _, e in shared[-1:]],
            "latest_message_events": [e for _, e in self.messages.get(conversation, [])[-1:]],
        }

    async def get_xchat_public_keys(self, ids: list[str], tokens: bool = False) -> tuple[dict[str, Any], None]:
        self.asked.append("publicKeys")
        entry = lambda u: {"public_key_with_metadata": {"version": "1", "public_key": self.keys[u]}, "token_map": {"key_store_token_map_json": "{}", "token_map": [], "max_guess_count": 20}}
        return {"data": {"user_results_by_rest_ids": [{"rest_id": u, "result": {"get_public_keys": {"public_keys_with_token_map": [entry(u)]}}} for u in ids if u in self.keys]}}, None

    async def get_initial_xchat_page(self) -> tuple[dict[str, Any], None]:
        self.asked.append("inbox")
        return {"data": {"get_initial_chat_page": {"items": [self.item(c) for c in self.changes]}}}, None

    async def get_xchat_conversation_data(self, ids: list[str]) -> tuple[dict[str, Any], None]:
        self.asked.append("conversationData")
        return {"data": {"get_inbox_page_conversation_data": {"items": [self.item(c) for c in ids if c in self.changes]}}}, None

    async def get_xchat_conversation_page(self, conversation: str, sequence: str, version: str) -> tuple[dict[str, Any], None]:
        self.asked.append("conversationPage")
        events = [e for s, e in self.messages.get(conversation, []) if s < int(sequence)]
        changes = [e for s, v, e in self.changes.get(conversation, []) if s < int(sequence) and v not in self.withheld]
        return {"data": {"get_conversation_page": {"encoded_message_events": events[-20:], "missing_conversation_key_change_events": changes, "has_more": False}}}, None

    async def get_xchat_message_events_page(self, cursor: str) -> tuple[dict[str, Any], None]:
        self.asked.append("updates")
        events = [e for rows in self.messages.values() for s, e in sorted(rows) if s > int(cursor)]
        return {"data": {"get_message_events_page": {"encoded_message_events": events, "cursor": {"__typename": "XChatGetMessageEventsPageEndCursor", "pull_finished": True}}}}, None

    async def get_xchat_message_requests_page(self, cursor: Any, box: str) -> tuple[dict[str, Any], None]:
        return {"data": {"get_message_requests_page": {"message_request_items": [], "cursor": {}}}}, None

    def client(self) -> Any:
        from twikit import Client

        client = Client.__new__(Client)
        client.gql = self

        async def user_id() -> str:
            return ME

        async def get(url: str, params: Any = None, headers: Any = None) -> tuple[dict[str, Any], None]:
            return {"inbox_initial_state": {"conversations": {}, "users": {}, "entries": [], "inbox_timelines": {}}}, None

        client.user_id, client.get = user_id, get
        type(client)._base_headers = property(lambda self: {})
        return client
