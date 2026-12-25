# Hosted workspaces

Related: [docs index](README.md), [Connect your agent](mcp.md), [Deployment](deployment.md).

A team that picks a plan in the console's Subscription page gets log on a machine of its own, always on, with nothing to install. It is the third workspace provider beside `ownCloud` (a team's own computer or server) and `boat`, and it reaches the console and the hosted MCP the same way `ownCloud` does: through the outbound bridge (`log runtime connect`). The machine has no public port and no token of its own.

## The flow

1. **Plan.** A team owner picks Solo ($49, 3 accounts), Pro ($99, 10) or Agency ($299, 30) on `/console/subscription`. `POST /api/v1/teams/{teamId}/billing/checkout` opens Stripe Checkout (the price is made once per plan, by its lookup key `log_hosted_<plan>_monthly_usd`).
2. **Paid.** Stripe calls `POST /api/v1/billing/stripeWebhook` (signature checked, each event kept once in `stripeEvents`). `checkout.session.completed` sets the team's `teamSubscriptions` row to `active`.
3. **Start.** The owner presses Start hosted workspace: `POST /api/v1/teams/{teamId}/workspaces {"provider":"hosted"}`. It is refused without an active plan (`forbidden`), when the team already has one (`conflict`, held by the unique index `ixWorkspacesOneHosted`, so two requests at once still make one machine), and when the service has no Fly or Stripe settings (`providerUnavailable`). The control service makes the workspace, a one-time pairing whose challenge proof only it and the machine know, and then, in the background, the Fly app `logw-<workspace id>`: its secrets (origin, pairing token, proof, installation id, a fresh `LOG_STORE_PASSPHRASE`), an encrypted 3 GB volume and one shared-cpu 1 GB machine running `HOSTED_IMAGE`.
4. **Pair.** The machine boots `docker/hostedWorkspace/boot.sh`: it starts the virtual display the account browsers open on, writes the pairing it was handed into `$LOG_HOME/runtime/pairing.json`, redeems it with `log runtime pair`, and hands over to `heartbeat.sh`, which keeps `log runtime connect` open and up to date (see below). The credential lives on its volume, so a restart reconnects without pairing again.
5. **Use.** Console pages and AI clients on the hosted MCP reach it through the bridge, signed dispatches as for any runtime.
6. **Unpaid, paid again, canceled.** `customer.subscription.updated` to `past_due`, `unpaid` or `paused` stops the team's machine; back to `active` starts it; `customer.subscription.deleted` stops it. The volume stays, so nothing is lost while it is stopped. An event counts as settled (`stripeEvents.settledAt`) only once Fly has taken the stop or start. If Fly doesn't answer, the webhook answers 503, Stripe delivers the event again, and that delivery sets the machine to what the team's plan says by then, so an old event never stops a team that has paid since.
7. **Change or cancel.** `POST .../billing/portal` opens Stripe's portal with log's own configuration (made once, found by its metadata `app: logHosted`): cancel at the end of the paid month, switch between the three plans, change the card, see invoices. The plan here follows the price Stripe reports, and `cancelsAt` says when a canceled plan ends. The renewal date is read from Stripe when it is missing or past. A team with a payment due can't open a second checkout.
8. **Account limit.** On a cloud machine the console refuses a new account (`planLimitReached`) once the plan's number of accounts is signed in. Signing in again to an account it has is always allowed, and signed-out accounts don't count. An extension import doesn't name its account, so at the limit it is allowed only on a platform the machine already has.
9. **A start that failed.** A machine that never paired (its start failed, or 15 minutes passed) shows as `incompatible`, and asking for a hosted workspace again replaces it.
10. **The machine's credential** lasts 90 days from its last contact, so one in use never runs out.
11. **Remove.** Revoking a hosted workspace (`POST .../workspaces/{id}/revoke`) closes its bridge and deletes its Fly app and volume.

## Settings

