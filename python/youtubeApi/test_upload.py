from __future__ import annotations

import hashlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest

from youtubeApi import metadata, studio, upload


class FakeResponse:
    def __init__(self, status: int, headers: dict[str, str]) -> None:
        self.status_code = status
        self.headers = headers


def test_authorization_hashes_session_id_stamp_cookie_and_origin_for_each_cookie():
    cookies = {"SAPISID": "a1", "__Secure-1PAPISID": "b2", "__Secure-3PAPISID": "c3"}
    header = studio.authorization(cookies, "111", now=1700000000)
    expected = [f"{label} 1700000000_{hashlib.sha1(f'111 1700000000 {value} https://studio.youtube.com'.encode()).hexdigest()}_u" for label, value in (("SAPISIDHASH", "a1"), ("SAPISID1PHASH", "b2"), ("SAPISID3PHASH", "c3"))]
    assert header == " ".join(expected)


def test_authorization_without_a_session_id_is_the_plain_form():
    header = studio.authorization({"SAPISID": "a1"}, "", now=5)
    assert header == f"SAPISIDHASH 5_{hashlib.sha1(b'5 a1 https://studio.youtube.com').hexdigest()}"


def test_config_reads_the_page_keys_and_the_user_session_id():
    html = '<script>ytcfg.set({"CHANNEL_ID":"UCabc","DATASYNC_ID":"123||456","INNERTUBE_CONTEXT_CLIENT_VERSION":"1.2","SESSION_INDEX":0,"VISITOR_DATA":"Cg\\u003d"})</script>'
    config = studio.config_of(html)
    assert config["CHANNEL_ID"] == "UCabc"
    assert config["SESSION_INDEX"] == "0"
    assert config["VISITOR_DATA"] == "Cg="
    assert studio.user_session_id(config) == "123"


def test_delegation_context_wraps_the_channel_id_as_studio_sends_it():
    assert studio.delegation_context("UCO06ZjxLTpCi3fBqaOF4u3A") == "EhhVQ08wNlpqeExUcENpM2ZCcWFPRjR1M0EqAggI"


def test_started_reads_the_upload_url_and_scotty_resource():
    res = FakeResponse(200, {"x-goog-upload-status": "active", "x-goog-upload-url": "https://upload.youtube.com/?upload_id=x", "x-goog-upload-header-scotty-resource-id": "RID"})
    assert upload.started(res) == ("https://upload.youtube.com/?upload_id=x", "RID")


def test_started_refuses_an_upload_youtube_did_not_open():
    with pytest.raises(upload.UploadRefused) as caught:
        upload.started(FakeResponse(401, {}))
    assert caught.value.code == "uploadStartRefused"


def test_the_last_chunk_finalizes():
    assert upload.chunk_headers(0, True)["x-goog-upload-command"] == "upload, finalize"
    assert upload.chunk_headers(8, False)["x-goog-upload-command"] == "upload"
    assert upload.chunk_headers(8, False)["x-goog-upload-offset"] == "8"


def test_createvideo_starts_a_private_draft():
    body = upload.create_body("UCabc", "RID", "innertube_studio:X:0", "Title", False)
    assert body["initialMetadata"] == {"title": {"newTitle": "Title"}, "privacy": {"newPrivacy": "PRIVATE"}, "draftState": {"isDraft": True}}
    assert body["resourceId"] == {"scottyResourceId": {"id": "RID"}}
    assert body["presumedShort"] is False


def test_metadata_sets_altered_content_only_when_asked_and_visibility_last():
    plain = [name for name, _ in metadata.changes("T", "", False, "private")]
    altered = metadata.changes("T", "D", True, "public")
    assert plain == ["title", "madeForKids", "visibility"]
    assert [name for name, _ in altered] == ["title", "description", "madeForKids", "alteredContent", "visibility"]
    assert altered[3][1]["alteredContent"]["newCreatorDisclosedHasAlteredContent"] == "MDE_HAS_ALTERED_CONTENT_YES"
    assert altered[-1][1] == {"privacyState": {"newPrivacy": "PUBLIC"}, "draftState": {"operation": "MDE_DRAFT_STATE_UPDATE_OPERATION_REMOVE_DRAFT_STATE"}}


def test_an_update_counts_only_when_youtube_says_update_success():
    assert metadata.succeeded({"overallResult": {"resultCode": "UPDATE_SUCCESS"}})
    assert not metadata.succeeded({"overallResult": {"resultCode": "UPDATE_FAILURE"}})
    assert not metadata.succeeded(None)
