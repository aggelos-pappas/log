from __future__ import annotations

import glob
import logging
import os
import re
import threading
import time
import wave
from pathlib import Path
from typing import Any

import numpy as np

from logDb import engineStore

GAP_SECONDS = 0.8
LONGEST_SECONDS = 30.0
SHORTEST_SECONDS = 0.4
FRAME_SECONDS = 0.02
SAVED_RATE = 16000
JOIN_ANSWER_SECONDS = 15.0
READY_SECONDS = 20.0
KEPT_HEARD = 40
KEPT_LINES = 20
BEAT_SECONDS = 5.0
ASK_READ_SECONDS = 1.0
WATCH_GONE_SECONDS = 20.0
ASK_ANSWER_SECONDS = 50.0
SETTLED = ("listening", "refused", "left")
ASK_FILE = "voiceRoomAsk.json"
STATE_FILE = "voiceRoom.json"


def account_dir(home: Path, account: str) -> Path:
    return home / "discord" / re.sub(r"[^0-9A-Za-z_-]", "_", account or "account")


def ask_path(home: Path, account: str) -> Path:
    return account_dir(home, account) / ASK_FILE


def state_path(home: Path, account: str) -> Path:
    return account_dir(home, account) / STATE_FILE


def stamp(at: float | None = None) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(at if at is not None else time.time()))


def bundled_opus() -> str | None:
    try:
        import av
    except Exception:
        return None
    found = glob.glob(os.path.join(os.path.dirname(os.path.dirname(av.__file__)), "av.libs", "libopus*.dll"))
    return found[0] if found else None


def with_opus(opus: Any) -> None:
    if getattr(opus, "logOpusReady", False):
        return
    first = opus.load_libopus

    def load(lib_path: str | None = None) -> Any:
        try:
            return first(lib_path)
        except OSError:
            bundled = bundled_opus()
            if not bundled:
                raise
            os.add_dll_directory(os.path.dirname(bundled))
            return first(bundled)

    opus.load_libopus = load
    opus.logOpusReady = True


class CountedSocket:
    def __init__(self, inner: Any) -> None:
        self.inner = inner
        self.packets = 0
        self.bytes = 0
        self.last_at = 0.0

    def recv(self, size: int) -> bytes:
        data = self.inner.recv(size)
        self.packets += 1
        self.bytes += len(data)
        self.last_at = time.time()
        return data

    def __getattr__(self, name: str) -> Any:
        return getattr(self.inner, name)


class KeptLines(logging.Handler):
    def __init__(self) -> None:
        super().__init__(logging.WARNING)
        self.lines: list[str] = []
        self.counts: dict[str, int] = {}

    def emit(self, record: logging.LogRecord) -> None:
        text = record.getMessage()[:200]
        kind = text[:40]
        self.counts[kind] = self.counts.get(kind, 0) + 1
        if self.counts[kind] <= 3:
            self.lines.append(f"{stamp(record.created)} {record.levelname.lower()}: {text}")
            self.lines = self.lines[-KEPT_LINES:]


def saved_speech(frames: list[Any], path: Path) -> float:
    sound = np.concatenate(frames, axis=0)
    mono = sound.mean(axis=1) if sound.ndim == 2 else sound
    step = 48000 // SAVED_RATE
    mono = mono[: len(mono) - len(mono) % step].reshape(-1, step).mean(axis=1)
    samples = (np.clip(mono, -1.0, 1.0) * 32767).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAVED_RATE)
        out.writeframes(samples.tobytes())
    return round(len(samples) / SAVED_RATE, 2)


