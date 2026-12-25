# newPlatform

Making a new platform whole with one command, and where every new file goes.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "instagram/newPlatform" })` | Bringing a new platform up, then vendoring its client | "make a new platform via the MCP for <platform>", "open <platform> in AdsPower", "find me via the gh api the most likely to go into the vendor", "make it work" |
| `getGuide({ useCase: "log/toolFromOneOff" })` | Turning a hand-rolled one-off into a log tool | "turn that one-off into a tool", "make that script a log command", "stop hand-rolling that", "vendor that query into log" |
| `getGuide({ useCase: "log/toolHealth" })` | Tool health | "tool health", "which guides went stale" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `toolScaffold` | A hand-rolled one-off made a log command and MCP tool | `log tool scaffold [<name> --summary <text>] [--acts] [--flags <a,b>] [--area <f>] [--asks <a,b>] [--guide <g>] [--apply] [--json]` |
| `toolScaffoldLive` | A hand-rolled one-off made a log command and MCP tool, live on the platform | `log tool scaffold [<name> --summary <text>] [--acts] [--flags <a,b>] [--area <f>] [--asks <a,b>] [--guide <g>] [--apply] [--json]` |
| `toolHealth` | Which tools are used, fail or went stale, with a fix per flag | `log tool health [--days <n>] [--json]` |
| `newPlatform` | Make a new platform's session, command, MCP tool, engine and docs… | `log new platform <name> [--label <shown name>] [--accountPlatform <ENUM>] [--library <vendor/folder>] [--sessionCookies <a,b>] [--cookieDomain <.site.com>] [--hosts <a.com,b.com>] [--home <https://…>] [--noProxy] [--noBrowser] [--apply] [--json]` |
| `newPlatformLive` | Make a new platform's session, command, MCP tool…, live on the platform | `log new platform <name> [--label <shown name>] [--accountPlatform <ENUM>] [--library <vendor/folder>] [--sessionCookies <a,b>] [--cookieDomain <.site.com>] [--hosts <a.com,b.com>] [--home <https://…>] [--noProxy] [--noBrowser] [--apply] [--json]` |
| `platformSchema` | What log can do and read on a platform | `log platform schema [<platform>] [--thing <name>] [--json]` |

## The work, step by step: layout

From `skills/layout/SKILL.md`.

## layout

| Where | What goes there |
|---|---|
| `src/{library}/{domain}/` | TypeScript, with the role files (`index.ts`, `types.ts`, `client.ts`, `machine.ts`, `helpers/`; rule 2) |
| `src/browser/` | each browser (`adsPower`, `camoufox`) and what every browser shares: `driver`, `run`, `proxy`, `inspect`, `flow` (rule 2) |
| `python/browser/` | opening the account's browser through its gates: `browserDriver`, `adsPowerBrowser`, `visibleBrowser`, `proxyGate`, `harRecorder` |
| `python/human/` | how the cursor and wheel move: `humanMouse`, `scrollMotion`, `recordMouse` |
| `python/session/` | the processes TypeScript runs: `inspectSession`, `connectSession`, `publishSession`, `profileSession`, `logWorker` |
| `python/login/`, `python/device/`, `python/errors/`, `python/fixtures/` | sign-in, Camoufox's device, the error codes and catalog, test pages |
| `scripts/checks/` | the lefthook gates (`check:*`) |
| `scripts/commitLog/`, `scripts/docs/`, `scripts/hooks/`, `scripts/privacy/`, `scripts/datasets/` | the private day-log gate, the generated docs, the agent hooks, the privacy check, dataset builds |

### A new Python module

- Put it in its domain package; a new domain gets its own folder with an `__init__.py` (a docstring saying what it holds).
- Import by package: `from browser import proxyGate`, `from human.humanMouse import HumanMouse`.
- A script run directly (it has `if __name__ == "__main__"`) puts `python/` on its path before its first local import:

```python
import sys as _sys
from pathlib import Path as _Path

_sys.path.insert(0, str(_Path(__file__).resolve().parents[1]))
from browser import proxyGate
```

- TypeScript reaches it by its path (`python/session/inspectSession.py`); tests import it the same way (`sys.path.insert(0, 'python'); from login import autoLogin`).

### A new platform

- Step 1 is the platform's internal API, not a browser: `log new platform <name>` (without `--library`) searches GitHub for the closest clients of it and lists them. Read their code for the real internal endpoint names, vendor the closest into `vendor/<folder>`, switch its HTTP to curl_cffi (as `vendor/twikit` and `check:twikitTransport` do), then run it again with `--library vendor/<folder>`.
- `log new platform <name> --apply` (MCP `newPlatform`) writes and wires the server side: session, command, MCP tool, engine, routes and docs.
- It also makes the console pieces itself: the Connections card, the logo (from `simple-icons` when it has one, through `brandIconOf` in `site/apps/web/src/lib/brandIcons.ts`), the Events and Platforms logo, and a starter preview of the session check (`sessionCheckDemo` in `PLATFORM_DEMOS`). As the platform gains actions, show them in its preview.
- Anything it couldn't make is listed under `!!! <Label> IS NOT FINISHED`. Make every one in the same pass:
  - its card in Connections' "Add a connection" (`PLATFORMS` in `site/apps/web/src/pages/console/ConnectionsPage.tsx`), with a real logo, not `faPlug`;
  - its animated preview above that card (`PLATFORM_DEMOS` in `site/apps/web/src/landing/PlatformDemos.tsx`), showing what log really does there;
  - its logo in Events and Platforms (`platformIcons` in `site/apps/web/src/pages/console/EventLogo.tsx`); a brand Font Awesome lacks goes in `site/apps/web/src/lib/brandIcons.ts` from `simple-icons`;
  - its schema (`src/<name>/schema.yaml`);
  - its message types (`src/<name>/messages.yaml`): every type of message the platform has, each with an example and the kind it is read as. `check:messageTypes` fails until the file and the reader agree.
- The list lives in `src/scaffold/platform/helpers/console.ts`. `bun run check:platforms` (lefthook pre-commit) reads the same list and refuses the commit until each piece is there.

### Worktrees

- Work in the main checkout when you can. A session that needs its own copy (a git worktree) leaves it once its PR is merged; nothing should sit beside the main checkout for work that's already in main.
- `bun run worktrees:prune` lists every copy and why each is kept or can go; `--apply` removes the finished ones. A copy goes only when it has no unsaved changes, wasn't used in the last 12 hours, and its work is in `origin/main` or its PR was merged. Links inside it (a `node_modules` pointing at the main checkout) are unlinked first, so removing it never reaches what they point to.
- The `post-merge` hook runs it with `--apply` after every pull or merge, and the session-start storage notice says when three or more copies are waiting. The code is `src/release/worktrees/`.

### A new script

- Put it in its domain folder under `scripts/`; its repo root is two folders up (`join(import.meta.dir, "..", "..")`) and `src` is `../../src/`.
- Add its `package.json` entry and, for a gate, its lefthook command.

`bun run check:layout` (lefthook pre-commit and pre-push) refuses a loose file, tracked or new, and a Python domain without its `__init__.py`.

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 30.** Complete the authorized task.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 163.** Agent Log actions go through Log MCP tools; never work around a stale or unavailable MCP with shell Log commands or scratch clients.
- **Rule 165.** Preserve per-stage call timings in the private observability store so latency can be traced to its cause.
