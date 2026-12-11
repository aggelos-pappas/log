---
name: log-research-market-discovery
description: "Discover a market. A log play (docs/useCases/research/marketDiscovery.md): How the owner asks for it: \"discover the higher education market in a country\", \"map university platforms and student apps\", \"do market research on higher education\""
when_to_use: "Use when the owner asks for this, in words like: \"discover the higher education market in a country\", \"map university platforms and student apps\", \"do market research on higher education\""
metadata:
  summary: "Discover a market"
---

# Discover a market

This is the log play `research/marketDiscovery`. Before anything else, call the log MCP tool `getGuide({ useCase: "research/marketDiscovery" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

How the owner asks for it: "discover the higher education market in a country", "map university platforms and student apps", "do market research on higher education"

## Run from one command

```text
log research market run --country <cc> --sector higherEducation --language <ll> --discussionDays 30 --shortlistLimit 2 --storeResults 6 --tiktokPosts 8 --redditPosts 8 --redditComments 10 --tiktokAccount <name> --redditAccount <name> --live
```

In MCP, discover `research.market.run` through the catalog and use its live form with explicit confirmation and the saved accounts. Set the TikTok and Reddit targets to zero for a public-only run. `storeResults` targets distinct listings per storefront, `tiktokPosts` targets captured videos, and `redditPosts` targets full thread reads. `redditComments` sets the comment limit per thread. A target of zero skips the source. Account gates, available results and collection limits can stop a source before its target.

The command collects Reddit and storefront discovery first, then researches the named shortlist. It prioritizes supplied institutional citations and Reddit-derived leads ahead of remaining storefront candidates. The shortlist defaults to two tools. TikTok video targets apply only to named follow-up. Reddit discovery and up to two named thread reads per tool are recorded separately. When a qualifying discussion reveals a subreddit, the run downloads that subreddit's 365-day listing through the direct-API engine (no browser) and keeps it as evidence; named follow-up downloads relevant subreddits' listings once, up to a five-listing budget, and filters each for the tool instead of a scoped browser search. The listing is the whole one the engine returns; a partial listing is kept and reported.

## Configure a country

Both plan and run require a two-letter country code and a sector. Language defaults to English. Pass a JSON object in marketConfig to set communities, marketTerms, workflowTerms, productTerms, redditQueries, and storeQueries. Use institutionalTools for records with name, institution, url and claim that you have verified. Log retains those citations and looks for additional candidates through Reddit and the selected storefronts. Generic queries use the supplied sector and country name. Supply translated queries and terms explicitly for local-language coverage.

```text
log research market plan --country de --sector higherEducation --language de --marketConfig '{"marketTerms":["Deutschland"],"workflowTerms":["Stundenplan","Noten"],"redditQueries":["Stundenplan Uni Deutschland"],"storeQueries":["Uni Stundenplan"]}'
```

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Define the market, workflows and primary window | `logSearch`, `logGet`, `researchMarketPlan`, `researchMarketRun`, `researchMarketRunLive`, `jobStatus` | Record the country, languages, UTC dates and source targets. Run discovery or follow the manual steps below. |
| 2 | Map higher education and verify platform use | Public web research | Read the registry and university service pages. Record the institutions checked, searches and gaps. |
| 3 | Discover tools on Reddit, the public web and in local app stores | `redditReadPosts`, `redditSearchLive`, `redditReadPost`, `researchMarketSearch`, `jobStatus`, public web search | Search student communities and local workflow terms. Retain named or linked candidates with discovery citations, including web tools and extensions. |
| 4 | Research each shortlisted tool by name | `redditSearchLive`, `redditReadPosts`, `redditReadPost`, `tiktokScrapeLive`, `researchMarketSearch`, `jobStatus` | Search Reddit, TikTok and both storefronts for every shortlisted tool. Download matched subreddits whole through the direct API (up to the run's five-listing budget) instead of searching them in the browser. Record source coverage, including refusals and unavailable sources. |
| 5 | Reconcile and save a cited inventory | `researchMarketSave`, `jobStatus` | Keep each verified match or unresolved lead with its URL, evidence and workflow. Record sitewide and community coverage, retrieved details and partial reads. |
| 6 | Export and validate the discovery dataset | `researchMarketExport`, `jobStatus` | Verify unique records, source references, dates, and coverage gaps. Use a separate analysis run to investigate a selected subject. |

Use a 30-day primary discussion window ending at collection time and report timestamps in UTC. Use local-language and English terms where useful. Search each term separately. Reserve room within the plan's limits for local aliases, inflections and targeted follow-up. If coverage is sparse and the requested scope allows it, rerun selected terms over a documented wider window using `discussionDays`.

Start with concrete student tasks such as grades, timetables, exams, assignments, course registration, notifications and course materials. Include student reports about workarounds and workflows carried out without software. Supply local terms and queries for a market that primarily uses a language other than English.

Use a public higher-education register to identify institutions when available. Choose institutions across regions and types, then read their service pages, help guides and student portals. Record documented use and its source under institutionalTools in the market configuration.

During discovery search both stores with local direct and workflow terms. Record listing name, publisher, requested term, position and claimed workflow. During named follow-up search both stores again for the exact tool name. Use verified aliases and publisher details to resolve ambiguous hits. An available listing establishes availability. Use the separate CitedBrief workflow for deeper review analysis.

Use public web search as an independent discovery source. Combine the country or university with local workflow terms, such as a local-language phrase for university timetable extension or a named institution followed by grade portal. Open the relevant university guide, publisher page or extension listing and record the tool name, workflow, product URL and supporting citation. A publisher page establishes what the tool offers. An institutional guide can establish documented use at that institution. Add these candidates to the same shortlist for Step 4. General web search is agent-guided. The standalone command retains institutional citations supplied in its market configuration.

Start Reddit discovery with verified campus and broader student communities from the market configuration. Use direct sitewide and local workflow queries. Keep a tool only when it is named or linked in a usable source.

In Step 4, search Reddit sitewide for the tool name in double quotes, such as `"Canvas Student"`, to prioritize direct mentions. Keep a separate unquoted sitewide search with university or country context for related hits. Then download the relevant subreddits in the run's community list — configured communities and communities that surfaced qualifying discussions — whole through the direct-API engine (no browser), up to the run's five-listing budget, and keep the posts that mention the tool. Only when the direct-API listing path is unavailable fall back to a scoped browser search such as `subreddit:UniversityCommunity Canvas Student`; past the budget, record a coverage gap instead of starting a browser search. Keep related hits with their query and scope in `redditSearchHits`. Verify direct mentions in the post or replies before citing a hit as evidence about the tool. Deduplicate across queries and read up to two distinct threads per tool in the one-command run. Follow platform stops.

Use the exact tool name, aliases and institution or country as useful context for other named follow-up. On Reddit look for reports, problems and workarounds. On TikTok look for named demos and tutorials, or student experiences. Keep promotional claims attributed to their source.

Deduplicate by post or video ID and read the full details available within the scope, including threads whose listings show zero comments. Log samples dated candidates from the configured communities before sitewide search fills the remaining discovery budget. The full thread must pass the same country and workflow screen. Keep original-language text and reply relationships in the private evidence batches. The one-command export indexes screened discussions with `postedUtc`, `productTerms`, `taskTermMatch` and their evidence references. Keep the permalink for a reply when it supplies the tool name or link. Record incomplete comment trees and misses in coverage. Follow platform gates and preserve partial results for follow-up.

Verify a website or browser extension against the publisher's public page, the extension directory entry or a university guide when available. Keep both the product URL and the discussion that surfaced it. If identity or availability remains uncertain, leave it as a lead with the relevant evidence.

### Reading a matched subreddit whole

When a specific subreddit fits the match, do not search it through the browser. Download the listing with the account's direct-API engine:

```text
log reddit read posts --account <accountName> --subreddit <name> --days 365 --json
```

Add `--evidence` to save the listing as a research evidence batch and return its reference. `log reddit read subreddits` only finds communities by words; `posts` is the form that reads a subreddit's posts. The one-command market run applies this automatically: after a qualifying discussion reveals a subreddit, it downloads that subreddit's 365-day listing and keeps it as evidence, and named follow-up downloads relevant subreddits' listings once, up to the run's five-listing whole-subreddit budget, then filters each for the tool instead of running a `subreddit:` browser search. The listing is the whole one the engine returns; a partial listing is kept and reported. A stopped download records what was read and ends that source; nothing is retried through another identity.

### Inventory JSON

Pass the serialized object as `inventory` to `researchMarketSave`.

```json
{
  "summary": "The institution documents its student portal.",
  "items": [{
    "name": "Student Portal",
    "kind": "institutionalPlatform",
    "workflows": ["course materials"],
    "listings": [],
    "evidence": [{
      "kind": "institutionalUse",
      "institution": "Example University",
      "claim": "The university documents the portal for course materials.",
      "url": "https://university.example/student-portal-guide"
    }]
  }],
  "coverage": [{
    "source": "publicWeb",
    "query": "Example University student portal",
    "status": "collected",
    "detail": "Read the university guide."
  }],
  "searchRefs": [],
  "gaps": ["Example includes one institutional source only."]
}
```

For student apps, use `studentApp` and add a listing with its `store` and `appId` when available. Use `webTool` or `browserExtension` with `webUrl` for directly linked leads, and `appCandidate` for names whose product form is unresolved. A discussion citation with a workspace `evidenceRef` can support any of these without a store listing. Use `publicSource` for context such as publisher documentation. Document ambiguous matches in `gaps`. Coverage accepts `publicWeb`, `appStore`, `googlePlay`, `reddit` and `tiktok` with `collected`, `partial`, `stopped` or `unavailable`.

For MCP export, start `researchMarketExport` at offset zero and follow `nextOffset` until it is null. Decode each base64 `chunk` into bytes and concatenate them in offset order. Check that the byte count matches `totalBytes` before decoding the combined UTF-8 JSON. From a terminal, redirect `log research market export full --marketRef <id>` to a JSON file. To investigate a product in more detail, start [CitedBrief](../log-research-cited-brief/SKILL.md) with its verified name and listing IDs.
