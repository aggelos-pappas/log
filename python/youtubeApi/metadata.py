from __future__ import annotations

from typing import Any

from youtubeApi import studio, transport

PRIVACY = {"private": "PRIVATE", "unlisted": "UNLISTED", "public": "PUBLIC"}
READ_MASK = {"videoId": True, "title": True, "privacy": True, "draftStatus": True, "alteredContentSettings": {"all": True}, "mfkSettings": {"all": True}}


def update_body(video_id: str, change: dict[str, Any]) -> dict[str, Any]:
    return {"encryptedVideoId": video_id, "videoReadMask": READ_MASK, "flowType": "MDE_FLOW_TYPE_UPLOAD", **change}


def changes(title: str, description: str, altered: bool, visibility: str) -> list[tuple[str, dict[str, Any]]]:
    steps: list[tuple[str, dict[str, Any]]] = [("title", {"title": {"newTitle": title, "titleOperation": "MDE_TEXT_UPDATE_OPERATION_SET"}})]
    if description:
        steps.append(("description", {"description": {"newDescription": description, "descriptionOperation": "MDE_TEXT_UPDATE_OPERATION_SET"}}))
    steps.append(("madeForKids", {"madeForKids": {"operation": "MDE_MADE_FOR_KIDS_UPDATE_OPERATION_SET", "newMfk": "MDE_MADE_FOR_KIDS_TYPE_NOT_MFK"}}))
    if altered:
        steps.append(("alteredContent", {"alteredContent": {"operation": "MDE_ALTERED_CONTENT_UPDATE_OPERATION_SET", "newCreatorDisclosedHasAlteredContent": "MDE_HAS_ALTERED_CONTENT_YES"}}))
    steps.append(("visibility", {"privacyState": {"newPrivacy": PRIVACY[visibility]}, "draftState": {"operation": "MDE_DRAFT_STATE_UPDATE_OPERATION_REMOVE_DRAFT_STATE"}}))
    return steps


def succeeded(data: dict[str, Any] | None) -> bool:
    return ((data or {}).get("overallResult") or {}).get("resultCode") == "UPDATE_SUCCESS"


async def apply(session: Any, cookies: dict[str, str], config: dict[str, str], video_id: str, steps: list[tuple[str, dict[str, Any]]]) -> list[str]:
    done: list[str] = []
    referer = f"{transport.STUDIO}/video/{video_id}/edit"
    for name, change in steps:
        res, data = await studio.call(session, cookies, config, "video_manager/metadata_update", update_body(video_id, change), referer)
        if res.status_code != 200 or not succeeded(data):
            result = ((data or {}).get("overallResult") or {}).get("resultCode")
            base = studio.refused("video_manager/metadata_update", res, data)
            raise studio.StudioRefused("metadataUpdateRefused", f"{base.detail} setting {name}" + (f" (resultCode {result})" if result else "") + f"; already set: {', '.join(done) or 'nothing'}", base.login_state, base.status)
        done.append(name)
    return done