def listeners() -> tuple[Any, Any]:
    from endcord import opus, voice

    with_opus(opus)

    class ListenHandler(voice.CallHandler):
        def start(self) -> None:
            if self.mode not in ("aead_aes256_gcm_rtpsize", "aead_xchacha20_poly1305_rtpsize"):
                self.gateway.refused = f"Discord chose an encryption this build can't read: {self.mode}"
                self.gateway.disconnect()
                return
            self.run = True
            self.recording = False
            self.rtt_ms = 0.0
            self.udp.settimeout(None)
            self.udp = CountedSocket(self.udp)
            self.frames = 0
            threading.Thread(target=self.receiver_loop, daemon=True).start()
            threading.Thread(target=self.rtcp_sender_report_loop, daemon=True).start()
            threading.Thread(target=self.collect, daemon=True).start()

        def collect(self) -> None:
            held: dict[int, dict[str, Any]] = {}
            while self.run:
                now = time.time()
                with self.audio_queue_out_lock:
                    for ssrc, waiting in self.audio_queue_out.items():
                        if not waiting:
                            continue
                        part = held.setdefault(ssrc, {"frames": [], "startedAt": now, "lastAt": now})
                        part["frames"].extend(waiting)
                        self.frames += len(waiting)
                        waiting.clear()
                        part["lastAt"] = now
                for ssrc in [s for s, part in held.items() if now - part["lastAt"] > GAP_SECONDS or len(part["frames"]) * FRAME_SECONDS >= LONGEST_SECONDS]:
                    part = held.pop(ssrc)
                    if len(part["frames"]) * FRAME_SECONDS >= SHORTEST_SECONDS:
                        self.gateway.on_heard(self.ssrc_to_userid.get(ssrc), part["frames"], part["startedAt"])
                time.sleep(0.1)

    class ListenGateway(voice.Gateway):
        def __init__(self, data: dict[str, Any], my_id: str, user_agent: str, on_heard: Any) -> None:
            self.on_heard = on_heard
            self.refused: str | None = None
            self.kept_lines = KeptLines()
            logging.getLogger(voice.__name__).addHandler(self.kept_lines)
            self.speaking_seen = 0
            super().__init__(data, my_id, -1, 100, user_agent, denoise=False)

        def start_call_handler(self) -> None:
            if not self.call_handler:
                self.call_handler = ListenHandler(self, self.my_id, self.ssrc, self.udp, self.secret_key, self.selected_mode, 0, 100, custom_mic="OFF", denoise=False)
                self.call_handler.start()
            while self.ssrc_cache:
                ssrc, user_id = self.ssrc_cache.pop()
                self.call_handler.add_ssrc_mapping(ssrc, user_id)

        def send_speaking(self, speaking: bool = True) -> None:
            super().send_speaking(False)

        def wire(self) -> dict[str, Any]:
            handler = self.call_handler
            udp = getattr(handler, "udp", None) if handler else None
            try:
                grouped = bool(self.dave_session.has_established_group())
            except Exception:
                grouped = False
            return {
                "voiceState": self.get_state(),
                "encryption": getattr(self, "selected_mode", None),
                "daveVersion": self.dave_protocol_version,
                "daveGroupReady": grouped,
                "packets": getattr(udp, "packets", 0),
                "packetBytes": getattr(udp, "bytes", 0),
                "lastPacketAt": stamp(udp.last_at) if getattr(udp, "last_at", 0) else None,
                "speakersMapped": len(handler.ssrc_to_userid) if handler else 0,
                "speakersWithKey": len(handler.ssrc_to_decryptor) if handler else 0,
                "speakersDecoded": len(handler.ssrc_to_opus_decoder) if handler else 0,
                "framesDecoded": getattr(handler, "frames", 0) if handler else 0,
                "peopleKnown": len(self.known_user_ids),
                "warnings": list(self.kept_lines.lines),
            }

    return ListenGateway, ListenHandler


