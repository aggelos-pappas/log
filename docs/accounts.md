# Add your accounts

Every account needs two things: a name log knows it by, and a signed-in session. You add the account once, sign it in, then check it.

You don't sign in to log itself: your accounts live on your machine, and each one signs in on its own platform.

## The quick way

```bash
log launch
```

Pick **Set up log** to choose your platforms and extensions, or **Add an account and sign it in** to set up one account. X, LinkedIn and Slack use a masked cookie prompt. Reddit, Discord, Instagram and TikTok show the steps to finish signing in from the account's browser. Facebook uses its connect command. **Sign in an account you added**, **Check an account** and **Connect your agent** are in the same menu.

## 1. Add the account

Accounts live on your machine, in `~/.logCli/localAccounts.json`.

```bash
log localAccount add --platform twitter --account yourhandle
log localAccount list
```

`--platform` accepts `facebook`, `twitter`, `reddit`, `discord`, `linkedin`, `slack`, `instagram` and `tiktok`. Use the TikTok handle without `@` as the account name. Camoufox is the default browser. If the account has an AdsPower profile, link it with `--adsPower <profileId>`. Facebook accounts also need `--proxy`, `--home <country code>` and `--city`.

Saving cookies adds X, LinkedIn and Slack accounts directly.

## 2. Sign it in

### X, LinkedIn and Slack: paste your session

1. Open the site in a browser where the account is signed in.
2. Export its cookies with a cookie-export browser extension.
3. Run the command and paste the values into the masked prompt.

```bash
log twitter cookies save --account yourhandle
log linkedin cookies save --account your-public-id
log slack cookies save --account yourname
```

X asks for `auth_token`, `ct0` and `twid`. LinkedIn asks for `li_at` and `JSESSIONID`, and `--account` is the part after `linkedin.com/in/`. Slack asks for the `d` value. log checks the cookies with the platform before it saves them. They're never shown or passed as flags.

### Reddit, Discord, Instagram and TikTok browser sign-in

Open the account's own browser, sign in by hand, then stop it. The session is saved when it stops.

```bash
log inspect start --account yourname --window visible --noIdleMouse
# sign in in the window that opens
log inspect do stop --account yourname
```

If Reddit opens a Google sign-in window or tab, finish signing in there and return to Reddit before stopping inspect.

### Facebook: connect

```bash
log facebook connect --account yourname
```

This opens the account's browser through its proxy and signs in. If the platform asks for something only you can give, finish it in the window.

## 3. Check it

```bash
log twitter session check --account yourhandle
```

For TikTok, run `log tiktok session check --account yourhandle` after closing the sign-in recording with `log inspect do stop`. Reddit, Discord, LinkedIn, Slack and Instagram also use `log <platform> session check`. Facebook checks its session when it connects. If the check reports `loggedOut`, sign in again.

## Many accounts

The local file holds as many accounts as you like. `LOG_LOCAL_ACCOUNTS` moves the file. log used to keep accounts in Twenty; it no longer does. The Marketplace listings, groups and conversations that were kept there are retired (#339). The details: [Local accounts](specs/localAccounts.md).

Next: [connect your agent](mcp.md).

## Related

- Up: [log's README](../README.md)
- Start here, in order: [Install](install.md) · [Add an account](accounts.md) · [Connect your agent](mcp.md) · [What log does, and what it never does](trust.md)
- Then: [Use cases, the plays step by step](useCases/README.md) · [Your agent app](harnesses/README.md) · [What you can do on each platform](platformGuides/x.md) · [Every command and tool](reference.md) · [How log works](howItWorks.md)
