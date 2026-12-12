from __future__ import annotations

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
SOURCE_RATE = 48000
KEPT_HEARD = 40
WATCH_GONE_SECONDS = 20.0
ASK_ANSWER_SECONDS = 50.0
SETTLED = ("listening", "refused", "left")
SHOWN = ("state", "at", "detail", "kind", "server", "room", "serverId", "channelId", "since", "people", "heardCount", "heard", "calls", "wire")


def stamp(at: float | None = None) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(at if at is not None else time.time()))


def saved_speech(frames: list[Any], path: Path, source_rate: int = SOURCE_RATE) -> float:
    sound = np.concatenate(frames, axis=0)
    mono = sound.mean(axis=1) if sound.ndim == 2 else sound
    step = max(1, source_rate // SAVED_RATE)
    mono = mono[: len(mono) - len(mono) % step].reshape(-1, step).mean(axis=1)
    samples = (np.clip(mono, -1.0, 1.0) * 32767).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAVED_RATE)
        out.writeframes(samples.tobytes())
    return round(len(samples) / SAVED_RATE, 2)


def clip_path(folder: Path, room: str, speaker: str, started: float) -> Path:
    return folder / "voiceRoom" / room / f"{time.strftime('%Y%m%dT%H%M%S', time.gmtime(started))}_{speaker}.wav"


def heard_row(speaker: str, name: str, seconds: float, path: Path, started: float) -> dict[str, Any]:
    return {"at": stamp(started), "fromId": speaker, "from": name, "seconds": seconds, "file": str(path)}


class SpeechCutter:
    def __init__(self) -> None:
        self.held: dict[Any, dict[str, Any]] = {}

    def feed(self, speaker: Any, frames: list[Any], now: float) -> int:
        if not frames:
            return 0
        part = self.held.setdefault(speaker, {"frames": [], "startedAt": now, "lastAt": now})
        part["frames"].extend(frames)
        part["lastAt"] = now
        return len(frames)

    def finished(self, now: float) -> list[tuple[Any, list[Any], float]]:
        out: list[tuple[Any, list[Any], float]] = []
        for speaker in [s for s, part in self.held.items() if now - part["lastAt"] > GAP_SECONDS or len(part["frames"]) * FRAME_SECONDS >= LONGEST_SECONDS]:
            part = self.held.pop(speaker)
            if len(part["frames"]) * FRAME_SECONDS >= SHORTEST_SECONDS:
                out.append((speaker, part["frames"], part["startedAt"]))
        return out


def room_state(store: str, path: Path) -> dict[str, Any] | None:
    return engineStore.load(store, path)


def watch_gone(state: dict[str, Any] | None, platform: str) -> dict[str, Any] | None:
    if state and time.time() - float(state.get("beatAt") or 0) <= WATCH_GONE_SECONDS:
        return None
    return {"ok": False, "code": "platformError", "detail": f"the account's live {platform} watch isn't running, and a voice room is joined on that one connection: start the watch (watchersStart) and ask again", "loginState": "unknown"}


def shown_state(state: dict[str, Any]) -> dict[str, Any]:
    return {k: state.get(k) for k in SHOWN}


def status_of(store: str, path: Path, platform: str) -> dict[str, Any]:
    state = room_state(store, path)
    gone = watch_gone(state, platform)
    if gone:
        return gone
    return {"ok": True, "loginState": "loggedIn", "room": shown_state(state or {})}


def asked_of(store: str, path: Path, ask_store: str, ask_file: Path, platform: str, ask: dict[str, Any], sleep: Any = time.sleep) -> dict[str, Any]:
    gone = watch_gone(room_state(store, path), platform)
    if gone:
        return gone
    ask = {**ask, "id": f"{int(time.time() * 1000)}"}
    engineStore.save(ask_store, ask_file, ask)
    started = time.time()
    while time.time() - started < ASK_ANSWER_SECONDS:
        sleep(0.5)
        state = room_state(store, path) or {}
        if state.get("askId") == ask["id"] and state.get("state") in SETTLED:
            wanted = "listening" if ask.get("action") == "join" else "left"
            if state.get("state") == wanted:
                return {"ok": True, "event": "joined" if wanted == "listening" else "left", "loginState": "loggedIn", "room": shown_state(state)}
            return {"ok": False, "code": "platformError", "detail": str(state.get("detail") or f"the room is {state.get('state')}"), "loginState": "loggedIn", "room": shown_state(state)}
    return {"ok": False, "code": "platformError", "detail": f"the watch didn't settle the room within {int(ASK_ANSWER_SECONDS)} s", "loginState": "unknown"}
