import random
import re
import time
from pathlib import Path
import sys
from types import SimpleNamespace

vendor = Path(__file__).resolve().parents[2] / "vendor" / "tiktokScraper"
sys.path.insert(0, str(vendor))

from tiktok import fetch, parsers, users
from identity import accountRoute, browserIdentity


def requestPage(client, path, params, signed, base=None):
    client.counter.used += 1
    metric = client.counter.endpoints.setdefault(path, {"requests": 0, "ms": 0})
    metric["requests"] += 1
    start = time.perf_counter()
    try:
        return fetch._api_once(client, path, params, signed=signed, base=signed if base is None else base, host=fetch.WWW, referer=fetch.WWW + "/")
    finally:
        metric["ms"] += round((time.perf_counter() - start) * 1000)



def recentVideos(client, creator, output, limit):
    cursor = "0"
    seen = set()
    ids = set()
    while len(output) < limit:
        seen.add(cursor)
        page = _creatorPosts(client, creator, cursor)
        status = fetch.status_of(page)
        if status in (401, 403, 429):
            raise fetch.TikTokBlocked(f"HTTP {status} retrieving creator posts")
        if status:
            raise fetch.TikTokBadRequest(f"TikTok creator status {status}")
        rows = page.get("itemList")
        more = page.get("hasMore")
        if more not in (0, 1) or not isinstance(rows, list):
            raise fetch.TikTokUpstreamError("Invalid creator video page")
        for row in rows:
            video = parsers.video(row)
            if not video:
                raise fetch.TikTokUpstreamError("Invalid creator video")
            if video["id"] not in ids:
                ids.add(video["id"])
                output.append(video)
        output.sort(key=lambda video: video.get("created_at") or "", reverse=True)
        del output[limit:]
        if not more or len(output) == limit:
            return
        cursor = str(page.get("cursor"))
        if not cursor.isdecimal() or cursor in seen:
            raise fetch.TikTokUpstreamError("Invalid creator cursor")


def _signedCreatorPosts(client, creator, cursor):
    return users.get_posts(creator, cursor, lambda path, params: requestPage(client, path, params, True))


def _creatorPosts(client, creator, cursor):
    try:
        return _signedCreatorPosts(client, creator, cursor)
    except fetch.EmptyCreatorPosts as signedRefusal:
        try:
            return _signedCreatorPosts(client, creator, cursor)
        except fetch.EmptyCreatorPosts:
            return _creatorPostList(client, creator, cursor, signedRefusal)


def _creatorPostList(client, creator, cursor, signedRefusal=None):
    try:
        payload = requestPage(client, "/api/creator/item_list/", {"secUid": creator, "count": 15, "cursor": cursor or 0, "type": 1}, False, base=True)
    except fetch.TikTokBadRequest as fallbackRefusal:
        raise fetch.TikTokBadRequest(f"{fallbackRefusal}; {signedRefusal}" if signedRefusal else str(fallbackRefusal))
    if fetch.status_of(payload):
        return payload
    rows = [r for r in (payload.get("itemList") or []) if isinstance(r, dict)]
    more = 1 if payload.get("hasMorePrevious") and rows else 0
    last = (int(rows[-1].get("createTime")) if rows else 0) * 1000
    return {"itemList": rows, "hasMore": more, "cursor": str(last)}


class VideoCommentLimitReached(Exception):
    pass


class VideoCommentRequestLimitReached(Exception):
    pass


def collectComments(client, videoId, output, commentId=None, collected=None):
    path = "/api/comment/list/"
    params = {"aid": 1988, "count": 50, "aweme_id": videoId}
    if commentId is not None:
        path = "/api/comment/list/reply/"
        params = {"aid": 1988, "count": 50, "item_id": videoId, "comment_id": commentId}

    cursor = 0
    seenCursors = {cursor}
    seenIds = set()
    while True:
        if client.commentRequestsRemaining == 0:
            raise VideoCommentRequestLimitReached()
        client.commentRequestsRemaining -= 1
        payload = requestPage(client, path, {**params, "cursor": cursor}, False)
        status = fetch.status_of(payload)
        if status:
            raise fetch.TikTokBlocked(f"HTTP {status} on {path}" if status in (401, 403, 429) else f"TikTok comment status {status}")
        more = payload.get("has_more")
        rows = payload.get("comments")
        if rows is None and more in (0, False):
            rows = []
        if not isinstance(rows, list) or more not in (0, 1):
            raise fetch.TikTokUpstreamError("TikTok returned an invalid comment page")
        comments = parsers.comments(rows)
        if len(comments) != len(rows):
            raise fetch.TikTokUpstreamError("TikTok returned a comment without an ID")
        for comment in comments:
            if comment["id"] not in seenIds:
                seenIds.add(comment["id"])
                if collected is not None:
                    if comment["id"] in collected:
                        continue
                    if len(collected) >= 1000:
                        raise VideoCommentLimitReached()
                    collected.add(comment["id"])
                output.append(comment)
        if not more:
            return
        nextCursor = payload.get("cursor")
        if not isinstance(nextCursor, (int, str)) or not re.fullmatch(r"\d+", str(nextCursor)):
            raise fetch.TikTokUpstreamError("TikTok returned an invalid comment cursor")
        cursor = int(nextCursor)
        if cursor in seenCursors:
            raise fetch.TikTokUpstreamError("TikTok repeated a comment cursor")
        seenCursors.add(cursor)


