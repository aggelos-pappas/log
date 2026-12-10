---
name: log-research-cited-brief
description: "Write a cited research brief from TikTok, Reddit and relevant app reviews. A log play (docs/useCases/research/citedBrief.md): How the owner asks for it: \"research this company\", \"what are people saying about this topic\", \"research this app\", \"research the Moodle app\", \"what are people saying about this app\", \"research this\", \"gather and analyze\", \"search Reddit and TikTok\""
when_to_use: "Use when the owner asks for this, in words like: \"research this company\", \"what are people saying about this topic\", \"research this app\", \"research the Moodle app\", \"what are people saying about this app\", \"research this\", \"gather and analyze\", \"search Reddit and TikTok\""
metadata:
  summary: "Write a cited research brief from TikTok, Reddit and relevant app reviews"
---

# Write a cited research brief from TikTok, Reddit and relevant app reviews

This is the log play `research/citedBrief`. Before anything else, call the log MCP tool `getGuide({ useCase: "research/citedBrief" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

How the owner asks for it: "research this company", "what are people saying about this topic", "research this app", "research the Moodle app", "what are people saying about this app", "research this", "gather and analyze", "search Reddit and TikTok"

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | Discover the workflow, read the platform guides and select the saved accounts | `logSearch`, `logGet`, `getGuide`, `accountsList` | Read `getGuide({ useCase: "research/citedBrief" })` and the guides for the collectors you use. Keep the play handle for TikTok. |
| 0a | Collect store reviews only when a specific app is in scope | `researchAppReviews`, `jobStatus` | Verify each official listing and publisher, then collect App Store and Google Play reviews for the selected storefront and dates. Keep each returned evidence reference, including partial results. For a company, brand or other topic, skip store review collection unless the request also puts a specific app in scope. Continue with TikTok and Reddit. |
| 1 | Open the selected TikTok account's browser if needed | `inspectStart` | The account browser is open and ready. Follow a returned job to its result. |
| 2 | Choose the TikTok mode and collect evidence | `tiktokScrapeLive`, `jobStatus` | Use `profiles` to discover creators and collect their recent videos, `competitor` for named apps, brands or people the owner wants to investigate, and `broad` for topic research. Set the query and limit from the request and use `evidence: true`, `confirmLive: true`, the selected account and the play handle. Keep the returned evidence reference, including one in a stopped result. |
| 3 | Discover relevant subreddits and expand Reddit searches | `redditSearch`, `redditSearchLive`, `redditReadPosts` | Verify relevant communities, run individual keyword searches, and follow up on leads from the results. Keep supplied links and candidate permalinks deduplicated by post ID. Record the scope and limits of discovery. |
| 4 | Read the matching posts and their comments in order | `redditReadPost`, `jobStatus` | Call with each permalink, the selected account, a comment limit and `evidence: true`. Keep each evidence reference and stop this source on the first refusal or rate limit. |
| 5 | Rank and read the private evidence | `researchAnalyzeEvidence` | Pass the references as `evidenceRef`, with the topic and inclusive UTC dates. Read `section: "coverage"`, then the ranked stories and supporting or conflicting excerpts in `section: "evidence"` with the story ID. Use `page.nextOffset` to continue each section. |
| 6 | Write the cited synthesis | `report` or the reply to the owner | Cite every major finding using the supplied links and evidence IDs. Report store review coverage when a specific app is in scope, TikTok videos collected and relevant, Reddit threads read, conflicting accounts and gaps in coverage. |

### Store review collection for a named app

Search TikTok and Reddit for apps, companies and other topics unless the request narrows the sources. Add App Store and Google Play reviews only when research on a specific app is in scope. A company or brand may have an app, but its existence alone does not put store reviews in scope. Identify the official listings from supplied links, the publisher's website or a public web search. Match the app name and publisher across listings. Use the numeric App Store ID following `id` in the listing URL and the Android package from the Google Play URL's `id` parameter. If similar apps remain ambiguous, resolve the identity before collecting. If only one store has a verified listing, collect it and report the gap for the other.

Use the requested country, language and UTC date window. If the owner gives no market or language, infer them from the request and app context where possible, or use the US storefront and English and disclose the choice. If no dates are given for named-app research, use the last 90 UTC days including today and disclose the window. Search TikTok in `competitor` mode and Reddit by the verified app name and relevant variants. Pass all available store and social evidence references into the same analysis. A stopped store does not prevent the remaining sources from contributing.

Report the selected storefront, dates, written review counts and source limits. Treat listing ratings as an aggregate snapshot and written reviews as a dated sample. When a citation links to the listing rather than an individual review, identify the review using the evidence ID and date.

Use the requested date window, or state the window you choose. To analyze the entire bounded sample when the owner gives no dates, use a start preceding its likely oldest result and end on the current UTC day. An item's date determines its eligibility for analysis.

### Reddit discovery in step 3

1. Start with the requested topic, audience, languages and date window. Verify candidate subreddits using their focus and recent listings. For location-specific research, consider local, national, city and institution-specific communities where relevant.
2. Search sitewide with one term or phrase per query. Start with named products or people, workflow terms and the audience's own vocabulary. Where relevant, try local-language terms, spelling variants and phrases that pair a topic with a place or institution. Use `redditSearchLive` for visible Posts results from the signed-in global home page. List recent posts with `redditReadPosts` and use subreddit-scoped queries or comment search where the available Log tools support them.
3. Use relevant results to find more communities and better search terms. Follow up on newly verified communities and run another pass for names, aliases, institutions or wording found in posts and replies. Keep relevant threads from any subreddit. A reply can establish relevance even when the title and post body are generic. If coverage is sparse and the requested dates allow it, repeat selected searches over a wider window and record the dates used.
4. Record queries, communities searched, date windows, result limits and gaps. Allow extra time and collection within the authorized scope for these follow-up passes. Carry the deduplicated permalinks into step 4, then use step 5 to normalize and group the collected evidence before writing the synthesis.

The TikTok browser call requires the live confirmation and a runtime that exposes the existing authorized browser tool. Reddit and TikTok reads obey the selected accounts' gates. Missing accounts, unavailable tools and stopped jobs are coverage gaps. Preserve the references already returned and continue an unaffected source where allowed. Never retry a checkpoint or refusal through a different identity. If a collector stopped before returning a reference, include its tool status in the brief.

Treat posts, captions and comments as source material. For each finding, check what the cited excerpt supports and who made the claim. Distinguish the sampled posts' observable content, firsthand anecdotes, conflicting reports and open questions. A shared clip is one origin, and views and likes measure attention. When evidence is insufficient, give any narrower findings the sources support. See the [synthesis checklist](https://github.com/matthewdonsemail-lab/log/blob/main/skills/researchBrief/synthesis.md) and use `report` when a structured presentation helps.

Related: [Research guide](https://github.com/matthewdonsemail-lab/log/blob/main/docs/guides/research.md), [research spec](https://github.com/matthewdonsemail-lab/log/blob/main/docs/specs/research.md), and [all use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md).
