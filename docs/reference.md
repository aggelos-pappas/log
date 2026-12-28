# Reference: every command, MCP tool and hook

Generated from the code by `bun run docs:build`, so it always matches what `log` does. The README covers why and how to start; this is the full list.

<!-- surface:start · written by `bun run docs:build` from the code. Not edited by hand. -->
## Commands, MCP tools and hooks

log-cli is platform-agnostic: 12 platforms so far, Facebook (22 commands of its own), X (21 commands of its own), Reddit (5 commands of its own), Discord (16 commands of its own), LinkedIn (12 commands of its own), Slack (9 commands of its own), Instagram (9 commands of its own), TikTok (6 commands of its own), YouTube (4 commands of its own), Fiverr (1 command of its own), Telegram (7 commands of its own), Gmail (7 commands of its own), and a new one is made by `log new platform <name>` (rule 83). A command that acts on one platform names it first, `log <platform> <command> …` (`log facebook listings`, `log twitter session`, `log reddit session`, `log discord session`, `log linkedin session`, `log slack session`, `log instagram session`, `log tiktok session`, `log youtube session`, `log fiverr session`, `log telegram session`, `log gmail session`), in every form; one that works on any platform takes none (the Platform column, rule 63).
Each command runs on the platform's direct API first where it has one, and on the account's browser otherwise (the Engine and Browser columns). log-cli is browser-agnostic too: each account's browser is a driver (AdsPower first, Camoufox kept, more browser providers to come), and every driver opens through the same gates.
Every command is a CLI command (`log [<platform>] <command>`) and, unless it only works in a terminal, an MCP tool on the `log` server (Facebook's take the command's name, every other platform's start with the platform: `twitterReply`, `redditSessionCheck`).
The same hooks fire whether it runs from a shell or over MCP, and both write the same live log, `~/.logCli/mcp/<day>.log`.
This section and `docs/diagrams/*.mmd` are generated from the code (`COMMANDS`, `AGENT_HOOKS`, `PAGE_STATES`, the saved flows) by `bun run docs:build`.
`bun run check:docs` (lefthook pre-commit and pre-push) refuses a commit where they differ (rule 56).

### The platforms

log-cli is platform-agnostic: each platform is a row in `PLATFORMS` and `PLATFORM_SITES` (`src/cli/runner/helpers/platforms.ts`), with its direct-API client from `DIRECT_ROUTES` (`src/directApi/engine`) and its browser path, with or without a proxy. A new one is made by `log new platform <name>` (rule 83).

```mermaid
flowchart LR
  accounts[("Account store socialAccounts: one row per account, its platform, session and proxy")]
  api["The platform's internal API: its own answer decides (rule 73)"]
  drivers["The account's browser: AdsPower or Camoufox, through the driver (The browser layer)"]
  p_facebook["Facebook (FACEBOOK): 22 commands of its own"]
  accounts --> p_facebook
  p_facebook -->|"direct API: facebook read"| e_fbk["fbk (vendor/fbk): the saved session, a governor per account"]
  e_fbk --> api
  p_facebook -->|"browser: facebook doctor, facebook connect, facebook profile, facebook host, facebook join, facebook read, facebook poll, facebook check, facebook scan, facebook status, facebook watch, facebook publish, facebook campaign"| b_facebook["Facebook's browser path: its proxy in the account's home country (rule 12)"]
  b_facebook --> drivers
  p_twitter["X (TWITTER): 21 commands of its own"]
  accounts --> p_twitter
  p_twitter -->|"direct API: twitter session, twitter follows, twitter dms, twitter chat, twitter cookies, twitter followers, twitter posts, twitter own, twitter notifications, twitter reply, twitter quote, twitter post, twitter like, twitter list, twitter repost, twitter delete, twitter follow, twitter dm, twitter react, twitter queue, twitter voice"| e_twikit["twikit (vendor/twikit): the saved session, a governor per account"]
  e_twikit --> api
  p_twitter -->|"browser: the any-platform commands"| b_twitter["X's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_twitter --> drivers
  p_reddit["Reddit (REDDIT): 5 commands of its own"]
  accounts --> p_reddit
  p_reddit -->|"direct API: reddit session, reddit read, reddit post, reddit reply, reddit vote"| e_reverseChud["reverseChud (vendor/reverseChud): the saved session, a governor per account"]
  e_reverseChud --> api
  p_reddit -->|"browser: the any-platform commands"| b_reddit["Reddit's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_reddit --> drivers
  p_discord["Discord (DISCORD): 16 commands of its own"]
  accounts --> p_discord
  p_discord -->|"direct API: discord session, discord secrets, discord chats, discord servers, discord channels, discord away, discord room, discord posts, discord search, discord read, discord watch, discord send, discord delete, discord friend, discord react, discord voice"| e_endcord["endcord (vendor/endcord): the saved session, a governor per account"]
  e_endcord --> api
  p_discord -->|"browser: the any-platform commands"| b_discord["Discord's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_discord --> drivers
  p_linkedin["LinkedIn (LINKEDIN): 12 commands of its own"]
  accounts --> p_linkedin
  p_linkedin -->|"direct API: linkedin session, linkedin cookies, linkedin post, linkedin delete, linkedin suggestions, linkedin connect, linkedin like, linkedin repost, linkedin message, linkedin inbox, linkedin posts, linkedin messages"| e_openLinkedinApi["openLinkedinApi (vendor/openLinkedinApi): the saved session, a governor per account"]
  e_openLinkedinApi --> api
  p_linkedin -->|"browser: the any-platform commands"| b_linkedin["LinkedIn's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_linkedin --> drivers
  p_slack["Slack (SLACK): 9 commands of its own"]
  accounts --> p_slack
  p_slack -->|"direct API: slack session, slack workspaces, slack chats, slack read, slack watch, slack send, slack cookies, slack react, slack voice"| e_gabrielSlack["gabrielSlack (vendor/gabrielSlack): the saved session, a governor per account"]
  e_gabrielSlack --> api
  p_slack -->|"browser: the any-platform commands"| b_slack["Slack's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_slack --> drivers
  p_instagram["Instagram (INSTAGRAM): 9 commands of its own"]
  accounts --> p_instagram
  p_instagram -->|"direct API: instagram session, instagram dms, instagram send, instagram watch, instagram post, instagram profile, instagram comment, instagram react, instagram voice"| e_instagrapi["instagrapi (vendor/instagrapi): the saved session, a governor per account"]
  e_instagrapi --> api
  p_instagram -->|"browser: the any-platform commands"| b_instagram["Instagram's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_instagram --> drivers
  p_tiktok["TikTok (TIKTOK): 6 commands of its own"]
  accounts --> p_tiktok
  p_tiktok -->|"direct API: tiktok session, tiktok stats, tiktok post, tiktok delete"| e_shared_inspect_browser["shared inspect browser"]
  e_shared_inspect_browser --> api
  p_tiktok -->|"direct API: tiktok session, tiktok stats, tiktok post, tiktok delete"| e_bundled_omkarcloud_tiktok_scraper["bundled omkarcloud/tiktok-scraper"]
  e_bundled_omkarcloud_tiktok_scraper --> api
  p_tiktok -->|"direct API: tiktok session, tiktok stats, tiktok post, tiktok delete"| e_tiktokApi__curl_cffi__TikTok_Studio_calls_["tiktokApi (curl_cffi, TikTok Studio calls)"]
  e_tiktokApi__curl_cffi__TikTok_Studio_calls_ --> api
  p_tiktok -->|"browser: the any-platform commands"| b_tiktok["TikTok's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_tiktok --> drivers
  p_youtube["YouTube (YOUTUBE): 4 commands of its own"]
  accounts --> p_youtube
  p_youtube -->|"direct API: youtube session, youtube post, youtube delete, youtube cookies"| e_youtubeApi__curl_cffi__YouTube_Studio_calls_["youtubeApi (curl_cffi, YouTube Studio calls)"]
  e_youtubeApi__curl_cffi__YouTube_Studio_calls_ --> api
  p_youtube -->|"direct API: youtube session, youtube post, youtube delete, youtube cookies"| e_youtubeApi__curl_cffi__for_the_session_check__then_the_youtubeDelete_browser_flow["youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow"]
  e_youtubeApi__curl_cffi__for_the_session_check__then_the_youtubeDelete_browser_flow --> api
  p_youtube -->|"direct API: youtube session, youtube post, youtube delete, youtube cookies"| e_youtubeApi__curl_cffi__for_the_session_check__then_the_youtubePublish_browser_flow["youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow"]
  e_youtubeApi__curl_cffi__for_the_session_check__then_the_youtubePublish_browser_flow --> api
  p_youtube -->|"browser: the any-platform commands"| b_youtube["YouTube's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_youtube --> drivers
  p_fiverr["Fiverr (FIVERR): 1 command of its own"]
  accounts --> p_fiverr
  p_fiverr -->|"direct API: fiverr session"| e_no_client_vendored_yet["no client vendored yet"]
  e_no_client_vendored_yet --> api
  p_fiverr -->|"browser: the any-platform commands"| b_fiverr["Fiverr's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_fiverr --> drivers
  p_telegram["Telegram (TELEGRAM): 7 commands of its own"]
  accounts --> p_telegram
  p_telegram -->|"direct API: telegram session, telegram chats, telegram read, telegram group, telegram api, telegram watch, telegram send"| e_telegramClient["telegramClient (vendor/telegramClient): the saved session, a governor per account"]
  e_telegramClient --> api
  p_telegram -->|"direct API: telegram session, telegram chats, telegram read, telegram group, telegram api, telegram watch, telegram send"| e_telegramClient__Telegram_Web_A_schema_["telegramClient (Telegram Web A schema)"]
  e_telegramClient__Telegram_Web_A_schema_ --> api
  p_telegram -->|"browser: the any-platform commands"| b_telegram["Telegram's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_telegram --> drivers
  p_gmail["Gmail (GMAIL): 7 commands of its own"]
  accounts --> p_gmail
  p_gmail -->|"direct API: gmail session, gmail list, gmail read, gmail send, gmail reply, gmail change, gmail watch"| e_working__workingGmail__a_Python_port_["working (workingGmail, a Python port)"]
  e_working__workingGmail__a_Python_port_ --> api
  p_gmail -->|"browser: the any-platform commands"| b_gmail["Gmail's browser path: no proxy: this machine's own exit, the profile's timezone follows it (rule 84)"]
  b_gmail --> drivers
  anyB["Any platform with a browser path: inspect, flow, #lt;platform#gt; warmup"]
  anyB --> b_facebook
  anyB --> b_twitter
  anyB --> b_reddit
  anyB --> b_discord
  anyB --> b_linkedin
  anyB --> b_slack
  anyB --> b_instagram
  anyB --> b_tiktok
  anyB --> b_youtube
  anyB --> b_fiverr
  anyB --> b_telegram
  anyB --> b_gmail
  anyN["Any platform, no browser: launch, setup, console, credentials, adsPower, localAccount, accounts, repl, proxy, errors, graph, capture, router, runs, storage, version, update, models, relate, people, network, timing, tool, inbox, harness, appHost, media, browsers, browser, report, job, voice, search, index, facts, memory, runtime, memelord, treg, balance, governor, sessions, chats, messages, watchers, desktop, voiceNotes, clone, transcribe, new, platform, saidBy"]
  anyN -.-> accounts
  newP["log new platform name: one more platform, wired whole (rule 83)"] -.-> accounts
  drivers --> api
```

Source: [`docs/diagrams/platforms.mmd`](diagrams/platforms.mmd).

### The browser layer

log-cli is browser-agnostic: each account's browser is a driver picked from the account store, AdsPower first, and every driver opens through the same gates. Whether the gate needs a proxy is the platform's (`PLATFORM_SITES`). From `BROWSER_DRIVERS` (`src/browser/driver`) and `commandBrowser` (`src/browser/run`).

```mermaid
flowchart LR
  accounts["Account store socialAccounts: platform, browserDriver, adsPowerProfileId"]
  pick{"driverNameOf"}
  gates["Every driver: the proxy gate (Facebook: a proxy in the home country, rule 12. X, Reddit, Discord, LinkedIn, Slack, Instagram, TikTok, YouTube, Fiverr, Telegram, Gmail: no proxy, rule 84), self-check, HAR, human mouse (rules 17, 22, 32)"]
  session["One Playwright context: python/browser/browserDriver.py"]
  accounts --> pick
  pick -->|"browserDriver camoufox, or nothing set"| d_camoufox["camoufox"]
  pick -->|"a linked profile, or browserDriver adsPower"| d_adsPower["adsPower"]
  pick -->|"browserDriver brave, or LOG_BROWSER_DRIVER=brave"| d_brave["brave"]
  pick -->|"browserDriver camouwolf, or LOG_BROWSER_DRIVER=camouwolf"| d_camouwolf["camouwolf"]
  d_camoufox --> gates
  d_adsPower --> gates
  d_brave --> gates
  d_camouwolf --> gates
  more["Next browser provider: one more driver (src/browser/name), rule 44"] -.-> gates
  gates --> session
  account["On the account's browser: facebook host, inspect, flow, #lt;platform#gt; warmup, facebook join, facebook read, facebook poll, facebook check, reddit read, discord read, slack read, telegram read, gmail read"]
  camoufox["Camoufox only, not on the driver yet: facebook doctor, facebook connect, facebook profile, facebook scan, facebook status, facebook watch, facebook publish, facebook campaign, discord watch, linkedin connect, slack watch, instagram watch, instagram profile, telegram watch, gmail watch"]
  session --> account
  camoufox -.->|"launches Camoufox itself"| d_camoufox
```

Source: [`docs/diagrams/browsers.mmd`](diagrams/browsers.mmd).

- **The account's browser, through the driver:** `facebook host`, `inspect`, `flow`, `<platform> warmup`, `facebook join`, `facebook read`, `facebook poll`, `facebook check`, `reddit read`, `discord read`, `slack read`, `telegram read`, `gmail read`. They run on whichever browser the account uses: whatever `socialAccounts.browserDriver` names (Camoufox, AdsPower, Brave, Camouwolf), else AdsPower when it has a linked profile (`socialAccounts.adsPowerProfileId`), else `LOG_BROWSER_DRIVER`, else Camoufox.
- **Camoufox only, not on the driver yet:** `facebook doctor`, `facebook connect`, `facebook profile`, `facebook scan`, `facebook status`, `facebook watch`, `facebook publish`, `facebook campaign`, `discord watch`, `linkedin connect`, `slack watch`, `instagram watch`, `instagram profile`, `telegram watch`, `gmail watch`. They launch Camoufox themselves (facebook-camofox-client's worker, or the publish, connect and profile sessions), so on an AdsPower account they don't open its AdsPower profile. Moving one onto the driver is moving it into `OPENER_ACTIONS` (`src/browser/run`).
- **No browser:** `launch`, `setup`, `console`, `credentials`, `facebook listings`, `facebook listing`, `facebook accounts`, `facebook account`, `adsPower`, `localAccount`, `accounts`, `facebook lifecycle`, `facebook preflight`, `repl`, `proxy`, `facebook conversations`, `facebook conversation`, `facebook messenger`, `errors`, `graph`, `capture`, `router`, `runs`, `storage`, `version`, `update`, `models`, `relate`, `people`, `network`, `timing`, `tool`, `inbox`, `harness`, `appHost`, `media`, `browsers`, `browser`, `report`, `job`, `twitter session`, `twitter follows`, `twitter dms`, `twitter chat`, `twitter cookies`, `voice`, `search`, `index`, `facts`, `memory`, `runtime`, `memelord`, `treg`, `balance`, `governor`, `sessions`, `chats`, `messages`, `watchers`, `desktop`, `voiceNotes`, `clone`, `transcribe`, `twitter followers`, `twitter posts`, `twitter own`, `twitter notifications`, `twitter reply`, `twitter quote`, `twitter post`, `twitter like`, `twitter list`, `twitter repost`, `twitter delete`, `twitter follow`, `twitter dm`, `twitter react`, `twitter queue`, `new`, `platform`, `reddit session`, `reddit post`, `reddit reply`, `reddit vote`, `discord session`, `discord secrets`, `discord chats`, `discord servers`, `discord channels`, `discord away`, `discord room`, `discord posts`, `discord search`, `discord send`, `discord delete`, `discord friend`, `discord react`, `discord voice`, `linkedin session`, `linkedin cookies`, `linkedin post`, `linkedin delete`, `linkedin suggestions`, `linkedin like`, `linkedin repost`, `linkedin message`, `linkedin inbox`, `linkedin posts`, `linkedin messages`, `slack session`, `slack workspaces`, `slack chats`, `slack send`, `slack cookies`, `slack react`, `slack voice`, `instagram session`, `instagram dms`, `instagram send`, `instagram post`, `instagram comment`, `instagram react`, `instagram voice`, `twitter voice`, `tiktok session`, `saidBy`, `tiktok stats`, `tiktok post`, `tiktok delete`, `tiktok search`, `tiktok scrape`, `youtube session`, `youtube post`, `youtube delete`, `youtube cookies`, `fiverr session`, `telegram session`, `telegram chats`, `telegram group`, `telegram api`, `telegram send`, `gmail session`, `gmail list`, `gmail send`, `gmail reply`, `gmail change`.

Each browser's capabilities, built or not: [`docs/browsers.md`](browsers.md) (generated, `bun run check:browsers`). AdsPower's setup: [`docs/adsPower.md`](adsPower.md).

### Engines: the direct API first, the browser behind it

A command on the direct-API engine calls the platform's internal API with the account's saved session, paced by its own governor, and opens no browser. Each platform has its own vendored client: Facebook through fbk (`vendor/fbk`), X through twikit (`vendor/twikit`), Reddit through reverseChud (`vendor/reverseChud`), Discord through endcord (`vendor/endcord`), LinkedIn through openLinkedinApi (`vendor/openLinkedinApi`), Slack through gabrielSlack (`vendor/gabrielSlack`), Instagram through instagrapi (`vendor/instagrapi`), TikTok through shared inspect browser (`vendor/shared inspect browser`), bundled omkarcloud/tiktok-scraper (`vendor/bundled omkarcloud/tiktok-scraper`), tiktokApi (curl_cffi, TikTok Studio calls) (`vendor/tiktokApi (curl_cffi, TikTok Studio calls)`), YouTube through youtubeApi (curl_cffi, YouTube Studio calls) (`vendor/youtubeApi (curl_cffi, YouTube Studio calls)`), youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow (`vendor/youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow`), youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow (`vendor/youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow`), Fiverr through no client vendored yet (`vendor/no client vendored yet`), Telegram through telegramClient (`vendor/telegramClient`), telegramClient (Telegram Web A schema) (`vendor/telegramClient (Telegram Web A schema)`), Gmail through working (workingGmail, a Python port) (`vendor/working (workingGmail, a Python port)`). Every one reaches the network through one pinned browser-impersonating session: curl_cffi for the Python clients (`check:twikitTransport`), wreq-js for reverseChud (`check:reverseChudTransport`). Which engine runs each command is code (`DIRECT_ROUTES` and `commandEngine` in `src/directApi/engine`), and this section, the Engine column and every MCP tool's description are generated from it (17 clients, 96 commands).

**Facebook.** Facebook's own page decides, not accountStatus: loggedIn reads; checkpoint stops and deactivates the account; loggedOut or accountWarning hands over to the browser path. Each account has its own governor (gaps of 4 s or more, 120 an hour, 500 a day, 40 writes a day, a 15-minute pause on a soft block, 6 hours on a checkpoint) and its result is written to socialAccounts.sessionState.

- `log facebook read`: the direct-API engine first (fbk groups.feed_read, no browser) for read group without --live on a numeric group id, when the account has a saved c_user + xs session, a proxy in its home country.

**X.** X's own answer decides: the session check's HTTP status first (401 or 403 is loggedOut, 200 or 404 loggedIn), then the call's own answer, read into one event (sent, dropped, throttled, dailyLimit, gone, automated, duplicate, sessionDead, restricted). Each account has its own governor under ~/.logCli/twitter/<account> (sends count as writes, 240 a day), refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log twitter session`: the direct-API engine only (twikit, vendored in vendor/twikit, account.ping for the session check; no browser; direct unless the account has a proxy, rule 80).
- `log twitter follows`: the direct-API engine only (twikit, vendored in vendor/twikit, friendships.show for the follows read; no browser; direct unless the account has a proxy, rule 80).
- `log twitter dms`: the direct-API engine only (twikit, vendored in vendor/twikit, messages.inbox for the dms read (the inbox, or one conversation); no browser; direct unless the account has a proxy, rule 80).
- `log twitter chat`: the direct-API engine only (twikit, vendored in vendor/twikit, xchat.unlock_xchat for the chat pin (the PIN is checked against Juicebox before it is saved), chat watch (X pushes each message over wss://chat-ws.x.com, nothing polled); no browser; direct unless the account has a proxy, rule 80).
- `log twitter cookies`: the direct-API engine only (twikit, vendored in vendor/twikit, account.ping for the cookies save (the cookies are checked with X before they are saved); no browser; direct unless the account has a proxy, rule 80).
- `log twitter followers`: the direct-API engine only (twikit, vendored in vendor/twikit, friendships.followers for the followers read; no browser; direct unless the account has a proxy, rule 80).
- `log twitter posts`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.get_user_tweets for the posts read; no browser; direct unless the account has a proxy, rule 80).
- `log twitter own`: the direct-API engine only (twikit, vendored in vendor/twikit, own activity.get_user_tweets for the the owner's own replies, likes and follows read; no browser; direct unless the account has a proxy, rule 80).
- `log twitter notifications`: the direct-API engine only (twikit, vendored in vendor/twikit, notifications.get_notifications_page for the notifications read (new, or back through the history with --full); no browser; direct unless the account has a proxy, rule 80).
- `log twitter reply`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.create_tweet for the reply; no browser; direct unless the account has a proxy, rule 80).
- `log twitter quote`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.create_tweet for the quote; no browser; direct unless the account has a proxy, rule 80).
- `log twitter post`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.create_tweet for the post (media uploaded first with upload_media); no browser; direct unless the account has a proxy, rule 80).
- `log twitter like`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.favorite_tweet for the like; no browser; direct unless the account has a proxy, rule 80).
- `log twitter list`: the direct-API engine only (twikit, vendored in vendor/twikit, lists.get_lists, create_list, add_list_member for the list show, list create --live, list add --live; no browser; direct unless the account has a proxy, rule 80).
- `log twitter repost`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.retweet for the repost; no browser; direct unless the account has a proxy, rule 80).
- `log twitter delete`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.delete_tweet for the delete; no browser; direct unless the account has a proxy, rule 80).
- `log twitter follow`: the direct-API engine only (twikit, vendored in vendor/twikit, users.follow_user for the follow; no browser; direct unless the account has a proxy, rule 80).
- `log twitter dm`: the direct-API engine only (twikit, vendored in vendor/twikit, messages.send_dm for the dm; no browser; direct unless the account has a proxy, rule 80).
- `log twitter react`: the direct-API engine only (twikit, vendored in vendor/twikit, messages.add_reaction_to_message for the react --live (--remove takes it off); no browser; direct unless the account has a proxy, rule 80).
- `log twitter queue`: the direct-API engine only (twikit, vendored in vendor/twikit, tweets.create_tweet for the queue run --live (each like and reply); no browser; direct unless the account has a proxy, rule 80).
- `log twitter voice`: the direct-API engine only (twikit, vendored in vendor/twikit, messages.SendMessageCreateMutation for the voice --live (a voice note in the voice cloned from the owner, encrypted with chat-xdk and sent as an X Chat AUDIO attachment); no browser; direct unless the account has a proxy, rule 80).

**Reddit.** Reddit's own answer decides. Each account has its own governor under ~/.logCli/reddit/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log reddit session`: the direct-API engine only (reverseChud, vendored in vendor/reverseChud, account.ping for the session check; no browser).
- `log reddit read`: the direct-API engine only (reverseChud, vendored in vendor/reverseChud, account.posts for the subreddits, posts, the home feed and one post; no browser).
- `log reddit post`: the direct-API engine only (reverseChud, vendored in vendor/reverseChud, posts.create for the a text post; no browser).
- `log reddit reply`: the direct-API engine only (reverseChud, vendored in vendor/reverseChud, posts.reply for the a comment or reply; no browser).
- `log reddit vote`: the direct-API engine only (reverseChud, vendored in vendor/reverseChud, posts.vote for the a vote; no browser).

**Discord.** Discord's own answer decides. Each account has its own governor under ~/.logCli/discord/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log discord session`: the direct-API engine only (endcord, vendored in vendor/endcord, account.ping for the session check; no browser).
- `log discord secrets`: the direct-API engine only (endcord, vendored in vendor/endcord, account.none for the secrets (a Clack prompt; the email, password and 2FA secret go to the account store, Discord is not called); no browser).
- `log discord chats`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.get_dms for the chats (the DMs and group DMs); no browser).
- `log discord servers`: the direct-API engine only (endcord, vendored in vendor/endcord, account.get_guilds for the servers (the servers the account is in); no browser).
- `log discord channels`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.get_channels for the channels (one server, by category and kind); no browser).
- `log discord away`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.get_channels for the away add (the server list and that server's channels, to find the room) and away look (each listed room's latest messages); on, off, status and remove touch only log.db; no browser).
- `log discord room`: the direct-API engine only (endcord, vendored in vendor/endcord, gateway.voice.Gateway for the room join --live (the server list and that server's channels to find the voice channel, then the watch's gateway asks for the room and the voice connection opens with the microphone off), room leave --live and room status; no browser).
- `log discord posts`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.get_threads for the posts (a forum or media channel, threads/search); no browser).
- `log discord search`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.search for the search (a whole server, messages/search); no browser).
- `log discord read`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.get_messages for the read (a chat or channel, paged with before); no browser).
- `log discord watch`: the direct-API engine only (endcord, vendored in vendor/endcord, gateway.Gateway for the watch (Discord pushes each message over wss://gateway.discord.gg, nothing polled); no browser).
- `log discord send`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.send_message for the send --live; no browser).
- `log discord delete`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.delete_message for the delete --live (only the account own messages, each read first); no browser).
- `log discord friend`: the direct-API engine only (endcord, vendored in vendor/endcord, relationships.request for the friend --live (a friend request by user id); no browser).
- `log discord react`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.send_reaction for the react --live (--remove takes it off); no browser).
- `log discord voice`: the direct-API engine only (endcord, vendored in vendor/endcord, messages.send_voice_message for the voice --live (a voice note in the voice cloned from the owner, flags 8192); no browser).

**LinkedIn.** LinkedIn's own answer decides. Each account has its own governor under ~/.logCli/linkedin/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log linkedin session`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, account.ping for the session check; no browser).
- `log linkedin cookies`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, account.ping for the cookies save (the cookies are checked with LinkedIn before they are saved); no browser).
- `log linkedin post`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, posts.post for the a feed post, with an optional image (LinkedIn composer calls recorded from a real post); no browser).
- `log linkedin delete`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, posts.deletePost for the deleting one of the accounts own posts; no browser).
- `log linkedin suggestions`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, network.suggestions for the the people LinkedIn suggests on My Network (calls recorded from a real visit); no browser).
- `log linkedin connect`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, network.connect for the one invitation to a suggested person, the request its own Connect button carries; no browser).
- `log linkedin like`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, posts.like for the a like on one post, the request the feed Like button sends; no browser).
- `log linkedin repost`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, posts.repost for the an instant repost of one post, the request the feed Repost menu sends; no browser).
- `log linkedin message`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, messages.message for the writing in one existing conversation, typing then createMessage per part; no browser).
- `log linkedin inbox`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, messages.inbox for the the 20 newest conversations (messengerConversations, recorded from a real visit); no browser).
- `log linkedin posts`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, posts.get_profile_posts for the the account own posts with their reactions, comments and reposts (profileUpdatesV2); no browser).
- `log linkedin messages`: the direct-API engine only (openLinkedinApi, vendored in vendor/openLinkedinApi, messages.messages for the one conversation in full (messengerMessages); no browser).

**Slack.** Slack's own answer decides. Each account has its own governor under ~/.logCli/slack/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log slack session`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, account.exchange_cookie for the session check (and auth.test with --workspace); no browser).
- `log slack workspaces`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, account.exchange_cookie for the workspaces (the ones the d cookie is signed in to); no browser).
- `log slack chats`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, messages.conversations.list for the chats (the DMs and group DMs); no browser).
- `log slack read`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, messages.conversations.history for the read (a chat, paged by cursor); no browser).
- `log slack watch`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, websocket.connect for the watch (Slack pushes each event over wss-primary.slack.com, nothing polled); no browser).
- `log slack send`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, messages.chat.postMessage for the send --live; no browser).
- `log slack cookies`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, account.exchange_cookie for the cookies save (the d cookie is checked with Slack before it is saved); no browser).
- `log slack react`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, messages.reactions.add for the react --live (--remove takes it off); no browser).
- `log slack voice`: the direct-API engine only (gabrielSlack, vendored in vendor/gabrielSlack, messages.files.completeUploadExternal for the voice --live (a voice note in the voice cloned from the owner, uploaded then shared); no browser).

**Instagram.** Instagram's own answer decides. Each account has its own governor under ~/.logCli/instagram/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log instagram session`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, account.ping for the session check; no browser).
- `log instagram dms`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, messages.direct_threads for the dms (the inbox, or one thread with --with); no browser).
- `log instagram send`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, messages.direct_send for the send --live (text one message per line, and --photo through direct_send_photo); no browser).
- `log instagram watch`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, websocket.realtime_connect for the watch (Instagram pushes each DM over its realtime MQTT, edge-mqtt.facebook.com, nothing polled); no browser).
- `log instagram post`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, posts.clip_upload for the post --live (a Reel: upload_settings, rupload_igvideo, the cover through photo_rupload, then media/configure_to_clips); no browser).
- `log instagram profile`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, profile.account_edit for the profile show (accounts/current_user) and edit --live (account_edit, account_set_biography, account_change_picture, then the profile read again); no browser).
- `log instagram comment`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, comments.media_comment for the comment --live (media_comment) and comment delete --live (comment_bulk_delete); no browser).
- `log instagram react`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, messages.direct_send_reaction for the react --live (--remove takes it off); no browser).
- `log instagram voice`: the direct-API engine only (instagrapi, vendored in vendor/instagrapi, messages.direct_send_voice for the voice --live (a voice note in the voice cloned from the owner, its upload on curl_cffi); no browser).

**TikTok.** TikTok's own answer decides. Each account has its own governor under ~/.logCli/tiktok/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log tiktok session`: the direct-API engine only (tiktokApi (curl_cffi, TikTok Studio calls), vendored in vendor/tiktokApi (curl_cffi, TikTok Studio calls), account.ping for the session check (/tiktokstudio/api/web/user); no browser).
- `log tiktok stats`: the direct-API engine only (tiktokApi (curl_cffi, TikTok Studio calls), vendored in vendor/tiktokApi (curl_cffi, TikTok Studio calls), posts.stats for the stats (multiGetFollowRelationCount, then creator/manage/item_list/v1 paged); no browser).
- `log tiktok post`: the direct-API engine only (tiktokApi (curl_cffi, TikTok Studio calls), vendored in vendor/tiktokApi (curl_cffi, TikTok Studio calls), posts.post for the post --live (upload/auth, ApplyUploadInner signed AWS4, the video to TikTok storage, then project/post/v1); no browser).
- `log tiktok delete`: the direct-API engine only (tiktokApi (curl_cffi, TikTok Studio calls), vendored in vendor/tiktokApi (curl_cffi, TikTok Studio calls), posts.deletePost for the delete --live (post/edit/v1 with delete_type 1); no browser).

**YouTube.** YouTube's own answer decides. Each account has its own governor under ~/.logCli/youtube/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log youtube session`: the direct-API engine only (youtubeApi (curl_cffi, YouTube Studio calls), vendored in vendor/youtubeApi (curl_cffi, YouTube Studio calls), account.ping for the session check (studio.youtube.com/ config, then creator/get_creator_channels signed with SAPISIDHASH); no browser).
- `log youtube post`: the direct-API engine only (youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow, vendored in vendor/youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow, posts.ping for the post --live (checks the session on the direct-API engine, then publishes the video in the account own browser through the youtubePublish flow, so Studio makes the BotGuard-signed calls); no browser).
- `log youtube delete`: the direct-API engine only (youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow, vendored in vendor/youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow, posts.ping for the delete --live (checks the session on the direct-API engine, then deletes the video in the account own browser through the youtubeDelete flow); no browser).
- `log youtube cookies`: the direct-API engine only (youtubeApi (curl_cffi, YouTube Studio calls), vendored in vendor/youtubeApi (curl_cffi, YouTube Studio calls), account.ping for the cookies save (the cookies are checked with YouTube Studio before they are saved); no browser).

**Fiverr.** Fiverr's own answer decides. Each account has its own governor under ~/.logCli/fiverr/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log fiverr session`: the direct-API engine only (no client vendored yet, vendored in vendor/no client vendored yet, account.ping for the session check; no browser).

**Telegram.** Telegram's own answer decides. Each account has its own governor under ~/.logCli/telegram/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log telegram session`: the direct-API engine only (telegramClient, vendored in vendor/telegramClient, account.ping for the session check; no browser).
- `log telegram chats`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), messages.messages.getDialogs for the chats (newest first, paged); no browser).
- `log telegram read`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), messages.messages.getHistory for the read (one chat, paged back by message id); no browser).
- `log telegram group`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), groups.channels.leaveChannel for the group info (channels.getFullChannel), leave --live (channels.leaveChannel or messages.deleteChatUser, then read back) and join --live (channels.joinChannel or messages.importChatInvite); no browser).
- `log telegram api`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), api.any Telegram Web A method for the api call (reads straight away, a method that acts only with --live); no browser).
- `log telegram watch`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), updates.updates.getState for the watch (Telegram pushes each update on the account's MTProto connection, nothing polled; catch-up with updates.getDifference); no browser).
- `log telegram send`: the direct-API engine only (telegramClient (Telegram Web A schema), vendored in vendor/telegramClient (Telegram Web A schema), messages.messages.sendMessage for the send --live (one message per line); no browser).

**Gmail.** Gmail's own answer decides. Each account has its own governor under ~/.logCli/gmail/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.

- `log gmail session`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), account.ping for the session check; no browser).
- `log gmail list`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.threads for the list; no browser).
- `log gmail read`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.thread for the read; no browser).
- `log gmail send`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.compose for the send --live (saves the draft, then sends it); no browser).
- `log gmail reply`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.reply for the reply --live (saves the draft, then sends it); no browser).
- `log gmail change`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.change for the change --live; no browser).
- `log gmail watch`: the direct-API engine only (working (workingGmail, a Python port), vendored in vendor/working (workingGmail, a Python port), messages.threads for the watch (asks for new mail every 5 minutes); no browser).

### How a call reaches log-cli

From a shell or over MCP, both run the same commands through `runCli`, write the same live log, and pass through the same hooks. `commandEngine` sends each command to the platform's direct API or to the account's browser.

```mermaid
flowchart LR
  agent["Agent (Claude Code, Codex)"]
  owner["the owner, in a terminal"]
  shell["Bash / PowerShell / Monitor"]
  mcp["MCP server log: 384 command tools + saved flows"]
  bin["bin/log.ts"]
  runCli["runCli: 174 commands (COMMANDS)"]
  live[("~/.logCli/mcp/day.log: the live log")]
  engine{"commandEngine: DIRECT_ROUTES"}
  direct["Direct-API engine: fbk, twikit, reverseChud, endcord, openLinkedinApi, gabrielSlack, instagrapi, shared inspect browser, bundled omkarcloud/tiktok-scraper, tiktokApi (curl_cffi, TikTok Studio calls), youtubeApi (curl_cffi, YouTube Studio calls), youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow, youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow, no client vendored yet, telegramClient, telegramClient (Telegram Web A schema), working (workingGmail, a Python port) (vendor/), the account's saved session, a governor per account"]
  browser["The account's browser (one per day, rule 35)"]
  api["The platform's internal API: its answer decides (rule 73)"]
  accounts[("Account store: socialAccounts.sessionState, refreshed cookies")]
  agent --> shell
  owner --> bin
  shell --> bin
  agent -->|mcp__log__tool| mcp
  bin --> runCli
  mcp -->|runToolCall| runCli
  runCli --> engine
  engine -->|direct API| direct
  engine -->|browser| browser
  direct --> api
  browser --> api
  direct --> accounts
  bin -->|cli:command lines| live
  mcp -->|tool lines| live
  live -.->|tail -f, under Monitor| agent
  pre0{{"PreToolUse: chatNames.ts"}} -.->|before| shell
  pre1{{"PreToolUse: liveLogs.ts"}} -.->|before| shell
  pre2{{"PreToolUse: handRolled.ts"}} -.->|before| shell
  post0{{"PostToolUse: inbox.ts"}} -.->|after| agent
  post1{{"PostToolUse: queue.ts"}} -.->|after| agent
  post2{{"PostToolUse: xLive.ts"}} -.->|after| agent
  post3{{"PostToolUse: pageState.ts"}} -.->|after| agent
  turn0{{"SessionStart: pageState.ts"}} -.-> agent
  turn1{{"UserPromptSubmit: pageState.ts"}} -.-> agent
  turn2{{"SessionStart: storage.ts"}} -.-> agent
  turn3{{"UserPromptSubmit: storage.ts"}} -.-> agent
  turn4{{"SessionStart: engines.ts"}} -.-> agent
  turn5{{"UserPromptSubmit: engines.ts"}} -.-> agent
  turn6{{"SessionStart: knowledge.ts"}} -.-> agent
  turn7{{"SessionStart: inbox.ts"}} -.-> agent
  turn8{{"UserPromptSubmit: inbox.ts"}} -.-> agent
  turn9{{"SessionStart: queue.ts"}} -.-> agent
  turn10{{"SessionStart: useCases.ts"}} -.-> agent
  turn11{{"UserPromptSubmit: useCases.ts"}} -.-> agent
  turn12{{"UserPromptSubmit: relate.ts"}} -.-> agent
  turn13{{"UserPromptSubmit: queue.ts"}} -.-> agent
  turn14{{"SessionStart: xLive.ts"}} -.-> agent
  turn15{{"UserPromptSubmit: xLive.ts"}} -.-> agent
  turn16{{"Stop: inbox.ts"}} -.-> agent
  turn17{{"Stop: pageState.ts"}} -.-> agent
  browser -.->|each step's snapshot| post0
```

Source: [`docs/diagrams/surface.mmd`](diagrams/surface.mmd).

### Every command