def extractDetails(spec, cookies):
    mode = spec.get("mode", "detail")
    if mode not in ("detail", "broad", "profiles", "competitor"):
        return {"ok": False, "code": "invalidMode"}
    counter = SimpleNamespace(used=0, endpoints={})
    result = extractVideo(spec, cookies, mode, counter)
    return {**result, "requestsUsed": counter.used, "timings": counter.endpoints}


def extractVideo(spec, cookies, mode, counter):
    videoId = str(spec.get("videoId") or "")
    if not re.fullmatch(r"\d{15,25}", videoId):
        return {"ok": False, "code": "videoIdInvalid", "detail": "Use a canonical TikTok video or photo link", "status": 400}
    data = None
    try:
        with accountRoute.session("tiktok") as session:
            identity = browserIdentity.resolve("tiktok")
            session.headers.update({**browserIdentity.headers("tiktok"), "accept-language": "en-US,en;q=0.9"})
            for name, value in cookies.items():
                session.cookies.set(name, value, domain=".tiktok.com", path="/")
            session.trust_env = False
            client = SimpleNamespace(counter=counter, user_agent=identity["userAgent"], browser_platform={"windows": "Win32", "macos": "MacIntel", "linux": "Linux x86_64"}[identity["os"]], os=identity["os"], session=session, country="us", born=time.time(), device_id=cookies.get("tt_webid_v2") or str(random.randint(7250000000000000000, 7351147085025500000)))
            payload = requestPage(client, "/api/item/detail/", {"itemId": videoId}, True)
            status = fetch.status_of(payload)
            if status in (10204, 10215, 10216):
                return {"ok": False, "code": "videoNotFound", "detail": f"Video {videoId} not found", "status": 404}
            if status != 0:
                return {"ok": False, "code": "upstreamRefused", "detail": f"TikTok detail status {status}", "event": "automated"}
            item = (payload.get("itemInfo") or {}).get("itemStruct")
            if not isinstance(item, dict) or str(item.get("id")) != videoId:
                return {"ok": False, "code": "videoDetailMissing", "detail": "TikTok returned no matching video detail"}
            data = parsers.video(item)
            if mode == "profiles":
                creator = (data.get("author") or {}).get("sec_uid")
                if not creator:
                    raise fetch.TikTokUpstreamError("Missing creator identifier")
                if creator not in spec.get("knownCreators", []):
                    data["recentVideos"] = []
                    time.sleep(5)
                    try:
                        recentVideos(client, creator, data["recentVideos"], 4)
                    except fetch.TikTokBlocked:
                        raise
                    except (fetch.TikTokBadRequest, fetch.TikTokUpstreamError) as refusal:
                        data["creatorPostsStatus"] = "creatorPostsRefused"
                        data["creatorPostsDetail"] = str(refusal)
            elif mode in ("broad", "competitor"):
                client.commentRequestsRemaining = 1100 if mode == "competitor" else 100
                data["comments"] = []
                collected = set() if mode == "competitor" else None
                collectComments(client, videoId, data["comments"], collected=collected)
                if mode == "competitor":
                    for comment in data["comments"]:
                        comment["replies"] = []
                        collectComments(client, videoId, comment["replies"], comment["id"], collected)
            return {"ok": True, "data": data}
    except VideoCommentRequestLimitReached:
        return {"ok": False, "code": "videoCommentRequestLimitReached", "detail": "Video exceeded the comment request budget", "data": data}
    except VideoCommentLimitReached:
        return {"ok": False, "code": "videoCommentLimitReached", "detail": "Video exceeded 1000 unique comments including replies", "data": data}
    except ImportError:
        return {"ok": False, "code": "scraperDependencyMissing", "detail": "Install vendor/tiktokScraper/requirements.txt into LOG_PYTHON"}
    except fetch.TikTokBlocked as error:
        match = re.match(r"HTTP ([1-5]\d{2})\b", str(error))
        status = int(match[1]) if match else None
        return {"ok": False, "code": "tiktokBlocked", "detail": str(error), "status": status, "event": "throttled" if status == 429 else "automated", "data": data}
    except fetch.TikTokBadRequest as error:
        return {"ok": False, "code": "videoRequestRejected", "detail": str(error), "status": 400, "data": data}
    except fetch.TikTokUpstreamError:
        detail = "TikTok detail request failed" if data is None else "TikTok creator video request failed" if mode == "profiles" else "TikTok comment extraction failed"
        return {"ok": False, "code": "upstreamFailed", "detail": detail, "status": None, "data": data}
