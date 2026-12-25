Status: draft

# Direct sign-in Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `sign-in`, `browser`, `captcha`, `hosted` |

# Summary

- **What it does:** lets the owner sign an account in directly, on the real login page, from the chat or the console.
- **Entrypoints:**
  - `sessionsSignIn` → `runSignIn`: Signs an account in on the platform's own login page, shown live to the owner, and keeps that session.

[Plan index](__plan__.md) · [Research](../../../research/platformKit/signIn/runSignIn.md) · [Proof strategy](../../../research/platformKit/signIn/runSignIn.md#proof-strategy)

```mermaid
flowchart LR
  O[Owner presses Sign in] --> B[Account's own browser opens<br/>on the machine that runs log]
  B --> V[Live view in the chat or console]
  V --> P[Owner types password and code]
  P --> C{Captcha?}
  C -- yes --> S[Owner solves it, or a solver if turned on]
  S --> P
  C -- no --> K[Session saved]
  K --> R{Platform accepts it?}
  R -- yes --> D[Signed in, same browser from now on]
  R -- no --> N[Still needs signing in]
  P -. refused or locked .-> X[Stopped, no retry]
```

**Caption:** One sign-in, left to right. The owner types the password on the platform's own page. A refusal stops at once.

This is a proposal. This page changes no code, and every test is planned.

- **Covers:** every platform with a login page, X included, on the owner's computer and on a hosted machine.
- **Needs:** the account exists in log, and the machine has a browser and enough memory.
- **Changes:** only that account's session, profile and sign-in record.
- **Leaves alone:** other accounts, and the stored session when a sign-in fails.
- **Doesn't cover:** creating accounts, recovering locked accounts, or a promise that a platform never shows a captcha.

## Decisions

- **Main way in.** Cookies or the real login page? **Answer:** The real login page. The plan keeps cookies and the Chrome extension as a fallback.
- **CLI-Anything.** Use it to sign in? **Answer:** No.
- **Which browser signs in on the hosted machine?** Camoufox keeps one device per account today. Camouwolf doesn't yet. The plan assumes Camoufox first. Camouwolf is tried on one account once its device is kept.
- **Who clears a captcha?** The owner, for free, or a paid solver. The plan assumes the owner, with the solver off.
- **Does each hosted account get its own proxy?** Without one, sign-ins leave from a data centre. The plan assumes yes, and asks before buying.
- **May the hosted machine get bigger?** It has 1 GB of memory. The plan assumes 4 GB, about $25 a month instead of about $7. It asks before changing the size.

# Entrypoints

## 1. `sessionsSignIn` → [`runSignIn`](https://github.com/matthewdonsemail-lab/log/blob/6b1cbf02fcd21dec1f835333fc0566a2e763234a/src/platformKit/signIn/client.ts#L83-L129)

- **Description:** Signs an account in on the platform's own login page, shown live to the owner, and keeps that session.

### Formal Model

<details>
<summary>Formal model</summary>

Not written yet

</details>

### Invariants

<details>
<summary>Sign in opens the account's own browser on the platform's login page, on every platform, and asks for no cookies</summary>

```mermaid
flowchart LR
  P[Owner presses Sign in] --> O[The account's browser opens]
  O --> L[Login page shows in the chat or console]
  P -. only if the owner picks it .-> C[Paste cookies]
```

**Caption:** One press leads to the live login page. The dotted line is the cookie route, which stays as a choice.

**Tests**

<details>
<summary>Scenario: X opens its login page</summary>

```gherkin
@integration @planned
Scenario: X opens its login page
  Given the X account "demoAccount" is signed out
  When  the owner presses Sign in
  Then  the live view shows the X login page
  And   nothing asks for auth_token or ct0
```

</details>

</details>

<details>
<summary>The owner can click and type on every page of the sign-in, captcha and code pages included</summary>

```mermaid
flowchart LR
  A[Email page] --> B[Password page] --> C[Captcha page] --> D[Code page]
  A & B & C & D --> Y[Owner's clicks and typing go through]
```

**Caption:** Four pages of one sign-in, and the owner can act on each one.

**Tests**

<details>
<summary>Scenario: A click on a captcha reaches the page</summary>

```gherkin
@integration @planned
Scenario: A click on a captcha reaches the page
  Given a sign-in browser shows a captcha
  When  the owner clicks a picture in the live view
  Then  the page receives the click
  And   the answer is not browserInputStopped
```

</details>

<details>
<summary>Scenario: An email page with no password field takes typing</summary>

```gherkin
@integration @planned
Scenario: An email page with no password field takes typing
  Given the login page shows only an email field
  When  the owner types "demo@example.com"
  Then  the field holds "demo@example.com"
```

</details>

<details>
<summary>Scenario: An agent's own browser still refuses input off the login page</summary>

```gherkin
@integration @planned
Scenario: An agent's own browser still refuses input off the login page
  Given an agent opened the browser for a read, not for a sign-in
  When  a click arrives on the home feed
  Then  the click is refused
```

</details>

</details>

<details>
<summary>A captcha pauses the sign-in under its own name, and the sign-in carries on by itself once the captcha is gone</summary>

```mermaid
stateDiagram-v2
  waitingForOwner --> captchaShown: a captcha appears
  captchaShown --> waitingForOwner: it is cleared
```

**Caption:** A captcha is a named stage, so the card can say what to do.

**Tests**

<details>
<summary>Scenario: The card says a captcha is waiting</summary>

```gherkin
@integration @planned
Scenario: The card says a captcha is waiting
  Given the owner has typed a password
  When  the platform shows a captcha
  Then  the stage is captchaShown
  And   the card says "Solve the captcha to continue"
  When  the owner clears it
  Then  the stage is waitingForOwner
```

</details>

</details>

<details>
<summary>A paid solver runs only when the owner turned it on, for at most three tries a sign-in, and then the captcha goes to the owner</summary>

```mermaid
flowchart TD
  C[Captcha] --> Q{Solver turned on?}
  Q -- no --> O[Owner solves it in the live view]
  Q -- yes --> S[Up to 3 tries]
  S -- cleared --> G[Sign-in carries on]
  S -- not cleared --> O
```

**Caption:** The owner is always the last step. With the solver off, a captcha costs nothing.

**Tests**

<details>
<summary>Scenario: With the solver off nothing is spent</summary>

```gherkin
@integration @planned
Scenario: With the solver off nothing is spent
  Given the solver is off for this workspace
  When  a captcha appears
  Then  no solver is called
  And   the owner can solve it in the live view
```

</details>

<details>
<summary>Scenario: Three failed tries hand over to the owner</summary>

```gherkin
@integration @planned
Scenario: Three failed tries hand over to the owner
  Given the solver is on
  And   two CaptchaKraken tries and one 2Captcha try failed
  When  the captcha is still there
  Then  no fourth try starts
  And   the card asks the owner to solve it
```

</details>

Still open: may log pay to solve sign-in captchas by itself? Until someone answers, the plan assumes no.

</details>

<details>
<summary>When the platform refuses the sign-in or locks the account, the sign-in stops and nothing is tried again until the owner says so</summary>

```mermaid
flowchart LR
  R[Platform refuses or locks] --> S[Stopped, with the platform's reason]
  S --> N[No new open, no new try]
  S -->|owner presses Sign in| A[A new sign-in]
```

**Caption:** A refusal ends in one named stage. Only the owner's own press starts another sign-in.

**Tests**

<details>
<summary>Scenario: A locked account stops</summary>

```gherkin
@integration @planned
Scenario: A locked account stops
  Given the platform says the account is locked
  When  the sign-in reads that page
  Then  the stage is stopped
  And   the browser is not opened again
  And   the stored session is unchanged
```

</details>

</details>

<details>
<summary>When the platform's own session appears in the browser, it is saved and the sign-in finishes without a Done press</summary>

```mermaid
sequenceDiagram
  participant O as Owner
  participant B as Browser
  participant S as Sign-in
  O->>B: password, code
  B->>S: session is there
  S->>S: save, close, check
  S->>O: signed in
```

**Caption:** The owner's last action is the password or the code.

**Tests**

<details>
<summary>Scenario: Finishing a code ends the sign-in</summary>

```gherkin
@integration @planned
Scenario: Finishing a code ends the sign-in
  Given the owner types the last digit of the code
  When  the platform sets its session cookies
  Then  the session is saved
  And   the card changes to signed in with no Done press
```

</details>

<details>
<summary>Scenario: A closed window with no session saves nothing</summary>

```gherkin
@integration @planned
Scenario: A closed window with no session saves nothing
  Given the browser holds no session
  When  the owner closes it
  Then  the result is signInNeeded
  And   the stored session is unchanged
```

</details>

</details>

<details>
<summary>Where a platform has a session check, signed in appears only after the platform accepts the saved session</summary>

```mermaid
flowchart LR
  S[Session saved] --> C{Platform accepts it?}
  C -- yes --> Y[signedIn]
  C -- no --> N[signInNeeded]
```

**Caption:** The saved session is tried once against the platform. A save by itself is not a sign-in.

**Tests**

<details>
<summary>Scenario: A saved session the platform refuses is not signed in</summary>

```gherkin
@integration @planned
Scenario: A saved session the platform refuses is not signed in
  Given a session was saved for "demoAccount"
  When  the platform's check answers signed out
  Then  the result is signInNeeded
```

</details>

Still open: should Facebook, which has no session check, say signed in after a save as it does today? Until someone answers, the plan assumes it says "saved, not checked".

</details>

<details>
<summary>An account keeps the same browser profile, device and exit address from its first sign-in onwards</summary>

```mermaid
flowchart LR
  F[First sign-in] --> K[(Account's profile, device, address)]
  K --> R[Later reads and sends]
  K --> A[Next sign-in]
```

**Caption:** Everything reads one stored identity, so the account doesn't look new on each visit.

**Tests**

<details>
<summary>Scenario: The second open looks like the first</summary>

```gherkin
@integration @planned
Scenario: The second open looks like the first
  Given "demoAccount" signed in with device A from address B
  When  its browser opens the next day
  Then  the page sees device A
  And   the exit address is B
```

</details>

<details>
<summary>Scenario: A changed address stops the open</summary>

```gherkin
@integration @planned
Scenario: A changed address stops the open
  Given the account's address is B
  When  the browser would leave from another address
  Then  the browser does not open
  And   the card says the address changed
```

</details>

Still open: should each hosted account get its own proxy? Until someone answers, the plan assumes yes, and no proxy is bought without asking.

</details>

<details>
<summary>An account has one browser at a time, so a second Sign in press shows the browser that is already open</summary>

```mermaid
flowchart LR
  C1[Chat] --> B[(One browser)]
  C2[Console] --> B
```

**Caption:** Two places, one browser. The second press joins the first.

**Tests**

<details>
<summary>Scenario: Chat and console show the same browser</summary>

```gherkin
@integration @planned
Scenario: Chat and console show the same browser
  Given the chat opened a sign-in for "demoAccount"
  When  the owner presses Sign in in the console
  Then  both show the same page
  And   one browser is running
```

</details>

</details>

<details>
<summary>What the owner types never reaches the AI, a log line or the central service's records</summary>

```mermaid
flowchart LR
  T[Typed password] --> R[Relay, passes it on]
  R --> B[Browser on the machine]
  R -. never .-> D[(Central records)]
  B -. never .-> M[AI and log lines]
```

**Caption:** The password passes through the relay to the browser. Dotted lines are places it must never appear.

**Tests**

<details>
<summary>Scenario: A typed password leaves no trace outside the machine</summary>

```gherkin
@integration @planned
Scenario: A typed password leaves no trace outside the machine
  Given the owner types "example-pass-1" in the live view
  When  the sign-in ends
  Then  no console event, log line or tool answer contains "example-pass-1"
  And   no central database row contains it
```

</details>

Still open: should the machine's private network recording drop the typed password? Until someone answers, the plan assumes yes, after the sign-in ends.

</details>

<details>
<summary>Closing the chat or the card loses nothing: for 30 minutes, Sign in returns to the same page</summary>

```mermaid
flowchart LR
  A[Sign-in under way] --> X[Card closed]
  X -->|within 30 minutes| A
  X -->|later| N[A new sign-in]
```

**Caption:** The browser keeps running without the card. After 30 minutes the sign-in starts again.

**Tests**

<details>
<summary>Scenario: Coming back after five minutes</summary>

```gherkin
@integration @planned
Scenario: Coming back after five minutes
  Given the owner closed the card on the code page
  When  the owner presses Sign in five minutes later
  Then  the code page shows again
  And   no second browser opened
```

</details>

</details>

# Glossary

<details>
<summary>Glossary</summary>

Shared vocabulary for humans and agents.

## Sign-in

**Live view**:
The account's real browser page, streamed into the chat or console, that takes the owner's clicks and typing.
_Avoid_: viewer, screencast

**Session**:
What the platform gives a browser after a sign-in, such as X's `auth_token` cookie.
_Avoid_: login, token

**Session check**:
One request to the platform with the saved **session** that answers signed in or signed out.

**Stage**:
The named step a sign-in is on, such as `opening`, `waitingForOwner` or the proposed `captchaShown`.

**Solver**:
A paid service that clears a captcha, such as CaptchaKraken or 2Captcha.

**Hosted machine**:
The Fly.io computer that runs log for one team.

**Exit address**:
The internet address a platform sees for the browser: the machine's own, or its proxy's.

## Browsers

**Camoufox**:
The Firefox-based browser log uses by default. Its makers renamed it Camoucat.

**Camouwolf**:
The Chromium-based browser from CamouBrowser. log can already open it.

## Checking

**Invariant**:
A rule about what the code does that must hold in every case, checked by its **tests** and, where the tools allow, by a **formal spec** or **formal model**.
_Avoid_: property, guarantee, promise

**Test**:
One concrete example of an **invariant**, with real values, checked against a **formal spec**, a **formal model**, or the running app.
_Avoid_: SPOT

**Formal spec**:
The contract written on the code itself and proven against it.

**Formal model**:
A description of the code's behaviour in a modelling language, checked in place of the code.

## Relationships

- An account has one browser, one device and one **exit address**.
- A sign-in has one **stage** at a time.

## Flagged ambiguities

- "CamouBrowsers" is the group that makes the browsers. Settled: the plan says **Camoufox** or **Camouwolf**.

## Trusted Computing Base

**Platform pages and answers** *(assumed)*:
The platform's session check tells the truth about the session. → [`machine.ts`](https://github.com/matthewdonsemail-lab/log/blob/6b1cbf02fcd21dec1f835333fc0566a2e763234a/src/platformKit/signIn/machine.ts#L37-L132)

**Browser** *(assumed)*:
The browser keeps its profile and shows the page the live view streams. → [`browserViewer.py`](https://github.com/matthewdonsemail-lab/log/blob/6b1cbf02fcd21dec1f835333fc0566a2e763234a/python/browser/browserViewer.py#L284-L302)

</details>