class Room:
    def __init__(self, socket: Any, home: Path, account: str, user_agent: str, live: Any, name_of: Any, opened: Any = None) -> None:
        self.socket = socket
        self.home = home
        self.account = account
        self.user_agent = user_agent
        self.live = live
        self.name_of = name_of
        self.opened = opened
        self.state: dict[str, Any] = {"state": "idle", "at": stamp()}
        self.answer: dict[str, Any] = {}
        self.asked_at = 0.0
        self.voice: Any = None
        self.people: dict[str, str] = {}
        self.heard: list[dict[str, Any]] = []
        self.count = 0
        self.lock = threading.Lock()
        self.last_ask = ""
        self.asked_read_at = 0.0
        self.dirty = False
        self.beat_at = 0.0
        self.save()

    def save(self) -> None:
        self.beat_at = time.time()
        wire = self.voice.wire() if self.voice and hasattr(self.voice, "wire") else None
        body = {**self.state, "beatAt": self.beat_at, **({"wire": wire} if wire else {}), "people": [{"id": i, "name": n} for i, n in self.people.items()], "heardCount": self.count, "heard": self.heard[-KEPT_HEARD:]}
        engineStore.save("discordVoiceRoom", state_path(self.home, self.account), body)

    def moved(self, state: str, detail: str = "", **more: Any) -> None:
        self.state = {**{k: v for k, v in self.state.items() if k in ("askId", "serverId", "channelId", "server", "room", "since")}, "state": state, "at": stamp(), **({"detail": detail} if detail else {}), **more}
        self.save()
        self.live({"kind": "voiceRoom", "at": self.state["at"], "state": state, "room": self.state.get("room"), "server": self.state.get("server"), "detail": detail})

    def asked(self) -> dict[str, Any] | None:
        if time.time() - self.asked_read_at < ASK_READ_SECONDS:
            return None
        self.asked_read_at = time.time()
        ask = engineStore.load("discordVoiceRoomAsk", ask_path(self.home, self.account))
        if not ask or ask.get("id") == self.last_ask:
            return None
        self.last_ask = str(ask.get("id"))
        return ask

    def on_event(self, event: dict[str, Any]) -> None:
        d = event.get("d") or {}
        if self.state.get("state") != "joining":
            return
        if event.get("op") == "VOICE_STATE_UPDATE" and str(d.get("user_id")) == str(self.socket.get_my_id()) and d.get("channel_id"):
            self.answer["session_id"] = d.get("session_id")
        if event.get("op") == "VOICE_SERVER_UPDATE" and d.get("endpoint"):
            self.answer["token"] = d.get("token")
            self.answer["endpoint"] = d.get("endpoint")

    def join(self, ask: dict[str, Any]) -> None:
        if self.voice:
            self.leave("left to join another room")
        self.answer = {}
        self.people = {}
        self.heard = []
        self.count = 0
        self.asked_at = time.time()
        self.state = {"askId": ask.get("id"), "serverId": str(ask.get("serverId")), "channelId": str(ask.get("channelId")), "server": ask.get("server"), "room": ask.get("room")}
        self.socket.send({"op": 4, "d": {"guild_id": str(ask.get("serverId")), "channel_id": str(ask.get("channelId")), "self_mute": True, "self_deaf": False, "self_video": False, "flags": 2}})
        self.moved("joining", "asked Discord for the room (microphone off)")

    def leave(self, detail: str = "left") -> None:
        self.socket.send({"op": 4, "d": {"guild_id": None, "channel_id": None, "self_mute": True, "self_deaf": False, "self_video": False, "flags": 2}})
        voice, self.voice = self.voice, None
        if voice:
            threading.Thread(target=voice.disconnect, daemon=True).start()
        self.moved("left", detail)

    def kept(self, user_id: Any, frames: list[Any], started: float) -> None:
        who = str(user_id) if user_id else "unknown"
        path = account_dir(self.home, self.account) / "voiceRoom" / str(self.state.get("channelId")) / f"{time.strftime('%Y%m%dT%H%M%S', time.gmtime(started))}_{who}.wav"
        seconds = saved_speech(frames, path)
        with self.lock:
            name = self.named(who)
            row = {"at": stamp(started), "fromId": who, "from": name, "seconds": seconds, "file": str(path)}
            self.heard.append(row)
            self.heard = self.heard[-KEPT_HEARD:]
            self.count += 1
            self.dirty = True
        self.live({"kind": "voiceHeard", "room": self.state.get("room"), "server": self.state.get("server"), **row})

    def named(self, user_id: str) -> str:
        if user_id not in self.people:
            self.people[user_id] = (self.name_of(user_id) if user_id.isdigit() else "") or user_id
        return self.people[user_id]

    def connect(self) -> None:
        make = self.opened or listeners()[0]
        data = {**self.answer, "guild_id": self.state["serverId"], "channel_id": self.state["channelId"]}
        try:
            self.voice = make(data, str(self.socket.get_my_id()), self.user_agent, self.kept)
        except Exception as error:
            self.voice = None
            self.socket.send({"op": 4, "d": {"guild_id": None, "channel_id": None, "self_mute": True, "self_deaf": False, "self_video": False, "flags": 2}})
            self.moved("refused", f"the voice connection didn't open: {str(error)[:200]}")
            return
        self.asked_at = time.time()
        self.moved("connecting", "Discord gave the room's voice server; opening it")

    def tick(self) -> None:
        ask = self.asked()
        if ask and ask.get("id") != self.state.get("askId"):
            if ask.get("action") == "join" and str(ask.get("serverId") or "").isdigit() and str(ask.get("channelId") or "").isdigit():
                self.join(ask)
            elif ask.get("action") == "leave" and self.state.get("state") in ("joining", "connecting", "listening"):
                self.state["askId"] = ask.get("id")
                self.leave("left when asked")
            else:
                self.state["askId"] = ask.get("id")
                self.save()
        state = self.state.get("state")
        if state == "joining":
            if all(self.answer.get(k) for k in ("session_id", "token", "endpoint")):
                self.connect()
            elif time.time() - self.asked_at > JOIN_ANSWER_SECONDS:
                self.socket.send({"op": 4, "d": {"guild_id": None, "channel_id": None, "self_mute": True, "self_deaf": False, "self_video": False, "flags": 2}})
                self.moved("refused", f"Discord sent no voice server for the room within {int(JOIN_ANSWER_SECONDS)} s")
        elif state == "connecting" and self.voice:
            if self.voice.get_state() == 2:
                self.state["since"] = stamp()
                self.moved("listening", "in the room with the microphone off; each stretch of speech is saved")
            elif self.voice.get_state() == 0 or time.time() - self.asked_at > READY_SECONDS:
                said = getattr(self.voice, "refused", None) or "the voice connection closed before it was ready"
                self.leave(said)
                self.moved("refused", said)
        elif state == "listening" and self.voice:
            changed = False
            while True:
                event = self.voice.get_call_events()
                if not event:
                    break
                who = str(event.get("user_id"))
                if event.get("op") == "USER_LEAVE":
                    changed = self.people.pop(who, None) is not None or changed
                elif who not in self.people and who != str(self.socket.get_my_id()):
                    with self.lock:
                        self.named(who)
                    changed = True
            if self.voice.get_state() == 0:
                self.voice = None
                self.moved("left", "the voice connection closed")
            elif changed:
                self.save()
        if self.dirty or time.time() - self.beat_at > BEAT_SECONDS:
            self.dirty = False
            self.save()

    def close(self) -> None:
        if self.voice or self.state.get("state") in ("joining", "connecting"):
            self.leave("left because the watch stopped")


