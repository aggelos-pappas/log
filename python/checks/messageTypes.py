from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python"))

from platformKit.content.parts import told
from platformKit.content.readers import READERS

XCHAT = ROOT / "vendor" / "twikit" / "twikit" / "xchat.py"


def opened_x(raw: dict[str, Any]) -> dict[str, Any]:
    if "event" not in raw:
        return raw
    spec = importlib.util.spec_from_file_location("xchat", XCHAT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.message_of(raw)


def read_one(platform: str, raw: dict[str, Any]) -> dict[str, Any]:
    try:
        return {"parts": told(READERS[platform](opened_x(raw) if platform == "twitter" else raw))}
    except Exception as error:
        return {"error": f"{type(error).__name__}: {error}"}


def main() -> int:
    asked = json.loads(sys.stdin.buffer.read())
    answer = {"readers": sorted(READERS), "read": {platform: {name: read_one(platform, raw) for name, raw in examples.items()} for platform, examples in asked.items() if platform in READERS}}
    sys.stdout.buffer.write(json.dumps(answer, ensure_ascii=False).encode("utf-8"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
