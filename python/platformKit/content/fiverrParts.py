from __future__ import annotations

from typing import Any

from .parts import FETCH, Part, file_kind, part, tables, web, whole

FIVERR_TYPES = ("basic",)


def fiverr_file(held: dict[str, Any]) -> Part:
    mime = str(held.get("contentType") or "")
    return {**part(file_kind(mime), name=held.get("fileName"), mimeType=mime, size=whole(held.get("fileSize"))), **({FETCH: url} if (url := web(held.get("downloadUrl"))) else {})}


def fiverr(message: dict[str, Any]) -> list[Part]:
    name = str(message.get("type") or "basic")
    return [*([] if name in FIVERR_TYPES else [part("unknown", name=name)]), *map(fiverr_file, tables(message.get("attachments")))]
