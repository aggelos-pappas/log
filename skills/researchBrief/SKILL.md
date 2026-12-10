---
name: researchbrief
description: Write a cited brief for an app, company or other topic using TikTok and Reddit. Add store reviews when a specific app is in scope.
---

# Research brief from collected evidence

For MCP, load `getGuide({ useCase: "research/citedBrief" })`. That play collects evidence through saved accounts, then runs the shared analyzer using private workspace references. Check the coverage section and page through the ranked stories and their evidence as needed.

Search TikTok and Reddit for the requested subject unless the user narrows the sources. Skip store reviews for company, brand and other topic research unless the request also puts a specific app in scope. For an app in scope, verify the official store listings and gather review evidence with `researchAppReviews`. Carry its workspace references into the same analysis as the social evidence. Report written review coverage by storefront and date window and cite store reviews alongside the relevant posts and videos.

Run `log research analyze` with the subject, inclusive UTC dates and saved exports. See the [research spec and example](../../docs/specs/research.md).

Read the [synthesis checklist](../../skills/researchBrief/synthesis.md) before writing the brief from the evidence bundle.
