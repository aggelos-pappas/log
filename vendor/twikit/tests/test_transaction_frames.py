import sys
from pathlib import Path

import bs4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from twikit.x_client_transaction import ClientTransaction

LOGO = "M18.244 2.25h3.308l-7.227 8.26"
CURVES = [
    "M 10,30 C 106,44 94,154 85,114 h 1",
    "M 10,30 C 123,76 6,121 25,1 h 2",
    "M 10,30 C 139,221 82,138 234,1 h 3",
    "M 10,30 C 198,35 169,62 80,59 h 4",
]


def page(extra_first: bool) -> bs4.BeautifulSoup:
    svgs = "".join(f'<svg id="loading-x-anim-{n}"><g><path d="{LOGO}"/><path d="{curve}"/></g></svg>' for n, curve in enumerate(CURVES))
    extra = '<style id="loading-x-anim-css">.r-1{}</style><div id="loading-x-anim-svgs"><svg><g><path d="x"/></g></svg></div>' if extra_first else ""
    return bs4.BeautifulSoup(f"<html><head>{extra}</head><body>{svgs}</body></html>", "html.parser")


def test_only_the_four_numbered_frames_count_when_x_adds_a_style_and_a_wrapper_first():
    frames = ClientTransaction().get_frames(page(extra_first=True))
    assert [frame["id"] for frame in frames] == [f"loading-x-anim-{n}" for n in range(4)]


def test_every_key_picks_its_own_frame_and_never_crashes():
    for pick in range(4):
        key_bytes = [0] * 48
        key_bytes[5] = pick
        rows = ClientTransaction().get_2d_array(key_bytes, page(extra_first=True))
        assert rows[0][-1] == pick + 1


def test_a_failed_init_leaves_no_state_to_keep():
    transaction = ClientTransaction()
    transaction.home_page_response = page(extra_first=True)
    assert transaction.state() is None
