---
name: log-inbox-sign-in
description: "Signing an account in: checking it, then the live browser. A log play (docs/useCases/inbox/signIn.md): An account's session has run out, or it was never signed in. The agent checks it through the platform's own answer, and when it needs a person, it opens the account's own browser for the owner to sign in. It is streamed into the chat as a live view, on the owner's own machine and from a remote runtime alike, the same one the console's Connections page opens. A streamed browser has no window or taskbar entry of its own: the stream is its only view. The agent never types a password; the owner does."
when_to_use: "Use when the owner asks for this, in words like: \"sign in to my account\", \"is my x account logged in\", \"check my accounts\", \"log me back into instagram\", \"my session expired\", \"check the status of my accounts\", \"open the browser so I can sign in\", \"sign into my discord account\", \"sign me in\", \"log me in here\", \"open the browser in the chat\", \"show me the browser\", \"log me in in hermes\""
metadata:
  summary: "Signing an account in: checking it, then the live browser"
---

# Signing an account in: checking it, then the live browser

This is the log play `inbox/signIn`. Before anything else, call the log MCP tool `getGuide({ useCase: "inbox/signIn" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

An account's session has run out, or it was never signed in. The agent checks it through the platform's own answer, and when it needs a person, it opens the account's own browser for the owner to sign in. It is streamed into the chat as a live view, on the owner's own machine and from a remote runtime alike, the same one the console's Connections page opens. A streamed browser has no window or taskbar entry of its own: the stream is its only view. The agent never types a password; the owner does.

How the owner asks for it: "sign in to my account", "is my x account logged in", "check my accounts", "log me back into instagram", "my session expired", "check the status of my accounts", "open the browser so I can sign in", "sign into my discord account", "sign me in", "log me in here", "open the browser in the chat", "show me the browser", "log me in in hermes"

## Run it from a fresh context

Say: **"go on docs/useCases/inbox/signIn.md for <account>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Check every account (or one) through its platform's own answer, never a screen. A 401 or no saved session is "needs signing in", with its next step. An account held stopped is never checked again (rule 94) | `sessionsCheck` { platform?, account? } (the CLI's `log sessions check`, the console's Check) | each account signed in, needs signing in, stopped or unknown |
| 2 | In a chat that draws cards, put the sign-in card there: `showAround` with connect. The owner presses Sign in on it, the live page opens inside the card, and the card saves and checks the sign-in itself, so steps 3 and 4 happen on it. Anywhere else, sign it in with `sessionsSignIn`: it checks the account first, then opens the account's own browser on the platform's login screen. Then `browserView` streams that open browser live into the chat: an MCP Apps host draws the view itself, and in Hermes Desktop the agent writes the `::logbrowser{account="..."}` line its answer names (the shortcut for `::logapp{tool="browserView"}`), on its own line. "Show me the browser" for an account that is signed in already: `sessionsSignIn` with open opens its browser anyway, through the same gates | `showAround` { platform, account?, connect: true }, or `sessionsSignIn` { account, platform?, open? }, then `browserView` { account } | the answer is waitingForOwner (or signed in with the browser opened), and the live browser is in the chat |
| 3 | The owner signs in themself, in the live browser in the chat. Their clicks and typing reach the page while it asks for sign-in; when he opened it to watch and drive (open), they reach every page (the owner's decision, 2026-11-20) | the owner | the page has moved past sign-in |
| 4 | Finish it: `sessionsSignIn` with done closes the browser, saves its session only when the platform's own sign-in cookies are in it, and checks again. Only call it signed in when the platform says so (rule 25) | `sessionsSignIn` { account, done: true } | signed in |

## What to know

- **One sign-in, everywhere.** `sessionsSignIn`, `log sessions signIn` and the console's Sign in and Browser check run the same machine (`src/platformKit/signIn`), and the console's Connections page and `browserView` use the same live browser, through `src/browser/viewer`. Every check is recorded against the account, so all of them show the same state.
- **The sign-in card.** It is one of log's own cards (`src/memory/map/app/connect`): `showAround`, `sessionsSignIn` and `browserView` all draw it, so the live browser looks the same whichever opened it. it springs in, drags and goes back like the rest. A click on the page inside it goes to the page, a drag moves the card. It starts as one small card with the platform and how the account stands. Pressing it shows the sign-in card, which fits in the chat without "Show more", and pressing Sign in opens the live page in the app's bigger view beside the chat. While the page opens, a loading state with the platform's logo fills the space where it will be. If log restarts meanwhile, the card says so, waits and carries on by itself. When a platform signs an account out, the card floats into any open log cards by itself, the app's tile shows "!", and opening that app shows the card first. An app that was never connected asks for the username there. Left without finishing, its browser closes itself: 3 minutes after the card is gone, or 10 minutes after the last click or key. Signed in by then, the session is saved; not signed in, nothing is.
- **A signed-out browser saves nothing.** Closing the browser keeps the stored session unless the platform's own sign-in cookies are there; the answer says what was saved.
- **Where it shows.** The live browser streams inline in MCP Apps hosts (Claude, ChatGPT, Cursor), where the view draws itself, and in Hermes Desktop, where the agent writes the `::logbrowser{account="..."}` line from `browserView`'s answer on its own line. It streams on the owner's own machine too (a loopback relay, or frame pulls). The browser stays headed but its window is hidden, so it is not on the screen or the taskbar; `LOG_BROWSER_WINDOW=visible` keeps the window. A host that draws neither (Claude Code, Codex, Telegram) gets the text answer, which says where to sign in.
- **A checkpoint is a stop.** A picture puzzle the platform shows, a code the platform sends, or a security check is the owner's to answer. The agent waits and checks again, and never retries around it (rule 94).
- **Passwords stay with the owner.** The agent opens the browser and checks the result; it never types a password or a code.
- **The owner drives the browser he opened.** Since its window is hidden, the stream is the only way to use it, so a browser opened with open (or from the console's Browser check) takes his clicks, scrolls and keys on any page straight away, like a normal browser, each logged and captured as a step once he pauses (owner, 2026-11-20). Only the latest card for an account in a chat runs; earlier ones collapse to "Live view moved to the latest message". A browser the agent opened for its own work still takes input only on a sign-in page. `LOG_BROWSER_INPUT=signInOnly` keeps every browser sign-in only.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Connect your agent](https://github.com/matthewdonsemail-lab/log/blob/main/docs/mcp.md) · [Trust](https://github.com/matthewdonsemail-lab/log/blob/main/docs/trust.md)
