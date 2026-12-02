---
title: "Profile describer"
---

# Profile describer

log can label the people in your network from their bios: who runs a software product, who runs an agency, who is learning, or whatever kinds of people *you* are looking for. Different owners look for different people, so the labels are not in the code: they live in `describer.yaml` in the log home, written in plain words, and changing them takes effect on the next run. Everything runs on your own CPU with two small local models and nothing is sent anywhere. Every saved label carries the words from the bio that show it, copied word for word.

```mermaid
flowchart TD
  BIO["a bio in log.db"] --> C["classifier: GLiNER2 (already pinned for person facts)"]
  C -->|score at or above sureAbove, quote found| SAVE["save label + quote"]
  C -->|unsure| L["small LLM: Qwen3.5-0.8B, temperature 0, grammar-locked to your labels"]
  L --> Q{"quote in the bio word for word?"}
  Q -->|yes| SAVE
  Q -->|no| UNK["save as unknown"]
```

## REQ-DESCRIBE-01: The labels are yours, in a config file

`describer.yaml` (in the log home, or `LOG_DESCRIBER_CONFIG`) holds `labels` (camelCase name: what it means in plain words), `extract` (fields to copy out of the bio, each with what it means), `sureAbove`, `threads`, `llm`, and `groups` (named sets of labels). If the file is missing, log writes a starting set and says where; nothing about one owner's business is fixed in code. `configHashOf` hashes the labels, fields, `sureAbove`, `llm` and the model pins, so a change marks every older answer stale and the next run labels those bios again.

Checked by: code and SubQ

## REQ-DESCRIBE-02: The classifier first

GLiNER2 (`fastino/gliner2.5-small-v1`, the `facts` model log already pins, so no new download) scores each bio against the config labels and copies spans for the `extract` fields and the words that show the label, on the configured number of threads (default 4). Its answer is kept when the top score is at or above `sureAbove` and the quote it found is in the bio.

Checked by: code and SubQ

## REQ-DESCRIBE-03: One small LLM, only when the classifier is unsure

Bios the classifier is unsure of go to Qwen3.5-0.8B (`ggml-org/Qwen3.5-0.8B-GGUF`, Q4_0, Apache-2.0) through llama-server, at temperature 0 with a fixed seed. A llama.cpp grammar built from the config limits the answer to JSON whose `role` is one of the labels or `unknown`, with the `extract` fields and an `evidence` quote. If the evidence is not in the bio word for word, the answer is dropped and the bio is saved as `unknown`; extracted fields not in the bio are dropped too. `llm: false` in the config, or `--noLlm`, runs the classifier alone.

Checked by: code and SubQ

## REQ-DESCRIBE-04: Stored per person in log.db as events

Each answer is a `personDescribed` event (platform `log`, account `people`) with `role`, `extracted`, `evidence`, `source`, `score`, `describedBy` (the model and its file hash), `configHash`, `inputHash` and `describedAt`. Its id comes from the person, the input, the config and the model, so a repeat appends nothing. `personDescriptions` (migration 34) is a derived table, rebuilt from the events by `log storage rebuild`, keyed by platform and the person (their id, or `@handle` when only a handle is known).

Checked by: code and SubQ

## REQ-DESCRIBE-05: The run and the query

`log people describe` (MCP `peopleDescribe`) runs the describe machine: reading, classifying, asking. It streams one line per stage and batch, and skips bios already described with the same bio and config. `--limit` (default 200), `--person`, `--threads`, `--again` and `--noLlm` shape a run; `log people describe <who>` shows one person's labels. `log people labelled [<label>...]` (MCP `peopleLabelled`) lists who has which label with the quote, by label or `--group`, filtered by `--followsMe` and `--notMessaged`.

Checked by: code and SubQ

## REQ-DESCRIBE-06: The two new files are pinned like every other model

The describe GGUF (Hugging Face revision and sha256) and the llama.cpp CPU build (GitHub release `b12909`, one archive per platform, each with its sha256) are in `LOCAL_MODELS` as optional. `log models --fetch` downloads them, checks the hash, unpacks llama.cpp and finds `llama-server` by name. `log update` does not fetch optional models.

Checked by: code and SubQ

## Measured

200 bios from log.db, `sureAbove: 0.6`, checked by hand, on an 8-core laptop CPU capped at 4 threads, 2026-12-02. Only the label wording changed between rows:

| Labels | Setup | Exact label correct | Seconds per bio |
|---|---|---|---|
| first wording | classifier, then the LLM when unsure | 37/200 (18.5%) | 1.28 on average |
| first wording | LLM alone | 36/200 (18%) | 2.17 |
| first wording | classifier alone | 42/200 (21%) | 0.14 |
| longer, with examples | classifier, then the LLM when unsure | 61/200 (30.5%) | 0.93 |
| **short (the starting set now)** | classifier, then the LLM when unsure | **69/200 (34.5%)** | 1.21 |

CPU averaged 47–49% at 4 threads. The wording of the labels moves accuracy more than anything else, and the labels are the owner's config. On this network (mostly sales, outbound and growth people) neither model labels agency owners as agencies: most land in `saasFounder`. The last two rows were tuned on the same 200 bios they were scored on.

## Not built yet

- Labels from posts or links (only the bio is read today; `source` is always `bio`).
- Bios for the X profiles stored before notification sightings kept the bio: they fill in as those people show up again.

## Related

- Up: [Specs](README.md)
- [Person facts](personFacts.md)
- [Local models](../models.md)
