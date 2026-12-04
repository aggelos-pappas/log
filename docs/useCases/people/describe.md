# Describing people from their bios

log labels the people in your network from their bios with labels you write yourself (who runs a software product, who runs an agency, who is learning, or whatever kinds of people you look for), on your own CPU, and keeps each label with the words from the bio that show it. Then it lists who has which label, for example the ones who follow you and you never messaged.

How the owner asks for it: "who in my network runs a business", "describe my followers", "who follows me that I haven't messaged and runs an agency".

## Run it from a fresh context

Say: **"go on docs/useCases/people/describe.md"**. The agent reads this page and runs the steps. Nothing is sent: describing writes events to log.db only.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["1. Check the classifier, the describe model and llama.cpp are here…<br/><i>models</i>"]
  s1["2. Label the stored bios not yet described with this describer.yam…<br/><i>peopleDescribe</i>"]
  s2["3. List who has the labels the owner asked about, with the quote f…<br/><i>peopleLabelled</i>"]
  s3["4. Show one person's labels<br/><i>peopleDescribe</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
```
<!-- /stepsDiagram -->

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

- Up: [All use cases](../README.md)
- [Profile describer spec](../../specs/personDescribe.md)
- [Person facts](facts.md)
