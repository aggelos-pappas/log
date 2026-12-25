import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from browser.viewerState import sign_in_url, viewer_state
from session.signInWatch import HOLD_SECONDS, SignInWatch, held_marks

X = {"cookies": ["auth_token", "ct0"], "storage": None}
TELEGRAM = {"cookies": [], "storage": {"origin": "https://web.telegram.org", "keys": ["account1"], "contains": "userId"}}


def cookies(**values):
    return {"cookies": [{"name": name, "value": value} for name, value in values.items()]}


def stored(value):
    return {"cookies": [], "origins": [{"origin": "https://web.telegram.org", "localStorage": [{"name": "account1", "value": value}]}]}


def page(url, **over):
    return {"url": url, "heading": "", "text": "", "password": False, "code": False, "captcha": False, **over}


class SignInWatchTests(unittest.TestCase):
    def test_signed_in_only_once_the_cookies_hold_off_the_login_page(self):
        watch = SignInWatch(X, ["x.com"], {})
        fresh = cookies(auth_token="a", ct0="c")
        self.assertFalse(watch.look("https://x.com/i/flow/login", False, fresh, 0))
        self.assertFalse(watch.look("https://x.com/home", False, cookies(ct0="c"), 1))
        self.assertFalse(watch.signedIn)
        self.assertFalse(watch.look("https://x.com/home", False, fresh, 2))
        self.assertTrue(watch.signedIn)
        self.assertTrue(watch.look("https://x.com/home", False, fresh, 2 + HOLD_SECONDS))

    def test_a_page_that_asks_again_starts_the_hold_over(self):
        watch = SignInWatch(X, ["x.com"], {})
        fresh = cookies(auth_token="a", ct0="c")
        watch.look("https://x.com/home", False, fresh, 0)
        self.assertFalse(watch.look("https://x.com/home", True, fresh, 10))
        self.assertFalse(watch.look("https://x.com/home", False, fresh, 11))

    def test_the_dead_session_the_browser_opened_with_is_not_a_sign_in(self):
        watch = SignInWatch(X, ["x.com"], cookies(auth_token="dead", ct0="old"))
        for clock in (0, 10):
            self.assertFalse(watch.look("https://x.com/home", False, cookies(auth_token="dead", ct0="rotated"), clock))
        watch.look("https://x.com/home", False, cookies(auth_token="fresh", ct0="c"), 20)
        self.assertTrue(watch.look("https://x.com/home", False, cookies(auth_token="fresh", ct0="c"), 30))

    def test_another_site_or_google_is_never_the_end(self):
        watch = SignInWatch(X, ["x.com"], {})
        for url in ("https://accounts.google.com/o/oauth2", "https://notx.com/home", "https://x.com.example.com/home"):
            self.assertFalse(watch.could_be_in(url, False))

    def test_telegram_needs_a_user_in_its_stored_account(self):
        self.assertIsNone(held_marks(stored('{"dcId":2}'), TELEGRAM))
        self.assertIsNotNone(held_marks(stored('{"dcId":2,"userId":7}'), TELEGRAM))


class SignInPageTests(unittest.TestCase):
    def test_email_first_pages_and_front_doors_are_sign_in_pages(self):
        for url in ("https://x.com/i/flow/login", "https://x.com/", "https://www.reddit.com/login/", "https://www.instagram.com/accounts/login/", "https://slack.com/signin", "https://www.linkedin.com/uas/login"):
            self.assertTrue(viewer_state(page(url))["inputAllowed"], url)

    def test_ordinary_pages_are_not(self):
        for url in ("https://x.com/home", "https://www.reddit.com/r/help/comments/1/login/", "https://discord.com/channels/@me"):
            self.assertFalse(sign_in_url(url), url)
            self.assertFalse(viewer_state(page(url))["inputAllowed"], url)

    def test_a_captcha_has_its_own_name_and_stops_an_agent_browser(self):
        self.assertEqual(viewer_state(page("https://x.com/i/flow/login", captcha=True)), {"state": "captchaShown", "blocked": True, "inputAllowed": False})


if __name__ == "__main__":
    unittest.main()