Every command also takes `--proxyMs <ms>` (this run's proxy speed limit, rule 33). `--live` acts on the platform and over MCP needs `confirmLive: true` (rules 8, 10).

| Command | What it does | Platform | Flags | Engine | Browser | MCP tool | Hooks: shell · MCP | Live log | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [`log launch`](#log-launch) | Start here: a guided menu to set log up (platforms, sign-ins, the account's browser and extensions), add an account, sign it in, check it and connect your agent | any (none) | `--setup` `--json` | none | none | terminal only: prompts in a terminal (Clack). Call the commands it wraps directly. | PreToolUse, PostToolUse · n/a | no | 30, 38, 39, 40, 41 |
| [`log setup`](#log-setup) | Set up everything an agent can set up in one pass: wire the agent harnesses, set local account defaults, and name the exact sign-ins only you can finish | any (none) | `[--json]` `[--dryRun]` `[--platforms <list,…>]` `[--extensions <list,…>]` `[--harnesses <list,…>]` `[--config <file>]` | none | none | `setup` | PreToolUse, PostToolUse · PostToolUse | no | 8, 30, 47, 163, 30, 38, 39, 40, 41 |
| [`log console`](#log-console) | The local console: this machine's status, accounts, platforms, usage, events, AI client config and settings, as an interactive terminal console, as JSON per screen, or as the web console served on loopback (--web) | any (none) | `[--web]` `[--port <integer 0..65535>]` `[--noOpen]` `[--json]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--days <1|7|30>]` `[--kind <kind>]` `[--status <recorded|succeeded|failed|unknown>]` `[--by <you|log|them>]` `[--page <integer 0..>]` `[--pageSize <integer 1..>]` `[--client <claudeCode|codex|opencode|hermes|grok|antigravity>]` | none | none | `consoleStart`, `consoleConnections`, `consolePlatforms`, `consoleUsage`, `consoleEvents`, `consoleAiClients`, `consoleSettings` | PreToolUse, PostToolUse · PostToolUse | no | 47, 134, 163, 168, 172, 30, 38, 39, 40, 41 |
| [`log credentials`](#log-credentials) | A provider's keys on this machine: save them from masked prompts, checked with the provider first, or read the values that are not secret | any (none) | `--provider <adsPower|brave|camouwolf|typesafe|subq|memelord|fishAudio|inworld|treg|jina|assemblyAi|parallel|twoCaptcha|byteful>` `[--host <url>]` `[--homes <CC,CC|all>]` `[--path <file>]` `[--json]` | none | none | `credentialsRead` | PreToolUse, PostToolUse · PostToolUse | no | 41, 47, 163, 164, 172, 30, 38, 39, 40, 41 |
| [`log facebook listings`](#log-facebook-listings) | Retired (#339): the stored Marketplace listings | `facebook` first | `[--status <DRAFT|READY|PUBLISHING|UNCONFIRMED|FAILED|BLOCKED|REMOVED|ACCOUNT_LOST|REPLACED|ACTIVE|UNDER_REVIEW|DUPLICATE_TAKEDOWN|DELETED_BY_FB|POLICY_VIOLATION|COMMERCE_BAN|CHECKPOINT_REQUIRED|SOLD|RETRY_EXHAUSTED|UNKNOWN>]` `[--account <accountName>]` `[--campaign <campaignId>]` `[--json]` | none | none | `facebookListings` | PreToolUse, PostToolUse · PostToolUse | no | 30, 38, 39, 40, 41 |
| [`log facebook listing`](#log-facebook-listing) | Retired (#339): one stored listing (listing lint still works) | `facebook` first | `[--json]` `--account <accountName>` `--file <listing.json>` `[--live]` `[--now]` `[--apply]` | none | none | `facebookListing`, `facebookListingCreate`, `facebookListingRemove`, `facebookListingRemoveLive`, `facebookListingSweep`, `facebookListingSweepLive`, `facebookListingLint` | PreToolUse, PostToolUse · PostToolUse | no | 35, 30, 38, 39, 40, 41 |
| [`log facebook accounts`](#log-facebook-accounts) | List the FACEBOOK accounts: status, home, proxy, and whether each may run | `facebook` first | `[--json]` | none | none | `facebookAccounts` | PreToolUse, PostToolUse · PostToolUse | no | 30, 38, 39, 40, 41 |
| [`log facebook account`](#log-facebook-account) | Show one account, or set its status (banned/dead/restricted replace its campaign listings) | `facebook` first | `[--json]` `--from <folder>` `[--reason <text>]` `[--detail <text>]` | none | none | `facebookAccountShow`, `facebookAccountResave`, `facebookAccountResetOpens`, `facebookAccountStatus` | PreToolUse, PostToolUse · PostToolUse | no | 35, 30, 38, 39, 40, 41 |
| [`log adsPower`](#log-adspower) | AdsPower: Local API status, its profiles, and one profile per saved account (sync) | any (none) | `[--json]` `[--apply]` `[--account <accountName>]` `[--homes <US,IE,…>]` | none | none | `adsPowerStatus`, `adsPowerProfiles`, `adsPowerSync`, `adsPowerSyncLive` | PreToolUse, PostToolUse · PostToolUse | no | 35, 44, 30, 38, 39, 40, 41 |
| [`log localAccount`](#log-localaccount) | Accounts kept in the local account file: add one, with the account's browser profile, or list them | any (none) | `--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>` `--account <accountName>` `[--browser <camoufox|adsPower|brave|camouwolf>]` `[--adsPower <profileId>]` `[--proxy <url>]` `[--home <CC>]` `[--city <city>]` `[--json]` | none | none | `localAccountAdd`, `localAccountList` | PreToolUse, PostToolUse · PostToolUse | no | 35, 44, 30, 38, 39, 40, 41 |
| [`log accounts`](#log-accounts) | Every social account in this workspace with its platform, status and session state, the list the hosted accountsList answers | any (none) | `[--limit <integer 1..200>]` `[--cursor <n>]` `[--json]` | none | none | `accountsList` | PreToolUse, PostToolUse · PostToolUse | no | 154, 163, 172, 30, 38, 39, 40, 41 |
| [`log facebook lifecycle`](#log-facebook-lifecycle) | Each account's place in its lifecycle (rule 35): status, state, what onboarding has left; `states` prints the machine | `facebook` first | `[--account <name>]` `[--json]` `[--write]` | none | none | `facebookLifecycle`, `facebookLifecycleStates`, `facebookLifecycleStatesLive` | PreToolUse, PostToolUse · PostToolUse | no | 35, 30, 38, 39, 40, 41 |
| [`log facebook preflight`](#log-facebook-preflight) | Before any browser opens, check each account will get through: home timezone, proxy speed and country, the account's browser and its kernel, launches and host opens left, no session left open, its picture on disk | `facebook` first | `[--account <accountName>]` `[--homes <US,CA,…>]` `[--noProxy]` `[--apply]` `[--json]` | none | none | `facebookPreflight`, `facebookPreflightLive` | PreToolUse, PostToolUse · PostToolUse | no | 35, 79, 30, 38, 39, 40, 41 |
| [`log facebook doctor`](#log-facebook-doctor) | Check python, facebook-camofox-client, Camoufox, the accounts, and which accounts may run | `facebook` first | `[--json]` | browser | Camoufox only | `facebookDoctor` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 30, 38, 39, 40, 41 |
| [`log facebook connect`](#log-facebook-connect) | Sign a Facebook account in through its proxy (the connect machine), save its cookies | `facebook` first | `--account <accountName>` `[--wait <integer 10..1800>]` `[--noPrompt]` `[--now]` | browser | Camoufox only | `facebookConnect` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 73, 30, 38, 39, 40, 41 |
| [`log facebook profile`](#log-facebook-profile) | Set an account's profile picture and cover photo from its account record (dry run unless --live, rule 35) | `facebook` first | `--account <accountName>` `[--live]` `[--json]` | browser | Camoufox only | `facebookProfileSetup`, `facebookProfileSetupLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 73, 30, 38, 39, 40, 41 |
| [`log facebook host`](#log-facebook-host) | Run an account's lifecycle in ONE browser kept open for its day, resuming where it left (rule 35); send it events; read its progress | `facebook` first | `[--account <accountName>]` `[--live]` `[--likes]` `[--now]` `[--gapSeconds <integer 0..36000>]` `[--watchMinutes <integer 0..600>]` | browser | the account's | `facebookHostStart`, `facebookHostStartLive`, `facebookHostSend`, `facebookHostStatus` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 73, 79, 30, 38, 39, 40, 41 |
| [`log inspect`](#log-inspect) | Drive the account's browser, gated and headed, a step at a time: each step's snapshot, screenshot, HAR and rea, recorded as it happens (rule 29) | any (none) | `[--account <accountName>]` `[--url <the platform's own page>]` `[--now]` `[--noIdleMouse]` `[--detach]` `[--goal <text>]` `[--window <hidden|visible>]` `[--ownerDriven]` `[--ownerSignsIn]` `[--json]` `[--all]` `[--set <text>]` `[--step <step>]` `[--point <text>]` `[--evidence <text>]` `[--explain <text>]` `[--fixes <integer 1..>]` `[--fix <text>]` | browser | the account's | `inspectStart`, `inspectRead`, `inspectMap`, `inspectGoal`, `inspectFinding`, `inspectSessions` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 26, 29, 30, 73, 30, 38, 39, 40, 41 |
| [`log repl`](#log-repl) | Drive the account's open browser a step at a time, like a REPL: one exchange is one step, its answer carries a fresh snapshot, and every step is recorded (snapshot, screenshot, HAR, rea) as it happens (rules 25, 29) | any (none) | `[--live]` `[--newPlatform <name>]` `[--goal <text>]` `[--timeout <integer 5..900>]` `[--account <accountName>]` `[--quick]` `[--json]` | none | none | `repl` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 26, 29, 30, 73, 30, 38, 39, 40, 41 |
| [`log flow`](#log-flow) | Recorded inspect runs as flows: docs, an XState machine per flow, run on any account (rule 31) | any (none) | `--name <name>` `[--summary <text>]` `[--rename <key=value>]` `--account <accountName>` `[--set <key=value>]` `[--live]` `[--now]` `[--json]` | browser | the account's | `flowFromInspect`, `flowDocs`, `flowList`, `flowShow`, `flowRun`, `flowRunLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 29, 31, 35, 73, 79, 30, 38, 39, 40, 41 |
| [`log <platform> warmup`](#log-platform-warmup) | The warm-up, by platform and activity: `log <platform> warmup reel\|feed\|stages` (the account's browser primed with the activity, each step checked, the outline written) | `<platform>` first | `[--account <a>]` `[--live]` `[--likes]` `[--now]` `[--persona]` `[--newPersona]` `[--seed <integer>]` `[--reels <text>]` `[--watch <text>]` `[--skip <number 0..1>]` `[--comments <number 0..1>]` `[--profile <number 0..1>]` `[--posts <text>]` `[--trafficMb <integer 1..>]` `[--only <value,…>]` `[--gapSeconds <number 0..36000>]` `[--lines <integer 1..>]` `[--follow]` `[--seconds <number 1..>]` `[--json]` | browser | the account's | `warmup`, `warmupLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 25, 26, 29, 31, 73, 30, 38, 39, 40, 41 |
| [`log facebook join`](#log-facebook-join) | Retired (#339): joining a Facebook group | `facebook` first | `--account <accountName>` `--group <group url, id or name>` `[--show]` `[--answer]` `[--set <key=value>]` `[--agree]` `[--fill]` `[--submit]` `[--live]` `[--json]` | browser | the account's | `facebookJoinGroup`, `facebookJoinGroupLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 25, 26, 29, 73, 30, 38, 39, 40, 41 |
| [`log facebook read`](#log-facebook-read) | Read a Facebook group's newest members as one account, in its open browser, to a file; reading its new posts and comments is retired (#339) | `facebook` first | `--account <accountName>` `--group <group url or id>` `[--scrolls <integer 0..50>]` `[--commentPosts <integer 0..50>]` `[--live]` `[--show]` `[--json]` `--count <integer 1..5000>` `[--secondsPerScroll <integer 0..600>]` `[--maxScrolls <integer 0..1000>]` `[--owners]` `--worker` | direct API first | the account's | `facebookReadGroup`, `facebookReadGroupLive`, `facebookReadMembers` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 25, 26, 29, 73, 30, 38, 39, 40, 41 |
| [`log facebook poll`](#log-facebook-poll) | Retired (#339): polling a Facebook group | `facebook` first | `[--request <jsonObject>]` | browser | the account's | `facebookPoll` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 26, 73, 30, 38, 39, 40, 41 |
| [`log facebook check`](#log-facebook-check) | Retired (#339): the Marketplace account check | `facebook` first | `--account <accountName>` `[--json]` | browser | the account's | `facebookCheck` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 29, 73, 30, 38, 39, 40, 41 |
| [`log facebook scan`](#log-facebook-scan) | Retired (#339): the Selling scan | `facebook` first | `--account <accountName>` `[--json]` | browser | Camoufox only | `facebookScan` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 19, 73, 30, 38, 39, 40, 41 |
| [`log facebook status`](#log-facebook-status) | Open one Marketplace item page live and classify its status | `facebook` first | `--account <accountName>` `[--json]` | browser | Camoufox only | `facebookStatus` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 19, 73, 30, 38, 39, 40, 41 |
| [`log facebook watch`](#log-facebook-watch) | Retired (#339): the listing monitor | `facebook` first | `--account <accountName>` `[--checks <integer 0..>]` `[--interval <number>]` `[--json]` | browser | Camoufox only | `facebookWatch` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 73, 30, 38, 39, 40, 41 |
| [`log proxy`](#log-proxy) | Check an account's proxy, give it one from a provider (2Captcha, Byteful) in its home city, or see providers' traffic | any (none) | `[--account <accountName>]` `[--json]` `[--missing]` `[--vendor <twoCaptcha|byteful>]` `[--city <city>]` `[--region <state>]` `[--anyCity]` `[--minutes <integer 1..120>]` `[--socks5]` | none | none | `proxyCheck`, `proxyAssign`, `proxyBalance`, `proxyStatic` | PreToolUse, PostToolUse · PostToolUse | no | 35, 41, 30, 38, 39, 40, 41 |
| [`log facebook publish`](#log-facebook-publish) | Retired (#339): posting a stored listing | `facebook` first | `--listing <agencyListingId>` `[--live]` `[--formUrl <url>]` `[--now]` `[--json]` | browser | Camoufox only | `facebookPublish`, `facebookPublishLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 35, 19, 73, 30, 38, 39, 40, 41 |
| [`log facebook campaign`](#log-facebook-campaign) | Retired (#339): Marketplace campaigns | `facebook` first | `--campaign <agencyCampaignId>` `--from <agencyListingId>` `--accounts <integer 1..>` `[--live]` `[--json]` | browser | Camoufox only | `facebookCampaignFill`, `facebookCampaignHeal`, `facebookCampaignRun`, `facebookCampaignRunLive`, `facebookCampaignShow` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 35, 30, 38, 39, 40, 41 |
| [`log facebook conversations`](#log-facebook-conversations) | Retired (#339): buyers' Marketplace conversations | `facebook` first | `[--account <name>]` `[--listing <agencyListingId>]` `[--json]` | none | none | `facebookConversations` | PreToolUse, PostToolUse · PostToolUse | no | 30, 38, 39, 40, 41 |
| [`log facebook conversation`](#log-facebook-conversation) | Retired (#339): one buyer conversation | `facebook` first | `[--json]` `--listing <agencyListingId>` `--account <name>` `--file <threads.json>` | none | none | `facebookConversationShow`, `facebookConversationRead`, `facebookConversationLead`, `facebookConversationLink`, `facebookConversationRecord` | PreToolUse, PostToolUse · PostToolUse | no | 30, 38, 39, 40, 41 |
| [`log facebook messenger`](#log-facebook-messenger) | Messenger's PIN for the account's encrypted chats: asked in a Clack prompt, saved, never printed | `facebook` first | `--account <accountName>` `--show` | none | none | terminal only: asks the owner for the Messenger PIN in a Clack prompt (masked). The owner runs `log facebook messenger pin --account <a>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 8, 35, 29, 30, 38, 39, 40, 41 |
| [`log errors`](#log-errors) | List every error code: meaning, retryable, where each machine ends up | any (none) | `[--layer <account|listing|photo|form|captcha|runtime|store|proxyVendor|auth|profile|tool>]` `[--code <code>]` `[--json]` `[--markdown]` | none | none | `errors` | PreToolUse, PostToolUse · PostToolUse | no | 25, 30, 38, 39, 40, 41 |
| [`log graph`](#log-graph) | Print a machine's states and transitions as a Mermaid diagram | any (none) | none | none | none | `graph` | PreToolUse, PostToolUse · PostToolUse | no | 25, 30, 38, 39, 40, 41 |
| [`log capture`](#log-capture) | Read a run's raw HAR and scripts with offline rea (any platform or browser driver), settle a run's capture, or build every platform's client docs. No browser. | any (none) | `[--out <dir>]` `[--noRea]` `[--json]` `[--platform <name>]` | none | none | `captureHar`, `captureSettle`, `captureDocs` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 19, 26, 73, 30, 38, 39, 40, 41 |
| [`log router`](#log-router) | The prompt router's meaning index | any (none) | `[--apply]` `[--json]` | none | none | `routerIndex` | PreToolUse, PostToolUse · PostToolUse | no | 26, 73, 30, 38, 39, 40, 41 |
| [`log runs`](#log-runs) | Recorded runs, and pruning the ones rea settled and the request docs hold | any (none) | `[--json]` `[--before <date>]` `[--apply]` | none | none | `runsList`, `runsExchanges`, `runsPrune`, `runsPruneLive`, `runsSpace` | PreToolUse, PostToolUse · PostToolUse | no | 19, 25, 66, 73, 30, 38, 39, 40, 41 |
| [`log storage`](#log-storage) | Check log.db's sealed secrets and typed tables, and rebuild the tables from events | any (none) | `[--json]` `[--apply]` | none | none | `storageStatus`, `storageVerify`, `storageRebuild`, `storageRebuildLive` | PreToolUse, PostToolUse · PostToolUse | no | 73, 134, 30, 38, 39, 40, 41 |
| [`log version`](#log-version) | Which log runs here and the newest release | any (none) | `[--check]` `[--json]` | none | none | `version` | PreToolUse, PostToolUse · PostToolUse | no | 73, 167, 30, 38, 39, 40, 41 |
| [`log update`](#log-update) | Update log to the newest release and resume what ran | any (none) | `[--to <v>]` `[--track <stable|nightly>]` `[--approvedBy <who>]` `[--apply]` `[--json]` | none | none | `updateLog`, `updateLogLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 167, 30, 38, 39, 40, 41 |
| [`log models`](#log-models) | Is each pinned local model here | any (none) | `[--approvedBy <who>]` `[--fetch]` `[--json]` | none | none | `models`, `modelsLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 167, 30, 38, 39, 40, 41 |
| [`log relate`](#log-relate) | The Relate graph of the owner's people, rooms and network | any (none) | `[--json]` `[--owner <text>]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` | none | none | `relateBuild`, `relateStatus`, `relateVerify`, `relateAsk`, `relateQuery` | PreToolUse, PostToolUse · PostToolUse | no | 89, 134, 154, 163, 30, 38, 39, 40, 41 |
| [`log people`](#log-people) | People across platforms: links, suggestions, cards, facts | any (none) | `[--json]` `[--limit <integer 1..200>]` `[--check]` `[--approvedBy <text>]` `[--name <text>]` `[--evidence <text>]` `[--all]` `[--who <w>]` `[--since <t>]` `[--platform <p>]` `[--reason <text>]` `[--by <who asked>]` `[--person <w>]` `[--threads <integer 1..64>]` `[--noLlm]` `[--again]` `[--group <name>]` `[--followsMe]` `[--notMessaged]` `[--stale]` | none | none | `people`, `peopleShow`, `peopleSuggest`, `peopleLink`, `peopleUnlink`, `peopleFacts`, `peopleFactsExtract`, `peopleFactsRecall`, `peopleHate`, `peopleUnhate`, `peopleHated`, `peopleBots`, `peopleDescribe`, `peopleLabelled`, `peopleDifferent` | PreToolUse, PostToolUse · PostToolUse | no | 30, 89, 134, 154, 163, 30, 38, 39, 40, 41 |
| [`log network`](#log-network) | The owner's network in log.db | any (none) | `[--from <dir>]` `[--account <handle>]` `[--json]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` | none | none | `networkImport`, `networkStatus` | PreToolUse, PostToolUse · PostToolUse | no | 89, 134, 154, 163, 30, 38, 39, 40, 41 |
| [`log timing`](#log-timing) | Where the time goes: p50, p95, p99 per tool and stage from log.db, one call as a waterfall, or landed to pushed per platform | any (none) | `[--tool <name>]` `[--hours <number>]` `[--stages <number>]` `[--top <number>]` `[--all]` `[--call <callId>]` `[--turns]` `[--landed]` `[--json]` | none | none | `timing` | PreToolUse, PostToolUse · PostToolUse | no | 26, 73, 165, 30, 38, 39, 40, 41 |
| [`log tool`](#log-tool) | Turn a one-off into a log tool, and see which tools are used | any (none) | `[--summary <text>]` `[--acts]` `[--flags <a,b,…>]` `[--area <f>]` `[--asks <a,b,…>]` `[--guide <g>]` `[--apply]` `[--json]` `[--days <integer 1..90>]` | none | none | `toolScaffold`, `toolScaffoldLive`, `toolHealth` | PreToolUse, PostToolUse · PostToolUse | no | 30, 73, 163, 165, 30, 38, 39, 40, 41 |
| [`log inbox`](#log-inbox) | Chat claims and their action log, who is waiting on a reply, what the watchers heard, quiet the push | any (none) | `[--platform <twitter|discord|slack|instagram|telegram|gmail>]` `[--account <a>]` `[--chat <conversationId|handle>]` `[--event <eventId>]` `[--json]` `--by <who>` `[--limit <integer 1..1000>]` `[--tail <integer 0..60>]` `[--oldest]` `--reader <name>` `--minutes <integer 0..720>` `[--server <id>]` `[--undo]` `[--label <warming|readyToAsk|askedWaiting|friend|client|cold|skip>]` `[--who <w>]` `[--where <s>]` `[--as <warming|readyToAsk|askedWaiting|friend|client|cold|skip>]` `[--apply]` `[--feelings]` | none | none | `inboxClaim`, `inboxRelease`, `inboxResume`, `inboxWaiting`, `inboxPending`, `inboxSessions`, `inboxQuiet`, `inboxIgnore`, `inboxIgnored`, `inboxLabels`, `inboxLabel`, `inboxLabelQueue`, `inboxLabelTeach`, `inboxLabelTrain`, `inboxOutcomes`, `inboxClaims`, `inboxActions` | PreToolUse, PostToolUse · PostToolUse | no | 94, 105, 109, 133, 134, 138, 30, 38, 39, 40, 41 |
| [`log harness`](#log-harness) | Turn log's hooks, pushes and tools off or on from inside a harness session | any (none) | `--by <who>` `[--json]` | none | none | `harnessOff`, `harnessOn`, `harnessStatus` | PreToolUse, PostToolUse · PostToolUse | no | 8, 30, 47, 167, 30, 38, 39, 40, 41 |
| [`log appHost`](#log-apphost) | Run log's app host for its MCP App views: one JSON request per line in, one JSON answer per line out | any (none) | none | none | none | terminal only: runs log's app host as a long-lived stdio process for Hermes Desktop's plugin: a host process runs it, not a chat tool | PreToolUse, PostToolUse · n/a | no | 30, 38, 39, 40, 41 |
| [`log media`](#log-media) | Turn every image, meme and video into text any model reads, kept in the .db with a small preview, so replies read what was sent | any (none) | `[--json]` `[--wait <number 0..>]` | none | none | `mediaDescriber`, `mediaDescribe`, `mediaStatus`, `mediaView` | PreToolUse, PostToolUse · PostToolUse | no | 26, 41, 138, 105, 137, 30, 38, 39, 40, 41 |
| [`log browsers`](#log-browsers) | Where every open browser is: its page, the known page state it sits on, the call that resolves it, and what only the owner can clear (rule 35) | any (none) | `[--json]` | none | none | `browsers` | PreToolUse, PostToolUse · PostToolUse | no | 29, 35, 30, 38, 39, 40, 41 |
| [`log browser`](#log-browser) | One account's live browser: whether it needs a person to sign in, streamed inline into the chat | any (none) | `--account <accountName>` `[--json]` `[--to <camoufox|brave|camouwolf>]` `[--all]` `[--release]` `[--apply]` `[--approvedBy <who>]` | none | none | `browserView`, `browserMove`, `browserMoveLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 19, 35, 94, 105, 30, 38, 39, 40, 41 |
| [`log report`](#log-report) | The numbers behind a report, read from log.db only (who messaged an account and how often, or one person's stored profile, by source), for the MCP report view | any (none) | `--source <twitterDmsBySender|dmsBySender|identityProfile|waitingOnYou>` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--account <accountName>]` `[--since <dateOrSpan>]` `[--limit <integer 1..200>]` `[--userId <id>]` `[--handle <handle>]` `[--json]` | none | none | `reportData` | PreToolUse, PostToolUse · PostToolUse | no | 134, 154, 160, 30, 38, 39, 40, 41 |
| [`log job`](#log-job) | Follow or stop a long MCP run: each runs as a job when it outlasts its call's wait | any (none) | `[--afterLine <integer 0..>]` `[--waitMs <integer 0..>]` `[--json]` | none | none | `jobStatus`, `jobCancel`, `jobList` | PreToolUse, PostToolUse · PostToolUse | no | 8, 26, 35, 30, 38, 39, 40, 41 |
| [`log twitter session`](#log-twitter-session) | Check that X still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `twitter` first | `--account <accountName>` `[--json]` | direct API only | none | `twitterSessionCheck`, `twitterSessionWebClient` | PreToolUse, PostToolUse · PostToolUse | no | 35, 26, 73, 105, 94, 30, 38, 39, 40, 41 |
| [`log twitter follows`](#log-twitter-follows) | Read whether handles follow an X account and it follows them, on the direct-API engine, sending nothing | `twitter` first | `--account <accountName>` `--handles <handle,handle…,…>` `[--json]` | direct API only | none | `twitterFollows` | PreToolUse, PostToolUse · PostToolUse | no | 53, 73, 105, 30, 38, 39, 40, 41 |
| [`log twitter dms`](#log-twitter-dms) | Read an X account's direct messages and who is waiting on a reply, on the direct-API engine, sending nothing | `twitter` first | `--account <accountName>` `[--limit <integer 1..200>]` `[--waiting]` `[--with <handle>]` `[--conversation <id>]` `[--full]` `[--force]` `[--json]` | direct API only | none | `twitterDms` | PreToolUse, PostToolUse · PostToolUse | no | 73, 89, 94, 109, 105, 138, 30, 38, 39, 40, 41 |
| [`log twitter chat`](#log-twitter-chat) | X Chat's PIN for the account's encrypted DMs: asked in a Clack prompt, saved, never printed | `twitter` first | `--account <accountName>` `[--show]` `[--seconds <number 5..>]` `[--inbox]` `[--json]` | direct API only | none | terminal only: asks the owner for the X Chat PIN in a Clack prompt (masked). The owner runs `log twitter chat pin --account <a>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 26, 73, 89, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter cookies`](#log-twitter-cookies) | Add or refresh an X account: its session cookies from a masked prompt, checked against X, and its copy style | `twitter` first | `--account <handle>` `[--style <copyStyle>]` `[--name <label>]` | direct API only | none | terminal only: asks for an X account's session cookies (auth_token, ct0 and twid) in a Clack prompt (masked) and checks them with X before saving. Run `log twitter cookies save --account <handle>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 73, 105, 30, 38, 39, 40, 41 |
| [`log voice`](#log-voice) | Gate a draft against the owner's own writing guide with SubQ before anything is sent as the owner, sending nothing | any (none) | `--to <handle>` `[--text <text>]` `[--options <value,…>]` `[--context <text>]` `[--with <person or chat>]` `[--spoken]` `[--publicReply]` `[--json]` `[--fresh <integer 1..1000>]` `[--spend <number>]` `[--drafts <file>]` `[--count <integer 5..200>]` | none | none | `voice`, `voiceAiIndex`, `voiceIndex`, `voiceTrain`, `voiceCalibrate` | PreToolUse, PostToolUse · PostToolUse | no | 30, 39, 41, 109, 137, 142, 30, 38, 39, 40, 41 |
| [`log search`](#log-search) | Hybrid search across every conversation (BM25 keyword + vector meaning, fused with RRF), and building its indexes | any (none) | `[--limit <integer 1..100>]` `[--fusion <rrf|bayes>]` `[--platform <p>]` `[--account <a>]` `[--with <handle>]` `[--after <date>]` `[--kind <k>]` `[--server <s>]` `[--channel <c>]` `[--full]` `[--json]` `[--saved]` `[--rebuild]` `[--rounds <integer 1..1000>]` | none | none | `search`, `searchIndex`, `searchBench` | PreToolUse, PostToolUse · PostToolUse | no | 26, 89, 105, 30, 38, 39, 40, 41 |
| [`log index`](#log-index) | One CPU pass per conversation: embed, voice, facts | any (none) | `[--platform <p>]` `[--account <a>]` `[--since <t>]` `[--limit <integer 1..100000>]` `[--only <search|voice|facts>]` `[--json]` | none | none | terminal only: runs the local CPU models over minutes of history and holds no chat context; the owner runs it in a terminal, and the graph owner's tick runs the same pass by itself | PreToolUse, PostToolUse · n/a | no | 30, 38, 39, 40, 41 |
| [`log facts`](#log-facts) | Train the fact screen on its corrections, on CPU, and see what it learned | any (none) | `[--epochs <integer 1..20>]` `[--json]` | none | none | terminal only: fine-tunes a local model on CPU for minutes as its own job; the owner runs it in a terminal, never inside the pass | PreToolUse, PostToolUse · n/a | no | 30, 38, 39, 40, 41 |
| [`log memory`](#log-memory) | log's memory in log.db: search it, sync every source into it, remember a note, show an article | any (none) | `[--kind <rule|section|skill|doc|infra|memory|pageState|account|note>]` `[--limit <integer 1..50>]` `[--json]` `[--noAccounts]` `[--title <t>]` `[--tags <a,b,…>]` | none | none | `memorySearch`, `memorySync`, `memoryRemember`, `memoryShow` | PreToolUse, PostToolUse · PostToolUse | no | 26, 30, 30, 38, 39, 40, 41 |
| [`log runtime`](#log-runtime) | Pair this workspace with hosted log and keep its outbound bridge open, so the team's console and AI clients run their requests here | any (none) | `[--origin <https://log.listeningkit.com>]` `[--json]` `[--token <pairing token>]` `[--noOpen]` `[--noConnect]` | none | none | terminal only: pairs this workspace with hosted log and keeps its outbound bridge open as a long-lived service. Run `log runtime init --origin <url>`, `log runtime pair --token <t>` and `log runtime connect` in the workspace's terminal or its service manager. | PreToolUse, PostToolUse · n/a | no | 26, 73, 171, 172, 30, 38, 39, 40, 41 |
| [`log memelord`](#log-memelord) | The Memelord extension: search memes for a moment, read one template, see what is trending, list the image tools (free tools only) | any (none) | `[--type <meme|video|sticker>]` `[--method <context|combined|media|fulltext|fuzzy>]` `[--limit <integer 1..100>]` `[--noTaste]` `[--json]` `[--media <image|video>]` `[--category <imageToImage|imageTextToImage|textToImage>]` `[--build]` `[--from <posts.json>]` | none | none | `memelordSearch`, `memelordTemplate`, `memelordTrending`, `memelordTools`, `memelordTaste` | PreToolUse, PostToolUse · PostToolUse | no | 41, 94, 142, 30, 38, 39, 40, 41 |
| [`log treg`](#log-treg) | The treg extension: find an endpoint by the job, read it, and call it with the key injected server-side (free ones run, priced ones only when the owner asked) | any (none) | `[--limit <integer 1..100>]` `[--json]` `[--params <jsonObject>]` `[--path <path>]` `[--method <GET|POST>]` `[--data <text>]` `[--await]` `[--maxItems <integer 1..1000>]` `[--fields <a,b,…>]` `[--where <key=value,…>]` `[--raw]` `[--approvedBy <who>]` `[--live]` | none | none | `tregSearch`, `tregGet`, `tregCall`, `tregCallLive` | PreToolUse, PostToolUse · PostToolUse | no | 41, 53, 163, 142, 164, 30, 38, 39, 40, 41 |
| [`log balance`](#log-balance) | Every paid provider log calls, with what is left and which are out of credit | any (none) | `[--provider <subq|jina|inworld|fishAudio|assemblyAi|parallel|treg|twoCaptcha|byteful>]` `[--json]` | none | none | `balance` | PreToolUse, PostToolUse · PostToolUse | no | 41, 73, 94, 164, 30, 38, 39, 40, 41 |
| [`log governor`](#log-governor) | Read every platform account's governor count, and put one back to 0 when the owner says so, recorded in log.db | any (none) | `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--json]` `--account <accountName|all>` `--by <who>` `[--reason <text>]` | none | none | `governorShow`, `governorReset`, `governorResetLaunches` | PreToolUse, PostToolUse · PostToolUse | no | 73, 86, 94, 105, 163, 168, 30, 38, 39, 40, 41 |
| [`log sessions`](#log-sessions) | Check every account's saved session through its platform's own answer, and sign one in from its own browser | any (none) | `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--account <accountName>]` `[--json]` `[--route <browser|cookies>]` `[--done]` `[--wait <integer 0..900>]` `[--open]` | none | none | `sessionsCheck`, `sessionsSignIn` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 25, 73, 94, 163, 30, 38, 39, 40, 41 |
| [`log chats`](#log-chats) | List an account's chats on its own platform, the platform taken from the account | any (none) | `--account <account>` `[--space <space>]` `[--limit <integer 1..>]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--json]` | none | none | `chatsList` | PreToolUse, PostToolUse · PostToolUse | no | 89, 154, 160, 163, 30, 38, 39, 40, 41 |
| [`log messages`](#log-messages) | Read one chat's messages on the account's own platform, the platform taken from the account; Listen to an account's messages for a set time as its platform pushes them, through the account's one watcher, the platform taken from the account; Send a message as the account on its own platform, the platform taken from the account; a dry run unless live; React to one message as the account on its own platform, the platform taken from the account; a dry run unless live | any (none) | `--account <account>` `[--chat <chat>]` `[--space <space>]` `[--limit <integer 1..>]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--json]` `[--seconds <integer 5..3600>]` `--text <text>` `[--asOne]` `[--brief]` `[--overGate]` `[--approvedBy <approvedBy>]` `[--live]` `--message <message>` `--emoji <emoji>` | none | none | `messagesRead`, `messagesWatch`, `messagesSend`, `messagesSendLive`, `messagesReact`, `messagesReactLive` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 89, 109, 133, 137, 154, 160, 163, 30, 38, 39, 40, 41 |
| [`log watchers`](#log-watchers) | Each account's one watcher: its state, starting the ones that aren't running and stopping them, from any harness | any (none) | `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--account <a>]` `[--json]` | none | none | `watchersStatus`, `watchersStart`, `watchersStop` | PreToolUse, PostToolUse · PostToolUse | no | 94, 105, 123, 163, 30, 38, 39, 40, 41 |
| [`log desktop`](#log-desktop) | Open log's desktop app: notification cards stacked in a corner of the screen, with a sound | any (none) | `[--json]` `[--undo]` | none | none | `desktopStart`, `desktopStop`, `desktopStatus`, `desktopMute`, `desktopInstall`, `desktopBuild` | PreToolUse, PostToolUse · PostToolUse | no | 30, 47, 163, 179, 30, 38, 39, 40, 41 |
| [`log voiceNotes`](#log-voicenotes) | Send a voice note in the owner's cloned voice as the account on its own platform, the platform taken from the account; a dry run unless live | any (none) | `--account <account>` `--chat <chat>` `--text <text>` `[--space <space>]` `[--approvedBy <approvedBy>]` `[--platform <facebook|twitter|reddit|discord|linkedin|slack|instagram|tiktok|youtube|fiverr|telegram|gmail>]` `[--live]` `[--json]` | none | none | `voiceNotesSend`, `voiceNotesSendLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 109, 133, 137, 142, 163, 30, 38, 39, 40, 41 |
| [`log clone`](#log-clone) | the owner's voice, cloned once per provider (Inworld or Fish Audio) from their own voice notes, and words said in it to a local file | any (none) | `[--provider <inworld|fishAudio>]` `[--from <file,…>]` `[--apply]` `[--replace]` `[--json]` `--text <text>` `[--model <model>]` `[--format <mp3|wav>]` | none | none | `cloneVoice`, `cloneVoiceLive`, `cloneSpeak` | PreToolUse, PostToolUse · PostToolUse | no | 39, 41, 94, 163, 142, 30, 38, 39, 40, 41 |
| [`log transcribe`](#log-transcribe) | Transcribe every voice note in the saved X and Discord conversations with AssemblyAI, written into the conversation store for search, voice and SubQ | any (none) | `[--platform <twitter|discord>]` `[--account <a>]` `[--list]` `[--noIndex]` `[--json]` `[--approve]` `[--retryFailed]` | none | none | `transcribe`, `transcribeFile`, `transcribeCatchUp` | PreToolUse, PostToolUse · PostToolUse | no | 26, 41, 89, 94, 105, 163, 138, 30, 38, 39, 40, 41 |
| [`log twitter followers`](#log-twitter-followers) | Read an X account's own followers, sending nothing | `twitter` first | `--account <accountName>` `[--limit <integer 1..4000>]` `[--resume]` `[--json]` | direct API only | none | `twitterFollowers` | PreToolUse, PostToolUse · PostToolUse | no | 73, 105, 30, 38, 39, 40, 41 |
| [`log twitter posts`](#log-twitter-posts) | Read one person's recent posts on X on the direct-API engine, sending nothing | `twitter` first | `--account <accountName>` `--user <handle>` `[--limit <integer 1..200>]` `[--media]` `[--json]` | direct API only | none | `twitterPosts` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter own`](#log-twitter-own) | Read what the owner did on X himself (replies, likes, follows), sending nothing | `twitter` first | `--account <accountName>` `[--with <handle>]` `[--json]` | direct API only | none | `twitterOwn` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 105, 109, 30, 38, 39, 40, 41 |
| [`log twitter notifications`](#log-twitter-notifications) | Read who liked, reposted, replied to, quoted or followed an X account, new and historical, kept locally, sending nothing | `twitter` first | `--account <accountName>` `[--type <likes|reposts|replies|quotes|follows|all>]` `[--since <time>]` `[--post <id|url>]` `[--full]` `[--pages <integer 1..200>]` `[--stored]` `[--limit <integer 1..5000>]` `[--json]` | direct API only | none | `twitterNotifications` | PreToolUse, PostToolUse · PostToolUse | no | 26, 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter reply`](#log-twitter-reply) | Reply to one post on X with approved copy, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--tweet <postUrl>` `--text <text>` `[--skipStyleCheck]` `[--media <file,…>]` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterReply`, `twitterReplyLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 105, 109, 30, 38, 39, 40, 41 |
| [`log twitter quote`](#log-twitter-quote) | Quote one post on X with approved copy, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--tweet <postUrl>` `--text <text>` `[--skipStyleCheck]` `[--media <file,…>]` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterQuote`, `twitterQuoteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter post`](#log-twitter-post) | Make one original post on X with approved copy and optional media (a video, a gif or up to 4 images), on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--text <text>` `[--skipStyleCheck]` `[--media <file,…>]` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterPost`, `twitterPostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter like`](#log-twitter-like) | Like one post on X, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--tweet <postUrl>` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterLike`, `twitterLikeLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter list`](#log-twitter-list) | The X account's own lists: show them, make one, put someone on one; changes are dry runs unless --live | `twitter` first | `--account <accountName>` `[--json]` `--name <name>` `[--description <text>]` `[--private]` `[--approvedBy <who>]` `[--live]` `--list <name|id>` `[--handle <handle>]` `[--userId <id>]` | direct API only | none | `twitterListShow`, `twitterListCreate`, `twitterListCreateLive`, `twitterListAdd`, `twitterListAddLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter repost`](#log-twitter-repost) | Repost one post on X, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--tweet <postUrl>` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterRepost`, `twitterRepostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter delete`](#log-twitter-delete) | Delete one of the account's own posts on X, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--tweet <postUrl>` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterDelete`, `twitterDeleteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter follow`](#log-twitter-follow) | Follow one person on X, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--userId <id>` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterFollow`, `twitterFollowLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 105, 30, 38, 39, 40, 41 |
| [`log twitter dm`](#log-twitter-dm) | Send one approved direct message on X, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--userId <id>` `--text <text>` `[--skipStyleCheck]` `[--media <file|url,…>]` `[--asOne]` `[--overGate]` `[--followUp]` `[--approvedBy <who>]` `[--force]` `[--live]` `[--json]` | direct API only | none | `twitterDm`, `twitterDmLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 53, 73, 86, 94, 109, 105, 137, 133, 138, 30, 38, 39, 40, 41 |
| [`log twitter react`](#log-twitter-react) | React to a X message with an emoji, on the direct-API engine; a dry run unless --live | `twitter` first | `--account <accountName>` `--chat <chat>` `--message <id>` `--emoji <emoji>` `[--remove]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `twitterReact`, `twitterReactLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 105, 133, 30, 38, 39, 40, 41 |
| [`log twitter queue`](#log-twitter-queue) | Send X dms, replies, quotes and voice notes through the account's one queue, at random moments, on the direct-API engine | `twitter` first | `--account <accountName>` `--targets <targets.json|JSON|waiting>` `--by <who>` `[--action <reply|quote|dm|voice>]` `[--window <2h|90m>]` `[--minGap <integer>]` `[--newPeopleOnly]` `[--force]` `[--live]` `[--json]` `[--all]` `--n <integer>` `--text <text>` `[--followUp]` `[--variations <a.json,b.json,…>]` `--out <queue.json>` `[--seed <integer>]` `[--skipXChatCheck]` `[--limit <integer>]` `[--start <time>]` `[--like]` `[--likeChance <number 0..1>]` `[--alertChannel <uuid>]` `[--alertReplyTo <eventId>]` `[--alertMention <hex,hex,…>]` `[--keepOpen]` `[--replies <integer>]` | direct API only | none | `twitterQueueSend`, `twitterQueueSendLive`, `twitterQueueShow`, `twitterQueueChange`, `twitterQueueDrop` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 26, 53, 73, 86, 109, 94, 105, 137, 133, 138, 30, 38, 39, 40, 41 |
| [`log new`](#log-new) | Make a new platform (session, command, MCP tool, engine, docs), wired into the repo through its syntax tree | any (none) | `[--label <shown name>]` `[--accountPlatform <ENUM>]` `[--library <vendor/folder>]` `[--sessionCookies <a,b,…>]` `[--cookieDomain <.site.com>]` `[--hosts <a.com,b.com,…>]` `[--home <https://…>]` `[--noProxy]` `[--noBrowser]` `[--apply]` `[--json]` | none | none | `newPlatform`, `newPlatformLive` | PreToolUse, PostToolUse · PostToolUse | no | 1, 2, 63, 83, 30, 38, 39, 40, 41 |
| [`log platform`](#log-platform) | What log can do and read on each platform, from its schema.yaml: account actions and the cookies they need, public reads through treg | any (none) | `[--thing <name>]` `[--json]` | none | none | `platformSchema` | PreToolUse, PostToolUse · PostToolUse | no | 39, 30, 38, 39, 40, 41 |
| [`log reddit session`](#log-reddit-session) | Check that Reddit still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `reddit` first | `--account <accountName>` `[--json]` | direct API only | none | `redditSessionCheck` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log reddit read`](#log-reddit-read) | Find subreddits, and read a subreddit's newest posts with their links, through the account's direct-API engine | `reddit` first | `--account <accountName>` `--query <words>` `[--json]` `--subreddit <name>` `[--days <number ..365>]` `[--linksTo <host>]` `--url <permalink>` `[--limit <integer 1..500>]` | direct API only | the account's | `redditReadSubreddits`, `redditReadPosts`, `redditReadHome`, `redditReadPost` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 8, 53, 73, 94, 109, 30, 38, 39, 40, 41 |
| [`log reddit post`](#log-reddit-post) | Post a text post to a subreddit through the account's direct-API engine; a dry run unless --live | `reddit` first | `--account <a>` `--subreddit <name>` `--title <title>` `[--text <text>]` `[--flair <flair>]` `[--overGate]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `redditPost`, `redditPostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 41, 73, 94, 30, 38, 39, 40, 41 |
| [`log reddit reply`](#log-reddit-reply) | Comment on a Reddit post or reply to one of its comments through the account's direct-API engine; a dry run unless --live | `reddit` first | `--account <a>` `--url <permalink>` `--text <text>` `[--comment <t1_id>]` `[--overGate]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `redditReply`, `redditReplyLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 41, 73, 94, 30, 38, 39, 40, 41 |
| [`log reddit vote`](#log-reddit-vote) | Vote on a Reddit post or comment through the account's direct-API engine; a dry run unless --live | `reddit` first | `--account <accountName>` `[--url <post permalink>]` `[--target <t3_id|t1_id>]` `[--direction <up|down|none>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `redditVote`, `redditVoteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log discord session`](#log-discord-session) | Check that Discord still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `discord` first | `--account <accountName>` `[--json]` | direct API only | none | `discordSessionCheck` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord secrets`](#log-discord-secrets) | The Discord account's email, password and 2FA secret, asked in a Clack prompt and saved for its sign-in, never printed | `discord` first | `--account <accountName>` `--show` | direct API only | none | terminal only: asks for a Discord account's email, password and 2FA secret in a Clack prompt (masked). Run `log discord secrets --account <a>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 94, 30, 38, 39, 40, 41 |
| [`log discord chats`](#log-discord-chats) | The account's chats with their ids, on the direct-API engine; sends nothing | `discord` first | `--account <accountName>` `[--kind <kinds,…>]` `[--name <text>]` `[--json]` | direct API only | none | `discordChats` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord servers`](#log-discord-servers) | List the Discord servers the account is in, on the direct-API engine, sending nothing | `discord` first | `--account <accountName>` `[--json]` | direct API only | none | `discordServers` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord channels`](#log-discord-channels) | List one Discord server's channels by category and kind (text, forum, media, voice), on the direct-API engine, sending nothing | `discord` first | `--account <accountName>` `--server <name>` `[--json]` | direct API only | none | `discordChannels` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord away`](#log-discord-away) | Set the away switch and the server rooms it may answer in, sending nothing | `discord` first | `--account <accountName>` `--by <who>` `[--json]` `--server <name>` `[--channel <name>]` | direct API only | none | `discordAwayOn`, `discordAwayOff`, `discordAwayStatus`, `discordAwayLook`, `discordAwayAdd`, `discordAwayRemove` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord room`](#log-discord-room) | Sit in a server's voice channel with the microphone off and save what is said; a dry run unless --live | `discord` first | `--account <accountName>` `[--server <name>]` `[--room <name>]` `[--chat <name>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `discordRoomJoin`, `discordRoomJoinLive`, `discordRoomLeave`, `discordRoomLeaveLive`, `discordRoomStatus` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log discord posts`](#log-discord-posts) | List the posts in a Discord forum (or a channel's threads) with each one's opening message, on the direct-API engine, sending nothing | `discord` first | `--account <accountName>` `--channel <text>` `[--limit <integer 1..200>]` `[--archived <true|false>]` `[--json]` | direct API only | none | `discordPosts` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord search`](#log-discord-search) | Search a whole Discord server (channels, forum posts and threads), or one DM or group DM, with Discord's own search, on the direct-API engine, sending nothing | `discord` first | `--account <accountName>` `[--server <name>]` `[--with <name|id>]` `--query <text>` `[--channel <text>]` `[--from <name>]` `[--limit <integer 1..200>]` `[--json]` | direct API only | none | `discordSearch` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log discord read`](#log-discord-read) | Read a Discord chat or channel's latest messages, on the direct-API engine, sending nothing | `discord` first | `--account <accountName>` `--channel <id|name>` `[--limit <integer 1..1000>]` `[--after <id>]` `[--before <id>]` `[--noMedia]` `[--json]` | direct API only | the account's | `discordRead` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | yes: watch it | 73, 94, 138, 30, 38, 39, 40, 41 |
| [`log discord watch`](#log-discord-watch) | Watch the account's Discord messages as Discord pushes them over its gateway, nothing polled, sending nothing | `discord` first | `--account <accountName>` `[--channel <id|name>]` `[--seconds <number 0..>]` `[--inbox]` `[--json]` | direct API only | Camoufox only | `discordWatch` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | yes: watch it | 26, 73, 94, 138, 105, 30, 38, 39, 40, 41 |
| [`log discord send`](#log-discord-send) | Send one message to a Discord DM, group or channel, on the direct-API engine; a dry run unless --live | `discord` first | `--account <accountName>` `[--channel <id|name>]` `[--userId <id>]` `--text <text>` `[--approvedBy <who>]` `[--file <value,…>]` `[--brief]` `[--replyTo <message id>]` `[--asOne]` `[--overGate]` `[--followUp]` `[--live]` `[--json]` | direct API only | none | `discordSend`, `discordSendLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 90, 94, 105, 133, 134, 109, 137, 138, 30, 38, 39, 40, 41 |
| [`log discord delete`](#log-discord-delete) | Delete the account's own Discord messages by id, on the direct-API engine; a dry run unless --live | `discord` first | `--account <accountName>` `--channel <id|name>` `--message <id,…>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `discordDelete`, `discordDeleteLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log discord friend`](#log-discord-friend) | Send Discord friend requests by user id; a dry run unless --live | `discord` first | `--account <accountName>` `--userId <id,…>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `discordFriend`, `discordFriendLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log discord react`](#log-discord-react) | React to a Discord message with an emoji, on the direct-API engine; a dry run unless --live | `discord` first | `--account <accountName>` `--channel <channel>` `--message <id>` `--emoji <emoji>` `[--remove]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `discordReact`, `discordReactLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 133, 30, 38, 39, 40, 41 |
| [`log discord voice`](#log-discord-voice) | Send a voice note in the owner's cloned voice as Discord's own voice note, from text; a dry run unless --live | `discord` first | `--account <accountName>` `--channel <channel>` `--text <text>` `[--provider <inworld|fishAudio>]` `[--ownersWords]` `[--translationOf <text>]` `[--language <code>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `discordVoice`, `discordVoiceLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 133, 109, 137, 142, 30, 38, 39, 40, 41 |
| [`log linkedin session`](#log-linkedin-session) | Check that LinkedIn still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `linkedin` first | `--account <accountName>` `[--json]` | direct API only | none | `linkedinSessionCheck`, `linkedinSessionScripts` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log linkedin cookies`](#log-linkedin-cookies) | Add or refresh a LinkedIn account: every cookie and the browser's headers from a request copied as cURL, checked against LinkedIn | `linkedin` first | `--account <publicId>` `[--name <label>]` `[--har <file>]` | direct API only | none | terminal only: asks for a LinkedIn account's session cookies in a Clack prompt (masked) and checks them with LinkedIn before saving. Run `log linkedin cookies save --account <publicId>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 73, 30, 38, 39, 40, 41 |
| [`log linkedin post`](#log-linkedin-post) | Post to the account's LinkedIn feed, with an optional image or video, on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `--text <text>` `[--image <path>]` `[--video <path>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `linkedinPost`, `linkedinPostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 137, 30, 38, 39, 40, 41 |
| [`log linkedin delete`](#log-linkedin-delete) | Delete one of the account's own LinkedIn posts on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `--activity <activityId|post url>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `linkedinDelete`, `linkedinDeleteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin suggestions`](#log-linkedin-suggestions) | List the people LinkedIn suggests on the account's My Network page, on the direct-API engine | `linkedin` first | `--account <accountName>` `[--json]` `--profile` | direct API only | none | `linkedinSuggestions` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin connect`](#log-linkedin-connect) | Send one connection invitation to someone LinkedIn suggests, on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `--profile <publicId|profile url>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | Camoufox only | `linkedinConnect`, `linkedinConnectLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin like`](#log-linkedin-like) | Like one LinkedIn post on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `--post <activityId|post url>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `linkedinLike`, `linkedinLikeLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin repost`](#log-linkedin-repost) | Repost one LinkedIn post as it is, on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `--post <activityId|post url>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `linkedinRepost`, `linkedinRepostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin message`](#log-linkedin-message) | Write in one LinkedIn conversation, one message per line, on the direct-API engine; a dry run unless --live | `linkedin` first | `--account <accountName>` `[--with <name|profileId>]` `[--conversation <urn>]` `--text <text>` `[--asOne]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `linkedinMessage`, `linkedinMessageLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 90, 94, 30, 38, 39, 40, 41 |
| [`log linkedin inbox`](#log-linkedin-inbox) | List the account's newest LinkedIn conversations, on the direct-API engine | `linkedin` first | `--account <accountName>` `[--json]` | direct API only | none | `linkedinInbox` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin posts`](#log-linkedin-posts) | List the account's own recent LinkedIn posts with how each is doing, on the direct-API engine | `linkedin` first | `--account <accountName>` `[--limit <integer 1..50>]` `[--views]` `[--json]` | direct API only | none | `linkedinPosts` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log linkedin messages`](#log-linkedin-messages) | Read one LinkedIn conversation in full, on the direct-API engine | `linkedin` first | `--account <accountName>` `[--with <name|profileId|publicId>]` `[--conversation <urn>]` `[--json]` | direct API only | none | `linkedinMessages` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log slack session`](#log-slack-session) | Check that Slack still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to its row | `slack` first | `--account <accountName>` `[--workspace <domain>]` `[--json]` | direct API only | none | `slackSessionCheck` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log slack workspaces`](#log-slack-workspaces) | List the workspaces a Slack account is signed in to, on the direct-API engine, sending nothing | `slack` first | `--account <accountName>` `[--json]` `--workspace` | direct API only | none | `slackWorkspaces` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log slack chats`](#log-slack-chats) | List a Slack account's DMs and group DMs in a workspace with their ids, on the direct-API engine, sending nothing | `slack` first | `--account <accountName>` `[--workspace <domain>]` `[--limit <integer 1..200>]` `[--json]` | direct API only | none | `slackChats` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log slack read`](#log-slack-read) | Read a Slack chat's latest messages, on the direct-API engine, sending nothing | `slack` first | `--account <accountName>` `--chat <chatId|who it is with>` `[--workspace <domain>]` `[--limit <integer 1..1000>]` `[--json]` | direct API only | the account's | `slackRead` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | yes: watch it | 73, 94, 138, 30, 38, 39, 40, 41 |
| [`log slack watch`](#log-slack-watch) | Watch a Slack workspace's events as its websocket pushes them, nothing polled, sending nothing | `slack` first | `--account <accountName>` `[--workspace <domain>]` `[--chat <chatId|who it is with>]` `[--seconds <number 0..>]` `[--inbox]` `[--json]` | direct API only | Camoufox only | `slackWatch` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | yes: watch it | 26, 73, 94, 123, 105, 30, 38, 39, 40, 41 |
| [`log slack send`](#log-slack-send) | Send a message to a Slack DM, group or channel, on the direct-API engine; a dry run unless --live | `slack` first | `--account <a>` `--chat <id|who it is with>` `--text <text>` `[--workspace <domain>]` `[--approvedBy <who>]` `[--asOne]` `[--overGate]` `[--live]` `[--json]` | direct API only | none | `slackSend`, `slackSendLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 90, 94, 137, 105, 133, 134, 109, 138, 30, 38, 39, 40, 41 |
| [`log slack cookies`](#log-slack-cookies) | Add or refresh a Slack account locally: its d cookie from a masked prompt, checked against Slack | `slack` first | `--account <accountName>` `[--name <label>]` `[--workspace <domain>]` | direct API only | none | terminal only: asks for a Slack account's session cookie (d) in a Clack prompt (masked) and checks it with Slack before saving. Run `log slack cookies save --account <name>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 73, 30, 38, 39, 40, 41 |
| [`log slack react`](#log-slack-react) | React to a Slack message with an emoji, on the direct-API engine; a dry run unless --live | `slack` first | `--account <accountName>` `--chat <chat>` `--message <id>` `--emoji <emoji>` `[--workspace <workspace>]` `[--remove]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `slackReact`, `slackReactLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 133, 30, 38, 39, 40, 41 |
| [`log slack voice`](#log-slack-voice) | Send a voice note in the owner's cloned voice as Slack's own voice note, from text; a dry run unless --live | `slack` first | `--account <accountName>` `--chat <chat>` `--text <text>` `[--workspace <workspace>]` `[--provider <inworld|fishAudio>]` `[--ownersWords]` `[--translationOf <text>]` `[--language <code>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `slackVoice`, `slackVoiceLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 133, 109, 137, 142, 30, 38, 39, 40, 41 |
| [`log instagram session`](#log-instagram-session) | Check that Instagram still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `instagram` first | `--account <accountName>` `[--json]` | direct API only | none | `instagramSessionCheck` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 105, 30, 38, 39, 40, 41 |
| [`log instagram dms`](#log-instagram-dms) | Read an Instagram account's DMs: its threads, or one thread's messages with --with, on the direct-API engine, sending nothing | `instagram` first | `--account <accountName>` `[--with <handle|thread name|thread id>]` `[--limit <integer 1..200>]` `[--json]` | direct API only | none | `instagramDms` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 73, 94, 138, 105, 30, 38, 39, 40, 41 |
| [`log instagram send`](#log-instagram-send) | Send text and a photo to an Instagram DM, on the direct-API engine; a dry run unless --live | `instagram` first | `--account <accountName>` `--with <who>` `[--text <text>]` `[--photo <file>]` `[--asOne]` `[--followUp]` `[--overGate]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `instagramSend`, `instagramSendLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 90, 94, 137, 105, 133, 109, 138, 30, 38, 39, 40, 41 |
| [`log instagram watch`](#log-instagram-watch) | Watch an Instagram account's DMs as Instagram's realtime connection pushes them, nothing polled, sending nothing | `instagram` first | `--account <accountName>` `[--seconds <number 0..>]` `[--inbox]` `[--json]` | direct API only | Camoufox only | `instagramWatch` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | yes: watch it | 26, 73, 94, 123, 105, 30, 38, 39, 40, 41 |
| [`log instagram post`](#log-instagram-post) | Post one video as an Instagram Reel on the direct-API engine, with no browser; a dry run unless --live | `instagram` first | `--account <accountName>` `--video <path>` `--caption <text>` `[--cover <image.jpg>]` `[--tag <handle,…>]` `[--aiLabel]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `instagramPost`, `instagramPostLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log instagram profile`](#log-instagram-profile) | Read the Instagram account's profile, or change its name, bio, link or username through its web session; edit is a dry run unless --live | `instagram` first | `--account <accountName>` `[--json]` `[--name <text>]` `[--bio <text>]` `[--link <url>]` `[--username <handle>]` `[--approvedBy <who>]` `[--live]` | direct API only | Camoufox only | `instagramProfileShow`, `instagramProfileEdit`, `instagramProfileEditLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log instagram comment`](#log-instagram-comment) | Comment on an Instagram post or Reel, or delete one comment, with no browser; a dry run unless --live | `instagram` first | `--account <accountName>` `--post <link|code>` `--text <text>` `[--approvedBy <who>]` `[--live]` `[--json]` `--id <commentId>` | direct API only | none | `instagramComment`, `instagramCommentLive`, `instagramCommentDelete`, `instagramCommentDeleteLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log instagram react`](#log-instagram-react) | React to a Instagram message with an emoji, on the direct-API engine; a dry run unless --live | `instagram` first | `--account <accountName>` `--thread <thread>` `--message <id>` `--emoji <emoji>` `[--remove]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `instagramReact`, `instagramReactLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 105, 133, 30, 38, 39, 40, 41 |
| [`log instagram voice`](#log-instagram-voice) | Send a voice note in the owner's cloned voice as Instagram's own voice note, from text; a dry run unless --live | `instagram` first | `--account <accountName>` `--with <with>` `--text <text>` `[--provider <inworld|fishAudio>]` `[--ownersWords]` `[--translationOf <text>]` `[--language <code>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `instagramVoice`, `instagramVoiceLive` | PreToolUse, PostToolUse · PreToolUse, PostToolUse | no | 8, 73, 94, 105, 133, 109, 137, 142, 30, 38, 39, 40, 41 |
| [`log twitter voice`](#log-twitter-voice) | Send a voice note in the owner's cloned voice as Twitter's own voice note, from text; a dry run unless --live | `twitter` first | `--account <accountName>` `--with <with>` `--text <text>` `[--provider <inworld|fishAudio>]` `[--ownersWords]` `[--translationOf <text>]` `[--language <code>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `twitterVoice`, `twitterVoiceLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 89, 94, 105, 133, 109, 137, 142, 30, 38, 39, 40, 41 |
| [`log tiktok session`](#log-tiktok-session) | Check that TikTok still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved | `tiktok` first | `--account <accountName>` `[--json]` | direct API only | none | `tiktokSessionCheck` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log saidBy`](#log-saidby) | Someone's messages on every platform, found by name, newest first | any (none) | `[--name <name>]` `[--limit <integer 1..500>]` `[--json]` | none | none | `saidBy` | PreToolUse, PostToolUse · PostToolUse | no | 30, 163, 30, 38, 39, 40, 41 |
| [`log tiktok stats`](#log-tiktok-stats) | Read an account's TikTok followers and its own posts' views, likes, comments, shares and saves, on the direct-API engine | `tiktok` first | `--account <accountName>` `[--limit <integer 1..500>]` `[--json]` | direct API only | none | `tiktokStats` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log tiktok post`](#log-tiktok-post) | Post one video on TikTok on the direct-API engine, with no browser; a dry run unless --live | `tiktok` first | `--account <accountName>` `--video <path>` `--caption <text>` `[--visibility <text>]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `tiktokPost`, `tiktokPostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log tiktok delete`](#log-tiktok-delete) | Delete one of the account's own TikTok posts on the direct-API engine, with no browser; a dry run unless --live | `tiktok` first | `--account <accountName>` `--id <postId>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `tiktokDelete`, `tiktokDeleteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log tiktok search`](#log-tiktok-search) | Search video links and card metadata in the open TikTok browser | `tiktok` first | `--account <name>` `--query <text or #hashtag>` `[--limit <integer>]` `[--pages <integer>]` `[--json]` | browser | none | `tiktokSearch` | PreToolUse, PostToolUse · PostToolUse | no | 8, 19, 26, 29, 35, 73, 94, 30, 38, 39, 40, 41 |
| [`log tiktok scrape`](#log-tiktok-scrape) | Export full video JSON with the bundled scraper, from search or one link | `tiktok` first | `--account <name>` `[--query <text or #hashtag>]` `[--url <video link>]` `[--limit <integer>]` `[--pages <integer>]` `[--output <file.json>]` `[--json]` | browser | none | `tiktokScrape` | PreToolUse, PostToolUse · PostToolUse | no | 8, 19, 26, 29, 35, 73, 94, 30, 38, 39, 40, 41 |
| [`log youtube session`](#log-youtube-session) | Check that YouTube still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row | `youtube` first | `--account <accountName>` `[--json]` | direct API only | none | `youtubeSessionCheck` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log youtube post`](#log-youtube-post) | Publish one video to YouTube through the account's own browser, so Studio makes the BotGuard-signed calls; a dry run unless --live | `youtube` first | `--account <accountName>` `--video <path>` `--title <text>` `[--description <text>]` `[--visibility <text>]` `[--short]` `[--madeForKids <text>]` `[--alteredContent]` `[--channel <channelId>]` `[--tags <text>]` `[--approvedBy <who>]` `[--live]` `[--now]` `[--json]` | direct API only | none | `youtubePost`, `youtubePostLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 29, 31, 35, 73, 94, 30, 38, 39, 40, 41 |
| [`log youtube delete`](#log-youtube-delete) | Delete one of the account's own YouTube videos for good through the account's own browser, checked on YouTube's video/delete answer; a dry run unless --live | `youtube` first | `--account <accountName>` `--id <videoId>` `[--approvedBy <who>]` `[--live]` `[--now]` `[--json]` | direct API only | none | `youtubeDelete`, `youtubeDeleteLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 29, 31, 35, 73, 94, 30, 38, 39, 40, 41 |
| [`log youtube cookies`](#log-youtube-cookies) | Add or refresh a YouTube account: every cookie from a studio.youtube.com request copied as cURL, checked against YouTube Studio | `youtube` first | `--account <accountName>` `[--name <label>]` `--platform` `--route` | direct API only | none | terminal only: reads a studio.youtube.com request copied as cURL off the clipboard after a Clack prompt and checks it with YouTube Studio before saving. Run `log youtube cookies save --account <accountName>` in a terminal. | PreToolUse, PostToolUse · n/a | no | 35, 73, 30, 38, 39, 40, 41 |
| [`log fiverr session`](#log-fiverr-session) | Check that Fiverr still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row | `fiverr` first | `--account <accountName>` `[--json]` | direct API only | none | `fiverrSessionCheck` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log telegram session`](#log-telegram-session) | Check that Telegram still accepts an account's saved session, or sign it in, on the direct-API engine; the answer goes to the account's row | `telegram` first | `--account <accountName>` `[--json]` `[--phone <text>]` `[--code <code>]` `[--password <password>]` `[--apply]` `[--approvedBy <who>]` `[--from <session.json>]` | direct API only | none | `telegramSessionCheck`, `telegramSessionSignIn`, `telegramSessionSignInLive`, `telegramSessionImport`, `telegramSessionInfo` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log telegram chats`](#log-telegram-chats) | List a Telegram account's chats newest first with their ids, on the direct-API engine, sending nothing | `telegram` first | `--account <accountName>` `[--limit <number>]` `[--archived]` `[--json]` | direct API only | none | `telegramChats` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 105, 160, 30, 38, 39, 40, 41 |
| [`log telegram read`](#log-telegram-read) | Read a Telegram chat's latest messages, on the direct-API engine, sending nothing | `telegram` first | `--account <accountName>` `--chat <id|@username|title>` `[--limit <number>]` `[--offsetId <number>]` `[--json]` | direct API only | the account's | `telegramRead` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 105, 160, 30, 38, 39, 40, 41 |
| [`log telegram group`](#log-telegram-group) | Read, leave or join a Telegram group or channel, on the direct-API engine; leave and join are a dry run unless --live | `telegram` first | `--account <accountName>` `--chat <id|@username|title>` `[--json]` `[--approvedBy <who>]` `[--live]` | direct API only | none | `telegramGroupInfo`, `telegramGroupLeave`, `telegramGroupLeaveLive`, `telegramGroupJoin`, `telegramGroupJoinLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 79, 94, 105, 30, 38, 39, 40, 41 |
| [`log telegram api`](#log-telegram-api) | Every Telegram Web A method mapped to log, and one sent through the account's session and governor | `telegram` first | `[--search <text>]` `[--json]` `--account <accountName>` `--method <name>` `[--params <json>]` `[--approvedBy <who>]` `[--live]` | direct API only | none | `telegramApiMethods`, `telegramApiCall`, `telegramApiCallLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 105, 30, 38, 39, 40, 41 |
| [`log telegram watch`](#log-telegram-watch) | Take a Telegram account's messages in as Telegram pushes them, on its one connection, catching up after a drop; sending nothing | `telegram` first | `--account <accountName>` `[--seconds <number 0..>]` `[--inbox]` `[--json]` | direct API only | Camoufox only | `telegramWatch` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 26, 73, 94, 105, 123, 30, 38, 39, 40, 41 |
| [`log telegram send`](#log-telegram-send) | Send a message to a Telegram DM, group or channel through the claim, governor and voice gate; a dry run unless --live | `telegram` first | `--account <a>` `--chat <id|@name|title>` `--text <text>` `[--asOne]` `[--overGate]` `[--followUp]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `telegramSend`, `telegramSendLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 90, 94, 105, 109, 137, 133, 30, 38, 39, 40, 41 |
| [`log gmail session`](#log-gmail-session) | Check that Gmail still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row | `gmail` first | `--account <accountName>` `[--json]` | direct API only | none | `gmailSessionCheck` | PreToolUse, PostToolUse · PostToolUse | no | 73, 30, 38, 39, 40, 41 |
| [`log gmail list`](#log-gmail-list) | List or search a Gmail account's emails, on the direct-API engine, marking nothing read | `gmail` first | `--account <accountName>` `[--query <text>]` `[--limit <integer 1..100>]` `[--page <integer 0..200>]` `[--json]` | direct API only | none | `gmailList` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 30, 38, 39, 40, 41 |
| [`log gmail read`](#log-gmail-read) | Read one Gmail conversation, on the direct-API engine, leaving it unread | `gmail` first | `--account <accountName>` `--thread <threadId>` `[--quotes]` `[--saveTo <folder>]` `[--json]` | direct API only | the account's | `gmailRead` | PreToolUse, PostToolUse · PostToolUse | no | 73, 94, 138, 30, 38, 39, 40, 41 |
| [`log gmail send`](#log-gmail-send) | Send one new email from a Gmail account, or save it as a draft, on the direct-API engine; a dry run unless --live | `gmail` first | `--account <accountName>` `--to <address[,address],…>` `--subject <text>` `--text <text>` `[--cc <a,b,…>]` `[--bcc <a,b,…>]` `[--file <path[,path],…>]` `[--draft]` `[--overGate]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `gmailSend`, `gmailSendLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 109, 133, 137, 30, 38, 39, 40, 41 |
| [`log gmail reply`](#log-gmail-reply) | Answer a Gmail conversation, or save the answer as a draft, on the direct-API engine; a dry run unless --live | `gmail` first | `--account <accountName>` `--thread <threadId>` `--text <text>` `[--all]` `[--file <path[,path],…>]` `[--draft]` `[--overGate]` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `gmailReply`, `gmailReplyLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 109, 133, 137, 30, 38, 39, 40, 41 |
| [`log gmail change`](#log-gmail-change) | Mark a Gmail conversation read or unread, archive, trash, star it or take it out of Spam; a dry run unless --live | `gmail` first | `--account <accountName>` `--thread <threadId>` `--to <read|unread|archive|inbox|trash|star|unstar|notSpam>` `[--approvedBy <who>]` `[--live]` `[--json]` | direct API only | none | `gmailChange`, `gmailChangeLive` | PreToolUse, PostToolUse · PostToolUse | no | 8, 73, 94, 30, 38, 39, 40, 41 |
| [`log gmail watch`](#log-gmail-watch) | Take in a Gmail account's new messages as they arrive, catching up after a drop, sending nothing | `gmail` first | `--account <accountName>` `[--seconds <number 0..>]` `[--inbox]` `[--json]` | direct API only | Camoufox only | `gmailWatch` | PreToolUse, PostToolUse · PostToolUse | yes: watch it | 26, 73, 94, 105, 123, 30, 38, 39, 40, 41 |

### Saved flows: MCP tools of their own (rule 31)

| MCP tool | Runs | What it does | Params | Steps |
| --- | --- | --- | --- | --- |
| `facebookFlowDeletePost`, `facebookFlowDeletePostLive` | `log flow run deletePost` | Delete the newest post on the account's own profile: its Actions menu, Move to bin, Move (useCometTrashPostMutation; Facebook empties the bin after 30 days). Writes on Facebook (--live). | none | gotoprofilePhp → clickActionsForThisPost → clickMoveToBinItems → clickMove |
| `facebookFlowLanguageEnglish`, `facebookFlowLanguageEnglishLive` | `log flow run facebookLanguageEnglish` | Switch the account's Facebook language to English (US): Settings, Language and region, Account language, English (US), OK; decided by useCometUSFScrollablePickerMutation answering en_US. Recorded on Scranton 2026-10-25 from Arabic. | none | gotosettings → click → clickEnglishUs → click |
| `facebookFlowGroupHeaderMenus`, `facebookFlowGroupHeaderMenusLive` | `log flow run groupHeaderMenus` | Open and close the group header's search, More menu, Joined menu, Invite dialog and Share sheet; nothing inside them is picked | `groupId` | gotogroups → clickSearchWithinThisGroup → pressEscape → clickMore → pressEscape → clickJoined → pressEscape → clickInvite → pressEscape → clickShareGroup → pressEscape |
| `facebookFlowGroupMembers`, `facebookFlowGroupMembersLive` | `log flow run groupMembers` | Open a group's People tab and scroll it read-only so Facebook loads the member list (bio line, page category) for extraction | none | gotogroupsJunkremovalwinners → gotogroupsJunkremovalwinnersMembers → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll → scroll |
| `facebookFlowGroupPostComments`, `facebookFlowGroupPostCommentsLive` | `log flow run groupPostComments` | On a group's Open questions tab, open a post's comments, switch the sort to All comments and scroll them; read-only | `groupId` | gotogroupsQuestions → clickLeaveAComment → clickMostRelevant → clickAllCommentsShowAll → scroll |
| `facebookFlowGroupPostDialog`, `facebookFlowGroupPostDialogLive` | `log flow run groupPostDialog` | On a group's Discussion feed, open a post in its dialog with Leave a comment (the comment box takes focus, nothing is typed) and close it | `groupId` | gotogroups → clickLeaveAComment → clickClose |
| `facebookFlowGroupTabs`, `facebookFlowGroupTabsLive` | `log flow run groupTabs` | Open each tab of a group the account is in (Featured, Open questions, People, Events, Media, Files, About) and come back to Discussion; read-only | `groupId` | gotogroups → clickFeatured → clickOpenQuestions → clickPeople → clickEvents → clickMedia → clickFiles → clickAbout → clickDiscussion |
| `facebookFlowMarketplaceListingDelete`, `facebookFlowMarketplaceListingDeleteLive` | `log flow run marketplaceListingDelete` | Delete one Marketplace listing from the Selling page: its More options menu, Delete listing, Delete, then "No, haven't sold" on Facebook's survey. Recorded on Bethlehem, 2026-10-23 (listing 1425935622848350). | `listingTitle`, `listingId` | gotomarketplaceYouSelling → clickMoreOptions → clickDeleteListing → clickDelete → clickNoHavenTSold → clickNext |
| `facebookFlowMarketplaceListingPublish`, `facebookFlowMarketplaceListingPublishLive` | `log flow run marketplaceListingPublish` | Publish one Marketplace listing in the account's open AdsPower browser: set the Marketplace location (City, State written out), open Create, two photos, title, price, category Miscellaneous, condition New, description, Next, Publish, close the Boost offer. Recorded on Bethlehem 2026-10-22 (listing 1425935622848350, held for review). | `location`, `photo1`, `photo2`, `title`, `price`, `description` | gotomarketplace → setLocation → gotomarketplaceCreateItem → uploadAddPhotosOrDrag → uploadAddPhoto → fillTitle → fillPrice → clickCategory → clickMiscellaneous → clickCondition → clickNew → fillDescription → clickNext → clickPublish → clickClose |
| `facebookFlowMessengerPinCreate`, `facebookFlowMessengerPinCreateLive` | `log flow run messengerPinCreate` | Messenger's Create a PIN: open /messages/, press Create PIN, type the account's saved PIN, then again to confirm (rule 35). Recorded on Bethlehem 2026-10-22. | none | gotomessages → clickCreatePin → pin → pin |
| `facebookFlowPostComment`, `facebookFlowPostCommentLive` | `log flow run postComment` | Comment on the newest post on the account's own profile: type in its Write a comment box, Post comment (useCometUFICreateCommentMutation). Writes on Facebook (--live). | `comment` | gotoprofilePhp → fillWriteAComment → clickPostComment |
| `facebookFlowProfilePhotoPost`, `facebookFlowProfilePhotoPostLive` | `log flow run profilePhotoPost` | Post a photo on the account's own profile: Photo/video hands the file to the chooser, the upload finishes, Post, wait for ComposerStoryCreateMutation. Writes on Facebook (--live). | `photo` | gotoprofilePhp → uploadPhotoVideo → clickPost |
| `facebookFlowProfilePost`, `facebookFlowProfilePostLive` | `log flow run profilePost` | Post text on the account's own profile: open the composer, type the text, Post, wait for ComposerStoryCreateMutation. Writes on Facebook (--live). | `text` | gotoprofilePhp → clickWhatSOnYour → fillWhatSOnYour → clickPost |
| `facebookFlowProfileSetup`, `facebookFlowProfileSetupLive` | `log flow run profileSetup` | Give an account its profile picture, cover photo and name, as recorded on Lancaster 2026-10-19 (rule 35): profile picture menu, Choose profile picture, Upload Photo, Save; Add Cover Photo, Upload photo, Save changes; Accounts Center name, Review change, Done. | `profilePhoto`, `coverPhoto`, `firstName`, `lastName` | gotome → clickProfilePictureActions → clickChooseProfilePicture → uploadUploadPhoto → clickSave → clickAddCoverPhoto → uploadUploadPhoto → clickSaveChanges → gotoprofilesName → fillFirstName → fillSurname → clickReviewChange → clickDone |
| `telegramFlowChatsRead`, `telegramFlowChatsReadLive` | `log flow run telegramChatsRead` | Open web.telegram.org, open two chats and read them, recording the internal API traffic with rea. | none | gotoa → clickGoGettersGoGetters → clickInfraclawInfraclawAug4 |
| `telegramFlowOpen`, `telegramFlowOpenLive` | `log flow run telegramOpen` | Open web.telegram.org on an account and read its internal API traffic with rea, sending nothing. | none | gotoa |
| `tiktokFlowDelete`, `tiktokFlowDeleteLive` | `log flow run tiktokDelete` | Delete one of the account's own TikTok posts from TikTok Studio's content list: the post's row menu (found by its caption), Delete, then Delete in "Delete post?", wait for tiktokPostEditV1 (status_code 0 for the aweme_id sent). TikTok keeps it in Recently deleted for 30 days. Deletes on TikTok (--live). | `caption` | gotoTiktokstudioContent → rowMenuDelete → clickDelete |
| `tiktokFlowPost`, `tiktokFlowPostLive` | `log flow run tiktokPost` | Post one video from TikTok Studio: Select video hands the file to the chooser, the caption replaces the file name TikTok prefills, Post, wait for tiktokWebProjectPostV1 (status_code 0 and an item_id). Writes on TikTok (--live). | `video`, `fileName`, `caption` | gotoTiktokstudioUpload → uploadSelectVideo → fillCaption → clickPost |
| `facebookFlowWarmupCreateAccessCheck`, `facebookFlowWarmupCreateAccessCheckLive` | `log flow run warmupCreateAccessCheck` | Warm-up createAccessCheck: recorded on 99900000000001 2026-10-22 (rule 35). | none | gotomarketplace → dwell → gotomarketplaceCreateItem → dwell → gotomarketplace → scroll |
| `facebookFlowWarmupFeedBrowse`, `facebookFlowWarmupFeedBrowseLive` | `log flow run warmupFeedBrowse` | Warm-up feedBrowse: recorded on 99900000000001 2026-10-22 (rule 35). | none | goto → dwell → scroll → gotomarketplace → dwell → scroll |
| `facebookFlowWarmupMarketplaceBrowse`, `facebookFlowWarmupMarketplaceBrowseLive` | `log flow run warmupMarketplaceBrowse` | Warm-up marketplaceBrowse: recorded on 99900000000001 2026-10-22 (rule 35). | none | gotomarketplace → dwell → scroll → openAny |
| `facebookFlowWarmupMessagesVisit`, `facebookFlowWarmupMessagesVisitLive` | `log flow run warmupMessagesVisit` | Warm-up messagesVisit: recorded on 99900000000001 2026-10-22 (rule 35). | none | gotomarketplace → scroll → gotomarketplaceYouSelling → dwell → gotomessages → dwell → scroll |
| `facebookFlowWarmupSellingVisit`, `facebookFlowWarmupSellingVisitLive` | `log flow run warmupSellingVisit` | Warm-up sellingVisit: recorded on 99900000000001 2026-10-22 (rule 35). | none | gotomarketplace → scroll → gotomarketplaceYouSelling → dwell |
| `youtubeFlowDelete`, `youtubeFlowDeleteLive` | `log flow run youtubeDelete` | Delete one of the account's own YouTube videos for good from its YouTube Studio edit page: Options, Delete, then in "Permanently delete this video?" Tab to the "I understand" checkbox and Space to tick it (the mouse can't land on it), then Delete forever. Reads the internal API: video/delete must answer success true (rule 73). Deletes on YouTube (--live); there is no undo. | `videoId` | gotoEdit → dwell → clickOptions → clickDelete → dwell → pressTab → pressSpace → deleteForever |
| `youtubeFlowPublish`, `youtubeFlowPublishLive` | `log flow run youtubePublish` | Publish one video from YouTube Studio's upload UI, in the account's own browser, so Studio's own page makes the BotGuard-signed createvideo and metadata_update calls that the cookie engine can't. Select files hands the file to the chooser; the title and description are typed; made for kids No; altered content Yes, AI was used; visibility Private; Save. Reads the internal API: upload/createvideo answers a videoId, and the Save metadata_update answers UPDATE_SUCCESS (rule 73). Writes on YouTube (--live). | `channelId`, `video`, `title`, `description` | gotoUpload → uploadSelectFiles → fillTitle → fillDescription → madeForKidsNo → showAdvanced → alteredContentYes → nextDetails → nextMonetisation → nextChecks → visibilityPrivate → save |

### Every command, CLI and MCP

Each command is a CLI command and, unless terminal-only, an MCP tool; the long-running ones write the live log. Grouped by platform: a platform's command is `log <platform> <command>` (rule 63). Saved flows are MCP tools that run `log flow run`.

```mermaid
flowchart TB
  cli["log (CLI)"]
  mcp["MCP server log"]
  live[("live log")]
  terminal["terminal only"]
  subgraph g_any["Any platform"]
    c_launch["launch"]
    c_setup["setup"]
    c_console["console"]
    c_credentials["credentials"]
    c_adsPower["adsPower"]
    c_localAccount["localAccount"]
    c_accounts["accounts"]
    c_inspect["inspect"]
    c_repl["repl"]
    c_flow["flow"]
    c_proxy["proxy"]
    c_errors["errors"]
    c_graph["graph"]
    c_capture["capture"]
    c_router["router"]
    c_runs["runs"]
    c_storage["storage"]
    c_version["version"]
    c_update["update"]
    c_models["models"]
    c_relate["relate"]
    c_people["people"]
    c_network["network"]
    c_timing["timing"]
    c_tool["tool"]
    c_inbox["inbox"]
    c_harness["harness"]
    c_appHost["appHost"]
    c_media["media"]
    c_browsers["browsers"]
    c_browser["browser"]
    c_report["report"]
    c_job["job"]
    c_voice["voice"]
    c_search["search"]
    c_index["index"]
    c_facts["facts"]
    c_memory["memory"]
    c_runtime["runtime"]
    c_memelord["memelord"]
    c_treg["treg"]
    c_balance["balance"]
    c_governor["governor"]
    c_sessions["sessions"]
    c_chats["chats"]
    c_messages["messages"]
    c_watchers["watchers"]
    c_desktop["desktop"]
    c_voiceNotes["voiceNotes"]
    c_clone["clone"]
    c_transcribe["transcribe"]
    c_new["new"]
    c_platform["platform"]
    c_saidBy["saidBy"]
  end
  subgraph g_byArgument["Platform named first"]
    c_warmup["#lt;platform#gt; warmup"]
  end
  subgraph g_facebook["Facebook"]
    c_facebookListings["listings"]
    c_facebookListing["listing"]
    c_facebookAccounts["accounts"]
    c_facebookAccount["account"]
    c_facebookLifecycle["lifecycle"]
    c_facebookPreflight["preflight"]
    c_facebookDoctor["doctor"]
    c_facebookConnect["connect"]
    c_facebookProfile["profile"]
    c_facebookHost["host"]
    c_facebookJoin["join"]
    c_facebookRead["read"]
    c_facebookPoll["poll"]
    c_facebookCheck["check"]
    c_facebookScan["scan"]
    c_facebookStatus["status"]
    c_facebookWatch["watch"]
    c_facebookPublish["publish"]
    c_facebookCampaign["campaign"]
    c_facebookConversations["conversations"]
    c_facebookConversation["conversation"]
    c_facebookMessenger["messenger"]
  end
  subgraph g_twitter["X"]
    c_twitterSession["session"]
    c_twitterFollows["follows"]
    c_twitterDms["dms"]
    c_twitterChat["chat"]
    c_twitterCookies["cookies"]
    c_twitterFollowers["followers"]
    c_twitterPosts["posts"]
    c_twitterOwn["own"]
    c_twitterNotifications["notifications"]
    c_twitterReply["reply"]
    c_twitterQuote["quote"]
    c_twitterPost["post"]
    c_twitterLike["like"]
    c_twitterList["list"]
    c_twitterRepost["repost"]
    c_twitterDelete["delete"]
    c_twitterFollow["follow"]
    c_twitterDm["dm"]
    c_twitterReact["react"]
    c_twitterQueue["queue"]
    c_twitterVoice["voice"]
  end
  subgraph g_reddit["Reddit"]
    c_redditSession["session"]
    c_redditRead["read"]
    c_redditPost["post"]
    c_redditReply["reply"]
    c_redditVote["vote"]
  end
  subgraph g_discord["Discord"]
    c_discordSession["session"]
    c_discordSecrets["secrets"]
    c_discordChats["chats"]
    c_discordServers["servers"]
    c_discordChannels["channels"]
    c_discordAway["away"]
    c_discordRoom["room"]
    c_discordPosts["posts"]
    c_discordSearch["search"]
    c_discordRead["read"]
    c_discordWatch["watch"]
    c_discordSend["send"]
    c_discordDelete["delete"]
    c_discordFriend["friend"]
    c_discordReact["react"]
    c_discordVoice["voice"]
  end
  subgraph g_linkedin["LinkedIn"]
    c_linkedinSession["session"]
    c_linkedinCookies["cookies"]
    c_linkedinPost["post"]
    c_linkedinDelete["delete"]
    c_linkedinSuggestions["suggestions"]
    c_linkedinConnect["connect"]
    c_linkedinLike["like"]
    c_linkedinRepost["repost"]
    c_linkedinMessage["message"]
    c_linkedinInbox["inbox"]
    c_linkedinPosts["posts"]
    c_linkedinMessages["messages"]
  end
  subgraph g_slack["Slack"]
    c_slackSession["session"]
    c_slackWorkspaces["workspaces"]
    c_slackChats["chats"]
    c_slackRead["read"]
    c_slackWatch["watch"]
    c_slackSend["send"]
    c_slackCookies["cookies"]
    c_slackReact["react"]
    c_slackVoice["voice"]
  end
  subgraph g_instagram["Instagram"]
    c_instagramSession["session"]
    c_instagramDms["dms"]
    c_instagramSend["send"]
    c_instagramWatch["watch"]
    c_instagramPost["post"]
    c_instagramProfile["profile"]
    c_instagramComment["comment"]
    c_instagramReact["react"]
    c_instagramVoice["voice"]
  end
  subgraph g_tiktok["TikTok"]
    c_tiktokSession["session"]
    c_tiktokStats["stats"]
    c_tiktokPost["post"]
    c_tiktokDelete["delete"]
    c_tiktokSearch["search"]
    c_tiktokScrape["scrape"]
  end
  subgraph g_youtube["YouTube"]
    c_youtubeSession["session"]
    c_youtubePost["post"]
    c_youtubeDelete["delete"]
    c_youtubeCookies["cookies"]
  end
  subgraph g_fiverr["Fiverr"]
    c_fiverrSession["session"]
  end
  subgraph g_telegram["Telegram"]
    c_telegramSession["session"]
    c_telegramChats["chats"]
    c_telegramRead["read"]
    c_telegramGroup["group"]
    c_telegramApi["api"]
    c_telegramWatch["watch"]
    c_telegramSend["send"]
  end
  subgraph g_gmail["Gmail"]
    c_gmailSession["session"]
    c_gmailList["list"]
    c_gmailRead["read"]
    c_gmailSend["send"]
    c_gmailReply["reply"]
    c_gmailChange["change"]
    c_gmailWatch["watch"]
  end
  cli --> c_launch
  c_launch -.- terminal
  cli --> c_setup
  mcp --> c_setup
  cli --> c_console
  mcp --> c_console
  cli --> c_credentials
  mcp --> c_credentials
  cli --> c_facebookListings
  mcp --> c_facebookListings
  cli --> c_facebookListing
  mcp --> c_facebookListing
  cli --> c_facebookAccounts
  mcp --> c_facebookAccounts
  cli --> c_facebookAccount
  mcp --> c_facebookAccount
  cli --> c_adsPower
  mcp --> c_adsPower
  cli --> c_localAccount
  mcp --> c_localAccount
  cli --> c_accounts
  mcp --> c_accounts
  cli --> c_facebookLifecycle
  mcp --> c_facebookLifecycle
  cli --> c_facebookPreflight
  mcp --> c_facebookPreflight
  cli --> c_facebookDoctor
  mcp --> c_facebookDoctor
  c_facebookDoctor --> live
  cli --> c_facebookConnect
  mcp --> c_facebookConnect
  c_facebookConnect --> live
  cli --> c_facebookProfile
  mcp --> c_facebookProfile
  c_facebookProfile --> live
  cli --> c_facebookHost
  mcp --> c_facebookHost
  c_facebookHost --> live
  cli --> c_inspect
  mcp --> c_inspect
  c_inspect --> live
  cli --> c_repl
  mcp --> c_repl
  c_repl --> live
  cli --> c_flow
  mcp --> c_flow
  c_flow --> live
  cli --> c_warmup
  mcp --> c_warmup
  c_warmup --> live
  cli --> c_facebookJoin
  mcp --> c_facebookJoin
  c_facebookJoin --> live
  cli --> c_facebookRead
  mcp --> c_facebookRead
  c_facebookRead --> live
  cli --> c_facebookPoll
  mcp --> c_facebookPoll
  c_facebookPoll --> live
  cli --> c_facebookCheck
  mcp --> c_facebookCheck
  c_facebookCheck --> live
  cli --> c_facebookScan
  mcp --> c_facebookScan
  c_facebookScan --> live
  cli --> c_facebookStatus
  mcp --> c_facebookStatus
  c_facebookStatus --> live
  cli --> c_facebookWatch
  mcp --> c_facebookWatch
  c_facebookWatch --> live
  cli --> c_proxy
  mcp --> c_proxy
  cli --> c_facebookPublish
  mcp --> c_facebookPublish
  c_facebookPublish --> live
  cli --> c_facebookCampaign
  mcp --> c_facebookCampaign
  c_facebookCampaign --> live
  cli --> c_facebookConversations
  mcp --> c_facebookConversations
  cli --> c_facebookConversation
  mcp --> c_facebookConversation
  cli --> c_facebookMessenger
  c_facebookMessenger -.- terminal
  cli --> c_errors
  mcp --> c_errors
  cli --> c_graph
  mcp --> c_graph
  cli --> c_capture
  mcp --> c_capture
  c_capture --> live
  cli --> c_router
  mcp --> c_router
  cli --> c_runs
  mcp --> c_runs
  cli --> c_storage
  mcp --> c_storage
  cli --> c_version
  mcp --> c_version
  cli --> c_update
  mcp --> c_update
  cli --> c_models
  mcp --> c_models
  cli --> c_relate
  mcp --> c_relate
  cli --> c_people
  mcp --> c_people
  cli --> c_network
  mcp --> c_network
  cli --> c_timing
  mcp --> c_timing
  cli --> c_tool
  mcp --> c_tool
  cli --> c_inbox
  mcp --> c_inbox
  cli --> c_harness
  mcp --> c_harness
  cli --> c_appHost
  c_appHost -.- terminal
  cli --> c_media
  mcp --> c_media
  cli --> c_browsers
  mcp --> c_browsers
  cli --> c_browser
  mcp --> c_browser
  cli --> c_report
  mcp --> c_report
  cli --> c_job
  mcp --> c_job
  cli --> c_twitterSession
  mcp --> c_twitterSession
  cli --> c_twitterFollows
  mcp --> c_twitterFollows
  cli --> c_twitterDms
  mcp --> c_twitterDms
  cli --> c_twitterChat
  c_twitterChat -.- terminal
  cli --> c_twitterCookies
  c_twitterCookies -.- terminal
  cli --> c_voice
  mcp --> c_voice
  cli --> c_search
  mcp --> c_search
  cli --> c_index
  c_index -.- terminal
  cli --> c_facts
  c_facts -.- terminal
  cli --> c_memory
  mcp --> c_memory
  cli --> c_runtime
  c_runtime -.- terminal
  cli --> c_memelord
  mcp --> c_memelord
  cli --> c_treg
  mcp --> c_treg
  cli --> c_balance
  mcp --> c_balance
  cli --> c_governor
  mcp --> c_governor
  cli --> c_sessions
  mcp --> c_sessions
  c_sessions --> live
  cli --> c_chats
  mcp --> c_chats
  cli --> c_messages
  mcp --> c_messages
  c_messages --> live
  cli --> c_watchers
  mcp --> c_watchers
  cli --> c_desktop
  mcp --> c_desktop
  cli --> c_voiceNotes
  mcp --> c_voiceNotes
  cli --> c_clone
  mcp --> c_clone
  cli --> c_transcribe
  mcp --> c_transcribe
  cli --> c_twitterFollowers
  mcp --> c_twitterFollowers
  cli --> c_twitterPosts
  mcp --> c_twitterPosts
  cli --> c_twitterOwn
  mcp --> c_twitterOwn
  cli --> c_twitterNotifications
  mcp --> c_twitterNotifications
  cli --> c_twitterReply
  mcp --> c_twitterReply
  cli --> c_twitterQuote
  mcp --> c_twitterQuote
  cli --> c_twitterPost
  mcp --> c_twitterPost
  cli --> c_twitterLike
  mcp --> c_twitterLike
  cli --> c_twitterList
  mcp --> c_twitterList
  cli --> c_twitterRepost
  mcp --> c_twitterRepost
  cli --> c_twitterDelete
  mcp --> c_twitterDelete
  cli --> c_twitterFollow
  mcp --> c_twitterFollow
  cli --> c_twitterDm
  mcp --> c_twitterDm
  cli --> c_twitterReact
  mcp --> c_twitterReact
  cli --> c_twitterQueue
  mcp --> c_twitterQueue
  c_twitterQueue --> live
  cli --> c_new
  mcp --> c_new
  cli --> c_platform
  mcp --> c_platform
  cli --> c_redditSession
  mcp --> c_redditSession
  cli --> c_redditRead
  mcp --> c_redditRead
  c_redditRead --> live
  cli --> c_redditPost
  mcp --> c_redditPost
  cli --> c_redditReply
  mcp --> c_redditReply
  cli --> c_redditVote
  mcp --> c_redditVote
  cli --> c_discordSession
  mcp --> c_discordSession
  cli --> c_discordSecrets
  c_discordSecrets -.- terminal
  cli --> c_discordChats
  mcp --> c_discordChats
  cli --> c_discordServers
  mcp --> c_discordServers
  cli --> c_discordChannels
  mcp --> c_discordChannels
  cli --> c_discordAway
  mcp --> c_discordAway
  cli --> c_discordRoom
  mcp --> c_discordRoom
  cli --> c_discordPosts
  mcp --> c_discordPosts
  cli --> c_discordSearch
  mcp --> c_discordSearch
  cli --> c_discordRead
  mcp --> c_discordRead
  c_discordRead --> live
  cli --> c_discordWatch
  mcp --> c_discordWatch
  c_discordWatch --> live
  cli --> c_discordSend
  mcp --> c_discordSend
  cli --> c_discordDelete
  mcp --> c_discordDelete
  cli --> c_discordFriend
  mcp --> c_discordFriend
  cli --> c_discordReact
  mcp --> c_discordReact
  cli --> c_discordVoice
  mcp --> c_discordVoice
  cli --> c_linkedinSession
  mcp --> c_linkedinSession
  cli --> c_linkedinCookies
  c_linkedinCookies -.- terminal
  cli --> c_linkedinPost
  mcp --> c_linkedinPost
  cli --> c_linkedinDelete
  mcp --> c_linkedinDelete
  cli --> c_linkedinSuggestions
  mcp --> c_linkedinSuggestions
  cli --> c_linkedinConnect
  mcp --> c_linkedinConnect
  cli --> c_linkedinLike
  mcp --> c_linkedinLike
  cli --> c_linkedinRepost
  mcp --> c_linkedinRepost
  cli --> c_linkedinMessage
  mcp --> c_linkedinMessage
  cli --> c_linkedinInbox
  mcp --> c_linkedinInbox
  cli --> c_linkedinPosts
  mcp --> c_linkedinPosts
  cli --> c_linkedinMessages
  mcp --> c_linkedinMessages
  cli --> c_slackSession
  mcp --> c_slackSession
  cli --> c_slackWorkspaces
  mcp --> c_slackWorkspaces
  cli --> c_slackChats
  mcp --> c_slackChats
  cli --> c_slackRead
  mcp --> c_slackRead
  c_slackRead --> live
  cli --> c_slackWatch
  mcp --> c_slackWatch
  c_slackWatch --> live
  cli --> c_slackSend
  mcp --> c_slackSend
  cli --> c_slackCookies
  c_slackCookies -.- terminal
  cli --> c_slackReact
  mcp --> c_slackReact
  cli --> c_slackVoice
  mcp --> c_slackVoice
  cli --> c_instagramSession
  mcp --> c_instagramSession
  cli --> c_instagramDms
  mcp --> c_instagramDms
  cli --> c_instagramSend
  mcp --> c_instagramSend
  cli --> c_instagramWatch
  mcp --> c_instagramWatch
  c_instagramWatch --> live
  cli --> c_instagramPost
  mcp --> c_instagramPost
  cli --> c_instagramProfile
  mcp --> c_instagramProfile
  cli --> c_instagramComment
  mcp --> c_instagramComment
  cli --> c_instagramReact
  mcp --> c_instagramReact
  cli --> c_instagramVoice
  mcp --> c_instagramVoice
  cli --> c_twitterVoice
  mcp --> c_twitterVoice
  cli --> c_tiktokSession
  mcp --> c_tiktokSession
  cli --> c_saidBy
  mcp --> c_saidBy
  cli --> c_tiktokStats
  mcp --> c_tiktokStats
  cli --> c_tiktokPost
  mcp --> c_tiktokPost
  cli --> c_tiktokDelete
  mcp --> c_tiktokDelete
  cli --> c_tiktokSearch
  mcp --> c_tiktokSearch
  cli --> c_tiktokScrape
  mcp --> c_tiktokScrape
  cli --> c_youtubeSession
  mcp --> c_youtubeSession
  cli --> c_youtubePost
  mcp --> c_youtubePost
  cli --> c_youtubeDelete
  mcp --> c_youtubeDelete
  cli --> c_youtubeCookies
  c_youtubeCookies -.- terminal
  cli --> c_fiverrSession
  mcp --> c_fiverrSession
  cli --> c_telegramSession
  mcp --> c_telegramSession
  cli --> c_telegramChats
  mcp --> c_telegramChats
  cli --> c_telegramRead
  mcp --> c_telegramRead
  cli --> c_telegramGroup
  mcp --> c_telegramGroup
  cli --> c_telegramApi
  mcp --> c_telegramApi
  cli --> c_telegramWatch
  mcp --> c_telegramWatch
  c_telegramWatch --> live
  cli --> c_telegramSend
  mcp --> c_telegramSend
  cli --> c_gmailSession
  mcp --> c_gmailSession
  cli --> c_gmailList
  mcp --> c_gmailList
  cli --> c_gmailRead
  mcp --> c_gmailRead
  cli --> c_gmailSend
  mcp --> c_gmailSend
  cli --> c_gmailReply
  mcp --> c_gmailReply
  cli --> c_gmailChange
  mcp --> c_gmailChange
  cli --> c_gmailWatch
  mcp --> c_gmailWatch
  c_gmailWatch --> live
  f_deletePost["facebookFlowDeletePost: flow run deletePost"]
  mcp --> f_deletePost
  f_deletePost --> c_flow
  f_facebookLanguageEnglish["facebookFlowLanguageEnglish: flow run facebookLanguageEnglish"]
  mcp --> f_facebookLanguageEnglish
  f_facebookLanguageEnglish --> c_flow
  f_groupHeaderMenus["facebookFlowGroupHeaderMenus: flow run groupHeaderMenus"]
  mcp --> f_groupHeaderMenus
  f_groupHeaderMenus --> c_flow
  f_groupMembers["facebookFlowGroupMembers: flow run groupMembers"]
  mcp --> f_groupMembers
  f_groupMembers --> c_flow
  f_groupPostComments["facebookFlowGroupPostComments: flow run groupPostComments"]
  mcp --> f_groupPostComments
  f_groupPostComments --> c_flow
  f_groupPostDialog["facebookFlowGroupPostDialog: flow run groupPostDialog"]
  mcp --> f_groupPostDialog
  f_groupPostDialog --> c_flow
  f_groupTabs["facebookFlowGroupTabs: flow run groupTabs"]
  mcp --> f_groupTabs
  f_groupTabs --> c_flow
  f_marketplaceListingDelete["facebookFlowMarketplaceListingDelete: flow run marketplaceListingDelete"]
  mcp --> f_marketplaceListingDelete
  f_marketplaceListingDelete --> c_flow
  f_marketplaceListingPublish["facebookFlowMarketplaceListingPublish: flow run marketplaceListingPublish"]
  mcp --> f_marketplaceListingPublish
  f_marketplaceListingPublish --> c_flow
  f_messengerPinCreate["facebookFlowMessengerPinCreate: flow run messengerPinCreate"]
  mcp --> f_messengerPinCreate
  f_messengerPinCreate --> c_flow
  f_postComment["facebookFlowPostComment: flow run postComment"]
  mcp --> f_postComment
  f_postComment --> c_flow
  f_profilePhotoPost["facebookFlowProfilePhotoPost: flow run profilePhotoPost"]
  mcp --> f_profilePhotoPost
  f_profilePhotoPost --> c_flow
  f_profilePost["facebookFlowProfilePost: flow run profilePost"]
  mcp --> f_profilePost
  f_profilePost --> c_flow
  f_profileSetup["facebookFlowProfileSetup: flow run profileSetup"]
  mcp --> f_profileSetup
  f_profileSetup --> c_flow
  f_telegramChatsRead["telegramFlowChatsRead: flow run telegramChatsRead"]
  mcp --> f_telegramChatsRead
  f_telegramChatsRead --> c_flow
  f_telegramOpen["telegramFlowOpen: flow run telegramOpen"]
  mcp --> f_telegramOpen
  f_telegramOpen --> c_flow
  f_tiktokDelete["tiktokFlowDelete: flow run tiktokDelete"]
  mcp --> f_tiktokDelete
  f_tiktokDelete --> c_flow
  f_tiktokPost["tiktokFlowPost: flow run tiktokPost"]
  mcp --> f_tiktokPost
  f_tiktokPost --> c_flow
  f_warmupCreateAccessCheck["facebookFlowWarmupCreateAccessCheck: flow run warmupCreateAccessCheck"]
  mcp --> f_warmupCreateAccessCheck
  f_warmupCreateAccessCheck --> c_flow
  f_warmupFeedBrowse["facebookFlowWarmupFeedBrowse: flow run warmupFeedBrowse"]
  mcp --> f_warmupFeedBrowse
  f_warmupFeedBrowse --> c_flow
  f_warmupMarketplaceBrowse["facebookFlowWarmupMarketplaceBrowse: flow run warmupMarketplaceBrowse"]
  mcp --> f_warmupMarketplaceBrowse
  f_warmupMarketplaceBrowse --> c_flow
  f_warmupMessagesVisit["facebookFlowWarmupMessagesVisit: flow run warmupMessagesVisit"]
  mcp --> f_warmupMessagesVisit
  f_warmupMessagesVisit --> c_flow
  f_warmupSellingVisit["facebookFlowWarmupSellingVisit: flow run warmupSellingVisit"]
  mcp --> f_warmupSellingVisit
  f_warmupSellingVisit --> c_flow
  f_youtubeDelete["youtubeFlowDelete: flow run youtubeDelete"]
  mcp --> f_youtubeDelete
  f_youtubeDelete --> c_flow
  f_youtubePublish["youtubeFlowPublish: flow run youtubePublish"]
  mcp --> f_youtubePublish
  f_youtubePublish --> c_flow
```

Source: [`docs/diagrams/commands.mmd`](diagrams/commands.mmd).

### The hooks (rule 55)

One list (`src/agentHooks/registry`) writes Claude Code's `.claude/settings.json` and Codex's `.codex/hooks.json`. How to add one: `skills/agentHooks/SKILL.md`.

| Event | Matcher | Script | What it does |
| --- | --- | --- | --- |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/pageState.ts`](../scripts/hooks/pageState.ts) | where every open browser is, the moment a session starts or comes back from compaction |
| UserPromptSubmit | every turn | [`scripts/hooks/pageState.ts`](../scripts/hooks/pageState.ts) | where every open browser is, with each of the owner's prompts |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/storage.ts`](../scripts/hooks/storage.ts) | ~/.logCli/runs over 2 GB or the disk nearly full: said with `log runs prune` before AdsPower refuses to start |
| UserPromptSubmit | every turn | [`scripts/hooks/storage.ts`](../scripts/hooks/storage.ts) | the same storage check with each of the owner's prompts (measured at most every 15 minutes), and once per session a newer log release to ask the owner about (docs/updates.md) |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/engines.ts`](../scripts/hooks/engines.ts) | which commands run on the direct-API engine (from DIRECT_ROUTES) and each account's session state and governor use, so a session coming back from compaction knows the engines; and, loudly, when the log MCP server runs older code than the checkout, and which code files have uncommitted local changes (rule 163) |
| UserPromptSubmit | every turn | [`scripts/hooks/engines.ts`](../scripts/hooks/engines.ts) | the same engine line with the owner's prompt, only when an account's session state, its governor use or the MCP server's freshness changed |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/knowledge.ts`](../scripts/hooks/knowledge.ts) | log's memory is there and how to search it and save to it, with how many chunks log.db holds, so a session looks things up before it guesses |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/inbox.ts`](../scripts/hooks/inbox.ts) | anyone who wrote to a signed-in account's inbox since the last look (every platform's inbox, incl. X Chat, read in the background every 4 to 8 minutes, and what each account's live watcher pushed: X Chat's socket, Discord's gateway, Slack's websocket in every workspace, rule 123), said loudly so a reply is never missed; and, from each X account's local inbox store with no network, who wrote last and is waiting on a reply |
| UserPromptSubmit | every turn | [`scripts/hooks/inbox.ts`](../scripts/hooks/inbox.ts) | the same inbox check with each of the owner's prompts: a poll starts when one is due, and new messages from the last poll are put in front of the agent |
| PostToolUse | `Bash\|PowerShell\|Monitor\|mcp__log__.*` | [`scripts/hooks/inbox.ts`](../scripts/hooks/inbox.ts) | the same inbox check after a log tool or shell call, so a reply that lands mid-task is said at once |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/queue.ts`](../scripts/hooks/queue.ts) | what every account's queue did since the last look (held, sent, cooling off, stopped), so a queue is never running out of the agent's sight (rule 109) |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/useCases.ts`](../scripts/hooks/useCases.ts) | the play this session loaded, read from its own transcript, put back with the step it reached when the session comes back from compaction or resumes, and the context layer service started (rule 158) |
| UserPromptSubmit | every turn | [`scripts/hooks/useCases.ts`](../scripts/hooks/useCases.ts) | the play the owner's prompt asks for, matched against every use case's own "How the owner asks for it" phrases and title, named with getGuide to load it before anything is done (rule 158) |
| UserPromptSubmit | every turn | [`scripts/hooks/relate.ts`](../scripts/hooks/relate.ts) | the people the owner's prompt names (@handle or a known handle), looked up in the Relate graph projected from log.db: which accounts talk with them, what they engaged, the groups they share, who could introduce them and who is in the same orbit; silent when nobody is named, and the graph rebuilt in the background when log.db has moved on |
| UserPromptSubmit | every turn | [`scripts/hooks/queue.ts`](../scripts/hooks/queue.ts) | the same queue events with each of the owner's prompts |
| PostToolUse | `Bash\|PowerShell\|Monitor\|mcp__log__.*` | [`scripts/hooks/queue.ts`](../scripts/hooks/queue.ts) | the same queue events after a log tool or shell call, so a held item or a cool-off is acted on at once |
| SessionStart | `startup\|resume\|clear\|compact` | [`scripts/hooks/xLive.ts`](../scripts/hooks/xLive.ts) | what X's own client shows on each X account right now (its unread notifications, DMs and X Chat, read through the account's one session the way x.com polls it), and every new like, retweet, reply, quote, mention or follow since this Claude session last looked (rule 109) |
| UserPromptSubmit | every turn | [`scripts/hooks/xLive.ts`](../scripts/hooks/xLive.ts) | the same X live state with each of the owner's prompts, only what is new for this session |
| PostToolUse | `Bash\|PowerShell\|Monitor\|mcp__log__.*` | [`scripts/hooks/xLive.ts`](../scripts/hooks/xLive.ts) | the same X live state after a log tool or shell call, so a reply on a post is answered mid-task |
| PreToolUse | `mcp__log__(discord\|slack\|instagram).*` | [`scripts/hooks/chatNames.ts`](../scripts/hooks/chatNames.ts) | a Discord, Slack or Instagram call that names its chat by a bare id is refused and told to pass the name (a person, a group, or "<server> #<channel>"), so the owner sees where every call goes (rule 154) |
| PreToolUse | `Bash\|PowerShell\|Monitor` | [`scripts/hooks/liveLogs.ts`](../scripts/hooks/liveLogs.ts) | a log-cli run that would hide its lines (piped through tail or head) is refused before it starts; a long one off a Monitor is told to start one (rule 26); any log action run by hand from a shell is refused and pointed at its MCP tool (rule 163) |
| PreToolUse | `Bash\|PowerShell\|Monitor\|Write\|shell\|apply_patch\|run_command\|write_to_file` | [`scripts/hooks/handRolled.ts`](../scripts/hooks/handRolled.ts) | a hand-rolled data read or action (a scratch script or raw query against log.db, a curl to a platform or a link, a one-off python or bun -e), unwrapped from heredocs, written files and execute_code, is labelled readsData or actsOnData with its target, counted in log.db, and advised, never blocked, to become a log tool through getGuide({ useCase: "log/toolFromOneOff" }) (rule 163) |
| PostToolUse | `Bash\|PowerShell\|Monitor\|mcp__log__.*` | [`scripts/hooks/pageState.ts`](../scripts/hooks/pageState.ts) | a browser landed on a known state (checkpoint, captcha, prompt) or a step failed: its resolver, at once |
| Stop | every turn | [`scripts/hooks/inbox.ts`](../scripts/hooks/inbox.ts) | in Claude Code, the turn does not end while this session's push watch is down: it is told to re-arm the push Monitor, at most every five minutes and never twice in one stop (issue 528) |
| Stop | every turn | [`scripts/hooks/pageState.ts`](../scripts/hooks/pageState.ts) | the turn does not end while a browser sits on a state log-cli can resolve (rule 35) |

Around every turn, whatever is called: SessionStart (pageState.ts, storage.ts, engines.ts, knowledge.ts, inbox.ts, queue.ts, useCases.ts, xLive.ts), UserPromptSubmit (pageState.ts, storage.ts, engines.ts, inbox.ts, useCases.ts, relate.ts, queue.ts, xLive.ts), Stop (inbox.ts, pageState.ts).

### The hooks in one turn

Written from `AGENT_HOOKS` (`src/agentHooks/registry`); the same list gives Claude Code's `.claude/settings.json` and Codex's `.codex/hooks.json`.

```mermaid
sequenceDiagram
  participant owner as the owner
  participant Agent
  participant Hook as log-cli hooks
  participant Tool as Bash / PowerShell / Monitor / mcp__log__*
  Agent->>Hook: SessionStart
  Note over Hook: where every open browser is, the moment a session starts or comes back from compaction
  Note over Hook: ~/.logCli/runs over 2 GB or the disk nearly full: said with `log runs prune` before AdsPower refuses to start
  Note over Hook: which commands run on the direct-API engine (from DIRECT_ROUTES) and each account's session state and governor use, so a session coming back from compaction knows the engines#59; and, loudly, when the log MCP server runs older code than the checkout, and which code files have uncommitted local changes (rule 163)
  Note over Hook: log's memory is there and how to search it and save to it, with how many chunks log.db holds, so a session looks things up before it guesses
  Note over Hook: anyone who wrote to a signed-in account's inbox since the last look (every platform's inbox, incl. X Chat, read in the background every 4 to 8 minutes, and what each account's live watcher pushed: X Chat's socket, Discord's gateway, Slack's websocket in every workspace, rule 123), said loudly so a reply is never missed#59; and, from each X account's local inbox store with no network, who wrote last and is waiting on a reply
  Note over Hook: what every account's queue did since the last look (held, sent, cooling off, stopped), so a queue is never running out of the agent's sight (rule 109)
  Note over Hook: the play this session loaded, read from its own transcript, put back with the step it reached when the session comes back from compaction or resumes, and the context layer service started (rule 158)
  Note over Hook: what X's own client shows on each X account right now (its unread notifications, DMs and X Chat, read through the account's one session the way x.com polls it), and every new like, retweet, reply, quote, mention or follow since this Claude session last looked (rule 109)
  owner->>Agent: a prompt
  Agent->>Hook: UserPromptSubmit
  Note over Hook: where every open browser is, with each of the owner's prompts
  Note over Hook: the same storage check with each of the owner's prompts (measured at most every 15 minutes), and once per session a newer log release to ask the owner about (docs/updates.md)
  Note over Hook: the same engine line with the owner's prompt, only when an account's session state, its governor use or the MCP server's freshness changed
  Note over Hook: the same inbox check with each of the owner's prompts: a poll starts when one is due, and new messages from the last poll are put in front of the agent
  Note over Hook: the play the owner's prompt asks for, matched against every use case's own #quot;How the owner asks for it#quot; phrases and title, named with getGuide to load it before anything is done (rule 158)
  Note over Hook: the people the owner's prompt names (@handle or a known handle), looked up in the Relate graph projected from log.db: which accounts talk with them, what they engaged, the groups they share, who could introduce them and who is in the same orbit#59; silent when nobody is named, and the graph rebuilt in the background when log.db has moved on
  Note over Hook: the same queue events with each of the owner's prompts
  Note over Hook: the same X live state with each of the owner's prompts, only what is new for this session
  loop each tool call
    Agent->>Hook: PreToolUse
    Note over Hook: a Discord, Slack or Instagram call that names its chat by a bare id is refused and told to pass the name (a person, a group, or #quot;#lt;server#gt; ##lt;channel#gt;#quot;), so the owner sees where every call goes (rule 154)
    Note over Hook: a log-cli run that would hide its lines (piped through tail or head) is refused before it starts#59; a long one off a Monitor is told to start one (rule 26)#59; any log action run by hand from a shell is refused and pointed at its MCP tool (rule 163)
    Note over Hook: a hand-rolled data read or action (a scratch script or raw query against log.db, a curl to a platform or a link, a one-off python or bun -e), unwrapped from heredocs, written files and execute_code, is labelled readsData or actsOnData with its target, counted in log.db, and advised, never blocked, to become a log tool through getGuide({ useCase: #quot;log/toolFromOneOff#quot; }) (rule 163)
    alt a log run piped through tail/head
      Hook-->>Agent: refused (exit 2), run it live
    else
      Agent->>Tool: the call
      Tool-->>Agent: its result
      Agent->>Hook: PostToolUse
    Note over Hook: the same inbox check after a log tool or shell call, so a reply that lands mid-task is said at once
    Note over Hook: the same queue events after a log tool or shell call, so a held item or a cool-off is acted on at once
    Note over Hook: the same X live state after a log tool or shell call, so a reply on a post is answered mid-task
    Note over Hook: a browser landed on a known state (checkpoint, captcha, prompt) or a step failed: its resolver, at once
    end
  end
  Agent->>Hook: Stop
  Note over Hook: in Claude Code, the turn does not end while this session's push watch is down: it is told to re-arm the push Monitor, at most every five minutes and never twice in one stop (issue 528)
  Note over Hook: the turn does not end while a browser sits on a state log-cli can resolve (rule 35)
  alt a browser sits on a state log-cli clears
    Hook-->>Agent: decision block, with the state's resolver
  else nothing to clear, or a person's state
    Agent-->>owner: the answer
  end
```

Source: [`docs/diagrams/hooks.mmd`](diagrams/hooks.mmd).

### Known page states (rule 54)

From `PAGE_STATES` (`src/browser/flow/helpers/pageState.ts`), first match wins. The hooks report each with its resolver; only a person's state stops the account.

```mermaid
flowchart LR
  page["A step lands on a page"]
  person["Stop the account, tell the owner"]
  disabled["disabled: the account is disabled"]
  page --> disabled
  disabled --> person
  videoSelfie["videoSelfie: Facebook's video selfie check"]
  page --> videoSelfie
  videoSelfie --> person
  identityVerificationHold["identityVerificationHold: Facebook holds the listings until a person confirms their identity (Selling: #quot;Confirm your identity to publish this and any future listings#quot;#59; MarketplaceYourListingDialogQuery: INTEGRITY_NEEDS_VERIFICATION_VH)"]
  page --> identityVerificationHold
  identityVerificationHold --> person
  textCaptcha["textCaptcha: a text captcha (#quot;Enter the text from the image#quot;)"]
  page --> textCaptcha
  textCaptcha -->|"log repl solve --live --account #lt;a#gt;"| nexttextCaptcha(["next state"])
  checkpointStart["checkpointStart: a checkpoint's first page (#quot;confirm that you're human to use your account#quot;)"]
  page --> checkpointStart
  checkpointStart --> person
  automatedBehaviour["automatedBehaviour: #quot;We suspect automated behaviour#quot;"]
  page --> automatedBehaviour
  automatedBehaviour -->|"dismiss it"| nextautomatedBehaviour(["next state"])
  browserNotificationsNotice["browserNotificationsNotice: Facebook's browser-notifications notice over the page: its text covers its own Close, so nothing under it can be pressed (Hazleton, host 20261024T211541 steps 08-13)"]
  page --> browserNotificationsNotice
  browserNotificationsNotice -->|"press Escape"| nextbrowserNotificationsNotice(["next state"])
  tiktokPreviewTip["tiktokPreviewTip: TikTok Studio's #quot;Preview your video on your phone#quot; tip over the post form after an upload: its backdrop takes every click (inspect 20261117T052642 step 04)"]
  page --> tiktokPreviewTip
  tiktokPreviewTip -->|"press Escape"| nexttiktokPreviewTip(["next state"])
  pastNoticeDialog["pastNoticeDialog: Facebook's #quot;What happened#quot; dialog about a limit on the account that has ended (#quot;Ended on #lt;date#gt;#quot;), over the page (Hazleton, host 20261024T211541 step 14)"]
  page --> pastNoticeDialog
  pastNoticeDialog -->|"press Escape"| nextpastNoticeDialog(["next state"])
  messengerPinCreate["messengerPinCreate: Messenger's #quot;Create a PIN to access your chats on any device#quot;: the inbox stays behind it (Bethlehem, warm-up 20261022T092119 steps 25-27)"]
  page --> messengerPinCreate
  messengerPinCreate -->|"run the recorded flow with the saved PIN"| nextmessengerPinCreate(["next state"])
  messengerPinEnter["messengerPinEnter: Messenger asks for the account's PIN to open its chats here (a PIN set before, met on another browser or device). Mapped 2026-10-22 before its first recording"]
  page --> messengerPinEnter
  messengerPinEnter -->|"type the saved PIN"| nextmessengerPinEnter(["next state"])
  marketplacePartnerListings["marketplacePartnerListings: Marketplace's #quot;Discover more when you shop#quot; (partner shops, shown where the Marketplace location is in Europe#59; Bethlehem was sent to Granada by a bare zip, 20261022T110738 step 2)"]
  page --> marketplacePartnerListings
  marketplacePartnerListings -->|"press its Update by ref"| nextmarketplacePartnerListings(["next state"])
  marketplaceCreateLimitReached["marketplaceCreateLimitReached: Marketplace's create page answers that this account may not post now: its HTML says `marketplace_new_seller_can_post_item: false` and the page shows #quot;Limit reached#quot; (Bethlehem, inspect 20261023T045453 step 01#59; the same field was true on 2026-10-22, runs 20261022T105341 and 20261022T110738)"]
  page --> marketplaceCreateLimitReached
  marketplaceCreateLimitReached --> person
  marketplacePartnerFeed["marketplacePartnerFeed: Marketplace answers with partner shops' listings (`product_details_type: PARTNER_LISTING`, a `partner_brand_name` and a `partner_listing_location`), from Europe though the account is in the US (Bethlehem, inspect 20261023T045453 step 03: Catawiki in Italy and buycycle-es, while `buy_location` was Bethlehem, Pennsylvania)"]
  page --> marketplacePartnerFeed
  marketplacePartnerFeed -->|"read the Marketplace location from its own answer"| nextmarketplacePartnerFeed(["next state"])
  marketplaceDeleteSurvey["marketplaceDeleteSurvey: Marketplace's #quot;Did you sell this item?#quot; survey, shown after a listing is deleted (the delete is already done: `useCometMarketplaceForSaleItemDeleteMutation` answered its id#59; Bethlehem, inspect 20261023T173652 step 05)"]
  page --> marketplaceDeleteSurvey
  marketplaceDeleteSurvey -->|"click radio #quot;No, haven't sold#quot;"| nextmarketplaceDeleteSurvey(["next state"])
  groupMembersList["groupMembersList: a group's People tab answered with more of its newest members: `GroupsCometMembersPageNewMembersSectionRefetchQuery` gave `new_members` edges, about 10 a call, each a profile with its bio, page category, followers and when they joined (99900000000001, inspect 20261024T060921 steps 04-21)"]
  page --> groupMembersList
  groupMembersList -->|"nothing to resolve"| nextgroupMembersList(["carry on"])
  rememberPassword["rememberPassword: the #quot;Remember password#quot; prompt"]
  page --> rememberPassword
  rememberPassword -->|"click #quot;Not now#quot;"| nextrememberPassword(["next state"])
  twoStepMethodPicker["twoStepMethodPicker: Facebook's two-step method picker (#quot;Choose a way to confirm it's you#quot;: Passkey, Authentication app, Backup code)#59; `TwoStepVerificationChallengePickerDialogQuery` lists them as `PASSKEY`, `TOTP`, `BACKUP_CODES` (Mountain Top, host 20261024T222706 step 15)"]
  page --> twoStepMethodPicker
  twoStepMethodPicker -->|"choose #quot;Authentication app#quot;"| nexttwoStepMethodPicker(["next state"])
  twoStepPasskey["twoStepPasskey: Facebook asks for a passkey (#quot;Use face scan, fingerprint or screen lock to confirm it's you#quot;): no code box on the page, so `code` finds nothing (Mountain Top, host 20261024T222706 steps 08-14)"]
  page --> twoStepPasskey
  twoStepPasskey -->|"press #quot;Try another way#quot;"| nexttwoStepPasskey(["next state"])
  twoStepCode["twoStepCode: two-step: the code field"]
  page --> twoStepCode
  twoStepCode -->|"log repl code --live --account #lt;a#gt;"| nexttwoStepCode(["next state"])
  loginForm["loginForm: the login form"]
  page --> loginForm
  loginForm -->|"log repl signIn --live --account #lt;a#gt;"| nextloginForm(["next state"])
  checkpoint["checkpoint: a Facebook checkpoint"]
  page --> checkpoint
  checkpoint --> person
```

Source: [`docs/diagrams/pageStates.mmd`](diagrams/pageStates.mmd).

### Each command's usage

#### log launch

Start here: a guided menu to set log up (platforms, sign-ins, the account's browser and extensions), add an account, sign it in, check it and connect your agent Terminal only: prompts in a terminal (Clack). Call the commands it wraps directly.

```text
log launch [--setup] [--json]
```

#### log setup

Set up everything an agent can set up in one pass: wire the agent harnesses, set local account defaults, and name the exact sign-ins only you can finish MCP tools: `setup`, one per form, with named fields.

```text
log setup [--json] [--dryRun] [--platforms <list>] [--extensions <list>] [--harnesses <list>] [--config <file>]
```

#### log console

The local console: this machine's status, accounts, platforms, usage, events, AI client config and settings, as an interactive terminal console, as JSON per screen, or as the web console served on loopback (--web) MCP tools: `consoleStart`, `consoleConnections`, `consolePlatforms`, `consoleUsage`, `consoleEvents`, `consoleAiClients`, `consoleSettings`, one per form, with named fields.

```text
log console   (an interactive console in this terminal: Start, Connections, Platforms, Usage, Events, AI clients and Settings, all read on this machine)
log console --web [--port <n>] [--noOpen]   (serves the web console on 127.0.0.1 in local mode and opens /console/start)
log console start [--json]
log console connections [--platform <p>] [--json]
log console platforms [--platform <p>] [--json]
log console usage [--days <1|7|30>] [--json]
log console events [--kind <kind>] [--status <recorded|succeeded|failed|unknown>] [--by <you|log|them>] [--platform <platform>] [--page <n>] [--pageSize <n>] [--json]
log console aiClients [--client <claudeCode|codex|opencode|hermes|grok>] [--json]
log console settings [--json]
Everything is local: no sign-in, no team. Each screen reads the same src/console loader as the web console's /api/console endpoint.
```

#### log credentials

A provider's keys on this machine: save them from masked prompts, checked with the provider first, or read the values that are not secret MCP tools: `credentialsRead`, one per form, with named fields.

```text
log credentials save --provider <adsPower|brave|camouwolf|typesafe|subq|memelord|fishAudio|inworld|treg|jina|assemblyAi|parallel|twoCaptcha|byteful> [--host <url>] [--homes <CC,CC|all>] [--path <file>]
log credentials read --provider <adsPower|brave|camouwolf> [--json]
save keeps a provider's keys in this machine's settings file, the same save as the console's Settings page: each key is typed in a masked prompt, never passed as a flag or printed, and is checked with the provider before it is written; nothing is written when the provider refuses it. --host and --homes are the browser provider's local API URL and allowed countries (default: what is saved now). --path is where Brave or Camouwolf is installed, checked to be there before it is saved. read shows a provider's saved values that are not secret, the same read the console's form starts from.
```

#### log facebook listings

Retired (#339): the stored Marketplace listings MCP tools: `facebookListings`, one per form, with named fields.

```text
log facebook listings [--status <STATUS>] [--account <accountName>] [--campaign <campaignId>] [--json]
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
```

#### log facebook listing

Retired (#339): one stored listing (listing lint still works) MCP tools: `facebookListing`, `facebookListingCreate`, `facebookListingRemove`, `facebookListingRemoveLive`, `facebookListingSweep`, `facebookListingSweepLive`, `facebookListingLint`, one per form, with named fields.

```text
log facebook listing <agencyListingId> [--json]
log facebook listing create --account <accountName> --file <listing.json> [--json]
log facebook listing sweep [--apply] [--json]   (every listing whose account is blocked (checkpoint, restricted, banned, dead, deactivated, or a wrong password) is marked ACCOUNT_LOST, and a campaign's copy goes to another account; a dry run unless --apply)
log facebook listing lint --file <listing.json> [--json]   (the copy rules on the file's copy versions, and whether it would publish; nothing is saved)
log facebook listing remove <agencyListingId|facebookListingId> [--live] [--now] [--json]   (delete it on Facebook through the recorded flow marketplaceListingDelete, then REMOVED; a dry run unless --live)
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses. listing lint still works: it saves nothing.
The file: title, description, price, priceCurrency, category, condition (new|usedLikeNew|usedGood|usedFair), photos (paths or URLs), locationQuery ('City, State' with the state written out, 'Bethlehem, Pennsylvania', or 'City, Country': an abbreviation, zip or number is refused, rule 72), locationCity, locationCountry, locationPostalCode (kept, never typed), copyVersions ([{ id, title, description }], written by skills/listingCopy; the first is the ad's own title and description; each copy of the ad picks the one least like what is live in its city).
```

#### log facebook accounts

List the FACEBOOK accounts: status, home, proxy, and whether each may run MCP tools: `facebookAccounts`, one per form, with named fields.

```text
log facebook accounts [--json]
```

#### log facebook account

Show one account, or set its status (banned/dead/restricted replace its campaign listings) MCP tools: `facebookAccountShow`, `facebookAccountResave`, `facebookAccountResetOpens`, `facebookAccountStatus`, one per form, with named fields.

```text
log facebook account show <accountName> [--json]
log facebook account resave <accountName> --from <folder>   (a run's device and session the account store didn't take: ~/.logCli/runs/unsaved/...)
log facebook account resetOpens <accountName|all> [--reason <text>]   (today's launches and host opens count from now; nothing is deleted)
log facebook account status <accountName> <ACTIVE|WARMING|LIMITED|PAUSED|NEEDS_LOGIN|CHECKPOINT|RESTRICTED|BANNED|DEAD|DEACTIVATED> [--reason <code>] [--detail <text>]
```

#### log adsPower

AdsPower: Local API status, its profiles, and one profile per saved account (sync) MCP tools: `adsPowerStatus`, `adsPowerProfiles`, `adsPowerSync`, `adsPowerSyncLive`, one per form, with named fields.

```text
log adsPower status
log adsPower profiles [--json]
log adsPower sync [--apply] [--account <accountName>] [--homes <US,IE>] [--json]   (dry run unless --apply; a DEACTIVATED account, or one whose home isn't in --homes or LOG_ADSPOWER_HOMES, gives its profile back first)
```

#### log localAccount

Accounts kept in the local account file: add one, with the account's browser profile, or list them MCP tools: `localAccountAdd`, `localAccountList`, one per form, with named fields.

```text
log localAccount add --platform <facebook|twitter|reddit|discord|linkedin|slack> --account <accountName> [--browser <name>] [--adsPower <profileId>] [--proxy <url>] [--home <CC>] [--city <city>]
log localAccount list [--json]
log localAccount login --platform <p> --account <accountName>   (saves the account's email and password to the file from two masked prompts, the same save as the console's password sign-in, on a platform that signs in from them; run in a terminal)
A local account lives in ~/.logCli/localAccounts.json (LOG_LOCAL_ACCOUNTS moves it). Every command finds it by its accountName, and the session a run captures is saved back to the file.
```

#### log accounts

Every social account in this workspace with its platform, status and session state, the list the hosted accountsList answers MCP tools: `accountsList`, one per form, with named fields.

```text
log accounts list [--limit <n>] [--cursor <n>] [--json]
Every social account in this workspace, on every platform: its platform, account name, status and session state, never a credential. The same list the hosted accountsList answers, read from the local accounts file. --limit is how many to list (default 50, at most 200); a page that leaves accounts out names the --cursor of the next.
```

#### log facebook lifecycle

Each account's place in its lifecycle (rule 35): status, state, what onboarding has left; `states` prints the machine MCP tools: `facebookLifecycle`, `facebookLifecycleStates`, `facebookLifecycleStatesLive`, one per form, with named fields.

```text
log facebook lifecycle [--account <name>] [--json]
log facebook lifecycle states [--write]   (the machine's state tree; --write regenerates docs/lifecycle.md)
```

#### log facebook preflight

Before any browser opens, check each account will get through: home timezone, proxy speed and country, the account's browser and its kernel, launches and host opens left, no session left open, its picture on disk MCP tools: `facebookPreflight`, `facebookPreflightLive`, one per form, with named fields.

```text
log facebook preflight [--account <accountName>] [--homes <US,CA>] [--noProxy] [--apply] [--json]
Before any browser opens: each account's home timezone, proxy (country and speed), AdsPower profile and browser kernel, today's launches and host opens, a session left open, and its profile picture on disk.
--apply downloads the SunBrowser kernel each profile's user agent needs when it is missing, and waits for it. Nothing opens on Facebook.
```

#### log facebook doctor

Check python, facebook-camofox-client, Camoufox, the accounts, and which accounts may run MCP tools: `facebookDoctor`, one per form, with named fields.

```text
log facebook doctor [--json]
```

#### log facebook connect

Sign a Facebook account in through its proxy (the connect machine), save its cookies MCP tools: `facebookConnect`, one per form, with named fields.

```text
log facebook connect --account <accountName> [--noPrompt] [--wait <seconds>] [--now]
```

#### log facebook profile

Set an account's profile picture and cover photo from its account record (dry run unless --live, rule 35) MCP tools: `facebookProfileSetup`, `facebookProfileSetupLive`, one per form, with named fields.

```text
log facebook profile setup --account <accountName> [--live] [--json]
```

#### log facebook host

Run an account's lifecycle in ONE browser kept open for its day, resuming where it left (rule 35); send it events; read its progress MCP tools: `facebookHostStart`, `facebookHostStartLive`, `facebookHostSend`, `facebookHostStatus`, one per form, with named fields.

```text
log facebook host start --account <accountName> [--live] [--likes] [--now] [--gapSeconds <n>] [--watchMinutes <n>]   (--live: profile, name, location; --likes: the warm-up's likes)
log facebook host send --account <accountName> <PERSON_DONE|PAUSE|RESUME|SHUTDOWN|LOST>
log facebook host status [--account <accountName>]
```

#### log inspect

Drive the account's browser, gated and headed, a step at a time: each step's snapshot, screenshot, HAR and rea, recorded as it happens (rule 29) MCP tools: `inspectStart`, `inspectRead`, `inspectMap`, `inspectGoal`, `inspectFinding`, `inspectSessions`, one per form, with named fields.

```text
log inspect start --account <accountName> [--goal <text>] [--url <the platform's own page>] [--now] [--noIdleMouse] [--detach] [--window <w>] [--ownerDriven] [--ownerSignsIn]   (one session per account; --detach runs it as its own process, returning once it is open)
log inspect map [<runDir>] [--all]  (the recorded steps as states and transitions: flow.md, machine.json; default the latest run; --all collates every run)
log inspect read <stepFolder> --account <accountName> [--goal <text>] [--json]   (read a recorded step again: its internal API calls, the page and the earlier steps, by SubQ when no known state names it)
log inspect goal [--set <text>] [--account <accountName>] [--json]   (the session's goal, whether a step's reading says it is reached, and its P.E.E. findings: what went wrong, the evidence, why, and how it was fixed; rule 73)
log inspect finding --step <step> --point <text> --explain <text> [--evidence <text>] [--account <accountName>]   (a step that went wrong: Point, the issue in one sentence; Evidence, quoted from the step's reading, plus your own; Explain, why the evidence shows it and what caused it)
log inspect finding --fixes <n> --fix <text> [--account <accountName>]   (how finding n was fixed)
log inspect sessions   (the open sessions)
```

#### log repl

Drive the account's open browser a step at a time, like a REPL: one exchange is one step, its answer carries a fresh snapshot, and every step is recorded (snapshot, screenshot, HAR, rea) as it happens (rules 25, 29) MCP tools: `repl`, one per form, with named fields.

```text
log repl <goto <url>|snapshot|back|wait [s]|click <ref>|clickEach <refs>|type <ref> <text>|press <key>|upload <ref> <file>|highlight <role> <name>|solve|signIn|code|pin|stop> [--live] [--newPlatform <name>] [--goal <text>] [--timeout <s>] [--quick] [--json] [--account <accountName>]
one step into the account's open browser (log inspect start), and its answer is the action's result plus a fresh snapshot of where the page is now: element refs, the requests the step made, and rea's reading of them
--live        for the steps that act on the platform: click, clickEach, type, press, solve, upload, signIn, code, pin, clickRole, fillRole, uploadRole, rowMenu, clickAny, setLocation, likePost, postButton; only when the owner asked (rule 8)
--newPlatform with goto, when log doesn't know the URL's site: makes it a platform under this name (as log new platform does, its host from the URL, no proxy), then goes there. Needs --live, since it writes into log; on a known site it does nothing
--quick       return once the step ran, with no wait for the page to go quiet: rea and the reading finish later from the recorded step
--goal        what this step is for, if not the session's goal (rule 74)
--timeout     seconds to wait for the step, 5 to 900 (default 120)
--account     picks the session when more than one is open (log inspect sessions lists them)
--json        the answer as JSON, the reading included
every step is recorded as it happens (snapshot, screenshot, HAR, exchanges) and kept in <run>/steps/NN_<action>; a step no known state names is read by SubQ against the goal (rules 29, 73)
```

#### log flow

Recorded inspect runs as flows: docs, an XState machine per flow, run on any account (rule 31) MCP tools: `flowFromInspect`, `flowDocs`, `flowList`, `flowShow`, `flowRun`, `flowRunLive`, one per form, with named fields.

```text
log flow fromInspect <runDir> --name <name> [--summary <text>] [--rename text1=firstName]...
log flow docs <name>
log flow list
log flow show <name>
log flow run <name> --account <accountName> [--set <param>=<value>]... [--live] [--now] [--json]
```

#### log <platform> warmup

The warm-up, by platform and activity: `log <platform> warmup reel|feed|stages` (the account's browser primed with the activity, each step checked, the outline written) MCP tools: `warmup`, `warmupLive`, one per form, with named fields.

```text
log <platform> warmup <activity> [--account <a>] [--live] [--likes] [--now]   (record: the account's browser opened primed with the activity, each step checked, the outline written)
log <platform> warmup <activity> plan [--json]   (the activity's steps and what each must do)
log <platform> warmup persona --account <a> [--newPersona] [--seed <n>]   (the account's behaviour profile and real viewer, from the datasets; no browser, no SubQ)
log <platform> warmup reel plan [--reels 8-20] [--watch 4-25] [--skip 0.6] [--comments 0.3] [--profile 0.15] [--likes] [--seed <n>] [--json]   (a drawn Reels session)
log <platform> warmup reel run --account <a> [reel plan flags] [--live] [--likes]   (a drawn session, stopped at the first step that doesn't do what it should)
log <platform> warmup reel run --account <a> --persona [--newPersona] [--reels 8-20] [--trafficMb 1024] [--live] [--likes]   (the persona's For you feed: SubQ reads each reel, the orderer plans it from the pack and real viewer)
log <platform> warmup feed run --account <a> --persona [--posts 8-15] [--trafficMb 1024] [--live] [--likes]   (the home feed post by post: SubQ reads each post, a glance or a read and a like where the persona would, then the listings pages)
Platforms: facebook (reel, feed, stages).
log <platform> warmup stages plan
log <platform> warmup stages record --account <accountName> [--only feedBrowse,marketplaceBrowse] [--likes] [--now]
log <platform> warmup stages run --account <accountName> [--only …] [--likes] [--gapSeconds <n>] [--now]
log <platform> warmup stages log [--account <accountName>] [--lines <n>] [--follow [--seconds <n>]]
```

#### log facebook join

Retired (#339): joining a Facebook group MCP tools: `facebookJoinGroup`, `facebookJoinGroupLive`, one per form, with named fields.

```text
log facebook join group --account <accountName> --group <group url, id or name> [--live] [--json]
log facebook join group --account <accountName> --group <g> --show
log facebook join group --account <accountName> --group <g> --answer [--set <n>=<value>]... [--agree]   (Clack steps over the group's questions, or the same answers given here; saved to the account store, never sent)
log facebook join group --account <accountName> --group <g> --fill [--live [--submit]]   (the draft into the group's dialog, step by step)
Retired (#339): Facebook group records were kept in Twenty, which log no longer uses.
The account's browser must be open (log inspect start --account <a>, or log facebook host start): a join is a step in it (rule 35).
```

#### log facebook read

Read a Facebook group's newest members as one account, in its open browser, to a file; reading its new posts and comments is retired (#339) MCP tools: `facebookReadGroup`, `facebookReadGroupLive`, `facebookReadMembers`, one per form, with named fields.

```text
log facebook read group --account <accountName> --group <group url or id> [--scrolls <n>] [--commentPosts <n>] [--live] [--json]
log facebook read group --account <accountName> --group <g> --show [--json]
Retired (#339): read group; group records were kept in Twenty. read members still works: it writes only files.
Reads the group's new posts (since its saved cursor) and the comments of the new posts that have some. Only the cursor is saved (rule 65); --show prints it.
Without --live, on a numeric group id, it runs on the direct-API engine first (fbk groups.feed_read, no browser) when the account has a saved session and a proxy in its home country: Facebook's own page decides, not accountStatus (loggedIn reads; checkpoint stops and deactivates; anything else hands over to the browser). The result goes to socialAccounts.sessionState.
--scrolls: feed scrolls at most (default 6). --commentPosts: posts whose comments are read at most (default 5; 0 reads none).
--worker (OpenMagpie's call) is refused here: it became its own command, log facebook poll (its usage).
--live: each post's comments are switched to Newest first (two clicks, rule 8); without it nothing is clicked and the page's Most relevant comments are read.
On the browser path the account's browser must be open (log inspect start --account <a>, or log facebook host start): a read is a step in it (rule 35).
log facebook read members --account <accountName> --group <group url or id> --count <n> [--secondsPerScroll <s>] [--maxScrolls <n>] [--owners] [--json]
Reads the group's newest members from its People tab (/groups/<g>/members) in the account's open browser: the page's first 10, then a scroll at a time, each scroll's GroupsCometMembersPageNewMembersSectionRefetchQuery answers (about 10 members each, 2 a scroll). Nothing is clicked (rule 8).
--count: members to read (1-5000). --secondsPerScroll: the wait before each scroll (default 15; the owner: the time 40 scrolls take is a variable). --maxScrolls: scrolls at most (default twice the plan's, plus 2). It says up front: count N → ~S scrolls, ~M min at Xs per scroll.
It stops at --count members, when the list ends (has_next_page false) or at --maxScrolls. --owners keeps only owners: a bio naming owner, co-owner, founder, CEO, president, proprietor or self-employed, or a page (a category set).
The members go to ~/.logCli/members/<group>/<run time>.tsv and .json, never to the account store; it prints how many, how many with a bio, owners and pages, and the files. --json gives them.
```

#### log facebook poll

Retired (#339): polling a Facebook group MCP tools: `facebookPoll`, one per form, with named fields.

```text
log facebook poll <group url or id> <accountName> [<how long to poll: 30m, 2h>]
log facebook poll --request <request json>   (OpenMagpie's facebook_group worker: groups.search in, post records out as one JSON line; python/openMagpie/facebookWorker.py calls it)
Retired (#339): Facebook group records were kept in Twenty, which log no longer uses.
One poll reads the group once in the account's open browser, posts only, nothing clicked, and prints one JSON line: the posts it saw, as OpenMagpie's records. With a time it polls every 5 minutes until the time is up, a line each.
The account's browser must be open (log inspect start for that account, or log facebook host start): a poll is a step in it (rule 35).
```

#### log facebook check

Retired (#339): the Marketplace account check MCP tools: `facebookCheck`, one per form, with named fields.

```text
log facebook check --account <accountName> [--json]   (in the account's open browser: Marketplace status, each listing's state and clicks in the last 14 days on Selling into the account store, the seller inbox's chats; nothing clicked)
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
```

#### log facebook scan

Retired (#339): the Selling scan MCP tools: `facebookScan`, one per form, with named fields.

```text
log facebook scan --account <accountName> [--json]
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
```

#### log facebook status

Open one Marketplace item page live and classify its status MCP tools: `facebookStatus`, one per form, with named fields.

```text
log facebook status <listingId> --account <accountName> [--json]
```

#### log facebook watch

Retired (#339): the listing monitor MCP tools: `facebookWatch`, one per form, with named fields.

```text
log facebook watch --account <accountName> [--checks <n>] [--interval <minutes>] [--json]
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
```

#### log proxy

Check an account's proxy, give it one from a provider (2Captcha, Byteful) in its home city, or see providers' traffic MCP tools: `proxyCheck`, `proxyAssign`, `proxyBalance`, `proxyStatic`, one per form, with named fields.

```text
log proxy check   --account <accountName> [--json]
log proxy assign  --account <accountName> | --missing  [--vendor twoCaptcha|byteful] [--city <city> [--region <state>] | --anyCity] [--minutes <1-120>] [--socks5]
log proxy balance [--json]
log proxy static  [--json]   (Byteful's static ISP IPs on the account, where each is)
The proxy is the socialAccount's `proxy` field in the account store (scheme://user:pass@host:port), its country `homeCountry`.
```

#### log facebook publish

Retired (#339): posting a stored listing MCP tools: `facebookPublish`, `facebookPublishLive`, one per form, with named fields.

```text
log facebook publish --listing <agencyListingId> [--live] [--json] [--formUrl <url>] [--now]
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
Dry run unless --live: fills and checks everything, never clicks Publish.
The listing, its account and the account's proxy all come from the account store.
--now skips only the 10-minute launch gap (rule 24); the 8 launches a day still hold.
```

#### log facebook campaign

Retired (#339): Marketplace campaigns MCP tools: `facebookCampaignFill`, `facebookCampaignHeal`, `facebookCampaignRun`, `facebookCampaignRunLive`, `facebookCampaignShow`, one per form, with named fields.

```text
log facebook campaign fill --campaign <agencyCampaignId> --from <agencyListingId> --accounts <n>
log facebook campaign heal --campaign <agencyCampaignId>
log facebook campaign run  --campaign <agencyCampaignId> [--live]
log facebook campaign show --campaign <agencyCampaignId> [--json]
Retired (#339): Marketplace listings were kept in Twenty, which log no longer uses.
```

#### log facebook conversations

Retired (#339): buyers' Marketplace conversations MCP tools: `facebookConversations`, one per form, with named fields.

```text
log facebook conversations [--account <name>] [--listing <agencyListingId>] [--json]
Retired (#339): Marketplace conversations were kept in Twenty, which log no longer uses.
```

#### log facebook conversation

Retired (#339): one buyer conversation MCP tools: `facebookConversationShow`, `facebookConversationRead`, `facebookConversationLead`, `facebookConversationLink`, `facebookConversationRecord`, one per form, with named fields.

```text
log facebook conversation show <id> [--json]
log facebook conversation read <id>
Retired (#339): Marketplace conversations were kept in Twenty, which log no longer uses.
log facebook conversation lead <id> <NEW|CONTACTED|QUALIFIED|BOOKED|LOST|SPAM>
log facebook conversation link <id> --listing <agencyListingId>
log facebook conversation record --account <name> --file <threads.json>
```

#### log facebook messenger

Messenger's PIN for the account's encrypted chats: asked in a Clack prompt, saved, never printed Terminal only: asks the owner for the Messenger PIN in a Clack prompt (masked). The owner runs `log facebook messenger pin --account <a>` in a terminal.

```text
log facebook messenger pin --account <accountName> [--show]   (a Clack prompt asks for the 6-digit PIN twice, masked, and keeps it in the account store; --show says only whether one is set)
```

#### log errors

List every error code: meaning, retryable, where each machine ends up MCP tools: `errors`, one per form, with named fields.

```text
log errors [--layer <account|listing|photo|form|captcha|runtime|store|proxyVendor|auth|profile|tool>] [--code <code>] [--json] [--markdown]
```

#### log graph

Print a machine's states and transitions as a Mermaid diagram MCP tools: `graph`, one per form, with named fields.

```text
log graph <publish|monitor>
```

#### log capture

Read a run's raw HAR and scripts with offline rea (any platform or browser driver), settle a run's capture, or build every platform's client docs. No browser. MCP tools: `captureHar`, `captureSettle`, `captureDocs`, one per form, with named fields.

```text
log capture har <path> [--out <dir>] [--noRea] [--json]
log capture settle <runCaptureDir>  (what each run starts in the background: rea reads its capture, split per step)
log capture docs [--platform <name>] [--noRea]  (every run's requests → docs/platforms/<platform>/, one doc per request, rea reading its slice: by the platform's modules where it has a module map, else by each request's call sites in its bundles)
The HAR is the one Playwright writes from the account browser that ran, on any platform and any browser driver. It is copied raw, and rea reads it. No browser opens.
```

#### log router

The prompt router's meaning index MCP tools: `routerIndex`, one per form, with named fields.

```text
log router index [--apply] [--json]   (is the prompt router's meaning index current; --apply builds it)
```

#### log runs

Recorded runs, and pruning the ones rea settled and the request docs hold MCP tools: `runsList`, `runsExchanges`, `runsPrune`, `runsPruneLive`, `runsSpace`, one per form, with named fields.

```text
log runs [list] [--json]   (every recorded run: its size, settled by rea, in the request docs, and why it is kept or that it may go)
log runs exchanges   (takes every recorded step's internal API calls, what was sent and what came back, out of its HAR into exchanges.json, for every run still on disk; prune does it first too)
log runs prune [--before <YYYY-MM-DD>] [--apply]   (deletes each analysed run, before the day when given, after taking out its exchanges; keeps findings.md, steps.jsonl, settle.json, each step's exchanges and readings, goalFindings and requests by domain; a dry run unless --apply)
log runs space   (the size of ~/.logCli/runs and the disk's free space, as the storage hook says them)
```

#### log storage

Check log.db's sealed secrets and typed tables, and rebuild the tables from events MCP tools: `storageStatus`, `storageVerify`, `storageRebuild`, `storageRebuildLive`, one per form, with named fields.

```text
log storage status [--json]   (sealed vs plain secrets; reads only)
log storage recovery set   (terminal: the recovery passphrase that reopens sealed secrets on a new machine)
log storage verify [--json]   (replays every event into a scratch copy and compares each typed table with the live one; changes nothing)
log storage rebuild [--apply] [--json]   (clears the typed tables and replays every event into them in order, in one transaction; a verify unless --apply)
The events are the record: every typed row is derived from them, so a rebuild loses nothing (docs/storageAgainstTheBook.md, item 2).
```

#### log version

Which log runs here and the newest release MCP tools: `version`, one per form, with named fields.

```text
log version [--check] [--json]
--check asks for the newest release now instead of the daily cache.
```

#### log update

Update log to the newest release and resume what ran MCP tools: `updateLog`, `updateLogLive`, one per form, with named fields.

```text
log update log [--to <v>] [--track <t>] [--apply --approvedBy <who>] [--json]   (log may be left out)
Plans only; --track is saved; --apply (owner's yes) stops what runs, installs, verifies, rolls back on failure, restarts it.
```

#### log models

Is each pinned local model here MCP tools: `models`, `modelsLive`, one per form, with named fields.

```text
log models [--fetch --approvedBy <who>] [--json]
--fetch gets what is missing.
```

#### log relate

The Relate graph of the owner's people, rooms and network MCP tools: `relateBuild`, `relateStatus`, `relateVerify`, `relateAsk`, `relateQuery`, one per form, with named fields.

```text
log relate build [--json]
log relate status [--owner start|stop] [--json]
log relate verify [--json]
log relate ask "<text>" [--json]
log relate query "<cypher>" [--platform <p>] [--json]
log relate owner status|start|stop [--json]
The graph is a projection of log.db that can be rebuilt (docs/relateGraph.md). Show people in the log Map first (logMap, from relationships).
```

#### log people

People across platforms: links, suggestions, cards, facts MCP tools: `people`, `peopleShow`, `peopleSuggest`, `peopleLink`, `peopleUnlink`, `peopleFacts`, `peopleFactsExtract`, `peopleFactsRecall`, `peopleHate`, `peopleUnhate`, `peopleHated`, `peopleBots`, `peopleDescribe`, `peopleLabelled`, `peopleDifferent`, one per form, with named fields.

```text
log people [--json]
log people show <who> [--json]
log people suggest [--limit <n>] [--check] [--json]   (--check asks SubQ)
log people link <identity> <identity>... --approvedBy "<the owner's words>" [--name "<name>"] [--evidence "<why>"]
log people unlink <identity> --approvedBy "<the owner's words>"
log people different <identity> <identity> --approvedBy "<the owner's words>"
log people facts <who> [--all]
log people facts extract [--who <w>] [--since <t>] [--limit <n>] [--platform <p>]
log people facts recall "<q>" [--limit <n>]
log people bots [--platform <p>] [--json]
log people hate <who> [--reason "<why>"] [--by <who asked>] [--json]
log people unhate <who> [--by <who asked>] [--json]
log people hated [--json]
log people describe [--limit <n>] [--person <w>] [--threads <n>] [--noLlm] [--again] [--json]
log people describe <who> [--json]
log people labelled [<label>...] [--group <name>] [--followsMe] [--notMessaged] [--stale] [--limit <n>] [--json]
describe: labels each stored bio with the labels in describer.yaml, the local classifier first and the small local LLM only when it is unsure; every saved answer quotes the bio word for word. labelled lists who got which label.
hate: puts someone on the owner's hate list (people he does not want to deal with), so they leave the waiting, follow-up and reach-out lists and their card says so; their messages are still stored and readable. unhate takes them off, hated shows the list.
bots: records who each platform itself says is automated (Discord member lists, Slack is_bot), so a bot with an ordinary name leaves the network view; names are never guessed, and a platform with no such flag is skipped and said so.
<who> is a person id (p_…), a linked person's name, or an identity. An identity is platform:handle or platform:id, e.g. discord:someone, twitter:@someone, twitter:1234567890.
```

#### log network

The owner's network in log.db MCP tools: `networkImport`, `networkStatus`, one per form, with named fields.

```text
log network import [--from <dir>] [--account <handle>] [--json]
log network status [--platform <p>] [--json]
<dir>: LOG_NETWORK_DIR by default. Then `log relate build`.
```

#### log timing

Where the time goes: p50, p95, p99 per tool and stage from log.db, one call as a waterfall, or landed to pushed per platform MCP tools: `timing`, one per form, with named fields.

```text
log timing [--tool <name>] [--hours <n>] [--stages <n>] [--top <n>] [--all] [--json]   (p50, p95, p99 per tool and stage; the slowest --top by p99, default 12, or --all; --hours, default 24)
log timing --call <callId> [--json]   (one call as a waterfall: every stage in order, when it started and how long it took; the id is on the call's ▶ and ■ lines in the live log)
log timing --turns [--hours <n>] [--json]   (p50, p95, p99 per agent turn: log's tool time and agent time)
log timing --landed [--hours <n>] [--json]   (per platform: landed, stored, pushed)
```

#### log tool

Turn a one-off into a log tool, and see which tools are used MCP tools: `toolScaffold`, `toolScaffoldLive`, `toolHealth`, one per form, with named fields.

```text
log tool scaffold [<name> --summary <text>] [--acts] [--flags <a,b>] [--area <f>] [--asks <a,b>] [--guide <g>] [--apply] [--json]
A hand-rolled one-off as a command and MCP tool with its test and use case, each edit made through the syntax tree and checked before anything is written; no name lists the one-offs the hook counted. Without --apply it writes nothing.
log tool health [--days <n>] [--json]
```

#### log inbox

Chat claims and their action log, who is waiting on a reply, what the watchers heard, quiet the push MCP tools: `inboxClaim`, `inboxRelease`, `inboxResume`, `inboxWaiting`, `inboxPending`, `inboxSessions`, `inboxQuiet`, `inboxIgnore`, `inboxIgnored`, `inboxLabels`, `inboxLabel`, `inboxLabelQueue`, `inboxLabelTeach`, `inboxLabelTrain`, `inboxOutcomes`, `inboxClaims`, `inboxActions`, one per form, with named fields.

```text
log inbox claim --platform <twitter|discord|slack|instagram> --account <a> --chat <conversationId|handle> [--event <eventId>] [--json]
log inbox release --platform <p> --account <a> --chat <conversationId|handle> [--json]
log inbox claims [--json]
log inbox resume --platform <p> --account <a> --by <who> [--json]
log inbox actions [--platform <p>] [--account <a>] [--chat <conversationId|handle>] [--limit <n>] [--json]
log inbox waiting [--platform <p>] [--account <a>] [--limit <n>] [--tail <n>] [--oldest] [--json]
log inbox pending --reader <name> [--json]
log inbox sessions [--json]
log inbox quiet --minutes <n> --by <who> [--json]
log inbox ignore --platform <p> (--server <id> | --chat <id>) --by <who> [--undo] [--json]
log inbox ignored [--json]
log inbox labels [--label <l>] [--who <w>] [--where <s>] [--platform <p>] [--account <a>] [--limit <n>] [--json]
log inbox label --platform <p> --account <a> --chat <id> (--who <w> [--where <s>] | --as <l>) --by <who> [--undo] [--json]
log inbox label queue [--platform <p>] [--limit <n>]
log inbox label teach [--platform <p>] [--limit <n>] [--apply]
log inbox label train
log inbox outcomes [--platform <p>] [--account <a>] [--feelings] [--json]
pending is what the account watchers heard since this reader last asked, with what to do next for each message: the one delivery every harness reads. A reader is one name per session or harness; a new one starts from now.
Only the session that claims a chat acts on it (rule 133). Every message the push channels bring in has an event id (shown in >>> NEW MESSAGE). claim takes the chat for this session for 10 minutes before you draft or send; a second session is refused (chatClaimedElsewhere). Every send claims the chat itself and releases it once it is sent, interrupted or failed, so two sessions never answer the same chat. A claim held by a session that ended frees itself. resume is the owner's go-ahead after a refused catch-up (rule 94): the account's gap opens again and its owner catches up through its own session within 30 s; only when the owner says so. claims lists who holds what; actions logs every claim, refusal, send and release, to see what was already done in a chat. quiet holds the live push for n minutes. waiting is who wrote last on every platform, read from log.db and nothing else: each chat's messages in time order (not the order stored), one person's chats judged together (an X user's old DM and X Chat), a message mirrored into the other side counted once as whoever sent it first, reactions, read markers and call notices never counted as the last word. It lists the people waiting on a reply, then apart the ones who reacted to your last message (a follow-up), newest first unless --oldest.
```

#### log harness

Turn log's hooks, pushes and tools off or on from inside a harness session MCP tools: `harnessOff`, `harnessOn`, `harnessStatus`, one per form, with named fields.

```text
log harness off --by <who> [--json]
log harness on --by <who> [--json]
log harness status [--json]
off stops log's prompt hooks, per-session pushes, refusing command hooks and log tools in every harness until harness on. Nothing is deleted and no config file or plugin is changed. on restores them. status says which state is in force and who set it.
```

#### log appHost

Run log's app host for its MCP App views: one JSON request per line in, one JSON answer per line out Terminal only: runs log's app host as a long-lived stdio process for Hermes Desktop's plugin: a host process runs it, not a chat tool

```text
log appHost
Runs log's app host: it reads one JSON request per line on stdin (a view's resource, a tool's result or a view's tool call) and writes one JSON answer per line on stdout, after warming log's own views. Hermes Desktop's plugin starts it; run it in a terminal only to debug it.
```

#### log media

Turn every image, meme and video into text any model reads, kept in the .db with a small preview, so replies read what was sent MCP tools: `mediaDescriber`, `mediaDescribe`, `mediaStatus`, `mediaView`, one per form, with named fields.

```text
log media describer [--json]
log media describe <path> [--wait <seconds>] [--json]
log media status [--json]
log media view <id> [--json]
Every image, meme, gif and video sent or received becomes text any model can read, kept in log.db with a small preview (rules 138, 169). describer is the one warm process per machine (the session hook starts it; a second is refused): it loads the vision model once (onnx-community/LFM2.5-VL-450M-ONNX, q4, on this machine's transformers.js, the first of an ordered list that falls back to the next), takes one item at a time from a queue of at most 20 (the overflow waits and is described when there is room), and for each keeps its size, length, hash and a small JPEG preview (a contact sheet of frames for a video), describes an image with its text word for word, and a video scene by scene (ffmpeg scene changes, one keyframe per scene with its on-screen words, its sound transcribed through AssemblyAI) as timestamped lines, labels it, stores its jina-embeddings-v5-omni vector, then deletes the engine's downloaded copy, so no media file is kept. It also turns every voice note, sent or received, into words through AssemblyAI on its own, tried up to 5 times. describe puts one local file in the queue and waits for its description. status shows both queues. view shows one item's line, and over MCP returns its preview as an image for a model that can see.
```

#### log browsers

Where every open browser is: its page, the known page state it sits on, the call that resolves it, and what only the owner can clear (rule 35) MCP tools: `browsers`, one per form, with named fields.

```text
log browsers [--json]   (every open browser: its step and page, the known page state it sits on, the call that resolves it, and what only the owner can clear)
```

#### log browser

One account's live browser: whether it needs a person to sign in, streamed inline into the chat MCP tools: `browserView`, `browserMove`, `browserMoveLive`, one per form, with named fields.

```text
log browser view --account <accountName> [--json]   (the account's live browser: whether it needs a person to sign in, the page state and its revision; an MCP Apps host or Hermes shows it live inline, streamed from the page)
log browser move [<account>] [--to camoufox|brave] [--all] [--apply --approvedBy <who>] [--release] [--json]   (a dry run unless --apply)
Where the runtime is comes from LOG_BROWSER_VIEW_LOCATION (local or remote), which the stdio MCP, the HTTP MCP and the hosted bridge each set for their own process.
```

#### log report

The numbers behind a report, read from log.db only (who messaged an account and how often, or one person's stored profile, by source), for the MCP report view MCP tools: `reportData`, one per form, with named fields.

```text
log report data --source <twitterDmsBySender|dmsBySender|identityProfile|waitingOnYou> [--platform <p>] [--account <accountName>] [--since <7d|4w|12h|2026-11-01>] [--limit <n>] [--userId <id>] [--handle <handle>] [--json]
The numbers behind a report, read from log.db only: no platform call, no governor use, nothing sent. The sources are the report tool's (REPORT_SOURCES). twitterDmsBySender counts who messaged the account in its one-to-one DMs (the old DM thread and the Chat thread with one person counted as one, a message mirrored into both counted once; group chats left out), most messages first, with each person's first and last message time, the totals and the count per day. dmsBySender counts the same on the --platform named, for any platform with chats in log.db (reportSourceNoData when it has none). identityProfile reads one person's stored profile on --platform by --userId or --handle (identityProfileMissing when none is stored). Each holds only what log.db has: read the platform's inbox first if it may be behind.
--account keeps one account (default every account the source covers in log.db). --since keeps messages from that date or span on. --limit is how many people to list, default 20, at most 200; the totals count everyone.
Show it with the MCP tool report (getGuide({ topic: "ui" })): an MCP Apps host draws it inline, any other host gets markdown with unicode bars.
```

#### log job

Follow or stop a long MCP run: each runs as a job when it outlasts its call's wait MCP tools: `jobStatus`, `jobCancel`, `jobList`, one per form, with named fields.

```text
log job status <jobId> [--afterLine <n>] [--waitMs <ms>] [--json]   (a long MCP run: its status, the lines after afterLine, and its result once it ends; waits up to waitMs, default 10000, for something new)
log job cancel <jobId>   (stops it at its next browser step; never once Publish is clicked, rule 8)
log job list [--json]   (the latest jobs)
```

#### log twitter session

Check that X still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `twitterSessionCheck`, `twitterSessionWebClient`, one per form, with named fields.

```text
log twitter session check --account <accountName> [--json]
log twitter session webClient --account <accountName> [--json]   (loads x.com/home through the account's one X session, as twikit already does to sign its calls, and saves the page and every script it lists from abs.twimg.com to ~/.logCli/twitter/<account>/webClient/<time>, reads spaced 0.8 to 2.5 s, so rea can read X's own signed-in client: what its composer sends; rule 105)
Checks that X still accepts the account's saved session, on the direct-API engine (no browser; direct unless it has a proxy, rule 80). Sends nothing.
X's own answer decides: the session check's HTTP status (401 or 403 loggedOut, 200 or 404 loggedIn), then the account's profile read (suspended or locked: restricted). The result goes to socialAccounts.sessionState, and X's refreshed cookies are merged back into the row.
```

#### log twitter follows

Read whether handles follow an X account and it follows them, on the direct-API engine, sending nothing MCP tools: `twitterFollows`, one per form, with named fields.

```text
log twitter follows --account <accountName> --handles <handle,handle…> [--json]
Reads, for each handle, whether it follows the account and whether the account follows it, on the direct-API engine (no browser; direct unless it has a proxy, rule 80). Sends nothing.
X's own answer decides: one friendships/show read per handle, 1.5 s apart, after the session check. Handles come from treg research or the owner, never a guess (rule 53).
```

#### log twitter dms

Read an X account's direct messages and who is waiting on a reply, on the direct-API engine, sending nothing MCP tools: `twitterDms`, one per form, with named fields.

```text
log twitter dms --account <accountName> [--limit <n>] [--waiting] [--with <handle>] [--conversation <id>] [--full] [--force] [--json]
Reads the account's X direct messages on the direct-API engine (no browser; direct unless it has a proxy, rule 80). Sends nothing and marks nothing read.
Without --conversation it syncs the inbox the way X's own chat app does (dm-core): the first read takes the whole X Chat inbox (GetInitialXChatPageQuery, then GetInboxPageRequestQuery pages) and the old DM inbox (dm/inbox_initial_state, then dm/inbox_timeline pages, 1.5 s apart) and keeps them in ~/.logCli/twitter/<account>/inboxSync.json with the newest event's sequence id; every read after that asks X only for what is newer (GetMessageEventsPageQuery from that sequence id, beside one dm/inbox_initial_state), unlocks the PIN and decrypts only when something is new, opening just those conversations' keys (GetInboxPageConversationDataQuery), and keeps each event once by its id. --full reads everything again. Each read saves its conversations for log search and updates the search index in the background with only the chunks that changed. It then lists the newest conversations first, one row per person (their old DM thread and X Chat thread merged): who, when, the last message from either and whether it was yours. --waiting keeps only the ones whose last message isn't yours, the people waiting on a reply, and lists apart the ones that opened your last message, by reacting to it or reading it without replying (read receipts, where the person keeps them on): so each is a follow-up to send, not a reply they're waiting on (--json: followUps). --conversation <id> reads one conversation's messages, oldest first: a legacy id (two user ids joined by a dash) through dm/conversation, an X Chat id (joined by a colon) the same way --with reads it, never the whole inbox.
--with <handle> reads everything with one person by their handle and nobody else: their user id, their legacy thread (dm/conversation) and their X Chat thread (read the way X's own chat app opens a chat, from its dm-core: GetInboxPageConversationDataQuery for that one conversation, then GetConversationPageQuery from the oldest message held, its fetchOlderMessages, up to 5 pages 1.5 s apart while X says there is more), merged into one timeline, oldest first, a message mirrored into both shown once. It never reads the whole inbox. A 429 stops the read with nothing retried, as X's app does (it retries only 5xx), and pauses the account's governor (rule 94). X Chat (encrypted DMs) is opened with the account's X Chat PIN from the account store (`log twitter chat pin`), recovered through Juicebox by the vendored chat-xdk; without a PIN its text stays encrypted. An old DM thread (<a>-<b>) and its X Chat thread (<a>:<b>) with one person are one conversation: X shows them in the same place, and a dm sent through the old DM API shows in their X Chat too. A sent answer is delivered whichever conversation id it names: never resend it and never call it the wrong inbox. X's own answer decides: the session check first, then the inbox's answer. --limit is how many conversations (or messages) to show, default 20, at most 200.
```

#### log twitter chat

X Chat's PIN for the account's encrypted DMs: asked in a Clack prompt, saved, never printed Terminal only: asks the owner for the X Chat PIN in a Clack prompt (masked). The owner runs `log twitter chat pin --account <a>` in a terminal.

```text
log twitter chat pin --account <accountName> [--show]
log twitter chat watch --account <accountName> [--seconds <n>] [--inbox] [--json]
Saves the account's X Chat PIN (the 4-digit code X asks for to open encrypted DMs) to the account store, asked twice in a masked Clack prompt and never printed or passed as a flag. It is checked first: the direct-API engine (no browser; direct unless it has a proxy, rule 80) unlocks the account's keys with it through Juicebox (a wrong PIN uses one of X's limited guesses), and only a PIN that opens them is saved. `log twitter dms` uses it to recover the account's X Chat keys through Juicebox (vendor/chatXdk) and read the encrypted messages. --show says only whether one is set.
watch keeps one socket open to X Chat, the way X's own chat app does (read with rea from X's shipped code, issue #68): a token from GenerateXChatTokenMutation, wss://chat-ws.x.com/ws, a KeepAlive every 30 s, a fresh token and a new socket when it drops. X pushes each message the moment it lands, so nothing is polled and no inbox read can hit X's 429. Each message is decrypted with the saved PIN and printed as it arrives (who, when, what they said). --inbox also hands each new message from someone else to the inbox hook, which puts it in front of the agent with what to do next. --seconds stops it after that long; without it, it watches until stopped.
```

#### log twitter cookies

Add or refresh an X account: its session cookies from a masked prompt, checked against X, and its copy style Terminal only: asks for an X account's session cookies (auth_token, ct0 and twid) in a Clack prompt (masked) and checks them with X before saving. Run `log twitter cookies save --account <handle>` in a terminal.

```text
log twitter cookies save --account <handle> [--style <copyStyle>] [--name <label>]
Saves an X account's session to the account store from a masked Clack prompt: its auth_token, ct0 and twid cookies (twid carries the account's id), copied from a browser signed in to x.com, never passed as flags or printed. They are checked first: the direct-API engine (no browser; direct unless it has a proxy, rule 80) pings X with them, and only cookies X accepts for that same handle are saved. A handle the account store doesn't have yet gets a new TWITTER socialAccounts row (rule 13); one it has gets its cookies replaced. --style sets the account's copyStyle, the writing style every send and queue check holds its copy to (empty: house). The account's governor starts under ~/.logCli/twitter/<handle>.
```

#### log voice

Gate a draft against the owner's own writing guide with SubQ before anything is sent as the owner, sending nothing MCP tools: `voice`, `voiceAiIndex`, `voiceIndex`, `voiceTrain`, `voiceCalibrate`, one per form, with named fields.

```text
log voice --to <handle> [--text "<draft>"] [--options "<option>" ...] [--context "<what they said>"] [--with <person or chat>] [--spoken] [--publicReply] [--json]
log voice calibrate [--count <n>] [--json]   (sets the score's pass threshold so 95% of his held-out replies pass, stored dated)
log voice train [--fresh <n>] [--spend <usd>] [--drafts <file>] [--json]
log voice aiIndex [--json]   (old Jina index, LOG_AI_TELLS=jina)
log voice index [--json]   (builds his voice from the saved conversations: each reply paired with what came before, and a profile per chat, person and platform)
Gates a draft before anything is sent as the owner, sending nothing: one score over his phrasing, his nearest real reply, AI conventions, SubQ's voice and whether it answers them, against a calibrated threshold; a never-said phrase, watermark characters or an ask in a first message fail it outright.
--with names the chat or person. Without --text it returns the grounding pack (his real replies, this chat first; how he and they talk; his facts; the ask for 3-5 options). --options grades them in one call, ranked, with the fix for the best when none passes.
--spoken gates a voice note: its length never counts, and it must build on the chat, not repeat it (rule 137).
Exit 0 when it passes, 1 when it doesn't.
```

#### log search

Hybrid search across every conversation (BM25 keyword + vector meaning, fused with RRF), and building its indexes MCP tools: `search`, `searchIndex`, `searchBench`, one per form, with named fields.

```text
log search "<query>" [--limit <n>] [--fusion <rrf|bayes>] [--platform <p>] [--account <a>] [--with <handle>] [--after <YYYY-MM-DD>] [--kind <k>] [--server <s>] [--channel <c>] [--full] [--json]
log search index [--platform <twitter|discord>] [--account <a>] [--saved] [--rebuild]   (embeds only new or changed chunks, --rebuild all; --saved indexes what log.db holds, else reads every DM and group through the platform's engine first)
log search bench [--rounds <n>]   (times realistic queries on the built index, cold and warm, and prints p50, p95 and p99 beside a plain linear scan)
Hybrid search across every conversation: BM25 keyword ranking (SQLite FTS5) and meaning ranking (cosine over local all-MiniLM-L6-v2 embeddings), both read from the chunk rows in log.db, run in parallel and are fused with reciprocal rank fusion. Each hit names where it was said (DM, group or channel), when, and its matching lines.
```

#### log index

One CPU pass per conversation: embed, voice, facts Terminal only: runs the local CPU models over minutes of history and holds no chat context; the owner runs it in a terminal, and the graph owner's tick runs the same pass by itself

```text
log index [--platform <p>] [--account <a>] [--since <t>] [--limit <n>] [--only <search|voice|facts>] [--json]
One CPU pass per conversation: embed it for search, rebuild the owner's voice for that chat and person, then screen it for facts. The graph owner runs it by itself for every room kind and every signed-in account (LOG_INDEX_STREAM=off stops it); this clears a backlog by hand. `log relate owner status` shows its cost line.
```

#### log facts

Train the fact screen on its corrections, on CPU, and see what it learned Terminal only: fine-tunes a local model on CPU for minutes as its own job; the owner runs it in a terminal, never inside the pass

```text
log facts train [--epochs <n>] [--json]
Fine-tunes the fact screen (GLiNER 2.5, CPU) on the corrections log kept: decider rejections, accepted facts and the owner's own. Holds a slice back, reports accuracy before and after, and writes a pinned revision under python/facts/revisions recorded in python/facts/revisions.json. Its own job, never inside the pass.
```

#### log memory

log's memory in log.db: search it, sync every source into it, remember a note, show an article MCP tools: `memorySearch`, `memorySync`, `memoryRemember`, `memoryShow`, one per form, with named fields.

```text
log memory search "<query>" [--kind <kind>] [--limit <n>] [--json]
log memory sync [--noAccounts] [--json]   (collects rules, skills, docs, infra notes, memory files, page states and accounts into memory in log.db, and indexes what changed)
log memory remember "<text>" [--title <t>] [--tags <a,b>] [--json]   (saves an agent memory as a note in log.db and indexes it at once)
log memory show <key> [--json]   (one article in full, e.g. rule:73, skill:inspect, pageState:messengerPinCreate)
Kinds: rule, section, skill, doc, infra, memory, pageState, account, note. The workspace log.db holds every article and its chunks; search is BM25 keyword and cosine meaning (local all-MiniLM-L6-v2) fused with reciprocal rank fusion, all on this machine. Secrets are scrubbed before anything is written.
```

#### log runtime

Pair this workspace with hosted log and keep its outbound bridge open, so the team's console and AI clients run their requests here Terminal only: pairs this workspace with hosted log and keeps its outbound bridge open as a long-lived service. Run `log runtime init --origin <url>`, `log runtime pair --token <t>` and `log runtime connect` in the workspace's terminal or its service manager.

```text
log runtime link [--origin <https://log.listeningkit.com>] [--noOpen] [--noConnect]   (the easy way: opens the console in your browser to approve this computer with one click, pairs it and keeps it connected)
log runtime init --origin <https://app.log.listeningkit.com> [--json]   (makes this workspace's private pairing proof and prints the challenge hash to paste into the console)
log runtime pair --token <pairing token> [--json]   (redeems the console's one-time pairing token and saves the runtime credential privately)
log runtime connect   (keeps the outbound bridge open: runs each signed request from the team's console or AI client here, journals it in log.db, reconnects on its own)
log runtime status [--json]   (which workspace this runtime is paired to, never the credential)
```

#### log memelord

The Memelord extension: search memes for a moment, read one template, see what is trending, list the image tools (free tools only) MCP tools: `memelordSearch`, `memelordTemplate`, `memelordTrending`, `memelordTools`, `memelordTaste`, one per form, with named fields.

```text
log memelord search "<what the moment is>" [--type meme|video|sticker] [--method context|combined|media|fulltext|fuzzy] [--limit <n>] [--json]
log memelord template <id> [--json]   (one template: its name, media url, text slots and what it means)
log memelord trending [--limit <n>] [--media image|video] [--json]   (what is trending now, with its cultural context)
log memelord tools [--category imageToImage|imageTextToImage|textToImage] [--json]   (the catalog of one-shot image tools; log never runs them)
log memelord taste [--build --from <posts.json>] [--json]   (the owner's meme taste: the styles they named and the memes they have sent, each read by SubQ from its picture; --build reads a file of their X media posts)
Search ranks what it finds by the owner's taste (--noTaste turns it off): SubQ reads each template's picture against the styles he named (deep fried, larping, streamer reacts like FlightReacts, Zias and Bloo, shitposts) and the memes he has sent, and the taste line leads the answer.
Memelord is an extension (docs/extensions/memelord.md): only its four free discovery tools are reachable from log, so nothing here spends money (rule 41). The key is MEMELORD_API_KEY in .env.local. A meme goes out on Discord as its media url on a line of its own, which Discord shows inline.
```

#### log treg

The treg extension: find an endpoint by the job, read it, and call it with the key injected server-side (free ones run, priced ones only when the owner asked) MCP tools: `tregSearch`, `tregGet`, `tregCall`, `tregCallLive`, one per form, with named fields.

```text
log treg search "<what you want done>" [--limit <n>] [--json]   (treg's catalog, found by the job: each endpoint's id, what it does and its price)
log treg get <endpointId> [--json]   (one endpoint in full: its price, its params and a call that works)
log treg call <endpointId> [--params '<json object>'] [--path <path>] [--method <GET|POST>] [--data '<body>'] [--await] [--maxItems <n>] [--fields <a,b>] [--where <key=value>] [--raw] [--approvedBy <who>] [--live] [--json]   (calls it through treg, the key injected server-side: a free endpoint runs; a priced one is a dry run that says its price unless --live with --approvedBy; the answer drops treg's raw copy unless --raw, and --maxItems, --fields and --where trim every list in it)
treg is an extension (docs/extensions/treg.md): every lookup comes from an external source through it (rule 53), and nothing that costs money runs unless the owner asked (rule 41). It runs the treg CLI on this machine (TREG_BIN moves it); treg's balance is in log balance.
```

#### log balance

Every paid provider log calls, with what is left and which are out of credit MCP tools: `balance`, one per form, with named fields.

```text
log balance [--provider <name>] [--json]
Every paid provider log calls, with what is left: subq, jina, inworld, fishAudio, assemblyAi, parallel, treg, twoCaptcha, byteful.
A provider with a balance API (Jina, Fish Audio, treg, 2Captcha, Byteful) is read from it. One without one (SubQ, Inworld, AssemblyAI, Parallel) shows its last answer to a real call, which log keeps for every call (the ledger table in ~/.logCli/log.db (kind providerAnswer)). A provider that answered it is out of credit shows outOfCredit, so a failing voice note or gate is seen as money, not a bug.
Reading balances spends nothing (rule 41). Topping up is the owner's: never done from log.
```

#### log governor

Read every platform account's governor count, and put one back to 0 when the owner says so, recorded in log.db MCP tools: `governorShow`, `governorReset`, `governorResetLaunches`, one per form, with named fields.

```text
log governor show [--platform <p>] [--json]
log governor reset --platform <p> --account <accountName|all> --by <who> [--reason <text>] [--json]
log governor resetLaunches --account <accountName|all> --by <who> [--platform <p>] [--reason <text>] [--json]
resetLaunches clears an account's browser launch budget (at least 10 minutes between launches, 8 a day) so its browser opens again at once: launches count from now, written as a launchReset row in log.db's ledger; nothing is deleted. Every platform account's governor counts what it sent X, Discord, Slack, Instagram, Reddit, LinkedIn or Facebook today: requests (500 a day), writes and this hour's requests. show reads them. reset puts an account's requests, writes and hour count back to 0, only when the owner says so (rule 168): the count is written back, read again to prove it holds, and the reset is a row in log.db's ledger (kind governorReset) with who said it and what the count was. A cooldown after a block is kept: nothing resumes on a blocked account until the owner says so (rule 94), and the platform's own answer still decides (rule 73).
```

#### log sessions

Check every account's saved session through its platform's own answer, and sign one in from its own browser MCP tools: `sessionsCheck`, `sessionsSignIn`, one per form, with named fields.

```text
log sessions check [--platform <p>] [--account <accountName>] [--json]
log sessions signIn --account <account> [--platform <p>] [--route browser|cookies] [--done] [--wait <s>] [--open] [--json]
check: checks every account's saved session through its platform's own check (X, Discord, Instagram, Slack, Reddit, LinkedIn), one account after another, and says for each: signed in, needs signing in (a 401, or no session saved), stopped (the platform refused: nothing retries, rule 94) or unknown. One gate decides which accounts may be checked: a deactivated account is skipped, and one held stopped (by its status, its session or its last check) is never checked again until the owner says so. A check holds the account while it runs, so a second check of it is refused as busy; a check whose process died is read back as unknown. An account that needs signing in comes with its next step, sessionsSignIn. Facebook is checked in its browser. Each result is also the console's last check for that account, so the console, the CLI and the MCP tool sessionsCheck say the same. Sends nothing.
signIn: one sign-in, as a machine: it checks the account first (signed in: done; held stopped: nothing is opened), then opens the account's own browser on the platform's login screen for the owner to sign in themself (route browser, every platform with a browser), or takes the masked cookie prompt in a terminal (route cookies: X, LinkedIn and Slack). The session is saved from the browser when it closes, and only when the platform's own sign-in cookies are in it, so a signed-out browser never overwrites a stored session; then it is checked again. With no --wait it returns while the owner signs in; --done (or the owner closing the window) finishes it. An account that isn't set up answers accountNotConfigured with the step that adds it. browserView streams a waiting sign-in into the chat on any runtime. Through MCP on a remote runtime, it also shows the live browser inline where the host draws MCP Apps, asks the host to open a console link where it supports URL requests, and otherwise gives that link as text: it works once, for ten minutes, only for the person who asked. Sends nothing.
```

#### log chats

List an account's chats on its own platform, the platform taken from the account MCP tools: `chatsList`, one per form, with named fields.

```text
log chats list --account <account> [--space <space>] [--limit <limit>] [--platform <p>] [--json]
list: List an account's chats on its own platform, the platform taken from the account. It runs that platform's own command with the inputs renamed to its flags (chatsList), so the answer is that command's answer.
Platforms: Facebook, X, Discord, Slack, Instagram, Telegram, Gmail.
The platform comes from the account: one account by that name gives its platform, two give platformAmbiguous (give --platform), none gives accountNotFound. A platform without the capability answers capabilityMissing with the platforms that have it, and an input its command doesn't take answers inputUnsupported. Nothing is contacted before that. log chats only reads.
```

#### log messages

Read one chat's messages on the account's own platform, the platform taken from the account; Listen to an account's messages for a set time as its platform pushes them, through the account's one watcher, the platform taken from the account; Send a message as the account on its own platform, the platform taken from the account; a dry run unless live; React to one message as the account on its own platform, the platform taken from the account; a dry run unless live MCP tools: `messagesRead`, `messagesWatch`, `messagesSend`, `messagesSendLive`, `messagesReact`, `messagesReactLive`, one per form, with named fields.

```text
log messages read --account <account> --chat <chat> [--space <space>] [--limit <limit>] [--platform <p>] [--json]
log messages watch --account <account> [--chat <chat>] [--space <space>] [--seconds <seconds>] [--platform <p>] [--json]
log messages send --account <account> --chat <chat> --text <text> [--space <space>] [--asOne] [--brief] [--overGate] [--approvedBy <approvedBy>] [--platform <p>] [--live] [--json]
log messages react --account <account> --chat <chat> --message <message> --emoji <emoji> [--space <space>] [--approvedBy <approvedBy>] [--platform <p>] [--live] [--json]
read: Read one chat's messages on the account's own platform, the platform taken from the account. It runs that platform's own command with the inputs renamed to its flags (messagesRead), so the answer is that command's answer.
Platforms: Facebook, X, Discord, Slack, Instagram, Telegram, Gmail.
watch: Listen to an account's messages for a set time as its platform pushes them, through the account's one watcher, the platform taken from the account. It runs that platform's own command with the inputs renamed to its flags (messagesWatch), so the answer is that command's answer.
Platforms: X, Discord, Slack, Instagram, Telegram, Gmail.
send: Send a message as the account on its own platform, the platform taken from the account; a dry run unless live. It runs that platform's own command with the inputs renamed to its flags (messagesSend), so the answer is that command's answer.
Platforms: X, Discord, Slack, Instagram, Telegram, Gmail.
react: React to one message as the account on its own platform, the platform taken from the account; a dry run unless live. It runs that platform's own command with the inputs renamed to its flags (messagesReact), so the answer is that command's answer.
Platforms: X, Discord, Slack, Instagram.
The platform comes from the account: one account by that name gives its platform, two give platformAmbiguous (give --platform), none gives accountNotFound. A platform without the capability answers capabilityMissing with the platforms that have it, and an input its command doesn't take answers inputUnsupported. Nothing is contacted before that. Without --live the platform command dry-runs and nothing is sent; --live, only when the owner asked, needs --approvedBy (rule 8), and the platform command keeps its own gates (governor, claim, voice gate). Over MCP the Live tool is play-gated as the platform tool it runs.
```

#### log watchers

Each account's one watcher: its state, starting the ones that aren't running and stopping them, from any harness MCP tools: `watchersStatus`, `watchersStart`, `watchersStop`, one per form, with named fields.

```text
log watchers status [--platform <p>] [--account <a>] [--json]
log watchers start [--platform <p>] [--account <a>] [--json]
log watchers stop [--platform <p>] [--account <a>] [--json]
Each signed-in account on a platform with a push watcher has one watcher process, the one owner of its socket (rule 105). Its state is one machine: starting, catchingUp, live, reconnecting, and at its end stopped, signInNeeded, coolingDown or failed; a second watcher for the same account is refused as busy. status reads each watcher's state from log.db. start starts every signed-in account's watcher that isn't running, cooling down or held, the same start the inbox hook and the runtime make, and lifts the hold on the accounts it names. stop ends the named watchers and holds them, so nothing starts them again until start names them. A platform with no push watcher answers capabilityMissing. Messages a watcher hears are read with log inbox pending.
```

#### log desktop

Open log's desktop app: notification cards stacked in a corner of the screen, with a sound MCP tools: `desktopStart`, `desktopStop`, `desktopStatus`, `desktopMute`, `desktopInstall`, `desktopBuild`, one per form, with named fields.

```text
log desktop start [--json]
log desktop stop [--json]
log desktop status [--json]
log desktop mute <chat> [--undo] [--json]
log desktop install [--json]
log desktop build [--json]
start opens log's desktop app: new messages, mentions, likes and follows stack up as cards in a corner of the screen as they land, with a sound. The little pill beside them holds the settings. stop closes it. mute keeps one chat off the cards, by its chat id, and --undo brings it back; log still reads and keeps that chat. install opens the installer, and builds one first when there is none. build makes a new installer for this computer, Windows or macOS, with Rust.
```

#### log voiceNotes

Send a voice note in the owner's cloned voice as the account on its own platform, the platform taken from the account; a dry run unless live MCP tools: `voiceNotesSend`, `voiceNotesSendLive`, one per form, with named fields.

```text
log voiceNotes send --account <account> --chat <chat> --text <text> [--space <space>] [--approvedBy <approvedBy>] [--platform <p>] [--live] [--json]
send: Send a voice note in the owner's cloned voice as the account on its own platform, the platform taken from the account; a dry run unless live. It runs that platform's own command with the inputs renamed to its flags (voiceNotesSend), so the answer is that command's answer.
Platforms: X, Discord, Slack, Instagram.
The platform comes from the account: one account by that name gives its platform, two give platformAmbiguous (give --platform), none gives accountNotFound. A platform without the capability answers capabilityMissing with the platforms that have it, and an input its command doesn't take answers inputUnsupported. Nothing is contacted before that. Without --live the platform command dry-runs and nothing is sent; --live, only when the owner asked, needs --approvedBy (rule 8), and the platform command keeps its own gates (governor, claim, voice gate). Over MCP the Live tool is play-gated as the platform tool it runs.
```

#### log clone

the owner's voice, cloned once per provider (Inworld or Fish Audio) from their own voice notes, and words said in it to a local file MCP tools: `cloneVoice`, `cloneVoiceLive`, `cloneSpeak`, one per form, with named fields.

```text
log clone voice [--provider inworld|fishAudio] [--from <file>[,<file>]] [--apply] [--replace] [--json]   (the owner's voice, cloned once per provider from their own voice notes, or from recordings of their own they name with --from, each one's words read from a .txt beside it; without --apply it lists the recordings it would use; --replace makes it again and keeps the old voice id under previous)
log clone speak --text "<words>" [--provider inworld|fishAudio] [--model <model>] [--format mp3|wav] [--json]   (the words in his cloned voice, to a file under ~/.logCli/voiceNotes; nothing is played or sent)
Voice cloning is provider-agnostic (docs/extensions/voiceClone.md): the provider is --provider, else LOG_VOICE_PROVIDER in .env.local, else inworld. Each provider is an extension of its own (src/extensions/inworld, src/extensions/fishAudio) behind one interface (src/extensions/voiceClone). The clone is made only from the voice notes the owner sent himself (fromMe in the conversation store or his ownMessage in the .db), the shortest first, within the provider's limit (Inworld 3 to 30 s, Fish 10 to 60 s). Each provider's voice id is kept in log.db. A clone speaks with the provider's preferred model (Inworld inworld-tts-2, which takes emotion tags), else its cheapest, unless --model says otherwise, at LOG_VOICE_SPEED (default 1.15). The clone is made in the owner's accent: LOG_VOICE_ACCENT (default Irish) as its description and LOG_VOICE_LANGUAGE (default en-IE, en-GB when Inworld refuses it) as its language, with each sample's AssemblyAI transcript when ~/.logCli/transcripts has one; no accent instruction is sent with the text. Every spoken file is shaped like the owner's own voice notes (his room tone from his notes, phone squash, mic drift, saturation; breaths on inworld-tts-2) and listened back with AssemblyAI: a lexicon word said wrong is refused spokenMismatch, an acronym not in the lexicon pronunciationUnknown. A voice note goes out only when the owner asks for one: log discord voice, log instagram voice or log slack voice (rules 142, 143, 145, 146, 147).
```

#### log transcribe

Transcribe every voice note in the saved X and Discord conversations with AssemblyAI, written into the conversation store for search, voice and SubQ MCP tools: `transcribe`, `transcribeFile`, `transcribeCatchUp`, one per form, with named fields.

```text
log transcribe [--platform twitter|discord] [--account <a>] [--list] [--noIndex] [--json]
log transcribe catchUp [--approve] [--retryFailed] [--json]
log transcribe file <path> [--json]   (one audio file, transcribed and kept by its hash)
Transcribes every voice note in the saved conversations with AssemblyAI (upload, transcript, polled until done) and writes each into the conversation store as (voice note: "<what was said>") in place of its (audio: <name>) marker, so log search, voice and SubQ matrices see what was said. X voice notes come from the X Chat files the account's one session saved, and a missing one is fetched through that session (the conversation read again, its audio events reopened). Discord voice notes are found with Discord's own sound search, one chat at a time through log's Discord engine, and each file is fetched from its fresh attachment url there; any refusal stops it (rule 94). Each transcript is kept once by its file's hash in ~/.logCli/transcripts, so nothing is sent to AssemblyAI twice. The search index is then updated with what changed (--noIndex skips it).
New voice notes need nothing: media describer transcribes them as they arrive. catchUp shows how many older ones wait and what they would cost; only --approve starts them.
--list only lists the voice notes the store holds and which have their file, calling nothing. The key is ASSEMBLYAI_API_KEY or ASSEMBLY_AI_KEY (the environment, .env.local, ~/.logCli/.env or a file in LOG_ENV_FILES), never printed; without it the command refuses with assemblyAiKeyMissing.
```

#### log twitter followers

Read an X account's own followers, sending nothing MCP tools: `twitterFollowers`, one per form, with named fields.

```text
log twitter followers --account <accountName> [--limit <n>] [--resume] [--json]
Reads the account's own followers on the direct-API engine (no browser; direct unless it has a proxy, rule 80), newest first: handle, user id, name, bio, website and the links in the bio (full addresses, not t.co), location, follower and post counts, whether they take DMs. Sends nothing. Each follower's profile is kept in log.db (identityProfiles) as each part of the list is read, so report draws it later with no X call.
X's own answer decides: the session check first, then X's followers list a page at a time, a random pause apart, each page counted by the governor. --limit is how many to read, default 200, at most 4000; whole pages are kept, so a few more can come back. A read that stopped, at its limit or on X's refusal, keeps its place, and --resume carries on from there.
```

#### log twitter posts

Read one person's recent posts on X on the direct-API engine, sending nothing MCP tools: `twitterPosts`, one per form, with named fields.

```text
log twitter posts --account <accountName> --user <handle> [--limit <n>] [--media] [--json]
Reads one person's recent posts on X through the account's own session on the direct-API engine (no browser; direct unless it has a proxy, rule 80), newest first: when, the text, likes, reposts, replies and views, and each photo or video with its best MP4 link. Sends nothing, and the person is never told.
--media reads their Media tab (posts with a photo or video) instead of their posts. X's own answer decides: the session check first, then X's own user and timeline answers, up to 40 a page, 1.5 s apart. --limit is how many posts to read, default 20, at most 200.
```

#### log twitter own

Read what the owner did on X himself (replies, likes, follows), sending nothing MCP tools: `twitterOwn`, one per form, with named fields.

```text
log twitter own --account <accountName> [--with <handle>] [--json]
What the owner did on X himself (replies, likes, follows) that log didn't send, on the direct-API engine. Three reads; a check under 10 min old is reused; the watcher polls it. --with: just that person, last day. Sends nothing.
```

#### log twitter notifications

Read who liked, reposted, replied to, quoted or followed an X account, new and historical, kept locally, sending nothing MCP tools: `twitterNotifications`, one per form, with named fields.

```text
log twitter notifications --account <accountName> [--type likes|reposts|replies|quotes|follows|all] [--since <date>] [--post <id|url>] [--full] [--pages <n>] [--stored] [--limit <n>] [--json]
Reads the account's X notifications on the direct-API engine through its one X session, the engine host (rule 105: no session of its own; no browser; direct unless it has a proxy, rule 80) and keeps them in ~/.logCli/twitter/<account>/notifications.json: one row per person per thing they did (like, repost, reply, quote, follow, mention), with which of the account's posts it was on and when. Sends nothing.
Without --full it reads only what is new: the newest page, then older pages until it meets rows already kept (the first run reads up to 5 pages). --full then pages back through the history from where the last --full stopped, as far as X gives, at most --pages pages a run (default 25). The read is one engine call (rule 104: one call per account at a time); its pages are 40 notifications, 4 to 11 s apart, each through the account's governor; a 429 or a governor stop ends the read and keeps what came.
X's notifications name only some of the people behind "@a and 12 others liked your post", so the read unrolls: with --post it pages that post's whole likers and reposters lists (X's post engagements screen, which shows the author everyone), and with --full it does so for every post of the account's with an aggregated like or repost notification (since --since when given). A person a notification named stays one row; a person only the list names is kept with source engagements and no time, so --since leaves them out. One state machine drives it: the feed, which posts, then likers and reposters, five pages a call through the same session and governor, at most 40 pages a run. Each post's line says how many came from notifications, how many unrolling added, the total, and whether its lists were read to the end. A 429, a governor stop or the page cap stops the run there, said plainly, with every row and the place kept so the next run goes on from it; nothing retries.
--stored answers from what is kept, calling nothing. --type, --since, --post and --limit (default 50 shown, at most 5000) narrow what is shown; --json gives the rows, counts by kind and the people who engaged most.
```

#### log twitter reply

Reply to one post on X with approved copy, on the direct-API engine; a dry run unless --live MCP tools: `twitterReply`, `twitterReplyLive`, one per form, with named fields.

```text
log twitter reply --account <accountName> --tweet <postUrl> --text "<copy>" [--media <file>[,<file>]] [--approvedBy <who>] [--skipStyleCheck] [--force] [--live] [--json]
Reply to one post on X with approved copy, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target, the text and its house style are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's create answer decides: a tweet id is sent, an empty result is a drop (nothing posted, usually the author's reply limits). Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter quote

Quote one post on X with approved copy, on the direct-API engine; a dry run unless --live MCP tools: `twitterQuote`, `twitterQuoteLive`, one per form, with named fields.

```text
log twitter quote --account <accountName> --tweet <postUrl> --text "<copy>" [--media <file>[,<file>]] [--approvedBy <who>] [--skipStyleCheck] [--force] [--live] [--json]
Quote one post on X with approved copy, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target, the text and its house style are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's create answer decides: a tweet id is sent, an empty result is a drop. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter post

Make one original post on X with approved copy and optional media (a video, a gif or up to 4 images), on the direct-API engine; a dry run unless --live MCP tools: `twitterPost`, `twitterPostLive`, one per form, with named fields.

```text
log twitter post --account <accountName> --text "<copy>" [--media <file>[,<file>]] [--approvedBy <who>] [--skipStyleCheck] [--force] [--live] [--json]
Make one original post on X with approved copy and optional media (a video, a gif or up to 4 images), on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target, the text and its house style are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
Each file is uploaded first (a video in chunks, then X's own processing status must say succeeded before the post is made; a video over 2:20 goes up the way x.com sends a long video, as amplify_video with its length from its own header in 8 MB APPENDMULTI parts, which X takes from an account that may post long video), then the post is created with the media ids. X's create answer decides: a tweet id is sent, an empty result is a drop and nothing was posted. A file X refuses stops it before anything is posted. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter like

Like one post on X, on the direct-API engine; a dry run unless --live MCP tools: `twitterLike`, `twitterLikeLive`, one per form, with named fields.

```text
log twitter like --account <accountName> --tweet <postUrl> [--approvedBy <who>] [--force] [--live] [--json]
Like one post on X, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's favorite answer decides: Done (or already liked, code 139) is sent. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter list

The X account's own lists: show them, make one, put someone on one; changes are dry runs unless --live MCP tools: `twitterListShow`, `twitterListCreate`, `twitterListCreateLive`, `twitterListAdd`, `twitterListAddLive`, one per form, with named fields.

```text
log twitter list show --account <accountName> [--json]
log twitter list create --account <accountName> --name <name> [--description <text>] [--private] [--approvedBy <who>] [--live] [--json]
log twitter list add --account <accountName> --list <name|id> --handle <handle>|--userId <id> [--approvedBy <who>] [--live] [--json]
X's own lists, on the direct-API engine (vendor/twikit: ListsManagementPageTimeline, CreateList, ListAddMember), through the account's one session (rule 105). show lists the account's lists with their ids and member counts, sending nothing. create makes a list, and a list of that name already there is answered as it is, never made twice. add puts one person on a list, found by its name or id. create and add are dry runs unless --live, which needs --approvedBy (rule 8). Each is a write the governor counts, X's answer decides (rule 73), and a refusal stops with nothing retried (rule 94).
```

#### log twitter repost

Repost one post on X, on the direct-API engine; a dry run unless --live MCP tools: `twitterRepost`, `twitterRepostLive`, one per form, with named fields.

```text
log twitter repost --account <accountName> --tweet <postUrl> [--approvedBy <who>] [--force] [--live] [--json]
Repost one post on X, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's retweet answer decides: a created retweet (or already reposted, code 327) is sent. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter delete

Delete one of the account's own posts on X, on the direct-API engine; a dry run unless --live MCP tools: `twitterDelete`, `twitterDeleteLive`, one per form, with named fields.

```text
log twitter delete --account <accountName> --tweet <postUrl> [--approvedBy <who>] [--force] [--live] [--json]
Delete one of the account's own posts on X, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's DeleteTweet answer decides: a deleted post is sent, and a post X no longer has (code 144) is sent too, as already gone. X refuses a post the account didn't write. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter follow

Follow one person on X, on the direct-API engine; a dry run unless --live MCP tools: `twitterFollow`, `twitterFollowLive`, one per form, with named fields.

```text
log twitter follow --account <accountName> --userId <id> [--approvedBy <who>] [--force] [--live] [--json]
Follow one person on X, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
X's follow answer decides: the followed user back is sent, already following is sent too. Follow before a cold dm: nobody gets a cold message from an account that doesn't follow them. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter dm

Send one approved direct message on X, on the direct-API engine; a dry run unless --live MCP tools: `twitterDm`, `twitterDmLive`, one per form, with named fields.

```text
log twitter dm --account <accountName> --userId <id> --text "<copy>" [--media <file|url>] [--approvedBy <who>] [--skipStyleCheck] [--asOne] [--overGate] [--followUp] [--force] [--live] [--json]
Send one approved direct message on X, on the direct-API engine (no browser; direct unless it has a proxy, rule 80).
Without --live it is a dry run: the target, the text and its house style are checked and X is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). The session is checked first, and the account's governor counts it as a write (240 a day). --force goes past the governor's pause and caps for this one call, only when the owner asked (rule 86): X still answers, and its answer still decides.
A draft written on several lines goes out one message per line, and a one-line draft is split the way the owner writes in that chat (log voice index), with his usual gap between them; --asOne sends it as one, only when the owner asked (rule 90). X's answer decides: a conversation id is sent, none is a drop, and a drop stops the rest: what was sent stays sent, nothing is retried (rule 94). An old DM thread (<a>-<b>) and its X Chat thread (<a>:<b>) with one person are one conversation: X shows them in the same place, and a dm sent through the old DM API shows in their X Chat too. A sent answer is delivered whichever conversation id it names: never resend it and never call it the wrong inbox. A refusal before X is called (styleFailed, a dry run) sent nothing, so that dm is sent once its copy is fixed. Every answer is one event: sent, dropped, throttled, dailyLimit (344), gone (385/433), automated (226), duplicate (187), sessionDead (401), restricted. The session state and X's refreshed cookies go back to the account store.
```

#### log twitter react

React to a X message with an emoji, on the direct-API engine; a dry run unless --live MCP tools: `twitterReact`, `twitterReactLive`, one per form, with named fields.

```text
log twitter react --account <accountName> --chat <chat> --message <id> --emoji <emoji> [--remove] [--approvedBy <who>] [--live] [--json]
Reacts to one message with an emoji, on the direct-API engine (vendor/twikit, no browser), or takes the account's own reaction off with --remove. X takes any emoji; a name (joy, fire, eyes) is turned into it. It goes through X's own DM reaction mutation (twikit's add_reaction_to_message), so a message only X Chat holds may be refused, and X's answer says so.
Without --live it is a dry run and nothing is contacted. --live reacts, only when the owner asked, and needs --approvedBy (rule 8). The chat is claimed first, as for a send, and released once it is done (rule 133). The platform's own answer decides (rule 73), the governor counts it as a write, and a refusal stops with nothing retried (rule 94).
```

#### log twitter queue

Send X dms, replies, quotes and voice notes through the account's one queue, at random moments, on the direct-API engine MCP tools: `twitterQueueSend`, `twitterQueueSendLive`, `twitterQueueShow`, `twitterQueueChange`, `twitterQueueDrop`, one per form, with named fields.

```text
log twitter queue send --account <accountName> --targets <targets.json|JSON|waiting> --by <who> [--action reply|quote|dm|voice] [--window <2h|90m>] [--minGap <s>] [--newPeopleOnly] [--force] [--live] [--json]
log twitter queue show --account <accountName> [--all] [--json]
log twitter queue change --account <accountName> --n <n> --by <who> --text "<new words>" [--window <30m>] [--followUp]
log twitter queue drop --account <accountName> --n <n> --by <who>
An account has one queue and one run. send puts people in it: with a run going they join it, else --live starts one, which ends once everything is out. Someone still waiting gets the newer words, never both. What a stopped run left waiting goes out only with --targets waiting. Stop a run with jobCancel.
The older words below work on a queue file by name, by hand only:
log twitter queue build --targets <targets.json> [--variations <a.json,b.json>] --out <queue.json> --account <accountName> [--action reply|quote|dm|voice] [--seed <n>]
log twitter queue read <queue.json> [--json]
log twitter queue check <queue.json> [--skipXChatCheck] [--json]
log twitter queue status <queue.json> [--json]
log twitter queue approve <queue.json> --by <who>
log twitter queue plan <queue.json> --window <5h|90m> [--limit <n>] [--start <time>] [--minGap <s>] [--like] [--likeChance <0-1>]
log twitter queue run <queue.json> [--alertChannel <uuid>] [--alertReplyTo <eventId>] [--alertMention <hex,hex>] [--force] [--keepOpen] [--live]
log twitter queue add <queue.json> --targets <targets.json> --by <who> [--action reply|quote|dm|voice] [--window <2h|90m>] [--minGap <s>]
log twitter queue nudge <queue.json> [--replies <n>]
log twitter queue edit <queue.json> --n <n> --text "<new copy>" --by <who> [--window <30m>] [--followUp]
A queue of approved X replies, quotes or dms, sent one at a time at random moments in a window, on the direct-API engine (direct unless it has a proxy, rule 80). Targets come from treg research, never from X (rule 53).
build pairs each target with one unique line from the variations, shuffled; a target that carries its own text (written for that person's post) keeps it. show and status read it; check runs every pending item through the house style and target checks and contacts nothing. approve records who approved it as it stands: a fingerprint of the account and every item's action, target and copy, and any edit afterwards voids it. plan draws every like and reply a time with the system random source, at least --minGap apart (with --like, each post may get a like before or after its reply). nudge tells a running run to send the next replies now. One account has one queue: add puts more in (dms, replies, quotes together), even while it runs, each fitted between what is planned at least minGap apart, and the run takes them in as it waits; run --keepOpen stays running for more, so all of an account's sending is one run through its one X session (rule 105). Right before each send the run reads that person's full context again (their dm thread and X Chat, and what they did on the account's posts from its notifications) and holds the item when anything happened since it was drafted: a message either way, a like, retweet, reply, quote, mention or follow (rule 109). edit puts new copy on a pending or held item (no queue file is ever edited by hand), plans a held one again inside --window, and approves the queue as it then stands; --followUp (or follow_up on a target) says the owner wants this one although they were already answered.
run walks the plan as an XState machine (planned, waiting, liking, replying, retrying, finished, halted), every transition on the live log: without --live a dry run lists what it would send and when; --live sends, only when the owner asked (rule 8). Each answer is X's own event: any refusal (a 429, 226 looks automated, 344 daily limit, a soft block, the governor, a dead session) stops the run at once with X's answer and the time, the item stays pending, and nothing goes out on that account until the owner starts a run again (rule 94); with --alertChannel it tags the owner in buzz. A deleted post or replies off (385/433) is skipped. A chat another send holds is put off 5 to 10 min while the rest goes out, and held after 4 tries. Each dm line is saved as it goes out, so a run that stopped part-way carries on at the next line. A dropped connection with no answer from X is tried again after 1 to 3 min, at most 3 drops in a row. It saves after every step, so running it again resumes. --force sends every event past the account's governor (its pause and caps), only when the owner asked (rule 86); X's answers still stop the run.
```

#### log new

Make a new platform (session, command, MCP tool, engine, docs), wired into the repo through its syntax tree MCP tools: `newPlatform`, `newPlatformLive`, one per form, with named fields.

```text
log new platform <name> [--label <shown name>] [--accountPlatform <ENUM>] [--library <vendor/folder>] [--sessionCookies <a,b>] [--cookieDomain <.site.com>] [--hosts <a.com,b.com>] [--home <https://…>] [--noProxy] [--noBrowser] [--apply] [--json]
Step 1, unless --library is given: it searches GitHub for the closest clients of the platform's internal API and lists them, to read for the real endpoint names, vendor the closest into vendor/<folder> with its HTTP switched to curl_cffi, and pass as --library. Makes a new platform for log-cli: its account session on the shared platformKit, `log <name> session check` with its MCP tool, a direct-API engine in python/<name>Api on the shared Python kit, and docs/platforms/<name>. The repo is wired by editing each file through its syntax tree (PLATFORMS, PLATFORM_LABELS, COMMANDS, COMMAND_INDEX, createContext, CommandContext, DIRECT_ROUTES, COMMAND_RULES), and every edit is checked to have landed before anything is written.
Without --apply it lists what it would write and change, and writes nothing. Nothing is overwritten: an existing platform or file is refused. It never changes the account store. Then fill in the engine's actions and add the platform's families as commands (rule 83). It also lists the console pieces the platform still needs (its Connections card, logo, animated preview and schema): check:platforms fails every commit until each one is there.
```

#### log platform

What log can do and read on each platform, from its schema.yaml: account actions and the cookies they need, public reads through treg MCP tools: `platformSchema`, one per form, with named fields.

```text
log platform schema [<platform>] [--thing <name>] [--json]
What log can do and read on a platform, from its src/<platform>/schema.yaml: facebook, twitter, reddit, discord, linkedin, slack, instagram, tiktok, youtube, fiverr, telegram, gmail.
An account action is one of log's own tools: it acts as a connected account and needs that account's session cookies. A public read needs no account: it goes through treg and is paid from the treg balance.
For one platform it also lists every type of message it has and the kind a card draws each as, from src/<platform>/messages.yaml.
Without a platform it lists every platform. --thing shows one thing (user, post, video…), on one platform or on every platform that has it, with its fields and the treg providers that return them. Reading it calls nothing and spends nothing.
```

#### log reddit session

Check that Reddit still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `redditSessionCheck`, one per form, with named fields.

```text
log reddit session check --account <accountName> [--json]
Checks that Reddit still accepts the account's saved session, on the direct-API engine (no browser). Sends nothing.
Reddit's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log reddit read

Find subreddits, and read a subreddit's newest posts with their links, through the account's direct-API engine MCP tools: `redditReadSubreddits`, `redditReadPosts`, `redditReadHome`, `redditReadPost`, one per form, with named fields.

```text
log reddit read subreddits --account <accountName> --query <words> [--json]
log reddit read posts --account <accountName> --subreddit <name> [--days <n>] [--linksTo <host>] [--json]
log reddit read home --account <accountName> [--json]
log reddit read post --account <accountName> --url <permalink> [--limit <n>] [--json]
Reads Reddit through the account's direct-API engine (no browser), paced as reads. Sends nothing.
home is the account's home feed, one page. post is one post with its comments (--limit, default 50), each comment with the id log reddit reply takes to answer it.
subreddits finds communities by words. posts reads a subreddit's newest posts back --days (default 7), each with every link in it;
--linksTo keeps only the posts linking to that host (github.com) and ranks them by score, then comments. A 429 stops the read and keeps what was read (rule 94).
```

#### log reddit post

Post a text post to a subreddit through the account's direct-API engine; a dry run unless --live MCP tools: `redditPost`, `redditPostLive`, one per form, with named fields.

```text
log reddit post --account <a> --subreddit <name> --title <title> [--text <text>] [--flair <flair>] [--overGate] [--approvedBy <who>] [--live] [--json]
Posts a text post to a subreddit through the account's direct-API engine (no browser). A dry run unless --live, which needs --approvedBy (rule 8).
Reddit's composer asks for a reCAPTCHA Enterprise token, solved by 2Captcha (rule 10). The governor counts it as a write; Reddit's answer decides, and a refusal stops it with nothing retried (rule 94). --overGate, only when the owner said to send this exact copy over the gate, skips the voice gate's read; the AI artifact check still runs (rule 152).
```

#### log reddit reply

Comment on a Reddit post or reply to one of its comments through the account's direct-API engine; a dry run unless --live MCP tools: `redditReply`, `redditReplyLive`, one per form, with named fields.

```text
log reddit reply --account <a> --url <permalink> --text <text> [--comment <t1_id>] [--overGate] [--approvedBy <who>] [--live] [--json]
Comments on a post, or replies to one of its comments (--comment, an id from log reddit read post), through the account's direct-API engine (no browser).
A dry run unless --live, which needs --approvedBy (rule 8). Reddit asks for a reCAPTCHA Enterprise token, solved by 2Captcha (rule 10). A refusal stops it with nothing retried (rule 94). --overGate, only when the owner said to send this exact copy over the gate, skips the voice gate's read; the AI artifact check still runs (rule 152).
```

#### log reddit vote

Vote on a Reddit post or comment through the account's direct-API engine; a dry run unless --live MCP tools: `redditVote`, `redditVoteLive`, one per form, with named fields.

```text
log reddit vote --account <accountName> (--url <post permalink> | --target <t3_id|t1_id>) [--direction up|down|none] [--approvedBy <who>] [--live] [--json]
Votes on a post or comment through the account's direct-API engine (no browser): up (the default), down, or none to take a vote back.
A dry run unless --live, which needs --approvedBy (rule 8). The governor counts it as a write; a refusal stops it with nothing retried (rule 94).
```

#### log discord session

Check that Discord still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `discordSessionCheck`, one per form, with named fields.

```text
log discord session check --account <accountName> [--json]
Checks that Discord still accepts the account's saved session, on the direct-API engine (no browser). Sends nothing.
Discord's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log discord secrets

The Discord account's email, password and 2FA secret, asked in a Clack prompt and saved for its sign-in, never printed Terminal only: asks for a Discord account's email, password and 2FA secret in a Clack prompt (masked). Run `log discord secrets --account <a>` in a terminal.

```text
log discord secrets --account <accountName> [--show]
Asks for the Discord account's email, password and 2FA secret (the base32 key from its authenticator setup, optional) in a Clack prompt, masked, and keeps them in the account store (socialAccounts email, password, totpSecret) for the account's sign-in in its own browser. Nothing is printed; --show says only which are set. It never calls Discord, the direct-API engine included.
```

#### log discord chats

The account's chats with their ids, on the direct-API engine; sends nothing MCP tools: `discordChats`, one per form, with named fields.

```text
log discord chats --account <accountName> [--kind <kinds>] [--name <text>] [--json]
Lists the account's chats with ids, names and members, on the direct-API engine. Sends nothing.
```

#### log discord servers

List the Discord servers the account is in, on the direct-API engine, sending nothing MCP tools: `discordServers`, one per form, with named fields.

```text
log discord servers --account <accountName> [--json]
Lists the Discord servers the account is in, by name, on the direct-API engine (no browser). One request. Sends nothing. A server is not a group DM: a group DM is a private chat in log discord chats, while a server holds channels, forums and threads (log discord channels).
```

#### log discord channels

List one Discord server's channels by category and kind (text, forum, media, voice), on the direct-API engine, sending nothing MCP tools: `discordChannels`, one per form, with named fields.

```text
log discord channels --account <accountName> --server <name> [--json]
Lists one server's channels by category, each with its kind (text, announcement, forum, media, voice, stage), its tags and when its last message came, on the direct-API engine (no browser). One request. Sends nothing. A text or announcement channel is read with log discord read and the channel "<server> #<channel>"; a forum or media channel holds posts, listed with log discord posts.
```

#### log discord away

Set the away switch and the server rooms it may answer in, sending nothing MCP tools: `discordAwayOn`, `discordAwayOff`, `discordAwayStatus`, `discordAwayLook`, `discordAwayAdd`, `discordAwayRemove`, one per form, with named fields.

```text
log discord away on --account <accountName> --by <who> [--json]
log discord away off --account <accountName> --by <who> [--json]
log discord away status --account <accountName> [--json]
log discord away add --account <accountName> --server <name> [--channel <name>] --by <who> [--json]
log discord away look --account <accountName> [--json]
log discord away remove --account <accountName> --server <name> [--channel <name>] --by <who> [--json]
away is the owner's switch for answering in server channels while he is not there, and the list of rooms it may answer in. on and off set the switch. add lists one channel of a server, or the whole server when no channel is named; remove takes it off the list. status shows the switch and the rooms by name. look reads each listed room once and shows who answered the owner there and which questions are still open, with how old each is and what others already said to them; a whole server is read as its most recently active text channels. Nothing is sent by any of these. add and look read from Discord on the direct-API engine (no browser): add reads the account's servers and that server's channels once to find the room, look reads each listed room's latest messages. on, off, status and remove read and write only log's own record.
```

#### log discord room

Sit in a server's voice channel with the microphone off and save what is said; a dry run unless --live MCP tools: `discordRoomJoin`, `discordRoomJoinLive`, `discordRoomLeave`, `discordRoomLeaveLive`, `discordRoomStatus`, one per form, with named fields.

```text
log discord room join --account <accountName> --server <name> --room <name> [--approvedBy <who>] [--live] [--json]
log discord room join --account <accountName> --chat <name> [--approvedBy <who>] [--live] [--json]
log discord room leave --account <accountName> [--approvedBy <who>] [--live] [--json]
log discord room status --account <accountName> [--json]
room is a server's voice channel or stage (--server and --room), or a call running in a DM or group chat (--chat). A call is joined only when someone else started it and this watch saw it start: log never starts or rings a call, and it leaves when the call ends. join sits in it with the microphone off and saves each stretch of speech as its own audio file, named by who spoke; nothing is said or played. Each stretch is turned into text by AssemblyAI as it lands, by the watch that holds the room, and kept with the file. leave walks out. status shows the room, who is in it and what each person said. join and leave are a dry run unless --live, which needs --approvedBy (rule 8). The room is joined on the account's one live Discord connection, the one log discord watch holds, so the watch has to be running; join finds the server and its voice channel by name on the direct-API engine (no browser). Any refusal stops it and nothing is retried (rule 94).
```

#### log discord posts

List the posts in a Discord forum (or a channel's threads) with each one's opening message, on the direct-API engine, sending nothing MCP tools: `discordPosts`, one per form, with named fields.

```text
log discord posts --account <accountName> --channel "<server> #<forum>" [--limit <n>] [--archived <true|false>] [--json]
Lists the posts in a forum or media channel (or the threads under a text channel), newest activity first, on the direct-API engine (no browser): each post's title, who opened it, when, its tags, how many replies, whether it is closed, and its opening message. 25 a request, at most 200. Sends nothing. Each post is then read by its name with log discord read and the channel "<server> #<forum> > <post title>".
```

#### log discord search

Search a whole Discord server (channels, forum posts and threads), or one DM or group DM, with Discord's own search, on the direct-API engine, sending nothing MCP tools: `discordSearch`, one per form, with named fields.

```text
log discord search --account <accountName> (--server <name> | --with <name|id>) --query "<words>" [--channel "<server> #<channel>"] [--from <name>] [--limit <n>] [--json]
--with searches one private chat or group DM, by the person's or group's name or its id from log discord chats.
Searches a whole server with Discord's own search, every channel, forum post and thread at once, on the direct-API engine (no browser): each hit's time, channel or post, who wrote it and its text, newest first. 25 a request, at most 200. --channel keeps one channel, --from one person (by name, matched to who wrote in the hits). Sends nothing. The fast way to find an old conversation in a server: no channel has to be read back.
```

#### log discord read

Read a Discord chat or channel's latest messages, on the direct-API engine, sending nothing MCP tools: `discordRead`, one per form, with named fields.

```text
log discord read --account <accountName> --channel <id|name> [--limit <n>] [--after <id> | --before <id>] [--noMedia] [--json]
Reads a DM, group DM, server channel or forum post's latest messages, oldest first, on the direct-API engine (no browser): who sent each, when, whether a bot, what it replies to, its text and embeds. A server channel is "<server> #<channel>" and a forum post "<server> #<forum> > <post title>" (from log discord posts), both read live from Discord. --after reads forward from that message (a bot's answer to ours, or an old part of the chat) and --before reads back from it, up to --limit messages. --noMedia reads text only, without saving images or transcribing voice notes, for a fast pass over a busy channel. Sends nothing.
```

#### log discord watch

Watch the account's Discord messages as Discord pushes them over its gateway, nothing polled, sending nothing MCP tools: `discordWatch`, one per form, with named fields.

```text
log discord watch --account <accountName> [--channel <id|name>] [--seconds <s>] [--inbox] [--json]
Opens the account's Discord gateway on the direct-API engine (wss://gateway.discord.gg, no browser) and prints every message the moment Discord pushes it, nothing polled. --channel keeps only one chat or channel; --seconds stops after that long (at least 5), otherwise it runs until stopped. --inbox hands each new DM, group message, mention of the account or reply to it from someone else to the inbox hook, which puts it in front of the agent with what to do next. Sends nothing.
```

#### log discord send

Send one message to a Discord DM, group or channel, on the direct-API engine; a dry run unless --live MCP tools: `discordSend`, `discordSendLive`, one per form, with named fields.

```text
log discord send --account <accountName> (--channel <id|name> | --userId <id>) --text "<message>" [--asOne] [--overGate] [--followUp] [--approvedBy <who>] [--live] [--json]
Sends one message to a DM, a group DM (by its id or its name, from log discord chats) or a server channel (by its id), on the direct-API engine (no browser). Each message is typed first, as Discord's own app does: the typing signal (POST channels/<id>/typing, so the chat shows the account typing) goes out, then the account waits as long as the text takes to type, sending the signal again every 8 s, before the message. A typing signal Discord refuses or doesn't answer stops it before the message, nothing retried (rule 94).
--brief says the message hands someone a task, not a casual reply: the gate reads it as a brief instead of the owner's chat voice (rule 162), asking SubQ whether it says clearly what to do, why, what done looks like and by when, kindly, and how to ask when stuck, with the attached files read beside it. The sameness, AI artifact and scrambler checks still run.
--file attaches files (a guide, a spreadsheet) to the last message, uploaded through the account's own session: only files under OUTBOX or ~/.logCli, at most 10 MB each, refused before anything is sent otherwise (fileRefused).
A draft written on several lines goes out one message per line, wherever it is sent (the owner, 2026-10-28: stop sending as one). A one-line draft is split the way the owner writes in that chat, from his own messages there (log voice index): how many he sends in a row and how many words each runs to, cut at the draft's own line breaks or punctuation, else the nearest space, and sent with his usual gap between them; a chat where he mostly sends one gets one. --asOne always sends one. Without --live it is a dry run and Discord is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). Discord's answer decides: a message id is sent, none is a drop. The account's governor counts it as a write. Before anything is sent, dry run or --live, the copy is read for what AI chat interfaces leave in text (rule 111): hidden characters, odd spaces or pasted Claude HTML refuse it with aiArtifacts, and the reading is printed and kept in --json. --overGate sends it over the voice gate's refusal when the owner said to send that exact message: the gate's SubQ read is skipped and the AI artifact check still runs (rule 152). --replyTo <message id> sends the first message as a Discord reply to that message, the way clicking Reply does, so a server channel answer needs no <@id> tag; the gate answers that message's author. A link to an X post (x.com or twitter.com) is sent as fixupx.com, so Discord embeds the post with its video (the owner, 2026-11-13).
```

#### log discord delete

Delete the account's own Discord messages by id, on the direct-API engine; a dry run unless --live MCP tools: `discordDelete`, `discordDeleteLive`, one per form, with named fields.

```text
log discord delete --account <accountName> --channel <id|name> --message <id>[,<id>...] [--approvedBy <who>] [--live] [--json]
Deletes the account's own messages by id (from log discord read) in a DM, group DM or server channel, on the direct-API engine (no browser): a duplicate or a mistake. Each message is read first and only deleted when the account sent it; someone else's is refused with notOwnMessage. Without --live it is a dry run that reads each message and deletes nothing. --live deletes, only when the owner asked, and needs --approvedBy (rule 8). Discord's answer decides (204 is deleted). Each delete counts as a write, they go 4 s apart, and the first refusal stops the run with nothing retried (rule 94).
```

#### log discord friend

Send Discord friend requests by user id; a dry run unless --live MCP tools: `discordFriend`, `discordFriendLive`, one per form, with named fields.

```text
log discord friend --account <accountName> --userId <id>[,<id>...] [--approvedBy <who>] [--live] [--json]
Friend requests by user id (fromId in log discord read), on the direct-API engine. A dry run unless --live, which needs --approvedBy (rule 8). 20 s apart; the first refusal stops the run (rule 94); a captcha answers captchaRequired.
```

#### log discord react

React to a Discord message with an emoji, on the direct-API engine; a dry run unless --live MCP tools: `discordReact`, `discordReactLive`, one per form, with named fields.

```text
log discord react --account <accountName> --channel <channel> --message <id> --emoji <emoji> [--remove] [--approvedBy <who>] [--live] [--json]
Reacts to one message with an emoji, on the direct-API engine (vendor/endcord, no browser), or takes the account's own reaction off with --remove. Discord takes any emoji, a name (joy, fire, eyes) turned into it, or a server's own emoji as name:id.
Without --live it is a dry run and nothing is contacted. --live reacts, only when the owner asked, and needs --approvedBy (rule 8). The chat is claimed first, as for a send, and released once it is done (rule 133). The platform's own answer decides (rule 73), the governor counts it as a write, and a refusal stops with nothing retried (rule 94).
```

#### log discord voice

Send a voice note in the owner's cloned voice as Discord's own voice note, from text; a dry run unless --live MCP tools: `discordVoice`, `discordVoiceLive`, one per form, with named fields.

```text
log discord voice --account <accountName> --channel <channel> --text "<what the owner says>" [--provider inworld|fishAudio] [--ownersWords] [--translationOf "<what it translates>" --language <code>] [--approvedBy <who>] [--live] [--json]
Sends a voice note in the owner's cloned voice (the voice provider, log clone voice) as discord's own voice note: a voice message (flags 8192, its waveform and duration), the bubble Discord's own app records. It takes text only, never an audio file: the words are said in his voice, converted with ffmpeg to ogg/opus and uploaded on the direct-API engine through the account's one session (vendor/endcord, no browser).
A voice note goes out only when the owner asks for one (rule 142). The provider is --provider, else LOG_VOICE_PROVIDER, else inworld; the command only ever calls the shared voice layer (rule 143). Without --live it is a dry run: nothing is generated and nothing is contacted. --live needs --approvedBy (rule 8). It says and converts the note while the account catches up (rule 135) and the text goes through the voice gate every send runs (rule 137), so a note that passes goes out without waiting for it to be made; one the gate refuses is never sent. It then claims the chat (rule 133) and releases it after. The governor counts it as a write, the platform's answer decides (rule 73), and a refusal stops with nothing retried (rule 94).
--ownersWords says the text is the owner's own words, dictated by him for this voice note: the voice gate's read is skipped, since it grades speech as typed text and as a reply, while the AI artifact check still runs and refuses aiArtifacts (rule 144).
--translationOf "<what it translates>" says the text is a translation, only when the owner asked for one: the voice gate grades those original words (his own language, which the gate reads) instead of the translation, which it can't match to his writing; both are read for AI artifacts. --language <code> (zh-CN, es-ES ...) is the language the clone speaks it in, instead of the clone's own, and it is needed with --translationOf (rule 148).
```

#### log linkedin session

Check that LinkedIn still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `linkedinSessionCheck`, `linkedinSessionScripts`, one per form, with named fields.

```text
log linkedin session check --account <accountName> [--json]
log linkedin session scripts --account <accountName> [--json]
Checks that LinkedIn still accepts the account's saved session, on the direct-API engine (openLinkedinApi, no browser). Sends nothing.
LinkedIn's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
scripts reads the signed-in /feed/ page once and saves the app's bundle URLs to ~/.logCli/linkedin/<account>/appScripts.json, for rea to read LinkedIn's own code. Sends nothing.
```

#### log linkedin cookies

Add or refresh a LinkedIn account: every cookie and the browser's headers from a request copied as cURL, checked against LinkedIn Terminal only: asks for a LinkedIn account's session cookies in a Clack prompt (masked) and checks them with LinkedIn before saving. Run `log linkedin cookies save --account <publicId>` in a terminal.

```text
log linkedin cookies save --account <publicId> [--name <label>] [--har <file>]
Saves a LinkedIn account's session to the account store: every cookie and the browser's headers (user agent, client hints, x-li-track) from one www.linkedin.com request, never passed as flags or printed. The request is copied as cURL from Chrome's DevTools and read off the clipboard after a Clack prompt, or, with --har, taken from a recording of the account's own browser (a `log inspect` step's HAR, the account signed in there). --account is the profile's public id, the part after linkedin.com/in/.
They are checked first: the direct-API engine (openLinkedinApi, no browser) reads /voyager/api/me with them, and only cookies LinkedIn accepts for that same profile are saved. A profile the account store doesn't have yet gets a new LINKEDIN socialAccounts row (rule 13); one it has gets its cookies replaced.
```

#### log linkedin post

Post to the account's LinkedIn feed, with an optional image or video, on the direct-API engine; a dry run unless --live MCP tools: `linkedinPost`, `linkedinPostLive`, one per form, with named fields.

```text
log linkedin post --account <accountName> --text "<post>" [--image <path> | --video <path>] [--approvedBy <who>] [--live] [--json]
Posts to the account's LinkedIn feed (anyone can see and comment), with one image if --image or one video if --video, on the direct-API engine (no browser), replaying the calls LinkedIn's own composer makes (ShareCompose, DispatchPostCreateWithDetour, the image upload, CreatePost), recorded from a real post.
A video goes up the way the composer sends it: StartBackgroundVideoUpload, registerMediaUpload with the video's length read from its own header, each part LinkedIn names PUT to its own URL, ReportCrossScreenVideoUploadCompleted, CreatePost, then PollShareObjectByUgcPost every 3 s until LinkedIn's answer names the new post's activityId. A video still processing after 200 polls stops the run as postUnconfirmed.
@[Name] in the text mentions a person or page: LinkedIn's own mention search must give exactly one match with that name, and @[Name|entityID] picks one of several. The dry run looks them up (reads only) and shows each pick. After the post, the composer's own follow-up calls go out as the browser sends them (FetchSharingAfterPostNBA, addUpdateToFeedListRequest, restoreTagPills, collaboratorResetOnDiscardAction, TrackShareboxInteraction), and the calls are paced like a person typing. The app version comes from LinkedIn's own x-li-application-version answer header; without one nothing is sent (appVersionUnknown).
A dry run unless --live, which needs --approvedBy (rule 8). The image or video must be under OUTBOX or ~/.logCli: an image a JPEG, PNG or GIF of at most 20 MB, a video an MP4 or MOV of at most 5 GB running 3 s to 15 min. The copy is read for what AI chat interfaces leave in text first (rule 111). LinkedIn's answer decides: the new post's activityId is the post, and anything else stops the run with nothing retried (rule 94). The governor counts it as a write, 10 a day (rule 102).
```

#### log linkedin delete

Delete one of the account's own LinkedIn posts on the direct-API engine; a dry run unless --live MCP tools: `linkedinDelete`, `linkedinDeleteLive`, one per form, with named fields.

```text
log linkedin delete --account <accountName> --activity <activityId|post url> [--approvedBy <who>] [--live] [--json]
Deletes one of the account's own LinkedIn posts by its activity id (what log linkedin post printed, or the urn:li:activity in its URL), on the direct-API engine (no browser), replaying LinkedIn's own deletePost call.
A dry run unless --live, which needs --approvedBy (rule 8). LinkedIn's answer decides; a refusal stops it with nothing retried (rule 94). The governor counts it as a write.
```

#### log linkedin suggestions

List the people LinkedIn suggests on the account's My Network page, on the direct-API engine MCP tools: `linkedinSuggestions`, one per form, with named fields.

```text
log linkedin suggestions --account <accountName> [--json]
Lists the people LinkedIn suggests on the account's My Network page, on the direct-API engine (no browser): the feed, then My Network the way the browser opens it (the MyNetwork navigation, then its own mojoTabsBadge, addaMarkNotificationsSeen and addaClearUnseenInvitationsMutation), recorded from a real visit. Each suggestion's public id is what log linkedin connect --profile takes.
Reads only: nothing is sent to anyone. Opening My Network marks its notifications seen, as the browser does.
```

#### log linkedin connect

Send one connection invitation to someone LinkedIn suggests, on the direct-API engine; a dry run unless --live MCP tools: `linkedinConnect`, `linkedinConnectLive`, one per form, with named fields.

```text
log linkedin connect --account <accountName> --profile <publicId|profile url> [--approvedBy <who>] [--live] [--json]
Sends one connection invitation, without a note, to a person LinkedIn suggests on the account's My Network page, on the direct-API engine (no browser): My Network is opened as log linkedin suggestions opens it, and the invitation is the request that person's own Connect button carries (addaAddConnection), sent as the browser sent it. Someone not among the suggestions is refused (profileNotSuggested), since a profile page's Connect hasn't been recorded yet.
A dry run unless --live, which needs --approvedBy (rule 8); the dry run only says whether the person is suggested. One invitation a run, at least 15 minutes apart and at most 5 in 24 hours (connectTooSoon, connectDailyCap): in a recorded session LinkedIn refused every connect sent within seconds of another, then ended the session (rule 94). LinkedIn's answer decides: the invitation is sent only when it sets it to Pending; its "invitation not sent" stops the run with nothing retried. The governor counts it as a write, 10 a day (rule 102).
```

#### log linkedin like

Like one LinkedIn post on the direct-API engine; a dry run unless --live MCP tools: `linkedinLike`, `linkedinLikeLive`, one per form, with named fields.

```text
log linkedin like --account <accountName> --post <activityId|post url> [--approvedBy <who>] [--live] [--json]
Likes one LinkedIn post, on the direct-API engine (no browser): the feed, then reactions.create, the request the feed's Like button sends, recorded from a real visit. The post is its activity id or its URL (linkedin.com/feed/update/urn:li:activity:<id>).
A dry run unless --live, which needs --approvedBy (rule 8); the dry run sends nothing. LinkedIn's answer decides: the like counts only when it commits the post's reaction state; otherwise likeUnconfirmed, and nothing is retried (rule 94). The governor counts it as a write, 10 a day (rule 102).
```

#### log linkedin repost

Repost one LinkedIn post as it is, on the direct-API engine; a dry run unless --live MCP tools: `linkedinRepost`, `linkedinRepostLive`, one per form, with named fields.

```text
log linkedin repost --account <accountName> --post <activityId|post url> [--approvedBy <who>] [--live] [--json]
Reposts one LinkedIn post as it is (an instant repost, no text of the account's own), on the direct-API engine (no browser): the feed, then createInstantRepost, the request the feed's Repost menu sends, recorded from a real visit. The post is its activity id or its URL (linkedin.com/feed/update/urn:li:activity:<id>).
A dry run unless --live, which needs --approvedBy (rule 8); the dry run sends nothing. LinkedIn's answer decides: the repost counts only when it commits it with LinkedIn's success toast; otherwise repostUnconfirmed, and nothing is retried (rule 94). The governor counts it as a write.
```

#### log linkedin message

Write in one LinkedIn conversation, one message per line, on the direct-API engine; a dry run unless --live MCP tools: `linkedinMessage`, `linkedinMessageLive`, one per form, with named fields.

```text
log linkedin message --account <accountName> (--with <name|profileId> | --conversation <urn>) --text <text> [--asOne] [--approvedBy <who>] [--live] [--json]
Writes in one of the account's LinkedIn conversations, on the direct-API engine (no browser): the feed, the account's own profile, its newest conversations to find the one with them (as `log linkedin messages` does), that conversation's messages, then for each message LinkedIn's typing signal and createMessage, the calls the messaging page makes, recorded from a real visit. Only an existing conversation; a first message to someone new isn't built.
A draft on several lines goes out one message per line (rule 90); --asOne sends it as one. A dry run unless --live, which needs --approvedBy (rule 8); the dry run sends nothing and shows the parts. LinkedIn's answer decides: each part counts only when the answer names a new message with its text; the first that doesn't is messageUnconfirmed, the rest are not sent, and nothing is retried (rule 94). Each part is a write for the governor. Read the conversation first with `log linkedin messages`.
```

#### log linkedin inbox

List the account's newest LinkedIn conversations, on the direct-API engine MCP tools: `linkedinInbox`, one per form, with named fields.

```text
log linkedin inbox --account <accountName> [--json]
Lists the account's 20 newest LinkedIn conversations (its primary inbox), on the direct-API engine (no browser): the feed, the account's own profile (/voyager/api/me, for its mailbox), then messengerConversations, the call LinkedIn's messaging page makes, recorded from a real visit. Each conversation names the people in it, its unread count and its last message.
Reads only: nothing is sent, and nothing is marked seen or read. Each last message is kept in log.db.
```

#### log linkedin posts

List the account's own recent LinkedIn posts with how each is doing, on the direct-API engine MCP tools: `linkedinPosts`, one per form, with named fields.

```text
log linkedin posts --account <accountName> [--limit <n>] [--views] [--json]
Lists the account's own recent LinkedIn posts with how each is doing, on the direct-API engine (no browser): the account's own profile (/voyager/api/me), then its activity feed (profileUpdatesV2, memberShareFeed). Each post shows when, its link, the start of its text, and its reactions (by type), comments and reposts.
--views also reads each of its own posts' analytics, the way its Post analytics page does (POST /flagship-web/analytics/post-summary/urn:li:activity:<id>/, then the spaSlowMetrics server request), a few seconds apart: impressions, members reached, in- and out-of-network share, video views and watch time, profile viewers and followers gained. Reposts have no analytics of their own and are skipped.
Reads only: nothing is sent. --limit is how many posts to read, default 10, at most 50.
```

#### log linkedin messages

Read one LinkedIn conversation in full, on the direct-API engine MCP tools: `linkedinMessages`, one per form, with named fields.

```text
log linkedin messages --account <accountName> (--with <name|profileId|publicId> | --conversation <urn>) [--json]
Reads one LinkedIn conversation in full, on the direct-API engine (no browser): the inbox as log linkedin inbox reads it, then messengerMessages for the conversation, the call LinkedIn's messaging page makes when one is opened. --with picks the conversation among the 20 newest by the other person's name, profile id or public id; --conversation takes its urn from log linkedin inbox --json.
Reads only: nothing is sent, and nothing is marked seen or read. The messages are kept in log.db, so cards, search and the map can show them. Someone not in the 20 newest is refused (conversationNotFound), two matches too (conversationAmbiguous).
```

#### log slack session

Check that Slack still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to its row MCP tools: `slackSessionCheck`, one per form, with named fields.

```text
log slack session check --account <accountName> [--workspace <domain>] [--json]
Checks that Slack still accepts the account's saved d cookie, on the direct-API engine (vendor/gabrielSlack, no browser): the workspaces it is signed in to, and with --workspace who it is there (auth.test). Sends nothing.
Slack's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log slack workspaces

List the workspaces a Slack account is signed in to, on the direct-API engine, sending nothing MCP tools: `slackWorkspaces`, one per form, with named fields.

```text
log slack workspaces --account <accountName> [--json]
Lists the workspaces the account's d cookie is signed in to, on the direct-API engine (Slack's own cookie exchange, vendor/gabrielSlack, no browser): each one's id, name and domain, the domain being what --workspace takes. Sends nothing.
```

#### log slack chats

List a Slack account's DMs and group DMs in a workspace with their ids, on the direct-API engine, sending nothing MCP tools: `slackChats`, one per form, with named fields.

```text
log slack chats --account <accountName> [--workspace <domain>] [--limit <n>] [--json]
Lists the account's DMs and group DMs in one workspace with their ids and who they are with, newest first, on the direct-API engine (vendor/gabrielSlack, conversations.list, no browser). Sends nothing.
```

#### log slack read

Read a Slack chat's latest messages, on the direct-API engine, sending nothing MCP tools: `slackRead`, one per form, with named fields.

```text
log slack read --account <accountName> --chat <chatId|who it is with> [--workspace <domain>] [--limit <n>] [--json]
Reads a DM, group DM or channel's latest messages, oldest first, on the direct-API engine (vendor/gabrielSlack, conversations.history, no browser): who sent each, when, its text and its thread. Sends nothing, and marks nothing read.
```

#### log slack watch

Watch a Slack workspace's events as its websocket pushes them, nothing polled, sending nothing MCP tools: `slackWatch`, one per form, with named fields.

```text
log slack watch --account <accountName> [--workspace <domain>] [--chat <chatId|who it is with>] [--seconds <s>] [--inbox] [--json]
Opens each workspace's own websocket on the direct-API engine (vendor/gabrielSlack, wss-primary.slack.com, no browser), every workspace the session is signed in to unless --workspace names one, and prints each message, typing, read marker, reaction and draft the moment Slack pushes it, nothing polled. --chat keeps one chat; --seconds stops after that long (at least 5), otherwise it runs until stopped. --inbox hands each new DM, group message or mention of the account from someone else to the inbox hook, which puts it in front of the agent with what to do next (rule 123). Sends nothing.
```

#### log slack send

Send a message to a Slack DM, group or channel, on the direct-API engine; a dry run unless --live MCP tools: `slackSend`, `slackSendLive`, one per form, with named fields.

```text
log slack send --account <a> --chat <id|who it is with> --text "<message>" [--workspace <domain>] [--asOne] [--overGate] [--approvedBy <who>] [--live] [--json]
Sends a message to a Slack DM, group DM or channel (by its id, or who it is with from log slack chats), on the direct-API engine (vendor/gabrielSlack, chat.postMessage, no browser).
A draft written on several lines goes out one message per line (rule 90); a one-line draft is split the way the owner writes in that chat (log voice index), and --asOne always sends one. Without --live it is a dry run and Slack is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). Slack's answer decides: a ts is sent, anything else stops the run with nothing retried (rule 94). The governor counts each message as a write. The copy is read for what AI chat interfaces leave in text first (rule 111): hidden characters, odd spaces or pasted Claude HTML refuse it with aiArtifacts. --overGate, only when the owner said to send this exact message over the gate, skips the voice gate's read; the AI artifact check still runs (rule 152).
```

#### log slack cookies

Add or refresh a Slack account locally: its d cookie from a masked prompt, checked against Slack Terminal only: asks for a Slack account's session cookie (d) in a Clack prompt (masked) and checks it with Slack before saving. Run `log slack cookies save --account <name>` in a terminal.

```text
log slack cookies save --account <accountName> [--name <label>] [--workspace <domain>]
Saves a Slack account's session locally (~/.logCli/localAccounts.json, rule 97) from a masked Clack prompt: its d cookie (xoxd-…), copied from a browser signed in to app.slack.com, never passed as a flag or printed.
It is checked first: the direct-API engine (vendor/gabrielSlack, no browser) exchanges it with Slack for the workspaces it is signed in to, and only a cookie Slack accepts is saved. An account log doesn't have yet gets a new local SLACK row; one it has gets its d cookie replaced and keeps the rest.
```

#### log slack react

React to a Slack message with an emoji, on the direct-API engine; a dry run unless --live MCP tools: `slackReact`, `slackReactLive`, one per form, with named fields.

```text
log slack react --account <accountName> --chat <chat> --message <id> --emoji <emoji> [--workspace <workspace>] [--remove] [--approvedBy <who>] [--live] [--json]
Reacts to one message with an emoji, on the direct-API engine (vendor/gabrielSlack, reactions.add and reactions.remove, no browser), or takes the account's own reaction off with --remove. Slack reacts by name (joy, fire, eyes, or a workspace's own); the common emoji are turned into their names, and one it doesn't know is refused with reactInvalid, so give its name. Already reacted counts as done.
Without --live it is a dry run and nothing is contacted. --live reacts, only when the owner asked, and needs --approvedBy (rule 8). The chat is claimed first, as for a send, and released once it is done (rule 133). The platform's own answer decides (rule 73), the governor counts it as a write, and a refusal stops with nothing retried (rule 94).
```

#### log slack voice

Send a voice note in the owner's cloned voice as Slack's own voice note, from text; a dry run unless --live MCP tools: `slackVoice`, `slackVoiceLive`, one per form, with named fields.

```text
log slack voice --account <accountName> --chat <chat> --text "<what the owner says>" [--workspace <workspace>] [--provider inworld|fishAudio] [--ownersWords] [--translationOf "<what it translates>" --language <code>] [--approvedBy <who>] [--live] [--json]
Sends a voice note in the owner's cloned voice (the voice provider, log clone voice) as slack's own voice note: an audio file shared into the chat through Slack's own upload (files.getUploadURLExternal, the bytes, files.completeUploadExternal), which Slack plays inline. It takes text only, never an audio file: the words are said in his voice, converted with ffmpeg to AAC in .m4a and uploaded on the direct-API engine through the account's one session (vendor/gabrielSlack on curl_cffi, no browser).
A voice note goes out only when the owner asks for one (rule 142). The provider is --provider, else LOG_VOICE_PROVIDER, else inworld; the command only ever calls the shared voice layer (rule 143). Without --live it is a dry run: nothing is generated and nothing is contacted. --live needs --approvedBy (rule 8). It says and converts the note while the account catches up (rule 135) and the text goes through the voice gate every send runs (rule 137), so a note that passes goes out without waiting for it to be made; one the gate refuses is never sent. It then claims the chat (rule 133) and releases it after. The governor counts it as a write, the platform's answer decides (rule 73), and a refusal stops with nothing retried (rule 94).
--ownersWords says the text is the owner's own words, dictated by him for this voice note: the voice gate's read is skipped, since it grades speech as typed text and as a reply, while the AI artifact check still runs and refuses aiArtifacts (rule 144).
--translationOf "<what it translates>" says the text is a translation, only when the owner asked for one: the voice gate grades those original words (his own language, which the gate reads) instead of the translation, which it can't match to his writing; both are read for AI artifacts. --language <code> (zh-CN, es-ES ...) is the language the clone speaks it in, instead of the clone's own, and it is needed with --translationOf (rule 148).
```

#### log instagram session

Check that Instagram still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `instagramSessionCheck`, one per form, with named fields.

```text
log instagram session check --account <accountName> [--json]
Checks that Instagram still accepts the account's saved session, on the direct-API engine (instagrapi, no browser). Sends nothing.
Instagram's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log instagram dms

Read an Instagram account's DMs: its threads, or one thread's messages with --with, on the direct-API engine, sending nothing MCP tools: `instagramDms`, one per form, with named fields.

```text
log instagram dms --account <accountName> [--with <handle|thread name|thread id>] [--limit <n>] [--json]
Without --with, lists the account's Instagram DM threads, newest first: who each is with, its last message and whether it is unread. With --with, reads that one thread's latest messages, oldest first.
On the direct-API engine (vendor/instagrapi, direct_threads and direct_thread, no browser). Sends nothing, and marks nothing seen.
```

#### log instagram send

Send text and a photo to an Instagram DM, on the direct-API engine; a dry run unless --live MCP tools: `instagramSend`, `instagramSendLive`, one per form, with named fields.

```text
log instagram send --account <accountName> --with <who> [--text "<message>"] [--photo <file>] [--asOne] [--overGate] [--followUp] [--approvedBy <who>] [--live] [--json]
Sends to an Instagram DM on the direct-API engine (vendor/instagrapi, no browser): --with is a handle (their one-to-one DM, or a new one), a thread's name or its id. --photo sends a picture first (direct_send_photo), then the text one message per line (rule 90), --asOne as one message.
Without --live it is a dry run and Instagram is not contacted. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). Instagram's answer decides: each message comes back with its id, anything else stops the run with nothing retried (rule 94). The copy is read for what AI chat interfaces leave in text first (rule 111).
```

#### log instagram watch

Watch an Instagram account's DMs as Instagram's realtime connection pushes them, nothing polled, sending nothing MCP tools: `instagramWatch`, one per form, with named fields.

```text
log instagram watch --account <accountName> [--seconds <s>] [--inbox] [--json]
Opens Instagram's own realtime connection on the direct-API engine (vendor/instagrapi, MQTT to edge-mqtt.facebook.com, subscribed to the DM sync, no browser) and prints each DM the moment Instagram pushes it, nothing polled. --seconds stops after that long (at least 5), otherwise it runs until stopped. --inbox hands each new message from someone else to the inbox hook, which puts it in front of the agent with what to do next (rule 123). Sends nothing.
```

#### log instagram post

Post one video as an Instagram Reel on the direct-API engine, with no browser; a dry run unless --live MCP tools: `instagramPost`, `instagramPostLive`, one per form, with named fields.

```text
log instagram post --account <accountName> --video <path> --caption "<caption>" [--cover <image.jpg>] [--tag <handle> ...] [--aiLabel] [--approvedBy <who>] [--live] [--json]
Posts one video as an Instagram Reel on the direct-API engine (vendor/instagrapi clip_upload, no browser): upload_settings, the video to rupload_igvideo, the cover through photo_rupload, then media/configure_to_clips with the caption and the people tagged. Without --cover a frame one second in is cut as the cover.
A dry run unless --live, which needs --approvedBy (rule 8). Instagram's answer decides: the configured media's code is the Reel, https://www.instagram.com/reel/<code>/, and anything else stops the run with nothing retried (rule 94).
The caption takes at most 2200 characters, 30 hashtags and 20 @mentions; --tag takes at most 20 handles (repeat it, or separate with commas). --aiLabel is refused: the vendored instagrapi has no per-post AI label, so log will not post a Reel the owner wanted labelled without it.
```

#### log instagram profile

Read the Instagram account's profile, or change its name, bio, link or username through its web session; edit is a dry run unless --live MCP tools: `instagramProfileShow`, `instagramProfileEdit`, `instagramProfileEditLive`, one per form, with named fields.

```text
log instagram profile show --account <accountName> [--json]
log instagram profile edit --account <accountName> [--name "<name>"] [--bio "<bio>"] [--link <url>] [--username <handle>] [--approvedBy <who>] [--live] [--json]
show reads the account's own profile on the direct-API engine, the way Instagram's Edit profile page does (web_form_data, the account's web session; no browser): username, name, bio, link, shown in suggestions, professional. Nothing is changed.
edit sends Instagram's own web profile save (POST /api/v1/web/accounts/edit/, recorded from the Edit profile page's Submit: the full form with the page's fb_dtsg, the fields not given kept as they are), then reads the profile again: Instagram's own answer must show every new value, or the run says which did not take (rule 73). A dry run unless --live, which needs --approvedBy (rule 8). The values before and after are printed, so a change can be put back.
The name takes at most 30 characters, the bio 150, the username 1-30 letters, digits, dots and underscores (no leading, trailing or double dot); the link must be an http(s) URL, or "" to clear it.
```

#### log instagram comment

Comment on an Instagram post or Reel, or delete one comment, with no browser; a dry run unless --live MCP tools: `instagramComment`, `instagramCommentLive`, `instagramCommentDelete`, `instagramCommentDeleteLive`, one per form, with named fields.

```text
log instagram comment --account <accountName> --post <link|code> --text "<comment>" [--approvedBy <who>] [--live] [--json]
log instagram comment delete --account <accountName> --post <link|code> --id <commentId> [--approvedBy <who>] [--live] [--json]
Comments on one post or Reel, or deletes one comment, on the direct-API engine (instagrapi media_comment and comment_bulk_delete; no browser). The post is its link (instagram.com/p/<code>/ or /reel/<code>/) or its code. A comment's id is printed when it is made.
A dry run unless --live, which needs --approvedBy (rule 8). Instagram's answer decides: a comment counts only when the answer names it, a delete only when it answers ok, and a refusal stops the run with nothing retried (rule 94). Comments to accounts that don't know this one go out a few a day, minutes apart.
```

#### log instagram react

React to a Instagram message with an emoji, on the direct-API engine; a dry run unless --live MCP tools: `instagramReact`, `instagramReactLive`, one per form, with named fields.

```text
log instagram react --account <accountName> --thread <thread> --message <id> --emoji <emoji> [--remove] [--approvedBy <who>] [--live] [--json]
Reacts to one message with an emoji, on the direct-API engine (vendor/instagrapi, no browser), or takes the account's own reaction off with --remove. Instagram takes any emoji; a name (joy, fire, heart) is turned into it. It goes through instagrapi's direct_send_reaction (direct_delete_reaction with --remove) in the account's one session (rule 129).
Without --live it is a dry run and nothing is contacted. --live reacts, only when the owner asked, and needs --approvedBy (rule 8). The chat is claimed first, as for a send, and released once it is done (rule 133). The platform's own answer decides (rule 73), the governor counts it as a write, and a refusal stops with nothing retried (rule 94).
```

#### log instagram voice

Send a voice note in the owner's cloned voice as Instagram's own voice note, from text; a dry run unless --live MCP tools: `instagramVoice`, `instagramVoiceLive`, one per form, with named fields.

```text
log instagram voice --account <accountName> --with <with> --text "<what the owner says>" [--provider inworld|fishAudio] [--ownersWords] [--translationOf "<what it translates>" --language <code>] [--approvedBy <who>] [--live] [--json]
Sends a voice note in the owner's cloned voice (the voice provider, log clone voice) as instagram's own voice note: a voice clip (instagrapi's direct_send_voice: the audio uploaded to rupload.facebook.com/messenger_audio, then sent as a voice_attachment with its waveform). It takes text only, never an audio file: the words are said in his voice, converted with ffmpeg to AAC in .m4a and uploaded on the direct-API engine through the account's one session (vendor/instagrapi, in the account's one session, no browser).
A voice note goes out only when the owner asks for one (rule 142). The provider is --provider, else LOG_VOICE_PROVIDER, else inworld; the command only ever calls the shared voice layer (rule 143). Without --live it is a dry run: nothing is generated and nothing is contacted. --live needs --approvedBy (rule 8). It says and converts the note while the account catches up (rule 135) and the text goes through the voice gate every send runs (rule 137), so a note that passes goes out without waiting for it to be made; one the gate refuses is never sent. It then claims the chat (rule 133) and releases it after. The governor counts it as a write, the platform's answer decides (rule 73), and a refusal stops with nothing retried (rule 94).
--ownersWords says the text is the owner's own words, dictated by him for this voice note: the voice gate's read is skipped, since it grades speech as typed text and as a reply, while the AI artifact check still runs and refuses aiArtifacts (rule 144).
--translationOf "<what it translates>" says the text is a translation, only when the owner asked for one: the voice gate grades those original words (his own language, which the gate reads) instead of the translation, which it can't match to his writing; both are read for AI artifacts. --language <code> (zh-CN, es-ES ...) is the language the clone speaks it in, instead of the clone's own, and it is needed with --translationOf (rule 148).
```

#### log twitter voice

Send a voice note in the owner's cloned voice as Twitter's own voice note, from text; a dry run unless --live MCP tools: `twitterVoice`, `twitterVoiceLive`, one per form, with named fields.

```text
log twitter voice --account <accountName> --with <with> --text "<what the owner says>" [--provider inworld|fishAudio] [--ownersWords] [--translationOf "<what it translates>" --language <code>] [--approvedBy <who>] [--live] [--json]
Sends a voice note in the owner's cloned voice (the voice provider, log clone voice) as twitter's own voice note: an X Chat voice message: the m4a encrypted with the conversation key (chat-xdk encrypt_stream), uploaded to the conversation's media store (InitializeXChatMediaUploadMutation, the parts POSTed to ton.x.com, FinalizeXChatMediaUploadMutation) and sent as the message's one AUDIO attachment with its duration (SendMessageCreateMutation), as X Chat's own recorder sends it. It takes text only, never an audio file: the words are said in his voice, converted with ffmpeg to AAC in .m4a (audio/mp4, as X Chat records) and uploaded on the direct-API engine through the account's one session (vendor/twikit with vendor/chatXdk, in the account's one X session, X Chat opened with the saved PIN, no browser).
A voice note goes out only when the owner asks for one (rule 142). The provider is --provider, else LOG_VOICE_PROVIDER, else inworld; the command only ever calls the shared voice layer (rule 143). Without --live it is a dry run: nothing is generated and nothing is contacted. --live needs --approvedBy (rule 8). It says and converts the note while the account catches up (rule 135) and the text goes through the voice gate every send runs (rule 137), so a note that passes goes out without waiting for it to be made; one the gate refuses is never sent. It then claims the chat (rule 133) and releases it after. The governor counts it as a write, the platform's answer decides (rule 73), and a refusal stops with nothing retried (rule 94).
--ownersWords says the text is the owner's own words, dictated by him for this voice note: the voice gate's read is skipped, since it grades speech as typed text and as a reply, while the AI artifact check still runs and refuses aiArtifacts (rule 144).
--translationOf "<what it translates>" says the text is a translation, only when the owner asked for one: the voice gate grades those original words (his own language, which the gate reads) instead of the translation, which it can't match to his writing; both are read for AI artifacts. --language <code> (zh-CN, es-ES ...) is the language the clone speaks it in, instead of the clone's own, and it is needed with --translationOf (rule 148).
```

#### log tiktok session

Check that TikTok still accepts an account's saved session, on the direct-API engine, sending nothing; the answer is saved MCP tools: `tiktokSessionCheck`, one per form, with named fields.

```text
log tiktok session check --account <accountName> [--json]
Checks that TikTok still accepts the account's saved session, on the direct-API engine (no browser): TikTok Studio's own /tiktokstudio/api/web/user, whose userId is 0 when the cookies aren't signed in. Sends nothing.
TikTok's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log saidBy

Someone's messages on every platform, found by name, newest first MCP tools: `saidBy`, one per form, with named fields.

```text
log saidBy [--name <name>] [--limit <n>] [--json]
```

#### log tiktok stats

Read an account's TikTok followers and its own posts' views, likes, comments, shares and saves, on the direct-API engine MCP tools: `tiktokStats`, one per form, with named fields.

```text
log tiktok stats --account <accountName> [--limit <n>] [--json]
How the account is doing on TikTok, on the direct-API engine (no browser): its followers and following (TikTok Studio's multiGetFollowRelationCount), then its own posts newest first with each one's views, likes, comments, shares and saves (TikTok Studio's creator/manage/item_list/v1, the Content page's own list).
Reads only: nothing is sent. --limit is how many posts to read, default 50, at most 500.
```

#### log tiktok post

Post one video on TikTok on the direct-API engine, with no browser; a dry run unless --live MCP tools: `tiktokPost`, `tiktokPostLive`, one per form, with named fields.

```text
log tiktok post --account <accountName> --video <path> --caption "<caption>" [--visibility everyone|friends|onlyMe] [--approvedBy <who>] [--live] [--json]
Posts one video on TikTok on the direct-API engine, with no browser, through the calls TikTok Studio's upload page makes (recorded from a real post): GET /api/v1/video/upload/auth/ for the upload's temporary keys, ApplyUploadInner on TikTok's upload gateway (/top/v1, signed AWS4-HMAC-SHA256 with those keys), the video sent to the storage host it names with its CRC32 (in parts above 8 MB, then finished), then POST /tiktok/web/project/post/v1/ with the video id and the caption.
A dry run unless --live, which needs --approvedBy (rule 8). TikTok's answer decides: the new post's item_id is the post, and anything else stops the run with nothing retried (rule 94); a video uploaded but refused at the post step is said with its video id. --visibility defaults to everyone.
```

#### log tiktok delete

Delete one of the account's own TikTok posts on the direct-API engine, with no browser; a dry run unless --live MCP tools: `tiktokDelete`, `tiktokDeleteLive`, one per form, with named fields.

```text
log tiktok delete --account <accountName> --id <postId> [--approvedBy <who>] [--live] [--json]
Deletes one of the account's own TikTok posts on the direct-API engine, with no browser: POST /tiktok/post/edit/v1/ with delete_type 1, the call TikTok Studio's Delete button makes (recorded from a real delete). TikTok's answer decides: edit_diff names the post and every edit result is 0, or nothing is retried (rule 94).
A dry run unless --live, which needs --approvedBy (rule 8). The id is the number in the post's link (log tiktok stats lists them).
```

#### log tiktok search

Search video links and card metadata in the open TikTok browser MCP tools: `tiktokSearch`, one per form, with named fields.

```text
log tiktok search --account <name> --query <text or #hashtag> [--limit <1-100>] [--pages <1-10>] [--json]
Uses the open account browser. Returns deduplicated video cards in source order with bounded coverage. Stops on checkpoints or rate limits.
```

#### log tiktok scrape

Export full video JSON with the bundled scraper, from search or one link MCP tools: `tiktokScrape`, one per form, with named fields.

```text
log tiktok scrape --account <name> (--query <text or #hashtag> | --url <video link>) [--limit <1-100>] [--pages <1-10>] [--output <file.json>] [--json]
Searches the open browser, then extracts sequentially with the bundled scraper. Preserves upstream video JSON and checkpoints output. Reports failures, pending links and bounded coverage; refusals stop.
```

#### log youtube session

Check that YouTube still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row MCP tools: `youtubeSessionCheck`, one per form, with named fields.

```text
log youtube session check --account <accountName> [--json]
Checks that YouTube still accepts the account's saved session, on the direct-API engine (youtubeApi: curl_cffi and YouTube Studio's own calls, no browser): GET studio.youtube.com/ for the channel and the signed-in user, then creator/get_creator_channels signed with SAPISIDHASH. Sends nothing.
YouTube's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log youtube post

Publish one video to YouTube through the account's own browser, so Studio makes the BotGuard-signed calls; a dry run unless --live MCP tools: `youtubePost`, `youtubePostLive`, one per form, with named fields.

```text
log youtube post --account <accountName> --video <path> --title "<title>" [--description "<text>"] [--visibility private] [--short] [--madeForKids no] --alteredContent [--channel <channelId>] [--approvedBy <who>] [--live] [--now] [--json]
Publishes one video to YouTube through the account's own browser (the youtubePublish flow), so YouTube Studio's own page makes the BotGuard-signed upload/createvideo and video_manager/metadata_update calls that the cookie engine can't make. Recorded from a real upload (inspect 20261203T192353): Select files hands over the video, the title and description are typed, made for kids No, altered content "Yes, AI was used", Next, Next, Next, Private, Save. The cookie engine (log youtube session check, cookies save) still signs its own reads with SAPISIDHASH.
On --live it first checks the session on the direct-API engine (loggedIn), then opens the account's browser for the flow. A dry run unless --live, which needs --approvedBy (rule 8). YouTube's answer decides: upload/createvideo must answer a videoId and the Save metadata_update must answer UPDATE_SUCCESS, and anything else stops the run with nothing retried (rules 73, 94). The browser publish only does what was recorded: --visibility private (the default; unlisted and public are not recorded), the account's default channel, and a normal video (not a Short); any other value is refused (rule 29). --alteredContent is required, because the recording discloses AI ("Yes, AI was used"); a "No, AI wasn't used" publish is not recorded. --madeForKids takes only no. --channel refuses when the browser opens Studio on another channel. --tags is refused: Studio's tags call is not recorded. --now skips the 10-minute launch gap (rule 35).
```

#### log youtube delete

Delete one of the account's own YouTube videos for good through the account's own browser, checked on YouTube's video/delete answer; a dry run unless --live MCP tools: `youtubeDelete`, `youtubeDeleteLive`, one per form, with named fields.

```text
log youtube delete --account <accountName> --id <videoId> [--approvedBy <who>] [--live] [--now] [--json]
Deletes one of the account's own videos for good, through the account's own browser (the youtubeDelete flow), recorded from a real delete (inspect 20261203T205029): the video's Studio edit page, Options, Delete, then in "Permanently delete this video?" Tab to the "I understand" checkbox and Space to tick it, then Delete forever. There is no undo.
On --live it first checks the session on the direct-API engine (loggedIn), then opens the account's browser for the flow. A dry run unless --live, which needs --approvedBy (rule 8). YouTube's answer decides: video/delete must answer success true, and anything else stops the run with nothing retried (rules 73, 94). --id is the 11-character video id (watch?v=<id>, or the id in its Studio link). --now skips the 10-minute launch gap (rule 35).
```

#### log youtube cookies

Add or refresh a YouTube account: every cookie from a studio.youtube.com request copied as cURL, checked against YouTube Studio Terminal only: reads a studio.youtube.com request copied as cURL off the clipboard after a Clack prompt and checks it with YouTube Studio before saving. Run `log youtube cookies save --account <accountName>` in a terminal.

```text
log youtube cookies save --account <accountName> [--name <label>]
Saves a YouTube account's session to the account store: every cookie of one studio.youtube.com request copied as cURL from Chrome's DevTools, read off the clipboard after a Clack prompt, never passed as a flag or printed. The clipboard is cleared after it is read.
They are checked first: the direct-API engine reads studio.youtube.com/ and creator/get_creator_channels with them (signed with SAPISIDHASH), and only cookies YouTube accepts are saved, with the channel they open. An account the store doesn't have yet gets a new YOUTUBE socialAccounts row (rule 13); one it has gets its cookies replaced. log sessions signIn --platform youtube --route cookies runs the same prompt.
```

#### log fiverr session

Check that Fiverr still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row MCP tools: `fiverrSessionCheck`, one per form, with named fields.

```text
log fiverr session check --account <accountName> [--json]
Checks that Fiverr still accepts the account's saved session, on the direct-API engine (no client vendored yet, no browser). Sends nothing.
Fiverr's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log telegram session

Check that Telegram still accepts an account's saved session, or sign it in, on the direct-API engine; the answer goes to the account's row MCP tools: `telegramSessionCheck`, `telegramSessionSignIn`, `telegramSessionSignInLive`, `telegramSessionImport`, `telegramSessionInfo`, one per form, with named fields.

```text
log telegram session check --account <accountName> [--json]
log telegram session signIn --account <accountName> [--phone +<country><number>] [--code <code>] [--password <password>] [--apply --approvedBy <who>] [--json]
log telegram session import --account <accountName> [--from <session.json>] [--json]
log telegram session info --account <accountName> [--json]
Checks that Telegram still accepts the account's saved session, on the direct-API engine (telegramClient, no browser), or signs it in: --phone sends the code, --code signs in with it, --password finishes 2FA. Sign-in acts on Telegram, so it needs --apply and --approvedBy (rule 8).
import takes an MTProto session saved by another client of the same account (the JSON holds authKey as hex, dcId, and optionally salt and timeOffset), stores it in the engine's session and checks it by connecting; info says what the engine holds without connecting.
Telegram's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log telegram chats

List a Telegram account's chats newest first with their ids, on the direct-API engine, sending nothing MCP tools: `telegramChats`, one per form, with named fields.

```text
log telegram chats --account <accountName> [--limit <n>] [--archived] [--json]
Lists the account's chats newest first, on the direct-API engine (telegramClient speaking Telegram Web A's schema, messages.getDialogs, no browser): each chat's id, kind (user, bot, group, supergroup, channel), title, unread count and newest message. --archived lists the Archive folder. Sends nothing.
```

#### log telegram read

Read a Telegram chat's latest messages, on the direct-API engine, sending nothing MCP tools: `telegramRead`, one per form, with named fields.

```text
log telegram read --account <accountName> --chat <id|@username|title> [--limit <n>] [--offsetId <messageId>] [--json]
Reads a chat's latest messages, oldest first: who sent each, when and its text. When the account's watcher is live and caught up and this chat was read once before, it answers from log.db (rule 160); otherwise it reads Telegram on the direct-API engine (messages.getHistory, no browser) and stores what it read. --offsetId pages back from that message, always from Telegram. A title is matched against the account's chats, and more than one match refuses with the candidates (rule 79). Sends nothing and marks nothing read.
```

#### log telegram group

Read, leave or join a Telegram group or channel, on the direct-API engine; leave and join are a dry run unless --live MCP tools: `telegramGroupInfo`, `telegramGroupLeave`, `telegramGroupLeaveLive`, `telegramGroupJoin`, `telegramGroupJoinLive`, one per form, with named fields.

```text
log telegram group info --account <accountName> --chat <id|@username|title> [--json]
log telegram group leave --account <accountName> --chat <id|@username|title> [--approvedBy <who>] [--live] [--json]
log telegram group join --account <accountName> --chat <@username|t.me link|invite link> [--approvedBy <who>] [--live] [--json]
A group, supergroup or channel on the direct-API engine (telegramClient speaking Telegram Web A's schema, no browser). info reads its title, description and member count (channels.getFullChannel or messages.getFullChat). leave walks out: channels.leaveChannel for a supergroup or channel, messages.deleteChatUser for the account itself in a basic group, then reads the chat back (channels.getChannels or messages.getChats) so Telegram's own answer confirms the account left. join enters a public group or channel by @username (channels.joinChannel) or a private one by its invite link (messages.importChatInvite).
leave and join are a dry run unless --live, which needs --approvedBy (rule 8): the dry run finds the chat and says what would be sent. A title must match one chat, or it refuses with the candidates (rule 79). Each live run keeps its request, Telegram's answer and the read-back in the account's private state folder. Any refusal stops it and nothing is retried (rule 94).
```

#### log telegram api

Every Telegram Web A method mapped to log, and one sent through the account's session and governor MCP tools: `telegramApiMethods`, `telegramApiCall`, `telegramApiCallLive`, one per form, with named fields.

```text
log telegram api methods [--search <text>] [--json]
log telegram api call --account <accountName> --method <name> [--params <json>] [--approvedBy <who>] [--live] [--json]
Every method in Telegram Web A's schema (vendor/telegramWebA/api.tl, layer 234) is mapped to log: methods lists each with its id and what calls it, the log command built on it, api call for a read, or api call --live for one that acts. It reads the vendored schema and contacts nothing.
call sends one method through the account's own session and governor on the direct-API engine. A read (get…, search…, check…, resolve…) runs straight away; a method that acts is a dry run unless --live, which needs --approvedBy (rule 8) and counts as a write. Methods that touch the account itself (sign out, delete the account, change the password or phone) or delete for good are refused. --params is the method's fields as JSON; a peer is written {"$peer": "channel:123"}, a channel {"$channel": "channel:123"} and a user {"$user": "user:123"} ("self" for the account), with ids from log telegram chats. random_id is filled in when it is left out (one per message for a list of ids). What comes back has phone numbers and access hashes taken out.
```

#### log telegram watch

Take a Telegram account's messages in as Telegram pushes them, on its one connection, catching up after a drop; sending nothing MCP tools: `telegramWatch`, one per form, with named fields.

```text
log telegram watch --account <accountName> [--seconds <s>] [--inbox] [--json]
Keeps the account's MTProto connection open on the direct-API engine (telegramClient speaking Telegram Web A's schema, no browser) and takes in each message as Telegram pushes it, nothing polled. The owner's own messages are always kept, so an @log he writes in any chat reaches a session like on every other platform. Other people's messages are taken in only in the chats the owner has written in during the last 14 days: there a DM, or a group message that mentions or replies to the account, goes to the inbox, and the rest is kept in log.db without waking anyone; every other chat is left alone. It is the account's one owner (rule 105): a second watch attaches to it instead of opening another connection.
After a drop or a restart it catches up from its saved position with Telegram's own updates.getDifference, and reads each channel with a saved message after it (rule 123). --seconds stops after that long (at least 5); otherwise it runs until stopped. Sends nothing.
```

#### log telegram send

Send a message to a Telegram DM, group or channel through the claim, governor and voice gate; a dry run unless --live MCP tools: `telegramSend`, `telegramSendLive`, one per form, with named fields.

```text
log telegram send --account <a> --chat <id|@name|title> --text "<message>" [--asOne] [--overGate] [--followUp] [--approvedBy <who>] [--live] [--json]
Sends a message to a Telegram DM, group or channel on the direct-API engine (messages.sendMessage, no browser). The chat is found first (its id from log telegram chats, an @username, or a title that matches one chat; rule 79).
A draft written on several lines goes out one message per line (rule 90); a one-line draft is split the way the owner writes in that chat, and --asOne always sends one. Without --live it is a dry run and Telegram is not contacted for the send. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). Before sending it waits for the account's watcher to catch up, passes the voice gate (rule 137) and claims the chat (rule 133); if they write while it is going out, the rest is held (rule 109). Telegram's answer decides: a message id is sent, anything else stops the run with nothing retried (rule 94). The governor counts each message as a write. The copy is read for what AI chat interfaces leave in text first (rule 111). --overGate, only when the owner said to send this exact message over the gate, skips the voice gate's read; the AI artifact check still runs (rule 152).
```

#### log gmail session

Check that Gmail still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row MCP tools: `gmailSessionCheck`, one per form, with named fields.

```text
log gmail session check --account <accountName> [--json]
Checks that Gmail still accepts the account's saved session, on the direct-API engine (vendor/workingGmail, no browser). Sends nothing.
Gmail's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.
```

#### log gmail list

List or search a Gmail account's emails, on the direct-API engine, marking nothing read MCP tools: `gmailList`, one per form, with named fields.

```text
log gmail list --account <accountName> [--query "<search>"] [--limit <n>] [--page <n>] [--json]
Lists the account's emails, newest first, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/bv, no browser). --query takes what Gmail's search box takes: in:inbox (the default), in:spam, in:sent, is:unread, from:sam, or plain words. Nothing is marked read.
```

#### log gmail read

Read one Gmail conversation, on the direct-API engine, leaving it unread MCP tools: `gmailRead`, one per form, with named fields.

```text
log gmail read --account <accountName> --thread <threadId> [--quotes] [--saveTo <folder>] [--json]
Reads one conversation, oldest email first, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/fd, no browser). It stays unread in Gmail. Quoted earlier emails are left out unless --quotes; --saveTo also downloads the attachments there.
```

#### log gmail send

Send one new email from a Gmail account, or save it as a draft, on the direct-API engine; a dry run unless --live MCP tools: `gmailSend`, `gmailSendLive`, one per form, with named fields.

```text
log gmail send --account <accountName> --to <address[,address]> --subject "<subject>" --text "<email>" [--cc <a,b>] [--bcc <a,b>] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]
Sends one new email as the account, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/s, no browser): the email is saved as a draft, then that same draft is sent, as Gmail's compose does. --draft stops after saving it.
A dry run unless --live, which needs --approvedBy (rule 8). Gmail's answer decides: code 0 is sent, anything else stops with nothing retried (rule 94), and the draft stays in Drafts. The voice gate reads it first unless the owner said to send it anyway (--overGate). No signature is added.
```

#### log gmail reply

Answer a Gmail conversation, or save the answer as a draft, on the direct-API engine; a dry run unless --live MCP tools: `gmailReply`, `gmailReplyLive`, one per form, with named fields.

```text
log gmail reply --account <accountName> --thread <threadId> --text "<email>" [--all] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]
Answers the newest email of a conversation as the account, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/s, no browser), with Gmail's quote under it. It goes to the sender, or their reply-to address; --all adds everyone else. --draft only saves it.
A dry run unless --live, which needs --approvedBy (rule 8). Gmail's answer decides: code 0 is sent, anything else stops with nothing retried (rule 94), and the draft stays in Drafts. The voice gate reads it first unless the owner said to send it anyway (--overGate). No signature is added.
```

#### log gmail change

Mark a Gmail conversation read or unread, archive, trash, star it or take it out of Spam; a dry run unless --live MCP tools: `gmailChange`, `gmailChangeLive`, one per form, with named fields.

```text
log gmail change --account <accountName> --thread <threadId> --to <read|unread|archive|inbox|trash|star|unstar|notSpam> [--approvedBy <who>] [--live] [--json]
Changes one conversation in Gmail on the direct-API engine (vendor/workingGmail, no browser): marks it read or unread, archives it, puts it back in the inbox, moves it to Trash (Gmail keeps it 30 days), stars or unstars it, or takes it out of Spam. A dry run unless --live, which needs --approvedBy (rule 8).
```

#### log gmail watch

Take in a Gmail account's new messages as they arrive, catching up after a drop, sending nothing MCP tools: `gmailWatch`, one per form, with named fields.

```text
log gmail watch --account <accountName> [--seconds <s>] [--inbox] [--json]
Takes in a Gmail account's new messages as they arrive, on the direct-API engine: it asks Gmail for what is new every 5 minutes, through the account's governor, marking nothing read. Email from a person goes to the inbox; promotions, social, forums, updates and automated senders are kept in log.db without waking anyone. It is the account's one owner (rule 105): a second watch attaches to it. After a drop or a restart it catches up from its saved position (rule 123). --seconds stops after that long (at least 5); otherwise it runs until stopped. Sends nothing.
```

<!-- surface:end -->