def room_state(home: Path, account: str) -> dict[str, Any] | None:
    return engineStore.load("discordVoiceRoom", state_path(home, account))


def watch_gone(state: dict[str, Any] | None) -> dict[str, Any] | None:
    if state and time.time() - float(state.get("beatAt") or 0) <= WATCH_GONE_SECONDS:
        return None
    return {"ok": False, "code": "platformError", "detail": "the account's live Discord watch isn't running, and a voice room is joined on that one connection: start the watch (watchersStart) and ask again", "loginState": "unknown"}


def shown_state(state: dict[str, Any]) -> dict[str, Any]:
    return {k: state.get(k) for k in ("state", "at", "detail", "server", "room", "serverId", "channelId", "since", "people", "heardCount", "heard", "wire")}


def status_of(home: Path, account: str) -> dict[str, Any]:
    state = room_state(home, account)
    gone = watch_gone(state)
    if gone:
        return gone
    return {"ok": True, "loginState": "loggedIn", "room": shown_state(state or {})}


def asked_of(home: Path, account: str, ask: dict[str, Any], sleep: Any = time.sleep) -> dict[str, Any]:
    gone = watch_gone(room_state(home, account))
    if gone:
        return gone
    ask = {**ask, "id": f"{int(time.time() * 1000)}"}
    engineStore.save("discordVoiceRoomAsk", ask_path(home, account), ask)
    started = time.time()
    while time.time() - started < ASK_ANSWER_SECONDS:
        sleep(0.5)
        state = room_state(home, account) or {}
        if state.get("askId") == ask["id"] and state.get("state") in SETTLED:
            wanted = "listening" if ask.get("action") == "join" else "left"
            if state.get("state") == wanted:
                return {"ok": True, "event": "joined" if wanted == "listening" else "left", "loginState": "loggedIn", "room": shown_state(state)}
            return {"ok": False, "code": "platformError", "detail": str(state.get("detail") or f"the room is {state.get('state')}"), "loginState": "loggedIn", "room": shown_state(state)}
    return {"ok": False, "code": "platformError", "detail": f"the watch didn't settle the room within {int(ASK_ANSWER_SECONDS)} s", "loginState": "unknown"}
