from __future__ import annotations

from typing import Any

from .parts import Part, file_kind, part, whole


def mail(files: list[dict[str, Any]]) -> list[Part]:
    return [part(file_kind(str(one.get("mime") or one.get("type") or "")), name=one.get("name"), mimeType=one.get("mime") or one.get("type"), size=whole(one.get("size"))) for one in files]
