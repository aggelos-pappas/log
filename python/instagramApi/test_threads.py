from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(ROOT.parent / "vendor" / "instagrapi")):
    if p not in sys.path:
        sys.path.insert(0, p)

from instagramApi.engine import match_threads, only_shared_groups


def made(thread_id: str, title: str, group: bool, *handles: str) -> SimpleNamespace:
    return SimpleNamespace(id=thread_id, pk=thread_id, thread_title=title, is_group=group, users=[SimpleNamespace(username=h) for h in handles])


DM = made("11", "Robin", False, "robinmade")
SHARED = made("22", "the lads", True, "robinmade", "otherone")
SECOND = made("33", "video ideas", True, "robinmade")


def test_a_handle_is_the_one_to_one_thread_not_a_shared_group() -> None:
    assert match_threads([SHARED, DM, SECOND], "@robinmade") == [DM]


def test_an_id_or_a_title_still_names_the_group() -> None:
    assert match_threads([SHARED, DM], "22") == [SHARED]
    assert match_threads([SHARED, DM], "the lads") == [SHARED]


def test_only_shared_groups_never_stand_in_for_a_dm() -> None:
    assert only_shared_groups([SHARED, SECOND], "robinmade")
    assert not only_shared_groups([SHARED], "the lads")
    assert not only_shared_groups([DM], "robinmade")
    assert not only_shared_groups([], "robinmade")
