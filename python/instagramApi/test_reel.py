from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(ROOT.parent / "vendor" / "instagrapi")):
    if p not in sys.path:
        sys.path.insert(0, p)

from instagramApi import reel


class FakeClient:
    def __init__(self, code: str = "DAbc123xyz") -> None:
        self.code = code
        self.uploads: list[dict] = []
        self.looked_up: list[str] = []

    def user_id_from_username(self, handle: str) -> str:
        self.looked_up.append(handle)
        return str(1000 + len(self.looked_up))

    def clip_upload(self, path, caption, thumbnail=None, usertags=()):
        self.uploads.append({"path": path, "caption": caption, "thumbnail": thumbnail, "usertags": list(usertags)})
        return SimpleNamespace(id="3500000000000000000_42", pk="3500000000000000000", code=self.code)


def clip(tmp_path: Path, name: str = "reel.mp4") -> Path:
    path = tmp_path / name
    path.write_bytes(b"\x00\x00\x00\x18ftypmp42")
    return path


def test_a_good_reel_passes_every_check(tmp_path):
    assert reel.refusal_of(clip(tmp_path), "a caption #one @friend", None, ["@friend"], False) is None


def test_the_ai_label_is_refused_before_anything_else_because_nothing_can_set_it(tmp_path):
    out = reel.refusal_of(tmp_path / "missing.mp4", "x", None, [], True)
    assert out["code"] == "aiLabelUnsupported" and "no per-post AI label" in out["detail"]


def test_the_video_must_exist_and_be_mp4_or_mov(tmp_path):
    assert reel.refusal_of(tmp_path / "none.mp4", "x", None, [], False)["code"] == "videoMissing"
    assert reel.refusal_of(clip(tmp_path, "reel.webm"), "x", None, [], False)["code"] == "videoTypeUnsupported"
    assert reel.refusal_of(clip(tmp_path, "reel.MOV"), "x", None, [], False) is None


def test_caption_hashtag_and_tag_limits(tmp_path):
    video = clip(tmp_path)
    assert reel.refusal_of(video, "x" * 2201, None, [], False)["code"] == "captionTooLong"
    assert reel.refusal_of(video, "x" * 2200, None, [], False) is None
    assert reel.refusal_of(video, " ".join(f"#t{i}" for i in range(31)), None, [], False)["code"] == "hashtagsTooMany"
    assert reel.refusal_of(video, " ".join(f"#t{i}" for i in range(30)), None, [], False) is None
    assert reel.refusal_of(video, " ".join(f"@p{i}" for i in range(21)), None, [], False)["code"] == "tagsTooMany"
    assert reel.refusal_of(video, "x", None, [f"p{i}" for i in range(21)], False)["code"] == "tagsTooMany"
    assert reel.refusal_of(video, "x", None, ["not a handle"], False)["code"] == "tagInvalid"


def test_hashtags_and_mentions_are_counted_as_instagram_reads_them():
    assert reel.hashtags_of("#one two#not &#38; #three") == ["#one", "#three"]
    assert reel.mentions_of("@a.b mail@example.com @c_d") == ["@a.b", "@c_d"]


def test_the_cover_must_exist_and_be_a_jpeg(tmp_path):
    video = clip(tmp_path)
    assert reel.refusal_of(video, "x", tmp_path / "none.jpg", [], False)["code"] == "coverMissing"
    png = tmp_path / "cover.png"
    png.write_bytes(b"png")
    assert reel.refusal_of(video, "x", png, [], False)["code"] == "coverTypeUnsupported"


def test_upload_tags_each_handle_once_and_answers_the_reel_link(tmp_path):
    client = FakeClient()
    video, cover = clip(tmp_path), tmp_path / "cover.jpg"
    out = reel.upload(client, video, "hello", cover, ["@friend", "friend", "other"])
    assert out == {"mediaId": "3500000000000000000_42", "mediaCode": "DAbc123xyz", "url": "https://www.instagram.com/reel/DAbc123xyz/"}
    sent = client.uploads[0]
    assert sent["caption"] == "hello" and sent["thumbnail"] == cover and sent["path"] == video
    assert [(t.user.username, t.user.pk, t.x, t.y) for t in sent["usertags"]] == [("friend", "1001", 0.5, 0.5), ("other", "1002", 0.5, 0.5)]


def test_the_engine_refuses_a_post_without_a_sessionid_before_calling_instagram(tmp_path, monkeypatch):
    from instagramApi import engine

    called = []
    monkeypatch.setattr(engine, "post_sync", lambda *a: called.append(a) or {"ok": True})
    out = asyncio.run(engine.post({"video": str(clip(tmp_path)), "caption": "x"}, {}))
    assert out["code"] == "sessionDead" and called == []


def test_the_engine_posts_through_the_signed_in_client_with_the_given_cover(tmp_path, monkeypatch):
    from instagramApi import engine

    client = FakeClient("DXyz")
    monkeypatch.setattr(engine, "signed_in", lambda cookies: (client, {"ok": True, "loginState": "loggedIn", "screenName": "me"}))
    cover = tmp_path / "cover.jpg"
    cover.write_bytes(b"jpg")
    out = asyncio.run(engine.post({"video": str(clip(tmp_path)), "caption": "hi", "cover": str(cover), "tags": ["@pal"]}, {"sessionid": "s"}))
    assert out["ok"] is True and out["url"] == "https://www.instagram.com/reel/DXyz/" and out["tags"] == ["pal"]
    assert client.uploads[0]["thumbnail"] == cover


def test_an_instagram_refusal_is_said_and_not_retried(tmp_path, monkeypatch):
    from instagramApi import engine

    class Refusing(FakeClient):
        def clip_upload(self, *a, **k):
            self.uploads.append(a)
            raise RuntimeError("configure failed")

    client = Refusing()
    monkeypatch.setattr(engine, "signed_in", lambda cookies: (client, {"ok": True, "loginState": "loggedIn"}))
    cover = tmp_path / "cover.jpg"
    cover.write_bytes(b"jpg")
    out = asyncio.run(engine.post({"video": str(clip(tmp_path)), "caption": "hi", "cover": str(cover)}, {"sessionid": "s"}))
    assert out["code"] == "reelRefused" and "configure failed" in out["detail"] and len(client.uploads) == 1


def test_without_a_cover_one_is_cut_from_the_video(tmp_path, monkeypatch):
    from instagramApi import engine

    client = FakeClient()
    monkeypatch.setattr(engine, "signed_in", lambda cookies: (client, {"ok": True, "loginState": "loggedIn"}))
    cut = []

    def fake_cover(video, folder, ffmpeg=None):
        made = folder / "made.jpg"
        made.write_bytes(b"jpg")
        cut.append(video)
        return made

    monkeypatch.setattr(reel, "cover_from", fake_cover)
    out = asyncio.run(engine.post({"video": str(clip(tmp_path)), "caption": "hi"}, {"sessionid": "s"}))
    assert out["ok"] is True and len(cut) == 1 and client.uploads[0]["thumbnail"].name == "made.jpg"
