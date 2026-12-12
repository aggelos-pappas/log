from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from platformKit import engine as kit
from platformKit import media

from youtubeApi import metadata, studio, transport, upload

PLATFORM = "youtube"
LIBRARY = None
WRITES: tuple[str, ...] = ("post",)


def message_of(message_id: str, at: str | None, sender: str | None, from_me: bool, text: str | None, attachments: list[dict[str, Any]]) -> dict[str, Any]:
    return {"id": message_id, "at": at, "from": sender, "fromMe": from_me, "text": media.text_with_audio(text, attachments), "attachments": [{k: v for k, v in a.items() if k != "url"} for a in attachments]}


async def ping(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    async with transport.new_session(cookies) as session:
        try:
            config = await studio.load_config(session)
            channel = await studio.channel(session, cookies, config)
        except studio.StudioRefused as e:
            return e.answer()
        return {"ok": True, "loginState": "loggedIn", "screenName": channel.get("title") or config["CHANNEL_ID"], "channelId": config["CHANNEL_ID"], "channelTitle": channel.get("title"), "refreshedCookies": transport.refreshed(session, cookies)}


async def post(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    path = Path(str(spec.get("video") or ""))
    if not path.is_file():
        return {"ok": False, "code": "videoMissing", "detail": f"no such video file {path}"}
    title = str(spec.get("title") or "").strip()
    visibility = str(spec.get("visibility") or "private")
    if not title:
        return {"ok": False, "code": "titleMissing", "detail": "a YouTube video needs a title"}
    if visibility not in metadata.PRIVACY:
        return {"ok": False, "code": "visibilityInvalid", "detail": f"visibility is private, unlisted or public, not {visibility}"}
    wanted_channel = str(spec.get("channel") or "").strip()
    async with transport.new_session(cookies) as session:
        try:
            config = await studio.load_config(session)
        except studio.StudioRefused as e:
            return e.answer()
        if wanted_channel and wanted_channel != config["CHANNEL_ID"]:
            return {"ok": False, "code": "channelMismatch", "detail": f"these cookies open Studio on channel {config['CHANNEL_ID']}, not {wanted_channel}; nothing was sent"}
        try:
            video_id = await upload.upload_video(session, cookies, config, path, title, bool(spec.get("short")))
        except upload.UploadRefused as e:
            return {"ok": False, "code": e.code, "detail": e.detail}
        except studio.StudioRefused as e:
            return e.answer()
        steps = metadata.changes(title, str(spec.get("description") or ""), bool(spec.get("alteredContent")), visibility)
        try:
            done = await metadata.apply(session, cookies, config, video_id, steps)
        except studio.StudioRefused as e:
            return {**e.answer(), "videoId": video_id, "detail": e.detail + f" (video {video_id} was uploaded and stays a private draft)"}
        return {"ok": True, "videoId": video_id, "channelId": config["CHANNEL_ID"], "url": f"https://www.youtube.com/watch?v={video_id}", "studioUrl": f"{transport.STUDIO}/video/{video_id}/edit", "visibility": visibility, "set": done, "refreshedCookies": transport.refreshed(session, cookies)}


ACTIONS = {"ping": ping, "post": post}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
