from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

from youtubeApi import studio, transport

UPLOAD = "https://upload.youtube.com/upload/studio"
CHUNK = 8 * 1024 * 1024
FORM = "application/x-www-form-urlencoded;charset=utf-8"


class UploadRefused(Exception):
    def __init__(self, code: str, detail: str) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail


def frontend_upload_id() -> str:
    return f"innertube_studio:{str(uuid.uuid4()).upper()}:0"


def start_headers(name: str, size: int) -> dict[str, str]:
    return {
        **transport.headers(transport.STUDIO + "/", site="same-site"),
        "content-type": FORM,
        "x-goog-upload-command": "start",
        "x-goog-upload-file-name": name,
        "x-goog-upload-header-content-length": str(size),
        "x-goog-upload-protocol": "resumable",
    }


def chunk_headers(offset: int, last: bool) -> dict[str, str]:
    return {
        **transport.headers(transport.STUDIO + "/", site="same-site"),
        "content-type": FORM,
        "x-goog-upload-command": "upload, finalize" if last else "upload",
        "x-goog-upload-offset": str(offset),
    }


def started(res: Any) -> tuple[str, str]:
    url = res.headers.get("x-goog-upload-url") or ""
    resource = res.headers.get("x-goog-upload-header-scotty-resource-id") or ""
    if res.status_code != 200 or res.headers.get("x-goog-upload-status") != "active" or not url or not resource:
        raise UploadRefused("uploadStartRefused", f"upload.youtube.com answered HTTP {res.status_code} (upload status {res.headers.get('x-goog-upload-status') or 'none'}) to starting the upload")
    return url, resource


async def send_bytes(session: Any, url: str, video: bytes) -> None:
    offset = 0
    while True:
        part = video[offset:offset + CHUNK]
        last = offset + len(part) >= len(video)
        res = await session.post(url, headers=chunk_headers(offset, last), data=part)
        status = res.headers.get("x-goog-upload-status") or ""
        if res.status_code != 200 or (last and status != "final") or (not last and status != "active"):
            raise UploadRefused("videoUploadRefused", f"upload.youtube.com answered HTTP {res.status_code} (upload status {status or 'none'}) at byte {offset} of {len(video)}")
        if last:
            return
        offset += len(part)


def create_body(channel_id: str, resource: str, upload_id: str, title: str, short: bool) -> dict[str, Any]:
    return {
        "channelId": channel_id,
        "resourceId": {"scottyResourceId": {"id": resource}},
        "frontendUploadId": upload_id,
        "initialMetadata": {"title": {"newTitle": title}, "privacy": {"newPrivacy": "PRIVATE"}, "draftState": {"isDraft": True}},
        "contentLevelProtection": {"enableRequiresContentLevelProtection": False},
        "presumedShort": short,
    }


async def upload_video(session: Any, cookies: dict[str, str], config: dict[str, str], path: Path, title: str, short: bool) -> str:
    video = path.read_bytes()
    upload_id = frontend_upload_id()
    res = await session.post(UPLOAD, params={"authuser": str(config.get("SESSION_INDEX") or "0")}, headers=start_headers(path.name, len(video)), data=json.dumps({"frontendUploadId": upload_id}, separators=(",", ":")))
    url, resource = started(res)
    await send_bytes(session, url, video)
    channel_id = config["CHANNEL_ID"]
    created, data = await studio.call(session, cookies, config, "upload/createvideo", create_body(channel_id, resource, upload_id, title, short), f"{transport.STUDIO}/channel/{channel_id}/videos/upload?d=ud")
    video_id = str((data or {}).get("videoId") or "")
    if created.status_code != 200 or not video_id:
        raise UploadRefused("createVideoRefused", studio.refused("upload/createvideo", created, data).detail + " (no videoId: the bytes were sent, no video was made)")
    return video_id
