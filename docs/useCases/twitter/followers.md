# Checking who really follows you

Before a slide, a page or a message says someone follows you (or that you follow them), check it live on X. Engaging with you isn't following you. This page reads it on the account's own session and sends nothing.

How the owner asks for it: "does <someone> follow me", "check who really follows me on x", "is <someone> following me on twitter", "check these people follow me before the slide says so".

## Run it from a fresh context

Say: **"go on docs/useCases/twitter/followers.md for <handles>"**, or "for everyone named on <page>". The agent then reads this page and [README.md](README.md) and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. Session check<br/><i>twitterSessionCheck</i>"]
  s1["1. For each handle: do they follow the account, does the account f…<br/><i>twitterFollows</i>"]
  s2["2. Take anyone who doesn't follow off the followers line, or rewor…<br/><i>the page or copy</i>"]
  s0 --> s1
  s1 --> s2
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | Session check | `twitterSessionCheck` | `loggedIn` |
| 1 | For each handle: do they follow the account, does the account follow them | `twitterFollows` { account, handles: ["a", "b", "c"] } | one answer per handle, from X |
| 2 | Take anyone who doesn't follow off the "followers" line, or reword the line | the page or copy | every name on it is true today |

Handles come from research or from the owner, never guessed (rule 53). The read is 1.5 s per handle, so a long list takes a minute.

## What the runs taught

- **People who engage aren't always followers.** A slide naming the account's "circle" listed people who had only engaged; two of them didn't follow. Every named follower now gets this check first.
- **The full follower list comes from the account's own session,** not from who engaged.

## Reading the list

`log twitter followers --account <a>` (MCP `twitterFollowers`) reads the account's own follower list on its own session, on the direct-API engine. Each follower comes with their handle, user id, name, bio, website, the links in the bio (full addresses, not t.co), follower count and whether they take DMs. The default is 200; give `limit` (at most 4000) for the whole list.

Each part is kept in log.db as it is read. If the read stops, at its limit or because X refused, `resume: true` carries on from there; after a refusal, only once the owner says so (rule 94). A follower X gave no profile for says so, and is never shown with 0 followers.

If every bio and count comes back empty, X has moved the fields again: `log twitter session webClient` saves X's own scripts, and the names are in its `main` script (next to `relationship_counts`). They are read in `vendor/twikit/twikit/user.py`.

## Related

- Up: [All use cases](../README.md)
- [All X use cases, and the parts they share](README.md)
- [What log does on X](../../platformGuides/x.md)
- [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
