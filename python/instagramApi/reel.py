from __future__ import annotations

import re
import subprocess
from pathlib import Path
from typing import Any

CAPTION_MAX = 2200
HASHTAGS_MAX = 30
TAGS_MAX = 20
VIDEO_TYPES = (".mp4", ".mov")
COVER_TYPES = (".jpg", ".jpeg")
HASHTAG = re.compile(r"(?<![\w&#])#\w+")
MENTION = re.compile(r"(?<![\w.@])@[A-Za-z0-9_.]+")
HANDLE = re.compile(r"^[A-Za-z0-9_.]{1,30}$")
AI_LABEL_UNSUPPORTED = "the vendored instagrapi has no per-post AI label: clip_upload and clip_configure send no AI-info field, and log has no recording of the one Instagram's app sends, so nothing was posted rather than posting it unlabelled"


def hashtags_of(caption: str) -> list[str]:
    return HASHTAG.findall(caption)


def mentions_of(caption: str) -> list[str]:
    return MENTION.findall(caption)


def handle_of(tag: str) -> str:
    return tag.strip().lstrip("@")


def refusal_of(video: Path, caption: str, cover: Path | None, tags: list[str], ai_label: bool) -> dict[str, Any] | None:
    if ai_label:
        return {"ok": False, "code": "aiLabelUnsupported", "detail": AI_LABEL_UNSUPPORTED}
    if not video.is_file():
        return {"ok": False, "code": "videoMissing", "detail": f"no such video file {video}"}
    if video.suffix.lower() not in VIDEO_TYPES:
        return {"ok": False, "code": "videoTypeUnsupported", "detail": f"{video} is not an MP4 or MOV"}
    if len(caption) > CAPTION_MAX:
        return {"ok": False, "code": "captionTooLong", "detail": f"the caption is {len(caption)} characters; Instagram takes at most {CAPTION_MAX}"}
    if len(hashtags_of(caption)) > HASHTAGS_MAX:
        return {"ok": False, "code": "hashtagsTooMany", "detail": f"the caption has {len(hashtags_of(caption))} hashtags; Instagram takes at most {HASHTAGS_MAX}"}
    if len(mentions_of(caption)) > TAGS_MAX or len(tags) > TAGS_MAX:
        return {"ok": False, "code": "tagsTooMany", "detail": f"{len(tags)} people tagged and {len(mentions_of(caption))} @mentions in the caption; Instagram takes at most {TAGS_MAX} of each"}
    bad = [t for t in tags if not HANDLE.match(handle_of(t))]
    if bad:
        return {"ok": False, "code": "tagInvalid", "detail": f"not Instagram handles: {', '.join(bad)}"}
    if cover is not None and not cover.is_file():
        return {"ok": False, "code": "coverMissing", "detail": f"no such cover image {cover}"}
    if cover is not None and cover.suffix.lower() not in COVER_TYPES:
        return {"ok": False, "code": "coverTypeUnsupported", "detail": f"{cover} is not a JPEG"}
    return None


def reel_url(code: str) -> str:
    return f"https://www.instagram.com/reel/{code}/"


def usertags_of(client: Any, handles: list[str]) -> list[Any]:
    from instagrapi.types import Usertag, UserShort

    tags = []
    for handle in dict.fromkeys(handle_of(h) for h in handles):
        tags.append(Usertag(user=UserShort(pk=str(client.user_id_from_username(handle)), username=handle), x=0.5, y=0.5))
    return tags


def ffmpeg_path() -> str:
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def cover_from(video: Path, folder: Path, ffmpeg: str | None = None) -> Path:
    out = folder / f"{video.stem}.cover.jpg"
    exe = ffmpeg or ffmpeg_path()
    for at in ("1", "0"):
        subprocess.run([exe, "-y", "-loglevel", "error", "-ss", at, "-i", str(video), "-frames:v", "1", "-q:v", "2", str(out)], capture_output=True, timeout=120, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if out.is_file() and out.stat().st_size > 0:
            return out
    raise RuntimeError(f"ffmpeg made no cover frame from {video}")


def upload(client: Any, video: Path, caption: str, cover: Path, handles: list[str]) -> dict[str, Any]:
    media = client.clip_upload(video, caption, thumbnail=cover, usertags=usertags_of(client, handles))
    code = str(getattr(media, "code", "") or "")
    return {"mediaId": str(getattr(media, "id", "") or getattr(media, "pk", "")), "mediaCode": code, "url": reel_url(code) if code else None}
