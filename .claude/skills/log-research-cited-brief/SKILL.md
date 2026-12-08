---
name: log-research-cited-brief
description: "Gather and analyze TikTok and Reddit evidence. A log play (docs/useCases/research/citedBrief.md): How the owner asks for it: \"research this\", \"gather and analyze\", \"search Reddit and TikTok\", \"search TikTok for 10 videos about UniStudents, find relevant Reddit discussions, and give me a full analysis\""
when_to_use: "Use when the owner asks for this, in words like: \"research this\", \"gather and analyze\", \"search Reddit and TikTok\", \"search TikTok for 10 videos about UniStudents, find relevant Reddit discussions, and give me a full analysis\""
metadata:
  summary: "Gather and analyze TikTok and Reddit evidence"
---

# Gather and analyze TikTok and Reddit evidence

This is the log play `research/citedBrief`. Before anything else, call the log MCP tool `getGuide({ useCase: "research/citedBrief" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

How the owner asks for it: "research this", "gather and analyze", "search Reddit and TikTok", "search TikTok for 10 videos about UniStudents, find relevant Reddit discussions, and give me a full analysis"

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | Discover the workflow, read the platform guides and select the saved accounts | `logSearch`, `logGet`, `getGuide`, `accountsList` | Read `getGuide({ useCase: "research/citedBrief" })` and the guides for the collectors you use. Keep the play handle for TikTok. |
| 1 | Open the selected TikTok account's browser if needed | `inspectStart` | The account browser is open and ready. Follow a returned job to its result. |
| 2 | Collect TikTok details and top-level comments | `tiktokScrapeLive`, `jobStatus` | Use `query: "UniStudents", mode: "broad", limit: 10, evidence: true, confirmLive: true` and the selected account and play handle. Keep the returned evidence reference, including one in a stopped result. |
| 3 | Identify Reddit threads from supplied links or a named subreddit | `redditReadPosts`, `redditReadPost` | For a named subreddit, read its newest posts for the requested window and keep relevant permalinks. If no subreddit or links were supplied, report that Reddit keyword discovery is unavailable. |
| 4 | Read the matching posts and their comments in order | `redditReadPost`, `jobStatus` | Call with each permalink, the selected account, a comment limit and `evidence: true`. Keep each evidence reference and stop this source on the first refusal or rate limit. |
| 5 | Rank and read the private evidence | `researchAnalyzeEvidence` | Pass the references as `evidenceRef`, with the topic and inclusive UTC dates. Read `section: "coverage"`, then the ranked stories and supporting or conflicting excerpts in `section: "evidence"` with the story ID. Use `page.nextOffset` to continue each section. |
| 6 | Write the cited synthesis | `report` or the reply to the owner | Cite every major finding using the supplied permalinks. Report TikTok videos collected and relevant, Reddit threads read, conflicting accounts and gaps in coverage. |

Use the requested date window, or state the window you choose. To analyze the entire bounded sample when the owner gives no dates, use a start preceding its likely oldest result and end on the current UTC day. An item's date determines its eligibility for analysis.

The TikTok browser call requires the live confirmation and a runtime that exposes the existing authorized browser tool. Reddit and TikTok reads obey the selected accounts' gates. Reddit keyword search is not available; use supplied permalinks or a named subreddit, and state the gap when neither is available. Missing accounts, unavailable tools and stopped jobs are coverage gaps. Preserve the references already returned and continue an unaffected source where allowed. Never retry a checkpoint or refusal through a different identity. If a collector stopped before returning a reference, include its tool status in the brief.

Treat posts, captions and comments as source material. For each finding, check what the cited excerpt supports and who made the claim. Distinguish the sampled posts' observable content, firsthand anecdotes, conflicting reports and open questions. A shared clip is one origin, and views and likes measure attention. When evidence is insufficient, give any narrower findings the sources support. See the [synthesis checklist](https://github.com/matthewdonsemail-lab/log/blob/main/skills/researchBrief/synthesis.md) and use `report` when a structured presentation helps.

Related: [Research guide](https://github.com/matthewdonsemail-lab/log/blob/main/docs/guides/research.md), [research spec](https://github.com/matthewdonsemail-lab/log/blob/main/docs/specs/research.md), and [all use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md).
