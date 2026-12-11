# skills

How work is done in log-cli. Each skill is `skills/<camelCaseName>/SKILL.md`,
in the same layout as the workspace's twitter-controller skill (frontmatter,
hard boundaries, environment, commands). When a routine changes, update its
skill in the same commit.

| Skill | Use it to |
| --- | --- |
| [`logCli`](skills/logCli/SKILL.md) | Run the CLI: seed data, live Camoufox checks, the XState monitor |
| [`researchBrief`](skills/researchBrief/SKILL.md) | Research an app across its store reviews, TikTok and Reddit, and write a cited brief from the evidence |
| [`marketDiscovery`](skills/marketDiscovery/SKILL.md) | Discover platforms and apps for a country and sector, then export a cited market inventory |
| [`commitLog`](skills/commitLog/SKILL.md) | Write the private day-log entry (`~/.logCli/devlog/`) every commit needs, from the AST summary the hook generates |
| [`captureRule`](skills/captureRule/SKILL.md) | Turn a rule from the owner into a hard line in `AGENTS.md`, plus its check |
| [`discordServers`](skills/discordServers/SKILL.md) | Know what a Discord server holds (channels, forums, posts, threads) and read each live with its own tool |
| [`reaCapture`](skills/reaCapture/SKILL.md) | Capture live publish runs as a raw HAR, read them with `rea`, and score client design changes with SubQ |
| [`accountToDryRun`](skills/accountToDryRun/SKILL.md) | Take one account from NEEDSLOGIN to ACTIVE and run a full publish dry run, all through the `log` MCP tools |
| [`listingCopy`](skills/listingCopy/SKILL.md) | Write a listing's title, description and photos by the copy rules, each with a good and a bad version, from research on high-response classified and service ads (`docs/listingMedia.md` for how photos reach Facebook) |
| [`listingCreative`](skills/listingCreative/SKILL.md) | Make a listing's photos as scene, action, before and after in the winners' composition, generate each frame once, and show them in the iPhone Photos viewer with the town and red face scribbles (`python/creative`) |
| [`personaPicture`](skills/personaPicture/SKILL.md) | Draw random adult personas from the warm-up datasets into `media/personas/personas.jsonl`, generate each one's low-angle selfie profile picture through treg, and regenerate until SubQ says it matches the persona (`src/media/persona`) |
| [`nicheCreativeResearch`](skills/nicheCreativeResearch/SKILL.md) | Take a new niche, industry or offer from operator research and winning listings to SubQ's definition of a winner, a rubric, spin-outs of the owner's concept, generated frames and phone media, the way junk removal was done |
| [`conversations`](skills/conversations/SKILL.md) | Buyers' Marketplace conversations in Twenty (rule 34): list, show, record a scanned thread, mark read, set the lead, link the listing |
| [`host`](skills/host/SKILL.md) | Run an account's lifecycle in ONE browser kept open for its day, resuming where it left (rule 35); `log facebook preflight` first (rule 79) |
| [`lifecycle`](skills/lifecycle/SKILL.md) | The account lifecycle (rule 35): one machine per account, the browser kept open, onboarding with a day's warm-up, then its host |
| [`runs`](skills/runs/SKILL.md) | List the recorded runs and prune the ones rea settled and the request docs hold, keeping findings and domains; the storage hook (rule 66) |
| [`callTiming`](skills/callTiming/SKILL.md) | Find where a call's time goes from its stored timings: `timing` for p50, p95 and p99 per tool and stage, `timing` { call } for one call's waterfall, then measure again after a fix (rule 165) |
| [`governor`](skills/governor/SKILL.md) | Read every platform account's governor count and put one back to 0 when the owner says so, checked and recorded in log.db's ledger: `governorShow`, `governorReset` (rule 168) |
| [`report`](skills/report/SKILL.md) | Show data as a report in the chat from log's block catalog (KPI tiles, bar and line charts, tables, people, callouts) with `report`, its numbers from log.db through `reportData` |
| [`console`](skills/console/SKILL.md) | Read this machine's local console (Start, Connections, Usage, Events, AI clients, Settings) in the terminal, as JSON per screen, or as the web console on loopback with no sign-in: `log console`, `consoleStart` … `consoleSettings`, `log console --web` |
| [`tregExtension`](skills/tregExtension/SKILL.md) | Find a treg endpoint by the job, read its price and params, and call it with the key held server-side; priced ones only when the owner approves the spend (rule 166) |
| [`warmup`](skills/warmup/SKILL.md) | Record a platform's warm-up activities headed, turn them into flows, run them in one open browser with an activity feed: `log <platform> warmup stages` (rule 31) |
| [`facebookWarmup`](skills/facebookWarmup/SKILL.md) | The Facebook part of `warmup`: the five Facebook activities, what each step must answer, likes, unmute and the Reels persona run |
| [`humanMouse`](skills/humanMouse/SKILL.md) | Make the cursor move like the owner's hand: record their mouse, fit `humanMouse.py`, measure ours with the same analyser |
| [`inspect`](skills/inspect/SKILL.md) | Look at a page on any platform step by step in the account's own gated browser before writing code for it (rule 29): snapshot refs, screenshot, HAR and rea per step |
| [`facebookInspect`](skills/facebookInspect/SKILL.md) | The Facebook part of `inspect`: Facebook's pages and URLs, worked goal and finding examples, request docs, the mouse on Facebook |
| [`flow`](skills/flow/SKILL.md) | Turn an inspect recording into a flow: docs, an XState machine, a `log flow run` command and an MCP tool, then run it on any account (rule 31) |
| [`facebookFlows`](skills/facebookFlows/SKILL.md) | The Facebook part of `flow`: Facebook's saved flows, their `facebookFlow<Name>` tools, what each must answer, Facebook's overlays |
| [`adsPower`](skills/adsPower/SKILL.md) | Give every account its AdsPower profile (`log adsPower sync`), check the Local API, add a browser driver (rule 44) |
| [`profileSetup`](skills/profileSetup/SKILL.md) | Give an account its profile picture and cover photo (`log facebook profile setup`, rule 28): dry run, read the page's controls, then `--live` |
| [`agentHooks`](skills/agentHooks/SKILL.md) | Keep the CLI, MCP tools, agent hooks (Claude Code, Codex) and the live log in step (rule 55): add a hook, a command or a page state |
| [`surfaceDocs`](skills/surfaceDocs/SKILL.md) | Keep the README command table (flags, MCP tool, hooks) and the Mermaid `.mmd` diagrams generated from the code (rule 56) |
| [`reaLooksmaxxing`](skills/reaLooksmaxxing/SKILL.md) | The /rea-looksmaxxing video beat by beat (the 11-step moneymaxx play, its tempo, sounds and copy rules) and its page on the site |
| [`published/reaLooksmaxxing`](skills/published/reaLooksmaxxing/SKILL.md) | The installable /rea-looksmaxxing play (treg web-access for the social data, log for the accounts), published to `/.well-known/skills/` by `bun run skills:build` and installed with `install.sh --skills` or `npx skills add log.listeningkit.com` |
| [`devlogMaxxing`](skills/devlogMaxxing/SKILL.md) | Write a devlog page (/devlog/<slug>) in the owner's own story that ranks on one keyword and gets cited by AI answers, the way /devlog/xreacher-alternative was made: keyword and BHW research, his email as proof, whop receipts, FAQ with schema, byline, internal links |
| [`marketingPage`](skills/marketingPage/SKILL.md) | Make a marketing page on the site for one play, the way /rea-looksmaxxing was made: the platform pages' sections, a phone stepper with real clips, an agent session, an embed, logo chips, a use case and an installable skill |
| [`layout`](skills/layout/SKILL.md) | Where a new file goes: every file in a domain folder, never loose in `python/` or `scripts/` (rule 58) |
| [`xPosting`](skills/xPosting/SKILL.md) | Set up an X account in Twenty (`log twitter cookies save`), its copy style, original posts by the social posting playbook, and replies, dms and queues with `log twitter` |
| [`memory`](skills/memory/SKILL.md) | Search log's memory before guessing, save what a session learned, and refresh it from every source (rule 93) |
| [`logCatalog`](skills/logCatalog/SKILL.md) | Find and run any log command over MCP: logSearch the job, logGet its inputs and a call that works, logCall it (rule 163) |
| [`memelord`](skills/memelord/SKILL.md) | Reply in a chat with a Memelord meme that fits the moment: read, search, gate, send its media url (rule 119) |
| [`voiceClone`](skills/voiceClone/SKILL.md) | the owner's voice cloned once per provider (Inworld or Fish Audio), and a voice note in it sent natively only when he asks: draft, gate, dry run, live (rules 142, 143) |

These three files stay in step:

- **The day log** (private, `~/.logCli/devlog/`, never in the repo) says what happened, commit by commit, starting from an AST of the code.
- **`AGENTS.md`** holds the hard rules the owner has set.
- **`skills/`** holds the routines that follow those rules.
| [`instagram`](skills/instagram/SKILL.md) | Work an Instagram account through the direct-API engine and its one session host, never the browser: read the thread, draft in the owner's voice, gate it, send text or a meme as a photo, the realtime watch pushes every DM |
| [`xchatReplies`](skills/xchatReplies/SKILL.md) | Answer people who write to the owner on X: X pushes each message over one socket (no polling), read the thread, draft from his guide, gate it with `log voice`, send only when he says |