| Variable | What |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe key that makes prices, checkout and portal sessions |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the webhook endpoint for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` |
| `FLY_API_TOKEN` | Fly org token that creates and deletes the `logw-` apps |
| `FLY_ORG` | Fly org, default `personal` |
| `HOSTED_IMAGE` | The image built from `docker/hostedWorkspace/Dockerfile` |
| `HOSTED_REGION` | Fly region, default `sjc` |

Without all four of the first, billing says it is not open and hosted workspaces are refused; nothing else changes. The migration `hostedWorkspaces` adds `hosted` to `workspaceProvider` and the two tables; `hostedSettled` adds `settledAt` and the one-hosted-workspace index.

## How a hosted machine gets new log code

The machine updates itself. It needs no Fly token, GitHub secret or redeploy.

- **Where log runs:** on first boot, `docker/hostedWorkspace/heartbeat.sh` installs `@listeningkit/log` from npm onto the volume (`BUN_INSTALL=/data/.bun`) and runs `log runtime connect` from there. log sees that as a `bunGlobal` install, which `log update` knows how to update. If the npm install fails, the machine runs the image's own copy in `/app` and tries the install again on the next beat.
- **Where updates come from:** every push to `main` that passes `check` is published to npm under the `next` tag by the `nightly` workflow. The image sets `LOG_TRACK=nightly`, so a machine follows `next`. Set `LOG_TRACK=stable` to follow only releases (`latest`).
- **The heartbeat:** every `LOG_UPDATE_EVERY_SECONDS` (600 by default), it runs `log update --apply --approvedBy hostedHeartbeat`. That's the same routine as a local update:
  - It waits for a running job or a sending queue to finish, and refuses if one doesn't.
  - It stops the watchers and browsers, installs the new version, verifies it, and rolls back on failure.
  - It starts the watchers and browsers again.
  - When the installed version changed, the heartbeat stops `runtime connect` and starts it on the new code. The bridge reconnects without pairing again.
  - If `runtime connect` exits, the next beat starts it again.

**What a heartbeat can't bring:** changes to the image itself (the Camoufox version, system packages, the Python packages installed into `/app/.venv`). Those still need a rebuilt image (below) and a new `HOSTED_IMAGE`. Machines made earlier keep their image until it's changed on them.

## Building the image by hand

From the repo root, with the Fly CLI signed in:

```sh
flyctl deploy . --app <image app> --dockerfile docker/hostedWorkspace/Dockerfile --build-only --push --image-label <label> --remote-only
```

It builds X Chat's `chat_xdk` for Linux from `vendor/chatXdk` (with juicebox-sdk 0.3.7 beside it) and installs the Python engines' dependencies. 462 MB before the browser.

## The account's browser on the machine

The machine runs each account's own browser, as a local install does, so signing in through the live view and the browser check work there too (issue #600). The image installs Camoufox 0.5.8 with its GeoIP data, Playwright 1.60 and Firefox's system libraries, and fetches the Camoufox build (through `python/browser/camoufoxSource.py`, so `LOG_CAMOUFOX_SOURCE` still picks the release source). Launches stay headed, as `proxyGate` requires: `boot.sh` starts Xvfb on `:99` (1440x900) before the heartbeat starts `log runtime connect`, and the image sets `DISPLAY=:99` and `LOG_BROWSER_WINDOW=visible`, since nobody sees that display and the live view streams it. A session saved from the browser (`repl saveState`) goes into log.db under `$LOG_HOME`, on the volume.

The machine is still one shared CPU with 1 GB (`hostedFly.provision`). That size hasn't been checked with a browser open.

`Dockerfile.dockerignore` keeps every `.env` file, key file and private folder out of the image. Add any new private path there as well as to `.gitignore`.

## Signing in on a hosted machine

A person can sign an account in from the console or from the sign-in card in their AI chat. Both open the account's own browser on the team's machine, show its page as pictures and pass clicks and typing back. This needs a browser in the machine's image, a control service that lists `showAroundRead`, and a log on the machine that has it too.

## Checked live

On 2026-12-16 a local control service behind a temporary tunnel made a hosted workspace for a paid test team: the Fly machine started in 20 s, paired 3 s after boot, its bridge connected 4 s later, and the console's connections and usage pages answered through it in about 0.3 s. A signed `past_due` webhook stopped the machine, `active` started it and it reconnected without pairing again, and revoking it deleted the Fly app.
