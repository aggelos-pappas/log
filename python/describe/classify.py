import json
import os
import sys
import time

ROLE_EVIDENCE = "the words that say who this person is or what they do"


def load(model_dir, threads):
    import torch
    from gliner2 import AutoExtractor

    if threads:
        torch.set_num_threads(threads)
    model = AutoExtractor.from_pretrained(model_dir)
    model.eval()
    return model


def spans_of(result):
    out = {}
    for field, items in (result.get("entities") or {}).items():
        kept = []
        for item in items or []:
            text = item.get("text") if isinstance(item, dict) else item
            confidence = float(item.get("confidence") or 0) if isinstance(item, dict) else 1.0
            if text:
                kept.append({"text": str(text), "confidence": confidence})
        out[field] = sorted(kept, key=lambda s: -s["confidence"])
    return out


def role_of(result):
    found = result.get("role")
    if isinstance(found, dict):
        return found.get("label"), float(found.get("confidence") or 0)
    if isinstance(found, list) and found:
        first = found[0]
        if isinstance(first, dict):
            return first.get("label"), float(first.get("confidence") or 0)
        return str(first), 0.0
    return None, 0.0


def answer(model, request):
    texts = [str(t) for t in request.get("texts") or []]
    labels = request.get("labels") or {}
    fields = {str(name): str(text) for name, text in (request.get("extract") or {}).items()}
    fields["roleEvidence"] = ROLE_EVIDENCE
    schema = model.create_schema().classification("role", labels).entities(fields)
    started = time.perf_counter()
    results = model.batch_extract(texts, schema, batch_size=int(request.get("batchSize") or 8), threshold=float(request.get("threshold") or 0.3), include_confidence=True) if texts else []
    ms = (time.perf_counter() - started) * 1000
    rows = []
    for result in results:
        role, score = role_of(result)
        rows.append({"role": role, "score": score, "spans": spans_of(result)})
    return {"ok": True, "ms": ms, "rows": rows}


def main():
    model_dir = os.environ.get("LOG_DESCRIBE_CLASSIFIER") or (sys.argv[1] if len(sys.argv) > 1 else "")
    threads = int(os.environ.get("LOG_DESCRIBE_THREADS") or 0)
    try:
        started = time.perf_counter()
        model = load(model_dir, threads)
        sys.stdout.write(json.dumps({"ok": True, "ready": True, "loadMs": (time.perf_counter() - started) * 1000}) + "\n")
        sys.stdout.flush()
    except Exception as error:
        sys.stdout.write(json.dumps({"ok": False, "error": f"{type(error).__name__}: {error}"}) + "\n")
        sys.stdout.flush()
        return
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            reply = answer(model, json.loads(line))
        except Exception as error:
            reply = {"ok": False, "error": f"{type(error).__name__}: {error}"}
        sys.stdout.write(json.dumps(reply) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
