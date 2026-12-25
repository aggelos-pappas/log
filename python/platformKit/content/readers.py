from __future__ import annotations

from typing import Any, Callable

from .discordParts import discord
from .facebookParts import facebook
from .fiverrParts import fiverr
from .instagramParts import instagram
from .linkedinParts import linkedin
from .mailParts import mail
from .parts import Part, table, tables
from .redditParts import reddit
from .slackParts import slack
from .telegramParts import telegram
from .tiktokParts import tiktok
from .xParts import x_chat


def telegram_peer(peer: dict[str, Any]) -> str:
    kind = str(peer.get("_") or "").removeprefix("peer").lower()
    return f"{kind}:{peer.get(f'{kind}_id')}"


def telegram_alone(message: dict[str, Any]) -> list[Part]:
    return telegram(message, table(message.get("names")).get, telegram_peer)


def mail_alone(message: dict[str, Any]) -> list[Part]:
    return mail(tables(message.get("attachments")))


READERS: dict[str, Callable[[dict[str, Any]], list[Part]]] = {
    "discord": discord,
    "facebook": facebook,
    "fiverr": fiverr,
    "gmail": mail_alone,
    "instagram": instagram,
    "linkedin": linkedin,
    "reddit": reddit,
    "slack": slack,
    "telegram": telegram_alone,
    "tiktok": tiktok,
    "twitter": x_chat,
}
