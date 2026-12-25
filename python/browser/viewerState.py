from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from login.autoLogin import classify

PLATFORM_HOSTS: dict[str, tuple[str, ...]] = {
    "facebook": ("facebook.com",),
    "twitter": ("x.com", "twitter.com"),
    "reddit": ("reddit.com", "redd.it", "redditmedia.com"),
    "discord": ("discord.com", "discord.gg"),
    "linkedin": ("linkedin.com", "www.linkedin.com"),
    "slack": ("slack.com", "app.slack.com"),
    "instagram": ("instagram.com", "www.instagram.com"),
    "tiktok": ("www.tiktok.com", "tiktok.com"),
    "youtube": ("youtube.com", "studio.youtube.com", "upload.youtube.com", "accounts.google.com"),
    "fiverr": ("fiverr.com",),
    "telegram": ("telegram.org", "web.telegram.org"),
    "gmail": ("mail.google.com", "accounts.google.com"),
}

CAPTCHA_SHOWN = "captchaShown"
GOOGLE_SIGN_IN = re.compile(r"^https://accounts\.google\.com/(?:v\d+/)?(?:signin|ServiceLogin)", re.I)
GMAIL_SIGN_IN = re.compile(r"[?&](?:service=mail\b|continue=https(?:://|%3A%2F%2F)mail\.google\.com)", re.I)

FACEBOOK_INPUT = {"loginForm", "wrongPassword", "findAccount", "twoStepCode", "twoStepMethod", "trustDevice", "saveLogin", "continueAs"}
FACEBOOK_BLOCKED = {"disabled", "checkpoint", "videoSelfie", "automatedBehaviour", "captcha"}
BLOCKED_URL = re.compile(r"/checkpoint|/account/disabled", re.I)
SIGN_IN_PATH = re.compile(r"^/(?:[a-z]{2}(?:-[a-z]{2})?/|accounts?/|uas/)?(?:i/flow/(?:login|single_sign_on)|login|log-in|logon|signin|sign-in|sign_in|challenge|two_step\w*|two_factor\w*|mfa)(?:/|$)", re.I)
ROOT_SIGN_IN = {"twitter", "linkedin"}
CAPTCHA_FRAME = "iframe[src*='arkoselabs' i],iframe[src*='funcaptcha' i],iframe[src*='hcaptcha.com' i],iframe[src*='/recaptcha/' i][src*='bframe' i],iframe[src*='challenges.cloudflare.com' i],iframe[src*='captcha' i]"
STOPPED_URL = re.compile(r"/checkpoint|/account/(disabled|suspended|locked)|/suspended", re.I)

CODE_FIELD_SELECTOR = "input[autocomplete=one-time-code],input[name=approvals_code],input[name=pin],input[name*=otp i],input[name*=verificationCode i],input[name*=code i][inputmode=numeric]"


def platform_of(url: str) -> str | None:
    try:
        host = (urlparse(url).hostname or "").lower()
    except ValueError:
        return None
    if host == "accounts.google.com" and GMAIL_SIGN_IN.search(url):
        return "gmail"
    for platform, hosts in PLATFORM_HOSTS.items():
        if any(host == known or host.endswith(f".{known}") for known in hosts):
            return platform
    return None


def sign_in_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    return (parsed.hostname or "").lower() == "accounts.google.com" or bool(SIGN_IN_PATH.search(parsed.path) or BLOCKED_URL.search(parsed.path))


def facebook_state(signals: dict[str, Any]) -> dict[str, Any]:
    state = classify(signals["url"], signals["heading"], signals["text"], password_field=signals["password"], code_field=signals["code"], login_markers=False, session_cookies=False, captcha=False)
    blocked = bool(BLOCKED_URL.search(signals["url"])) or state in FACEBOOK_BLOCKED
    return {"state": state, "blocked": blocked, "inputAllowed": not blocked and state in FACEBOOK_INPUT}


def viewer_state(signals: dict[str, Any]) -> dict[str, Any]:
    platform = platform_of(signals["url"])
    if platform is None or platform == "facebook":
        return facebook_state(signals)
    if signals["password"]:
        return {"state": f"{platform}Login", "blocked": False, "inputAllowed": True}
    if signals["code"]:
        return {"state": f"{platform}TwoStep", "blocked": False, "inputAllowed": True}
    if GOOGLE_SIGN_IN.search(signals["url"]):
        return {"state": f"{platform}SignIn", "blocked": False, "inputAllowed": True}
    if STOPPED_URL.search(signals["url"]):
        return {"state": f"{platform}Stopped", "blocked": True, "inputAllowed": False}
    if signals.get("captcha"):
        return {"state": CAPTCHA_SHOWN, "blocked": True, "inputAllowed": False}
    if sign_in_url(signals["url"]) or (platform in ROOT_SIGN_IN and urlparse(signals["url"]).path in ("", "/")):
        return {"state": f"{platform}SignIn", "blocked": False, "inputAllowed": True}
    return {"state": "unknown", "blocked": False, "inputAllowed": False}
