---
name: log-people-describe
description: "Describing people from their bios. A log play (docs/useCases/people/describe.md): log labels the people in your network from their bios with labels you write yourself (who runs a software product, who runs an agency, who is learning, or whatever kinds of people you look for), on your own CPU, and keeps each label with the words from the bio that show it. Then it lists who has which label, for example the ones who follow you and you never messaged."
when_to_use: "Use when the owner asks for this, in words like: \"who in my network runs a business\", \"describe my followers\", \"who follows me that I haven't messaged and runs an agency\"."
metadata:
  summary: "Describing people from their bios"
---

# Describing people from their bios

This is the log play `people/describe`. Before anything else, call the log MCP tool `getGuide({ useCase: "people/describe" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

log labels the people in your network from their bios with labels you write yourself (who runs a software product, who runs an agency, who is learning, or whatever kinds of people you look for), on your own CPU, and keeps each label with the words from the bio that show it. Then it lists who has which label, for example the ones who follow you and you never messaged.

How the owner asks for it: "who in my network runs a business", "describe my followers", "who follows me that I haven't messaged and runs an agency".

## Run it from a fresh context

Say: **"go on docs/useCases/people/describe.md"**. The agent reads this page and runs the steps. Nothing is sent: describing writes events to log.db only.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Check the classifier, the describe model and llama.cpp are here; fetch them only after the owner says yes | `models` {} | each one ready, or the owner's yes to fetch |
| 2 | Label the stored bios not yet described with this describer.yaml: the classifier first, the small LLM only when it is unsure, streaming a line per batch | `peopleDescribe` { limit } | how many were described, by which step, the labels and the seconds per bio |
| 3 | List who has the labels the owner asked about, with the quote from each bio, filtered by follows the owner or never messaged | `peopleLabelled` { labels, group, followsMe, notMessaged } | the people, each with their label and quote |
| 4 | Show one person's labels | `peopleDescribe` { who } | their label, the quote and the model that gave it |

## What to know

- The labels are in describer.yaml in the log home, written with a starting set the first time. Edit them in plain words for the people you want to find; changing them marks earlier answers stale and the next run labels those bios again.
- Every saved label quotes the bio word for word. An LLM answer whose quote is not in the bio is saved as unknown.
- It runs on 4 CPU threads by default (threads in describer.yaml, or threads on the run) and stops when the run is done; nothing keeps running between runs. `noLlm` runs the classifier alone.
- Only bios already in log.db are read. X bios arrive with notifications and with the followers read.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Profile describer spec](https://github.com/matthewdonsemail-lab/log/blob/main/docs/specs/personDescribe.md)
- [Person facts](../log-people-facts/SKILL.md)
