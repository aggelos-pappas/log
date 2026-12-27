export type ErrorLayer =
  | 'account'
  | 'photo'
  | 'form'
  | 'captcha'
  | 'runtime'
  | 'auth'
  | 'listing'
  | 'store'
  | 'proxyVendor'
  | 'profile'
  | 'browser'
  | 'adsPower'
  | 'group'
  | 'warmup'
  | 'twitter'
  | 'tool'

export type PublishEnd = 'failed' | 'blocked' | 'needsPerson' | 'unconfirmedId'

export type MonitorEnd =
  | 'blocked'
  | 'resting'
  | 'failed'

export type CaptchaEnd =
  | 'retry'
  | 'skipSolver'

export interface ErrorEntry {
  layer: ErrorLayer
  meaning: string
  retryable: boolean
  raisedIn: readonly string[]
  publish?: PublishEnd
  monitor?: MonitorEnd
  captcha?: CaptchaEnd
  action: string
}

const reconnect = 'Run `log facebook connect --account <id>` and log in by hand.'
const tellOwner = "Tell the owner. Don't retry the account until it's looked at."

export const ERROR_CATALOG = {
  neverConnected: {
    layer: 'account',
    meaning: 'No saved Facebook session for this account.',
    retryable: false,
    raisedIn: ['worker', 'publish.openingForm'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  disconnected: {
    layer: 'account',
    meaning: 'The account was disconnected on purpose.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  stale: {
    layer: 'account',
    meaning: 'The account has not been checked for too long to trust its state.',
    retryable: true,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log facebook scan --account <id>`.'
  },
  sessionExpired: {
    layer: 'account',
    meaning: 'Facebook sent the session to the login page.',
    retryable: false,
    raisedIn: ['worker', 'publish.openingForm', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  sessionInvalidatedChanged: {
    layer: 'account',
    meaning: 'The session was invalidated, usually by a password change.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  checkpointed: {
    layer: 'account',
    meaning: 'Facebook put the account on a checkpoint (verify identity, SMS code, ID).',
    retryable: false,
    raisedIn: ['worker', 'publish.openingForm', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Log in by hand and clear the checkpoint, then `log facebook connect`. No solver can do it.'
  },
  accountNotTwitter: {
    layer: 'account',
    meaning: 'A log twitter command was given an account whose platform in the account store is not TWITTER.',
    retryable: false,
    raisedIn: ['twitter/account/session'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Name a TWITTER socialAccount (its accountName is the handle).'
  },
  noTwitterSession: {
    layer: 'account',
    meaning: "The X account's saved cookies in the account store have no auth_token + ct0, so there is no session to call X with.",
    retryable: false,
    raisedIn: ['twitter/account/session'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Save the account's cookies from a normal manual login: `log twitter cookies save --account <handle>` in a terminal."
  },
  twitterCookiesRefused: {
    layer: 'account',
    meaning: "X didn't accept the cookies typed into log twitter cookies save, so nothing was saved to the account store.",
    retryable: false,
    raisedIn: ['cli/twitter'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Copy auth_token and ct0 again from a browser where the account is signed in to x.com, and run it again.'
  },
  linkedinCookiesRefused: {
    layer: 'account',
    meaning: "LinkedIn didn't accept the cookies typed into log linkedin cookies save, so nothing was saved to the account store.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Sign in to linkedin.com again in Chrome, copy a www.linkedin.com request as cURL from DevTools, Network, and run it again.'
  },
  linkedinRequestUnusable: {
    layer: 'account',
    meaning: "The request log linkedin cookies save read from the clipboard can't carry the account to LinkedIn as its browser (not a linkedin.com request copied as cURL, or without li_at, JSESSIONID, bcookie, bscookie or the user agent), so LinkedIn was never called and nothing was saved.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'In Chrome signed in to linkedin.com: DevTools, Network, right-click a www.linkedin.com request (not a static file), Copy, Copy as cURL, then run it again.'
  },
  profileNotSuggested: {
    layer: 'account',
    meaning: "log linkedin connect only sends what a suggested person's own Connect button on My Network sends, and the profile asked for isn't among the people LinkedIn suggests to the account right now, so nothing was sent.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Pick someone from log linkedin suggestions --account <a>. Connecting from a profile page needs a Chrome recording of that first.'
  },
  likeUnconfirmed: {
    layer: 'account',
    meaning: "LinkedIn answered log linkedin like without committing the post's reaction state, so the like isn't known to have landed.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Open the post in Chrome to see whether it is liked. Nothing is retried; wait for the person who approved it before trying again (rule 94)."
  },
  conversationNotFound: {
    layer: 'account',
    meaning: "log linkedin messages --with names nobody in the account's 20 newest LinkedIn conversations, so nothing was read.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Run log linkedin inbox --account <a> and pass the person's name or profile id as it shows there, or the conversation's urn with --conversation."
  },
  conversationAmbiguous: {
    layer: 'account',
    meaning: "log linkedin messages --with matches more than one of the account's newest LinkedIn conversations, so nothing was read.",
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Pass the conversation's urn with --conversation, from log linkedin inbox --account <a> --json."
  },
  linkedinCookiesWrongAccount: {
    layer: 'account',
    meaning: 'The cookies typed into log linkedin cookies save are signed in to a different LinkedIn profile than --account names, so nothing was saved.',
    retryable: false,
    raisedIn: ['cli/linkedin'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Copy the cookies from a browser signed in to that profile, or give --account the public id the cookies belong to.'
  },
  slackCookiesRefused: {
    layer: 'account',
    meaning: "Slack didn't accept the d cookie typed into log slack cookies save, so nothing was saved.",
    retryable: false,
    raisedIn: ['cli/slack'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Copy the d cookie again from a browser where the account is signed in to app.slack.com, and run it again.'
  },
  workspaceNeeded: {
    layer: 'account',
    meaning: 'The Slack session is signed in to more than one workspace and the command was not told which one.',
    retryable: true,
    raisedIn: ['cli/slack'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Give --workspace with one of the domains it lists (log slack workspaces shows them all).'
  },
  slackRefused: {
    layer: 'account',
    meaning: 'Slack answered a send with ok false (its error is in the detail). The run stopped and nothing was retried.',
    retryable: false,
    raisedIn: ['cli/slack'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  twitterCookiesWrongAccount: {
    layer: 'account',
    meaning: 'The cookies typed into log twitter cookies save are signed in to a different X account than --account names, so nothing was saved.',
    retryable: false,
    raisedIn: ['cli/twitter'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Copy the cookies from a browser signed in to that handle, or give --account the handle the cookies belong to.'
  },
  copyStyleUnknown: {
    layer: 'twitter',
    meaning: 'The copy style named for an X account is not one of COPY_STYLES (src/twitter/copy/style).',
    retryable: false,
    raisedIn: ['cli/twitter', 'twitter/copy/style'],
    action: 'Pick a style COPY_STYLES has, or add the new style there with its test and its skill (skills/xPosting).'
  },
  targetMissing: {
    layer: 'twitter',
    meaning: "A log twitter send or queue item names no target: a reply, quote or like needs the post's url, a dm the recipient's user id.",
    retryable: false,
    raisedIn: ['twitter/post/send'],
    action: 'Give --tweet <post url> (reply, quote, like) or --userId <id> (dm), taken from treg research.'
  },
  tweetUrlInvalid: {
    layer: 'twitter',
    meaning: "The post given to a log twitter send isn't an x.com post url (https://x.com/<handle>/status/<id>).",
    retryable: false,
    raisedIn: ['twitter/post/send'],
    action: "Give the post's own url, as treg research returned it."
  },
  userIdInvalid: {
    layer: 'twitter',
    meaning: "The dm recipient isn't an X user id (digits only); a handle is not an id.",
    retryable: false,
    raisedIn: ['twitter/post/send'],
    action: "Give the recipient's numeric user id from treg research."
  },
  xChatCheckFailed: {
    layer: 'twitter',
    meaning: "A dm queue check couldn't read the account's X Chat inbox, so it can't tell who is already in a conversation.",
    retryable: true,
    raisedIn: ['cli/twitter/queue'],
    action: 'Check the X session (log twitter session check), then run the check again; --skipXChatCheck bypasses it only when the owner asked.'
  },
  limitInvalid: {
    layer: 'tool',
    meaning: "The --limit given isn't a whole number inside the command's range (the refusal says the range).",
    retryable: false,
    raisedIn: ['cli/twitter/dms', 'cli/twitter/followers', 'cli/twitter/notifications'],
    action: 'Give --limit as a whole number inside the range the refusal names, or leave it out for the default.'
  },
  schemaMissing: {
    layer: 'tool',
    meaning: "A platform has no src/<platform>/schema.yaml, so log can't say what it can do or read there.",
    retryable: false,
    raisedIn: ['platformKit/schema', 'cli/platform'],
    action: 'Run bun scripts/schema/fromTreg.ts --treg <a treg checkout> to write it, then try again.'
  },
  schemaInvalid: {
    layer: 'tool',
    meaning: "A platform's schema.yaml has a key, type or name the loader doesn't accept (the refusal lists each one).",
    retryable: false,
    raisedIn: ['platformKit/schema', 'cli/platform'],
    action: 'Fix what the refusal lists: actions by hand, the treg part by running bun scripts/schema/fromTreg.ts again.'
  },
  schemaThingUnknown: {
    layer: 'tool',
    meaning: "The --thing given isn't one the platform's schema.yaml has (the refusal lists the ones it has).",
    retryable: false,
    raisedIn: ['cli/platform'],
    action: 'Give one of the things the refusal lists, or leave --thing out to see the whole platform.'
  },
  updateBusy: {
    layer: 'tool',
    meaning: 'log update was asked to apply while a send or a job was still running, and it did not settle in time.',
    retryable: true,
    raisedIn: ['cli/update'],
    action: 'Let the named send or job finish (jobStatus, or the queue run), then run log update --apply again.'
  },
  embedderUnavailable: {
    layer: 'tool',
    meaning: 'The local embedding model behind the inbox labeller could not run: its worker stopped or failed to load (often while its files download or after a cut-off download), so no chat was relabelled and nothing was trained.',
    retryable: true,
    raisedIn: ['cli/inbox'],
    action: 'Run log models --fetch to download the pinned model, then run the label tool again; the labels already stored are untouched.'
  },
  factScreenUnavailable: {
    layer: 'tool',
    meaning: 'The local fact screen (GLiNER2 in LOG_PYTHON) could not start or answer, so no message was marked and no fact was written.',
    retryable: true,
    raisedIn: ['people/facts'],
    action: 'Run log models --fetch for the facts model and log update so gliner2 is installed in LOG_PYTHON, then run log people facts extract again.'
  },
  describerUnavailable: {
    layer: 'tool',
    meaning: 'The profile describer could not run: the classifier (GLiNER2 in LOG_PYTHON) or llama-server with the describe model did not start or answer. Answers saved before it stopped are kept.',
    retryable: true,
    raisedIn: ['cli/people'],
    action: 'Run log models --fetch for the facts, describe and llamaCpp models, then run log people describe again; it carries on where it stopped. --noLlm runs the classifier alone.'
  },
  describerConfigInvalid: {
    layer: 'tool',
    meaning: 'describer.yaml in the log home is not a valid describer config (labels, extract, sureAbove, threads, llm, groups), so nothing was described.',
    retryable: false,
    raisedIn: ['cli/people'],
    action: 'Fix the line the refusal names in describer.yaml, or delete the file so log writes the starting labels again.'
  },
  factDeciderUnavailable: {
    layer: 'tool',
    meaning: 'The fact decider (tier 2, the model named by LOG_FACTS_DECIDER) has no key or is not wired, so the marked messages stay queued and no fact was written.',
    retryable: true,
    raisedIn: ['cli/people'],
    action: 'Save SUBQ_API_KEY with log credentials, or point LOG_FACTS_DECIDER at a SubQ model, then run log people facts extract again; the queued marks are decided then.'
  },
  factsNoGraph: {
    layer: 'tool',
    meaning: 'There is no Relate graph for this log.db yet, so facts cannot be recalled by meaning.',
    retryable: true,
    raisedIn: ['cli/people'],
    action: 'Build it with log relate build, then ask again; log people facts <who> reads the facts from log.db without the graph.'
  },
  modelFetchFailed: {
    layer: 'tool',
    meaning: 'log models --fetch could not download a local model at its pinned revision, or the download did not match the pinned hash; nothing half-written was kept.',
    retryable: true,
    raisedIn: ['cli/models'],
    action: 'Check the network and free disk space (log runs space), then run log models --fetch again; HF_ENDPOINT points it at a mirror.'
  },
  updateFailed: {
    layer: 'tool',
    meaning: 'log update could not install or verify the new version; it rolled back to the version that ran and restarted what was running, or says the rollback failed too.',
    retryable: false,
    raisedIn: ['cli/update'],
    action: 'Read the step that failed in the refusal and ~/.logCli/resume.json; fix it (network, disk, a dirty clone) and run log update --apply again.'
  },
  visibilityInvalid: {
    layer: 'tool',
    meaning: "A post command was given a --visibility it doesn't know: log tiktok post takes everyone, friends or onlyMe, log youtube post private, unlisted or public.",
    retryable: false,
    raisedIn: ['cli/tiktok', 'cli/youtube', 'python/youtubeApi'],
    action: 'Give one of the visibilities its usage lists, or leave it out for the default.'
  },
  youtubeFieldNotRecorded: {
    layer: 'tool',
    meaning: "log youtube post was asked to set something no recording of YouTube Studio holds yet (--tags, or --madeForKids other than no), so log doesn't guess the call.",
    retryable: false,
    raisedIn: ['cli/youtube'],
    action: 'Leave the flag out, or record that Studio step with log inspect first so the call can be built from it (rule 29).'
  },
  youtubeMetadataInvalid: {
    layer: 'tool',
    meaning: 'The title, description or channel id given to log youtube post breaks a rule YouTube checks: an empty or over-100-character title, a description over 5000 characters, a < or >, or a channel id not in the UC form.',
    retryable: false,
    raisedIn: ['cli/youtube'],
    action: 'Fix the field the detail names and run it again.'
  },
  youtubeRequestUnusable: {
    layer: 'tool',
    meaning: "log youtube cookies save found no studio.youtube.com request copied as cURL on the clipboard, or one missing YouTube's sign-in cookies (SAPISID, the __Secure-1P and 3P APISID, SID, HSID, SSID, APISID, LOGIN_INFO).",
    retryable: true,
    raisedIn: ['cli/youtube'],
    action: 'In Chrome signed in to studio.youtube.com, copy a studio.youtube.com request as cURL from DevTools (Network) and run it again.'
  },
  youtubeCookiesRefused: {
    layer: 'account',
    meaning: "YouTube Studio didn't accept the copied cookies: its page had no signed-in channel, or creator/get_creator_channels refused them. Nothing was saved.",
    retryable: true,
    raisedIn: ['cli/youtube'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Sign in to studio.youtube.com in Chrome, copy a fresh request as cURL and save again, or sign in with log sessions signIn --platform youtube.'
  },
  captionTooLong: {
    layer: 'tool',
    meaning: 'The caption given to a post command is over the 2200 characters the platform takes.',
    retryable: false,
    raisedIn: ['cli/tiktok', 'cli/instagram', 'python/instagramApi'],
    action: 'Shorten the caption to 2200 characters or fewer.'
  },
  videoMissing: {
    layer: 'tool',
    meaning: 'The video named by --video is not a file on this machine.',
    retryable: false,
    raisedIn: ['cli/tiktok', 'tiktokApi/engine', 'cli/instagram', 'python/instagramApi', 'cli/youtube'],
    action: 'Give the path of an existing MP4 or MOV.'
  },
  videoTypeUnsupported: {
    layer: 'tool',
    meaning: "The video given to a post command isn't an MP4 or MOV.",
    retryable: false,
    raisedIn: ['cli/tiktok', 'cli/instagram', 'python/instagramApi', 'cli/youtube'],
    action: 'Export the video as MP4 (H.264) and post that.'
  },
  hashtagsTooMany: {
    layer: 'tool',
    meaning: 'The caption given to a post command has more than the 30 hashtags the platform takes.',
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Keep 30 hashtags or fewer in the caption.'
  },
  tagsTooMany: {
    layer: 'tool',
    meaning: 'A post command was given more than the 20 people the platform lets one post tag, or a caption with more than 20 @mentions.',
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Tag 20 people or fewer with --tag, and keep 20 @mentions or fewer in the caption.'
  },
  tagInvalid: {
    layer: 'tool',
    meaning: "A --tag given to a post command isn't a handle (letters, numbers, dots and underscores, at most 30).",
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Give each person by their handle, with or without the @.'
  },
  coverMissing: {
    layer: 'tool',
    meaning: 'The cover named by --cover is not a file on this machine.',
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Give the path of an existing JPEG, or leave --cover out for a frame one second in.'
  },
  coverTypeUnsupported: {
    layer: 'tool',
    meaning: "The cover given to a post command isn't a JPEG.",
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Export the cover as a .jpg and give that.'
  },
  coverNotMade: {
    layer: 'runtime',
    meaning: 'log instagram post was given no --cover and could not cut a frame from the video with ffmpeg (imageio-ffmpeg). Nothing was posted.',
    retryable: false,
    raisedIn: ['python/instagramApi'],
    action: 'Give a JPEG with --cover, or install imageio-ffmpeg for the Python log runs.'
  },
  aiLabelUnsupported: {
    layer: 'tool',
    meaning: "A post command was asked for the platform's AI label, which its vendored client cannot set: the client sends no per-post AI-info field and log has no recording of the one the platform's app sends. Nothing was posted.",
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: "Post without --aiLabel only if the owner agrees to no label; wiring the label needs a recording of the app's configure call first (rule 29)."
  },
  reelRefused: {
    layer: 'runtime',
    meaning: "Instagram refused the Reel at upload or configure (instagrapi's clip_upload raised, or its answer named no media). Nothing was retried.",
    retryable: false,
    raisedIn: ['python/instagramApi'],
    action: "Read Instagram's answer in the detail. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  profileInvalid: {
    layer: 'tool',
    meaning: 'A profile edit was given nothing to change, or a value the platform would refuse: a name or bio over its length, a username with characters the platform does not take, a link that is not an http(s) URL, or a picture that is not a JPEG.',
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: 'Fix the value the detail names and run it again.'
  },
  profileRefused: {
    layer: 'runtime',
    meaning: "Instagram refused the profile read or edit (instagrapi's account_info, account_edit, account_set_biography or account_change_picture raised). Nothing was retried.",
    retryable: false,
    raisedIn: ['python/instagramApi'],
    action: "Read Instagram's answer in the detail: a username already taken or changed too recently is said there. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  profileNotChanged: {
    layer: 'runtime',
    meaning: "Instagram took the profile edit, but its own answer, read again right after, still shows the old value of the fields the detail names (rule 73).",
    retryable: false,
    raisedIn: ['python/instagramApi'],
    action: 'Read the before and after the run printed. Check the profile with log instagram profile show before trying again; nothing was retried.'
  },
  commentInvalid: {
    layer: 'tool',
    meaning: "A comment was given a post that isn't the platform's post link or code, no text or text over the platform's length, or (to delete) a comment id that isn't a number.",
    retryable: false,
    raisedIn: ['cli/instagram', 'python/instagramApi'],
    action: "Take the post's link from the platform and the comment id from the comment run's answer."
  },
  commentRefused: {
    layer: 'runtime',
    meaning: "Instagram refused the comment or its delete (instagrapi's media_comment or comment_bulk_delete raised, or its answer named no comment). Nothing was retried.",
    retryable: false,
    raisedIn: ['python/instagramApi'],
    action: "Read Instagram's answer in the detail. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  videoTooLarge: {
    layer: 'tool',
    meaning: "The video is over the 4 GB TikTok's web upload takes.",
    retryable: false,
    raisedIn: ['cli/tiktok', 'cli/youtube'],
    action: 'Compress or shorten the video below 4 GB.'
  },
  itemIdInvalid: {
    layer: 'tool',
    meaning: "The --id given to log tiktok delete or log youtube delete isn't that platform's id: a TikTok post id (the long number in a post's link) or a YouTube video id (the 11 characters after watch?v=).",
    retryable: false,
    raisedIn: ['cli/tiktok', 'cli/youtube', 'tiktokApi/engine'],
    action: 'Take the id from the post or video link, or from log tiktok stats.'
  },
  notificationQueryInvalid: {
    layer: 'twitter',
    meaning: "A flag given to log twitter notifications isn't one it reads: --type is likes, reposts, replies, quotes, follows or all; --since a date; --post a post id or url; --pages a whole number from 1 to 200.",
    retryable: false,
    raisedIn: ['cli/twitter/notifications'],
    action: 'Give the flag in one of those forms, or leave it out.'
  },
  spendOverCap: {
    layer: 'twitter',
    meaning: 'log voice train --fresh would cost more than its spend cap: the estimate is printed before any model is asked.',
    retryable: false,
    raisedIn: ['cli/voice'],
    action: 'Ask for fewer moments with --fresh, or raise --spend.'
  },
  sklearnMissing: {
    layer: 'twitter',
    meaning: 'scikit-learn is not installed in LOG_PYTHON and uv could not run the trainer, so log voice train cannot fit the classifier head.',
    retryable: false,
    raisedIn: ['cli/voice'],
    action: 'Install it into LOG_PYTHON (uv pip install --python <LOG_PYTHON> "scikit-learn>=1.5,<2") and run log voice train again.'
  },
  llmNotConfigured: {
    layer: 'twitter',
    meaning: 'Fresh drafts need an OpenAI-compatible endpoint: OPENAI_API_KEY, OPENAI_BASE_URL and OPENAI_ANALYSIS_MODEL in .env.local.',
    retryable: false,
    raisedIn: ['cli/voice'],
    action: 'Set the three keys, or train without --fresh.'
  },
  voiceGuideMissing: {
    layer: 'twitter',
    meaning: "The owner's writing guide (GUIDES/OWNER_WRITING_STYLE.md) isn't where log voice looks, so a draft can't be gated against it.",
    retryable: false,
    raisedIn: ['cli/twitter/voice', 'cli/voice'],
    action: 'Put the guide back in the Buzz workspace GUIDES folder, or point LOG_VOICE_GUIDE at it.'
  },
  chatNotFound: {
    layer: 'runtime',
    meaning: "None of the saved chats (X, Discord or any other platform) matches the chat as it was said.",
    retryable: false,
    raisedIn: ['cli/discord', 'cli/twitter/voice'],
    action: 'Say it another way (a word of its name, or who it is with), or list them with log discord chats and give its id.'
  },
  chatClosed: {
    layer: 'runtime',
    meaning: 'Discord says this account can no longer read this one chat (50001 Missing Access or 10003 Unknown Channel): it left, was removed, or the chat is gone. Every other chat still reads.',
    retryable: false,
    raisedIn: ['python/discordApi/engine'],
    action: 'Skip this chat and go on with the others; the account itself is fine.'
  },
  chatAmbiguous: {
    layer: 'runtime',
    meaning: "More than one of the Discord account's DMs or groups matches the chat as it was said, equally well.",
    retryable: false,
    raisedIn: ['cli/discord'],
    action: 'Pick one of the chats listed and give its id, or say more of its name.'
  },
  messageInvalid: {
    layer: 'runtime',
    meaning: "The --message given to log discord delete isn't a Discord message id, or a list of them separated by commas.",
    retryable: false,
    raisedIn: ['cli/discord'],
    action: 'Give the message ids from log discord read, separated by commas.'
  },
  dmClosed: {
    layer: 'runtime',
    meaning: "Discord won't deliver a DM to this person (its errors 50007 and 50278): they take DMs only from friends, or from people in a server they share with DMs on.",
    retryable: false,
    raisedIn: ['python/discordApi'],
    action: 'Send a friend request with log discord friend; the message waits until they accept.'
  },
  sendRefused: {
    layer: 'runtime',
    meaning: "Discord refused the message with an error; its own answer is in the detail. Nothing was retried.",
    retryable: false,
    raisedIn: ['python/discordApi'],
    action: "Read Discord's answer in the detail. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  userInvalid: {
    layer: 'runtime',
    meaning: "The --userId given to log discord send or log discord friend isn't a Discord user id, or a list of them separated by commas.",
    retryable: false,
    raisedIn: ['cli/discord', 'python/discordApi'],
    action: 'Give the user id from log discord read (its fromId), 15 to 22 digits.'
  },
  captchaRequired: {
    layer: 'runtime',
    meaning: 'Discord asked for a captcha before taking the friend request. Nothing was sent and nothing retried.',
    retryable: false,
    raisedIn: ['python/discordApi'],
    action: "The owner sends that friend request from Discord's app, where he can solve the captcha (rule 94)."
  },
  messageNotFound: {
    layer: 'runtime',
    meaning: 'Discord has no message with that id in that channel.',
    retryable: false,
    raisedIn: ['cli/discord'],
    action: 'Read the chat again with log discord read and take the id from there.'
  },
  notOwnMessage: {
    layer: 'runtime',
    meaning: "The message was sent by someone else; log discord delete only deletes the account's own messages.",
    retryable: false,
    raisedIn: ['cli/discord'],
    action: 'Pick only messages the account sent, marked (me) in log discord read.'
  },
  deleteFailed: {
    layer: 'runtime',
    meaning: "Discord didn't take the delete: it refused it or didn't answer.",
    retryable: false,
    raisedIn: ['cli/discord'],
    action: "Nothing is retried (rule 94). Tell the owner Discord's answer and wait for them."
  },
  secondsInvalid: {
    layer: 'tool',
    meaning: "The --seconds given to a watch isn't a number of seconds of at least 5.",
    retryable: false,
    raisedIn: ['cli/twitter/chat', 'cli/discord', 'cli/slack', 'cli/instagram'],
    action: 'Give --seconds as a number of seconds, at least 5, or leave it out to watch until stopped.'
  },
  conversationInvalid: {
    layer: 'twitter',
    meaning: "The --conversation given to log twitter dms isn't an X conversation id (digits, or two user ids joined by a dash).",
    retryable: false,
    raisedIn: ['cli/twitter/dms', 'cli/twitter/followers'],
    action: 'Copy the conversation id from the inbox list that log twitter dms prints.'
  },
  textMissing: {
    layer: 'twitter',
    meaning: 'A reply, quote, post or dm was given no text.',
    retryable: false,
    raisedIn: ['twitter/post/send'],
    action: 'Give the approved copy with --text.'
  },
  notApproved: {
    layer: 'twitter',
    meaning: 'A send on X was asked for with --live but without who approved it (rule 8: nothing is sent without a named approver).',
    retryable: false,
    raisedIn: ['twitter/post/send'],
    action: 'Add --approvedBy <who approved it>; only send what the owner approved.'
  },
  styleFailed: {
    layer: 'twitter',
    meaning: 'The copy breaks the house style: lowercase (a capital may open a line), no commas, semicolons, full stops, em or en dashes (urls are exempt).',
    retryable: false,
    raisedIn: ['twitter/post/send', 'twitter/queue/plan'],
    action: 'Rewrite the copy in house style, or pass --skipStyleCheck when the owner asked for it.'
  },
  providerOutOfCredit: {
    layer: 'runtime',
    meaning: 'A paid provider log calls (SubQ, Jina, Inworld, Fish Audio, AssemblyAI) answered that it is out of credit (402, or words like insufficient credit). The call failed for want of money, not a bug.',
    retryable: false,
    raisedIn: ['subq/decisions', 'voice/aiTells', 'extensions/inworld', 'extensions/fishAudio', 'media/voiceNotes'],
    action: 'Run log balance (MCP balance) to see every provider, then tell the owner which one needs topping up and where. Never top up from log (rule 41).'
  },
  jinaKeyMissing: {
    layer: 'twitter',
    meaning: 'The AI tells index and the voice gate embed and rerank with Jina, and JINA_API_KEY is not set.',
    retryable: false,
    raisedIn: ['voice/aiTells'],
    action: 'Put JINA_API_KEY=<key> in log-cli/.env.local, then run it again.'
  },
  aiArtifacts: {
    layer: 'twitter',
    meaning: 'The copy carries what AI chat interfaces leave in text and nobody types: zero-width or other hidden characters, unusual Unicode spaces, or pasted Claude HTML classes and data attributes (vendor/claudeArtifactDetector). The statistical watermark itself cannot be checked (no public detector).',
    retryable: false,
    raisedIn: ['twitter/post/send', 'twitter/queue/plan', 'cli/discord'],
    action: 'Retype the copy as plain text so only what the owner would type is in it, then send again.'
  },
  mediaInvalid: {
    layer: 'tool',
    meaning: "The media given can't be used: a file or media item that isn't there or is empty, a type the platform doesn't take, one over the platform's size, too many files, or media on something that takes none. The detail names which.",
    retryable: false,
    raisedIn: ['twitter/post/send', 'cli/media'],
    action: "Read the detail, then give media the platform takes (its limits are in the platform's guide), or a media item that exists (log media status)."
  },
  queueInvalid: {
    layer: 'twitter',
    meaning: "What the queue was asked can't be done: a target is wrong or missing something, or the item or queue named can't be used.",
    retryable: false,
    raisedIn: ['twitter/queue/plan'],
    action: 'Fix what the detail names, then send it again.'
  },
  queueNotApproved: {
    layer: 'twitter',
    meaning: "The queue isn't approved, or it changed after it was approved: its fingerprint (the account and every item's action, target and copy) no longer matches.",
    retryable: false,
    raisedIn: ['twitter/queue/plan', 'twitter/queue/run'],
    action: 'Review it with log twitter queue show, then log twitter queue approve --by <who>.'
  },
  queueNoPlan: {
    layer: 'twitter',
    meaning: 'The queue has no random plan to run.',
    retryable: false,
    raisedIn: ['twitter/queue/run'],
    action: 'Draw one with log twitter queue plan <queue> --window <5h>.'
  },
  queueBusy: {
    layer: 'twitter',
    meaning: "A run is already going on this account, which has one run at a time, or nudge was asked for with no run going.",
    retryable: false,
    raisedIn: ['twitter/queue/run'],
    action: 'Wait for the run to end; delete the lock only if no run is going.'
  },
  accountNotOnPlatform: {
    layer: 'account',
    meaning: "A log <platform> command was given an account whose platform in the account store isn't that platform.",
    retryable: false,
    raisedIn: ['platformKit/session'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Name a socialAccount of that platform (its accountName is the handle)."
  },
  noPlatformSession: {
    layer: 'account',
    meaning: "The account's saved cookies in the account store don't hold the session cookies its platform needs, so there is no session to call it with.",
    retryable: false,
    raisedIn: ['platformKit/session'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Save the account's cookies from a normal manual login into its socialAccounts row."
  },
  engineNotBuilt: {
    layer: 'runtime',
    meaning: "The platform's direct-API engine was made by log new platform and has no client wired in yet, so it can't call the platform.",
    retryable: false,
    raisedIn: ['platformKit/session'],
    action: "Vendor the platform's client under vendor/<library>, then fill in its actions in python/<platform>Api/engine.py."
  },
  governorBlocked: {
    layer: 'account',
    meaning: "The account's direct-API governor refused the call: a soft-block or checkpoint pause, the hourly or daily request cap, or the platform's daily write budget (X 240, Discord 60, LinkedIn 10, every other platform 40; docs/specs/writeBudgets.md), one RequestGovernor per account under its state folder (~/.logCli/fbk/<account>, ~/.logCli/twitter/<account>).",
    retryable: false,
    raisedIn: ['directApi/engine'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Stop for this account until the pause ends or the day rolls over; never retry into it.'
  },
  wrongPassword: {
    layer: 'account',
    meaning: "Facebook said the password is wrong, or found no account for the email, when `log facebook connect` signed in with the account's saved details.",
    retryable: false,
    raisedIn: ['connect.routing'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Fix the account's email or password in the account store, then `log facebook connect` again. Auto-login stops at once so Facebook doesn't see repeated wrong passwords."
  },
  videoSelfieRequired: {
    layer: 'account',
    meaning: "Facebook's checkpoint wants a video selfie (\"Confirm that you're a real person with a video selfie\"). No solver or auto-login can do it.",
    retryable: false,
    raisedIn: ['connect.routing'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "A person records the selfie in the Camoufox window (or on the account owner's phone), then `log facebook connect` again. Tell the owner."
  },
  signInNotFinished: {
    layer: 'account',
    meaning: '`log facebook connect` reached its deadline (`--wait`) without a logged-in page: the login, two-step or a captcha was not finished.',
    retryable: false,
    raisedIn: ['connect.signingIn'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log facebook connect` again and finish the step its last page names in the Camoufox window, or give it a longer `--wait`. A two-step page needs the totpSecret in the account store.'
  },
  unconfirmedUser: {
    layer: 'account',
    meaning: 'The account has not confirmed its email or phone.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Confirm the email or phone on Facebook by hand.'
  },
  cookieInvalid: {
    layer: 'account',
    meaning: 'The saved cookies are not accepted.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  identityVerificationRequired: {
    layer: 'account',
    meaning: 'Facebook holds the account\'s listings until a person confirms their identity: Selling says "Confirm your identity to publish this and any future listings", and MarketplaceYourListingDialogQuery answers a seller notice of type INTEGRITY_NEEDS_VERIFICATION_VH ("More Info Needed to Publish This Listing", "Please confirm your mobile number before selling on Marketplace").',
    retryable: false,
    raisedIn: ['marketplace/check', 'flow.marketplaceListingPublish'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  suspended: {
    layer: 'account',
    meaning: 'Marketplace is restricted or the account is disabled ("can\'t buy or sell").',
    retryable: false,
    raisedIn: ['worker', 'publish.openingForm', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  readOnlyLimited: {
    layer: 'account',
    meaning: 'The account can read but Facebook refuses its writes ("something went wrong").',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  automatedFlagged: {
    layer: 'account',
    meaning: 'Facebook flagged the account as automated.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  rateLimited: {
    layer: 'account',
    meaning: 'Facebook says the account hit a limit ("limit reached", "daily listing limit").',
    retryable: true,
    raisedIn: ['worker', 'publish.openingForm', 'publish.reviewing', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'resting',
    action: 'Wait 24h. The monitor rests by itself; publish again tomorrow.'
  },
  proxyRateLimited: {
    layer: 'account',
    meaning: 'The proxy, not Facebook, is rate limiting.',
    retryable: true,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Wait, or move the account to another proxy.'
  },
  challengeInterstitial: {
    layer: 'account',
    meaning: 'An interstitial challenge page stands in front of the content.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Open the account by hand and clear the page.'
  },
  ipOrAccountBlocked: {
    layer: 'account',
    meaning: 'The IP or the account is blocked.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  restrictedPolicy: {
    layer: 'account',
    meaning: 'A policy restriction applies to the account.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  permissionDenied: {
    layer: 'account',
    meaning: 'The account lacks permission for this action.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  joinGate: {
    layer: 'account',
    meaning: 'A group asks the account to join first.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Join the group by hand.'
  },
  removedFromGroup: {
    layer: 'account',
    meaning: 'The account was removed from a group.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  proxyUnreachable: {
    layer: 'account',
    meaning: "No exit IP through the account's proxy: it is down or refusing connections. No browser was opened.",
    retryable: true,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Check the proxy is up, then `log proxy check --account <id>`.'
  },
  proxyTooSlow: {
    layer: 'account',
    meaning: "The proxy's exit answers, but takes seconds for each Facebook file, so pages never get past Facebook's loading skeleton. Refused before any page opened.",
    retryable: true,
    raisedIn: ['proxyGate'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log proxy assign --account <id>`: it skips slow exits and saves a fresh session that answers quickly.'
  },
  proxyAuthFailed: {
    layer: 'account',
    meaning: 'The proxy answered 407: it refused the username or password. No browser was opened.',
    retryable: false,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Fix the username and password in the socialAccount proxy in the account store.'
  },
  proxyMalformed: {
    layer: 'account',
    meaning: "The account's proxy can't be read: it needs scheme://user:pass@host:port.",
    retryable: false,
    raisedIn: ['proxyGate', 'platformKit/socialAccount', 'publish.openingForm', 'worker', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Fix the socialAccount proxy in the account store.'
  },
  accountNotFacebook: {
    layer: 'account',
    meaning: 'The socialAccount is not platform FACEBOOK. log-cli only runs Facebook accounts.',
    retryable: false,
    raisedIn: ['platformKit/socialAccount'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Pick a FACEBOOK account, or fix its platform in the account store.'
  },
  accountPlatformMissing: {
    layer: 'account',
    meaning: "The account has no platform, or one log doesn't know. No platform is assumed for it.",
    retryable: false,
    raisedIn: ['cli/runner/platforms'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Set the account's platform (FACEBOOK, TWITTER, REDDIT, DISCORD, LINKEDIN, SLACK or INSTAGRAM) on its row."
  },
  accountPlatformMismatch: {
    layer: 'account',
    meaning: 'The account named is kept under another platform than the one given. Nothing was contacted.',
    retryable: false,
    raisedIn: ['platformKit/capability', 'platformKit/session'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Leave the platform out so the account decides it, or name the account kept on that platform. The detail says where it was found.'
  },
  platformAmbiguous: {
    layer: 'account',
    meaning: 'More than one platform keeps an account by that name, and no platform was given. Nothing was contacted.',
    retryable: false,
    raisedIn: ['platformKit/capability'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Call again with the platform: the detail lists the platforms that keep it.'
  },
  capabilityMissing: {
    layer: 'account',
    meaning: "The account's platform has no command for this capability, so log can't do it there. Nothing was contacted.",
    retryable: false,
    raisedIn: ['platformKit/capability'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'The detail lists the platforms that have it. Use an account on one of those, or the platform-specific tool if one does something close.'
  },
  inputUnsupported: {
    layer: 'form',
    meaning: "An input was given that the resolved platform's command doesn't take for this capability. Nothing was contacted.",
    retryable: false,
    raisedIn: ['platformKit/capability'],
    action: 'Call again without that input. The detail names the input and the platform.'
  },
  accountNotUsable: {
    layer: 'account',
    meaning: "The account's accountStatus doesn't allow this run (only ACTIVE and WARMING post; connect also takes NEEDS_LOGIN and CHECKPOINT). An empty status counts as not usable.",
    retryable: false,
    raisedIn: ['platformKit/socialAccount'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Set accountStatus in the account store (log facebook account status), or use another account.'
  },
  noHomeCountry: {
    layer: 'account',
    meaning: "The account has no homeCountry (ISO, e.g. IE), so its proxy and listings can't be checked. Nothing runs without it.",
    retryable: false,
    raisedIn: ['platformKit/socialAccount'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Set homeCountry (and homeCity) on the socialAccount in the account store.'
  },
  accountDisabled: {
    layer: 'account',
    meaning: 'Facebook says the account is disabled or locked.',
    retryable: false,
    raisedIn: ['worker', 'publish.openingForm', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'The account becomes BANNED and its campaign listings get replacement accounts. Keep the record.'
  },
  dailyCapReached: {
    layer: 'account',
    meaning: "The account already published its dailyListingCap listings today (3 when empty).",
    retryable: true,
    raisedIn: ['cli/publish', 'facebook/marketplace/replacement'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Wait until tomorrow, or raise dailyListingCap in the account store.'
  },
  noProxy: {
    layer: 'account',
    meaning: 'The account has no proxy in the account store, and no browser opens for an account without one (rule 12), not for a dry run and not for signing in.',
    retryable: false,
    raisedIn: ['proxyGate', 'platformKit/socialAccount', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Set the socialAccount proxy in the account store (scheme://user:pass@host:port), then `log proxy check --account <name>`.'
  },
  proxyCountryMismatch: {
    layer: 'account',
    meaning: "The proxy's exit IP is not in the account's country, so Facebook would see the account in the wrong place. No browser was opened.",
    retryable: false,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Use a proxy that exits in the account's homeCountry, or fix homeCountry in the account store if it is wrong."
  },
  proxyCountryChanged: {
    layer: 'account',
    meaning: "The proxy's exit IP moved to another country during the run (2Captcha's sticky session rotated). Stopped before Publish was clicked.",
    retryable: true,
    raisedIn: ['publish.reviewing', 'publish.publishing'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log proxy check --account <id>`; if it keeps leaving the country, `log proxy assign` it a new session.'
  },
  xSessionHostDown: {
    layer: 'account',
    meaning: "The account's one X session (its engine host, rule 105) didn't start or didn't answer, so the call was not sent and no second session was opened.",
    retryable: true,
    raisedIn: ['twitterApi/host'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Read the host's log named in the detail (~/.logCli/twitter/<account>/host.log), fix what stopped it, then call again. Never work around it with a second session or a hand-rolled script."
  },
  xSessionHostRefused: {
    layer: 'account',
    meaning: "A call reached an X session that isn't this account's, or without its token (rule 105). Nothing was sent.",
    retryable: false,
    raisedIn: ['twitterApi/host'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Delete the stale ~/.logCli/twitter/<account>/host.json only once its pid is gone, then call again; log starts the right session.'
  },
  xSessionHostError: {
    layer: 'account',
    meaning: "The account's X session failed inside, or closed without an answer (rule 105). What it sent before failing stays sent.",
    retryable: false,
    raisedIn: ['twitterApi/host'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Read the host's log (~/.logCli/twitter/<account>/host.log) and the detail; don't resend a write until you know whether X got it."
  },
  accountBusy: {
    layer: 'account',
    meaning: "A job over MCP already holds this account (one browser per account, rule 35), or another X engine call held it for over 15 minutes (one call per account at a time, rule 104). Nothing started.",
    retryable: true,
    raisedIn: ['mcp/jobs', 'twitterApi/engine'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Follow the job in the detail with jobStatus until it ends, or stop it with jobCancel, then call again. On X, find the other log twitter call still running on the account (a watch or a stuck run), let it end, then call again.'
  },
  chatClaimedElsewhere: {
    layer: 'account',
    meaning: "Another Claude session has claimed this chat (rule 133): only the session that claims an event acts on it, and the claim is released once its send is done. Nothing was sent.",
    retryable: true,
    raisedIn: ['inbox/claims'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Leave the chat to the session holding it. See who holds what with `log inbox claims`, and what was done with `log inbox actions --chat <id>`. A claim held by a session that ended frees itself; one left by a live session frees itself after 10 minutes."
  },
  describerStopped: {
    layer: 'account',
    meaning: "The media describer stopped (rule 138): it went past its memory ceiling or its vision model could not load. What is queued waits, and every context shows it as not described yet.",
    retryable: true,
    raisedIn: ['media/describer'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'The next session start brings the describer back. Read its alert for why it stopped; a model that will not load usually means its files are still downloading or were cut off, and a new start fetches them again.'
  },
  voiceGateFailed: {
    layer: 'account',
    meaning: "The voice gate read the draft right before it went out (rule 137) and it failed one of its checks: SubQ's read of the owner's voice, the AI tells index, the owner's own phrasing, the watermark checker or the scrambler. Nothing was sent.",
    retryable: true,
    raisedIn: ['voice/gate'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Rewrite the draft in the owner's words from what the refusal names, then send it again. In the X queue the item is held: send the rewrite with `twitterQueueSendLive`, which replaces it."
  },
  channelAnswerTooLong: {
    layer: 'account',
    meaning: "The answer to a Discord server channel runs to more lines than a person sends there. Each line goes out as its own message, only the first is the reply to theirs, and other people's messages land between the rest. Nothing was sent.",
    retryable: true,
    raisedIn: ['discord/chat'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Say it in two lines or fewer and send it again."
  },
  channelAnswerRepeats: {
    layer: 'account',
    meaning: "Most of the answer to a Discord server channel was already said to that person there by someone else after they asked. The refusal lists who said what. Nothing was sent.",
    retryable: true,
    raisedIn: ['discord/chat'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Add what nobody has said yet, or leave it and release the claim."
  },
  sameAsSent: {
    layer: 'account',
    meaning: "The message repeats another one the account sent: half or more of its word pairs (links left out) are already in a message sent to someone else in the last 24 hours, or in another item of the same queue (rule 157). The voice gate reads each message alone, so a run of near-copies with a different first line passed it. Nothing was sent.",
    retryable: true,
    raisedIn: ['voice/sameness'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Write this one from the person's own thread: answer what they said in their words, then the ask in a way that fits them. Every message in a batch reads differently. In the X queue, send the rewrite with `twitterQueueSendLive`, which replaces it."
  },
  accountBehind: {
    layer: 'account',
    meaning: "The account's owner is catching up on a gap (rule 135): the push channel dropped, the owner restarted or no owner was running, so the context in the .db is incomplete. A send waits up to 90 s for the catch-up to close the gap, and this one didn't, or the catch-up was refused. Nothing was sent.",
    retryable: true,
    raisedIn: ['inbox/catchUp'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Wait for the owner's catch-up (its watch log says when it has caught up), then send again. If the catch-up was refused (a 429 or another refusal), nothing resumes on the account until the owner says so (rule 94)."
  },
  watcherAlreadyRunning: {
    layer: 'account',
    meaning: "Another watcher process already holds this account's push channel on this platform (rule 131): one process per account, shared by every Claude session through the inbox. This one stopped before opening anything.",
    retryable: false,
    raisedIn: ['inbox/watch'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Don't start another. Read what the running watcher pushes from ~/.logCli/inbox/pending.jsonl (the inbox hook puts it in front of you), or keep a Monitor on that file."
  },
  launchTooSoon: {
    layer: 'account',
    meaning: "The account's browser opened on Facebook less than 10 minutes ago (rule 24). Nothing opened.",
    retryable: true,
    raisedIn: ['browser/run'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Wait the minutes in the detail. Back-to-back launches are what drew the 2026-10-19 checkpoints.'
  },
  launchBudgetSpent: {
    layer: 'account',
    meaning: "The account's browser has opened on Facebook 8 times today, its local day, dry runs included (rule 24). Nothing opened.",
    retryable: true,
    raisedIn: ['browser/run'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run it tomorrow (local time), or from another account in the same country.'
  },
  noHomeLocale: {
    layer: 'account',
    meaning: "log-cli has no browser locale for the account's homeCountry, so it can't pin one. Nothing opened.",
    retryable: false,
    raisedIn: ['platformKit/home', 'browser/run'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Add the country to HOME_COUNTRIES in src/platformKit/home/types.ts, or fix homeCountry in the account store.'
  },
  noHomeTimezone: {
    layer: 'account',
    meaning: "The account's homeCountry has several timezones and its homeCity isn't in the city table, so its local time is unknown. Nothing opened.",
    retryable: false,
    raisedIn: ['platformKit/home', 'browser/run'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Add the city to CITY_TIMEZONES in src/platformKit/home/types.ts, or fix homeCity in the account store.'
  },
  deviceProfileInvalid: {
    layer: 'account',
    meaning: "The account's stored deviceProfile can't be read, or the run's device file is missing. Nothing opened: a new device would look like a different computer.",
    retryable: false,
    raisedIn: ['browser/run', 'proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Tell the owner. Don't clear deviceProfile unless they decide the account may get a new device."
  },
  browserTimezoneMismatch: {
    layer: 'account',
    meaning: "The launch self-check found a timezone in the page or a worker that isn't the exit IP's. The browser was closed before Facebook loaded.",
    retryable: false,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Tell the owner: the timezone forcing is broken (often after a Camoufox upgrade). Re-run the leak tests before any run.'
  },
  browserLocaleMismatch: {
    layer: 'account',
    meaning: "The launch self-check found navigator.language(s) or the Intl locale, in the page or a worker, not equal to the account's pinned locale. The browser was closed before Facebook loaded.",
    retryable: false,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Tell the owner: the locale pinning is broken (often after a Camoufox upgrade). Re-run the leak tests before any run.'
  },
  browserExitIpMismatch: {
    layer: 'account',
    meaning: "The exit IP seen from inside the browser isn't the one the proxy gate checked (rotated, or the browser isn't using the proxy). The browser was closed before Facebook loaded.",
    retryable: true,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run it again. If it repeats, `log proxy check --account <id>` and tell the owner.'
  },
  selfCheckFailed: {
    layer: 'account',
    meaning: "The launch self-check couldn't run (no IP echo answered through the browser, or the worker didn't start), so nothing proves the browser looks right. Closed before Facebook loaded.",
    retryable: true,
    raisedIn: ['proxyGate', 'publish.openingForm', 'worker'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run it again. If it repeats, check the proxy (`log proxy check`) and tell the owner.'
  },
  listingCountryMismatch: {
    layer: 'account',
    meaning: "The listing's location is not in the account's country, or has no country to check. Refused before any browser opens.",
    retryable: false,
    raisedIn: ['cli/publish'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Write the location as \"City, Country\" in the account's country, or post it from an account in that country."
  },
  loginWall: {
    layer: 'account',
    meaning: 'The page loaded but shows a login wall instead of content.',
    retryable: false,
    raisedIn: ['worker', 'platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: reconnect
  },
  captchaHtml: {
    layer: 'account',
    meaning: 'The page loaded but shows a captcha instead of content.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Open the account by hand. `log facebook publish` routes captchas itself; `scan` does not.'
  },
  unknownPlatform: {
    layer: 'account',
    meaning: 'The account belongs to a platform log-cli does not know.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Facebook only (AGENTS.md rule 3).'
  },
  unknown: {
    layer: 'account',
    meaning: 'The client saw an account failure it could not map.',
    retryable: false,
    raisedIn: ['platformKit/account'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Look at the raw signal and add a code for it here.'
  },

  noPhotos: {
    layer: 'photo',
    meaning: 'The listing has no photos. Facebook keeps Next disabled with 0.',
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Add at least 1 photo.'
  },
  tooManyPhotos: {
    layer: 'photo',
    meaning: 'More than 10 photos. Facebook takes 10.',
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Send 10 or fewer.'
  },
  photoNeedsProxy: {
    layer: 'photo',
    meaning: "A photo is a URL, and URLs are only fetched through the account's own HTTP proxy, never from this machine. The account has none that fetch can use (none, or SOCKS5).",
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Give the account an HTTP proxy (log proxy assign), or store the photo as a local file or data-URL.'
  },
  unreadablePhoto: {
    layer: 'photo',
    meaning: 'A photo path, URL or data-URL could not be read.',
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Fix the path or URL in the detail.'
  },
  notAnImage: {
    layer: 'photo',
    meaning: 'The bytes are not a JPEG, PNG, WebP, GIF, HEIC or AVIF image.',
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Replace the file.'
  },
  variationFailed: {
    layer: 'photo',
    meaning: 'sharp could not make the varied JPEG.',
    retryable: false,
    raisedIn: ['publish.preparingPhotos'],
    publish: 'failed',
    action: 'Open the photo by hand; it is probably corrupt.'
  },

  pageNotReached: {
    layer: 'form',
    meaning: 'A flow or warm-up step went to a page and Facebook put the browser somewhere else.',
    retryable: false,
    raisedIn: ['flow.step', 'warmup.step'],
    publish: 'failed',
    action: "Read the step's screenshot and HAR (rule 25): where it landed says why (a checkpoint and a login are their own codes)."
  },
  formNotFound: {
    layer: 'form',
    meaning: 'The create form never showed its Title field.',
    retryable: true,
    raisedIn: ['publish.openingForm'],
    publish: 'failed',
    action: 'Run again. If it repeats, Facebook changed the form: update the selectors.'
  },
  categoryNotSet: {
    layer: 'form',
    meaning: 'Category was picked 3 times and the box still reads something else.',
    retryable: true,
    raisedIn: ['publish.choosingCategory'],
    publish: 'failed',
    action: "Check the category name matches the form's list."
  },
  photoMissing: {
    layer: 'form',
    meaning: 'A prepared photo file was gone when the upload started.',
    retryable: false,
    raisedIn: ['publish.uploadingPhotos'],
    publish: 'failed',
    action: 'Run again; the photos are prepared fresh each run.'
  },
  noFileInput: {
    layer: 'form',
    meaning: 'The form has no image file input.',
    retryable: true,
    raisedIn: ['publish.uploadingPhotos'],
    publish: 'failed',
    action: 'Run again. If it repeats, Facebook changed the form: update the selectors.'
  },
  photosNotConfirmed: {
    layer: 'form',
    meaning: "Facebook's N/10 photo counter doesn't match the photos sent.",
    retryable: true,
    raisedIn: ['publish.uploadingPhotos', 'publish.reviewing'],
    publish: 'failed',
    action: 'Run again. Check the review screenshot for photos Facebook rejected.'
  },
  titleNotSet: {
    layer: 'form',
    meaning: 'The Title field did not keep the value.',
    retryable: true,
    raisedIn: ['publish.fillingFields'],
    publish: 'failed',
    action: 'Run again.'
  },
  priceNotSet: {
    layer: 'form',
    meaning: 'The Price field did not keep the value.',
    retryable: true,
    raisedIn: ['publish.fillingFields'],
    publish: 'failed',
    action: 'Run again.'
  },
  conditionNotSet: {
    layer: 'form',
    meaning: 'Condition was picked 3 times and the box still reads something else.',
    retryable: true,
    raisedIn: ['publish.fillingFields'],
    publish: 'failed',
    action: 'Use new, likeNew, good or fair.'
  },
  descriptionNotSet: {
    layer: 'form',
    meaning: 'The Description field did not keep the value.',
    retryable: true,
    raisedIn: ['publish.fillingFields'],
    publish: 'failed',
    action: 'Run again.'
  },
  locationAbbreviated: {
    layer: 'listing',
    meaning: 'A Marketplace location is abbreviated ("Bethlehem, PA"), a zip or a number, or names no state or country. "Bethlehem, PA" was offered only as the West Bank and a bare zip offered Granada, Spain first, so nothing is typed. Nothing was done on Facebook.',
    retryable: false,
    raisedIn: ['facebook/marketplace/location', 'cli/listing', 'cli/publish', 'cli/flow', 'cli/inspect', 'cli/host', 'python/session'],
    action: 'Write it as "City, State" with the state written out ("Bethlehem, Pennsylvania"), or "City, Country" ("Galway, Ireland"), in the listing\'s locationQuery or the --set location value.'
  },
  locationNotSet: {
    layer: 'form',
    meaning: 'No Location field, no suggestion matched, or it did not keep the value.',
    retryable: true,
    raisedIn: ['publish.fillingFields'],
    publish: 'failed',
    action: 'Use "City, Region" as Facebook suggests it, or leave location out.'
  },
  answerNotAsExpected: {
    layer: 'warmup',
    meaning: "A step's internal API answer isn't what the step must achieve (rule 73): the call wasn't answered in the step, it answered an error status or errors, or a field it reads isn't the value the step needs. The step's own recording says which (exchanges.json).",
    retryable: true,
    raisedIn: ['cli/flow', 'cli/warmup', 'facebook/warmup/activities'],
    action: "Read the step's exchanges.json and its request's doc (\"What it sent and what came back\"), then run the step again or fix the step from what the answer says (rule 25)."
  },
  marketplaceMayNotPost: {
    layer: 'account',
    meaning: "Marketplace's create page answers `marketplace_new_seller_can_post_item: false`: no listing can be created from this account now. Bethlehem, 2026-10-23 (it was true on 2026-10-22).",
    retryable: false,
    raisedIn: ['cli/flow', 'cli/warmup'],
    publish: 'blocked',
    action: 'Publish nothing from this account; the owner decides. Read the create page\'s answer again on a later day.'
  },
  marketplaceLocationWrong: {
    layer: 'account',
    meaning: "A Marketplace page's own answer puts the account somewhere other than its home: `sell_location` on the create page, or `buy_location` on Marketplace, names another city or country (Bethlehem's sell_location was Barranco, Peru on 2026-10-22).",
    retryable: true,
    raisedIn: ['cli/flow', 'cli/warmup'],
    publish: 'blocked',
    action: 'Set the Marketplace location to the account\'s home with `log repl setLocation "City, State" --live` (rule 72), then read the page\'s answer again.'
  },
  priceMismatch: {
    layer: 'form',
    meaning: 'At review the Price reads something other than what was typed.',
    retryable: true,
    raisedIn: ['publish.reviewing'],
    publish: 'failed',
    action: 'Run again.'
  },
  invalidFields: {
    layer: 'form',
    meaning: 'Facebook marked one or more fields invalid at review.',
    retryable: false,
    raisedIn: ['publish.reviewing'],
    publish: 'failed',
    action: 'Open the review screenshot and fix the field.'
  },
  publishNotFound: {
    layer: 'form',
    meaning: 'No enabled Next or Publish button. Publish was not clicked.',
    retryable: true,
    raisedIn: ['publish.publishing'],
    publish: 'failed',
    action: 'Run again. Nothing was posted.'
  },
  rejected: {
    layer: 'form',
    meaning: 'Facebook answered Publish with its "Oops / Something went wrong" dialog. Nothing was listed.',
    retryable: false,
    raisedIn: ['publish.confirming'],
    publish: 'failed',
    action: "Don't retry straight away: it is often the account. Check it on Facebook."
  },
  noConfirmation: {
    layer: 'form',
    meaning: 'No toast or Selling page within 30s of Publish. It may still have gone out, so the run looks for it.',
    retryable: false,
    raisedIn: ['publish.confirming'],
    action: 'None: the run goes on to capturingId and ends published or unconfirmedId.'
  },
  noListingId: {
    layer: 'form',
    meaning: 'Publish was clicked but no listing id came back: no Selling card matched the title, or the create call\'s answer (useCometMarketplaceListingCreateMutation) had no `data.marketplace_listing_create.listing.id`.',
    retryable: false,
    raisedIn: ['publish.capturingId', 'cli/flow'],
    publish: 'unconfirmedId',
    action: 'Check Marketplace > Selling by hand. Never re-publish: it would duplicate.'
  },

  noSolverForKind: {
    layer: 'captcha',
    meaning: "Facebook's own challenge, or a captcha no solver recognises.",
    retryable: false,
    raisedIn: ['publish.routingCaptcha'],
    publish: 'needsPerson',
    action: 'Log in by hand and clear it, then run again.'
  },
  noSolverConfigured: {
    layer: 'captcha',
    meaning: 'No key for a solver that can take this captcha.',
    retryable: false,
    raisedIn: ['publish.routingCaptcha'],
    publish: 'needsPerson',
    action: 'Set CAPTCHA_KRAKEN_API_KEY and/or 2CAPTCHA_API_KEY in .env.local.'
  },
  arkoseCapReached: {
    layer: 'captcha',
    meaning: 'This account used its Arkose solves for today.',
    retryable: true,
    raisedIn: ['publish.routingCaptcha'],
    publish: 'needsPerson',
    action: 'Wait until tomorrow, or clear it by hand.'
  },
  attemptsUsed: {
    layer: 'captcha',
    meaning: 'Every usable solver was tried as many times as the policy allows.',
    retryable: false,
    raisedIn: ['publish.routingCaptcha'],
    publish: 'needsPerson',
    action: 'Clear it by hand. The ledger (the ledger table in ~/.logCli/log.db (kind captchaAttempt)) shows each try.'
  },
  roundsUsed: {
    layer: 'captcha',
    meaning: 'The run hit its cap on captcha rounds.',
    retryable: false,
    raisedIn: ['publish.routingCaptcha'],
    publish: 'needsPerson',
    action: 'Clear it by hand. Facebook kept serving captchas: the account may be flagged.'
  },

  captchaNoProxy: {
    layer: 'captcha',
    meaning: "2Captcha would have solved from its own IP: the account's proxy couldn't be passed to it. Refused rather than mixing a foreign IP into the session.",
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: "Check the account's proxy file reached the session (rule 12). The captcha goes to a person instead."
  },
  missingApiKey: {
    layer: 'captcha',
    meaning: "The solver's API key is not set.",
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'Put the key in .env.local.'
  },
  invalidApiKey: {
    layer: 'captcha',
    meaning: 'The solver did not accept the API key.',
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: "Make a new key on the solver's dashboard."
  },
  solverAccountSuspended: {
    layer: 'captcha',
    meaning: "The solver suspended our account with it (CaptchaKraken account_suspended, 2Captcha IP_BANNED).",
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: "Contact the solver's support."
  },
  insufficientCredits: {
    layer: 'captcha',
    meaning: 'The solver account is out of credits.',
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'Top up on the solver dashboard.'
  },
  notInstalled: {
    layer: 'captcha',
    meaning: "The solver's Python package is not installed.",
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'pip install captchakraken / 2captcha-python into LOG_PYTHON.'
  },
  unknownSolver: {
    layer: 'captcha',
    meaning: 'The session was asked for a solver it does not have.',
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'A bug: the router and publishSession.py disagree on solver names.'
  },
  vendorBlocked: {
    layer: 'captcha',
    meaning: 'CaptchaKraken refuses this captcha vendor.',
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'None: 2Captcha gets it next, if configured.'
  },
  unsupportedChallenge: {
    layer: 'captcha',
    meaning: 'CaptchaKraken does not support this challenge type.',
    retryable: false,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'skipSolver',
    action: 'None: 2Captcha gets it next, if configured.'
  },
  solverRateLimited: {
    layer: 'captcha',
    meaning: 'The solver is rate limiting us.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None, unless it repeats: then slow the runs down.'
  },
  solveAbandoned: {
    layer: 'captcha',
    meaning: 'CaptchaKraken served the captcha too many times without it settling: usually IP or fingerprint, not wrong answers.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: "If it repeats, the account's IP or fingerprint is being rejected."
  },
  unrecognizedPrompt: {
    layer: 'captcha',
    meaning: "CaptchaKraken didn't recognise the captcha's prompt.",
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None: a new round brings a new prompt.'
  },
  solverBadRequest: {
    layer: 'captcha',
    meaning: 'The solver called our request invalid.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'A bug in publishSession.py if it repeats.'
  },
  requestTooLarge: {
    layer: 'captcha',
    meaning: 'The screenshot sent to CaptchaKraken was over its size limit.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'A bug if it repeats: send the captcha element, not the page.'
  },
  upstreamUnavailable: {
    layer: 'captcha',
    meaning: "CaptchaKraken's solver fleet is unreachable (their side).",
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None: retry shortly.'
  },
  noWidget: {
    layer: 'captcha',
    meaning: 'The solver found no captcha widget on the page.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None: the re-check decides whether a captcha is still there.'
  },
  pageClosed: {
    layer: 'captcha',
    meaning: 'The page closed during the solve.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None.'
  },
  animatedChallenge: {
    layer: 'captcha',
    meaning: 'An animated challenge CaptchaKraken could not read.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None.'
  },
  noSiteKey: {
    layer: 'captcha',
    meaning: "2Captcha needs the captcha's site key and no frame URL carried one.",
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'If it repeats, FB moved the key: update detect_captcha.'
  },
  unsolvable: {
    layer: 'captcha',
    meaning: '2Captcha workers could not solve it.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None.'
  },
  solverTimeout: {
    layer: 'captcha',
    meaning: 'The solver did not answer in time.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'None.'
  },
  notInjected: {
    layer: 'captcha',
    meaning: "2Captcha returned a token but no field on the page took it.",
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'If it repeats, FB changed the captcha frame: update the inject script.'
  },
  solveError: {
    layer: 'captcha',
    meaning: 'The solver failed with an error that has no code of its own.',
    retryable: true,
    raisedIn: ['publish.solvingCaptcha'],
    captcha: 'retry',
    action: 'Read the detail. If it repeats, give it a code here.'
  },

  workerNotStarted: {
    layer: 'runtime',
    meaning: 'The Python interpreter could not be started.',
    retryable: false,
    raisedIn: ['worker', 'session'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Set LOG_PYTHON to a Python with facebook-camofox-client installed (`log facebook doctor`).'
  },
  workerNoOutput: {
    layer: 'runtime',
    meaning: 'The worker exited without printing a result.',
    retryable: true,
    raisedIn: ['worker'],
    monitor: 'failed',
    action: 'Read the stderr above it. Usually the browser died.'
  },
  workerBadOutput: {
    layer: 'runtime',
    meaning: "The worker's last line was not JSON.",
    retryable: true,
    raisedIn: ['worker'],
    monitor: 'failed',
    action: 'A library printed to stdout: move it to stderr in logWorker.py.'
  },
  badReply: {
    layer: 'runtime',
    meaning: 'The publish session replied with something that is not a step result.',
    retryable: false,
    raisedIn: ['publish.openingForm'],
    publish: 'failed',
    action: 'A bug: publishSession.py and camofox/session disagree.'
  },
  sessionExited: {
    layer: 'runtime',
    meaning: 'The publish session process exited mid-run.',
    retryable: true,
    raisedIn: ['session'],
    publish: 'failed',
    action: 'Read the stderr above it. Usually the browser died or was closed.'
  },
  badConfig: {
    layer: 'runtime',
    meaning: 'publishSession.py could not parse its config.',
    retryable: false,
    raisedIn: ['session'],
    publish: 'failed',
    action: 'A bug in camofox/session.'
  },
  badRequest: {
    layer: 'runtime',
    meaning: 'A Python process got a request it could not parse, or one missing a field.',
    retryable: false,
    raisedIn: ['worker', 'session'],
    publish: 'failed',
    monitor: 'failed',
    action: 'A bug in the caller.'
  },
  unknownAction: {
    layer: 'runtime',
    meaning: 'logWorker.py got an action it does not have.',
    retryable: false,
    raisedIn: ['worker'],
    monitor: 'failed',
    action: 'A bug: camofox/worker and logWorker.py disagree.'
  },
  unknownStep: {
    layer: 'runtime',
    meaning: 'publishSession.py got a step it does not have.',
    retryable: false,
    raisedIn: ['session'],
    publish: 'failed',
    action: 'A bug: camofox/session and publishSession.py disagree.'
  },
  notOpen: {
    layer: 'runtime',
    meaning: 'A step was sent before the form was opened.',
    retryable: false,
    raisedIn: ['session'],
    publish: 'failed',
    action: 'A bug in the machine order.'
  },
  captureMissing: {
    layer: 'runtime',
    meaning: 'A browser context was about to open with no HAR capture folder. Every action records a raw HAR (rule 22), so nothing opened.',
    retryable: false,
    raisedIn: ['proxyGate', 'worker', 'publish.openingForm'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Pass capture_dir with the worker request (prepareRun sets run.captureDir), or receiptDir for the publish session.'
  },
  unguardedLaunch: {
    layer: 'runtime',
    meaning: 'Something tried to launch Camoufox outside the proxy gate, or with launch options the gate does not allow (locale, config, env, persistent context...). Refused.',
    retryable: false,
    raisedIn: ['proxyGate', 'worker', 'publish.openingForm'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Tell the owner. Every launch goes through python/browser/proxyGate.py apply(); find the caller in the detail.'
  },
  routeMissing: {
    layer: 'runtime',
    meaning: "An engine call came without the account's route (its proxy, or none for a direct account), so it was refused before anything left the machine.",
    retryable: false,
    raisedIn: ['identity/accountRoute', 'platformKit/session', 'twitterApi/engine', 'directApi/engine'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Tell the owner. Every engine spec is built through engineRoute (src/platformKit/socialAccount); find the caller that spawned the engine without it.'
  },
  routeBypass: {
    layer: 'runtime',
    meaning: "A client inside an engine tried to reach the network another way than the account's route: a different proxy, no proxy for a proxied account, or a direct socket. Refused.",
    retryable: false,
    raisedIn: ['identity/accountRoute', 'discordApi/browserRest'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Tell the owner. The detail names the host; route that client through python/identity/accountRoute.py.'
  },
  mediaDownloadFailed: {
    layer: 'runtime',
    meaning: "A media link in a send could not be fetched through the account's route (its proxy and browser identity), so nothing was sent.",
    retryable: true,
    raisedIn: ['identity/accountRoute', 'twitterApi/engine', 'discordApi/engine'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Check the link opens in a browser; send the file itself instead of its link.'
  },
  crashed: {
    layer: 'runtime',
    meaning: "A step threw an error the command didn't expect, so nothing after it ran (a publish that throws after its Publish click is crashedAfterPublish instead).",
    retryable: true,
    raisedIn: [
      'worker',
      'session',
      'publish.preparingPhotos',
      'publish.openingForm',
      'publish.solvingCaptcha',
      'publish.choosingCategory',
      'publish.uploadingPhotos',
      'publish.fillingFields',
      'publish.reviewing'
    ],
    publish: 'failed',
    monitor: 'failed',
    action: 'Read the detail (exception and message). Run again.'
  },
  crashedAfterPublish: {
    layer: 'runtime',
    meaning: 'A step threw after Publish was clicked. The listing may be live.',
    retryable: false,
    raisedIn: ['publish.publishing', 'publish.capturingId'],
    publish: 'unconfirmedId',
    action: 'Check Marketplace > Selling by hand. Never re-publish: it would duplicate.'
  },
  checkCrashed: {
    layer: 'runtime',
    meaning: "The monitor's check threw instead of returning an outcome.",
    retryable: false,
    raisedIn: ['monitor.checking'],
    monitor: 'failed',
    action: 'A bug in toCheckOutcome or the worker client.'
  },
  uncatalogued: {
    layer: 'runtime',
    meaning: 'A Python process sent a code that is not in this catalog. The detail starts with the code it sent.',
    retryable: false,
    raisedIn: ['worker', 'session'],
    publish: 'failed',
    monitor: 'failed',
    action: 'Add the code to src/errors/catalog/types.ts, then `bun run errors:export`.'
  },

  listingNotFound: {
    layer: 'listing',
    meaning: 'No agencyListing with that id in the account store.',
    retryable: false,
    raisedIn: ['facebook/marketplace/agencyListing'],
    action: 'Check the id (log facebook listings shows them).'
  },
  listingNotRemovable: {
    layer: 'listing',
    meaning: 'The listing can\'t be deleted on Facebook: it was never published (no Facebook listing id), it has no account, or its status is not ACTIVE, UNDER_REVIEW, UNCONFIRMED, SOLD or DUPLICATE_TAKEDOWN.',
    retryable: false,
    raisedIn: ['cli/listing'],
    action: 'Check it with log facebook listing <id>. A listing already REMOVED stays as it is.'
  },
  listingNoAccount: {
    layer: 'listing',
    meaning: 'The agencyListing has no socialAccount, so nothing knows which account posts it.',
    retryable: false,
    raisedIn: ['facebook/marketplace/agencyListing'],
    action: 'Set its Social account in the account store, or fill the campaign with log facebook campaign fill.'
  },
  listingNotPublishable: {
    layer: 'listing',
    meaning: 'The listing is not in a state that may be published (only DRAFT, READY, FAILED and BLOCKED). A live, publishing or unconfirmed listing would make a duplicate.',
    retryable: false,
    raisedIn: ['cli/publish'],
    action: 'Check it on Facebook. An UNCONFIRMED one needs a person, never a re-publish.'
  },
  listingInvalid: {
    layer: 'listing',
    meaning: "The listing's fields would stall the create form (title, price, category, photos, location).",
    retryable: false,
    raisedIn: ['cli/publish'],
    action: 'Fix the fields named in the detail in the account store.'
  },
  notEnoughCopyVersions: {
    layer: 'listing',
    meaning: "The ad would be live on several listings in one city without enough copy versions, or a version breaks the copy rules (skills/listingCopy). Nothing was created.",
    retryable: false,
    raisedIn: ['cli/campaign'],
    action: 'Write at least as many versions as listings it will have live in that city, never fewer than 3, each by skills/listingCopy, in copyVersions; check them with log facebook listing lint --file <listing.json>.'
  },
  noReplacementAccount: {
    layer: 'listing',
    meaning: "No FACEBOOK account in the listing's country is ACTIVE, proxied, under its cap and not already in the campaign. The listing stays ACCOUNT_LOST.",
    retryable: true,
    raisedIn: ['facebook/marketplace/replacement'],
    action: 'Add or activate an account in that country (with a proxy there), then run log facebook campaign heal.'
  },

  twentyRemoved: {
    layer: 'store',
    meaning: 'This feature kept its data in Twenty, which log no longer uses; it is retired until it is rebuilt on log.db (#339).',
    retryable: false,
    raisedIn: ['accounts/store'],
    action: 'Nothing to run: the feature comes back when it is rebuilt on log.db (#339).'
  },
  accountNotFound: {
    layer: 'store',
    meaning: 'No socialAccount with that accountName or id in the account store.',
    retryable: false,
    raisedIn: ['platformKit/socialAccount'],
    action: 'Check the accountName in the account store (log facebook accounts lists the Facebook ones). An inbox watcher for an account gone from the account store is not restarted.'
  },

  twoCaptchaNotConfigured: {
    layer: 'proxyVendor',
    meaning: "The 2Captcha proxy API key or proxy password isn't set.",
    retryable: false,
    raisedIn: ['proxyVendor/twoCaptcha'],
    action: 'Put 2CAPTCHA_API_KEY and 2CAPTCHA_PROXY_PASSWORD (dashboard → Proxy → sub-account password) in log-cli/.env.local.'
  },
  twoCaptchaRefused: {
    layer: 'proxyVendor',
    meaning: "2Captcha's API refused or didn't answer (bad key, no proxy product, network).",
    retryable: true,
    raisedIn: ['proxyVendor/twoCaptcha'],
    action: 'Read the detail. Check the key and that the proxy product is active with traffic left (log proxy balance).'
  },
  twoCaptchaNoPlace: {
    layer: 'proxyVendor',
    meaning: "2Captcha has no exit in that city of the account's home country.",
    retryable: false,
    raisedIn: ['proxyVendor/twoCaptcha'],
    action: 'Pick a city it has (--city), or --anyCity for anywhere in the country.'
  },
  bytefulNotConfigured: {
    layer: 'proxyVendor',
    meaning: "The Byteful API keys aren't set.",
    retryable: false,
    raisedIn: ['proxyVendor/byteful'],
    action: 'Put BYTEFUL_PUBLIC_KEY and BYTEFUL_PRIVATE_KEY (Byteful dashboard → API keys) in log-cli/.env.local.'
  },
  bytefulRefused: {
    layer: 'proxyVendor',
    meaning: "Byteful's API refused or didn't answer (bad keys, no plan, no traffic left, network).",
    retryable: true,
    raisedIn: ['proxyVendor/byteful'],
    action: 'Read the detail. Check the keys and that the plan has traffic left (log proxy balance --vendor byteful).'
  },
  bytefulNoCity: {
    layer: 'proxyVendor',
    meaning: "Byteful's residential pool has no devices in that city.",
    retryable: false,
    raisedIn: ['proxyVendor/byteful'],
    action: 'Pick a nearby city it has (--city), or --anyCity for anywhere in the country.'
  },
  proxyTooFar: {
    layer: 'proxyVendor',
    meaning: "Every proxy 2Captcha gave exited too far from the account's home city (it doesn't always honour the state and city it was asked for), or was too slow for Facebook. Nothing was saved.",
    retryable: true,
    raisedIn: ['proxyVendor/twoCaptcha'],
    action: 'Run `log proxy assign` again, or pick a nearby city it has (--city, --region).'
  },

  timedOut: {
    layer: 'auth',
    meaning: "A sign-in in the account's browser was waited for and never finished.",
    retryable: true,
    raisedIn: ['platformKit/connect'],
    action: 'Run the sign-in again and finish the page it names, or give it a longer `--wait`.'
  },
  profilePhotoMissing: {
    layer: 'profile',
    meaning: "The account has no profilePhoto or coverPhoto in the account store, or the file can't be read.",
    retryable: false,
    raisedIn: ['profile.preparing'],
    action: 'Set socialAccounts.profilePhoto and coverPhoto (a URL or a local path) in the account store, then run again.'
  },
  profileControlNotFound: {
    layer: 'profile',
    meaning: "The profile page had no control for the change (the button, its menu item or the file chooser).",
    retryable: false,
    raisedIn: ['profile.uploadingProfilePhoto', 'profile.uploadingCoverPhoto', 'profileSession'],
    action: "Read the run's capture (rule 25): profileFound.txt lists every button the page had. Update python/session/profileSession.py from it."
  },
  profileUploadNotSaved: {
    layer: 'profile',
    meaning: 'The photo was chosen, but Facebook did not show it saved (no Save button, or the dialog stayed open).',
    retryable: true,
    raisedIn: ['profile.uploadingProfilePhoto', 'profile.uploadingCoverPhoto'],
    action: "Read the run's capture and its saved page text; run once more after the launch gap (rule 24)."
  },
  browserDriverFailed: {
    layer: 'browser',
    meaning: 'A browser driver step threw something without a catalog code, or a session was started without its driver steps.',
    retryable: false,
    raisedIn: ['browser/driver'],
    action: 'Read the detail; give the step a catalog code in its driver.'
  },
  browserGone: {
    layer: 'browser',
    meaning: 'The open browser went away (crashed, or the window was closed).',
    retryable: true,
    raisedIn: ['browser/driver', 'cli/host'],
    action: 'Nothing: the host reopens it once a day; a second crash goes to a person (rule 35).'
  },
  adsPowerUnavailable: {
    layer: 'adsPower',
    meaning: "AdsPower's Local API didn't answer (the app isn't running, or ADSPOWER_HOST is wrong).",
    retryable: true,
    raisedIn: ['browser/adsPower'],
    action: 'Start the AdsPower app (or `ads start`), check ADSPOWER_HOST in .env.local, then `log adsPower status`.'
  },
  adsPowerRequestFailed: {
    layer: 'adsPower',
    meaning: 'The Local API refused the call (its msg is in the detail): a bad field, a missing profile, the plan limit, or a wrong API key.',
    retryable: false,
    raisedIn: ['browser/adsPower'],
    action: "Read the detail. A profile limit means the AdsPower plan holds fewer profiles than accounts; a key error means ADSPOWER_API_KEY doesn't match the app."
  },
  adsPowerRateLimited: {
    layer: 'adsPower',
    meaning: 'The Local API said "Too many request" three times in a row.',
    retryable: true,
    raisedIn: ['browser/adsPower'],
    action: 'Nothing: run it again in a minute. The plan sets the requests per minute (300, 900 or 1500).'
  },
  adsPowerKeyMismatch: {
    layer: 'adsPower',
    meaning: "The AdsPower app is running but refuses log's ADSPOWER_API_KEY (API Key mismatch): the app's key was changed or reset.",
    retryable: false,
    raisedIn: ['browser/adsPower', 'browser/move'],
    action: 'Replace ADSPOWER_API_KEY with the key from AdsPower > Automation > API, then `log adsPower profiles` to confirm. `log adsPower status` answers without a key.'
  },
  adsPowerPlanLapsed: {
    layer: 'adsPower',
    meaning: "AdsPower answers that the Local API call is only in paid subscriptions: the plan has lapsed, so profiles can't be listed, started or read.",
    retryable: false,
    raisedIn: ['browser/adsPower', 'browser/move'],
    action: 'AdsPower is deprecated in log: move accounts with `log browser move --all --to camoufox` (the saved session carries).'
  },
  adsPowerProfileWontStart: {
    layer: 'adsPower',
    meaning: "The account's AdsPower profile would not start, headless or headed, so its session could not be read for a browser move.",
    retryable: true,
    raisedIn: ['browser/move'],
    action: 'Read the detail (a missing kernel, the plan limit, the profile open elsewhere); fix it in AdsPower and run the move again. Nothing was changed on the account.'
  },
  browserMoveNotSignedIn: {
    layer: 'browser',
    meaning: "After a browser move the platform's own session check did not say signed in, so the move was rolled back (driver, AdsPower link and session put back).",
    retryable: false,
    raisedIn: ['browser/move'],
    action: 'Read the check verdict in the detail. Sign the account in (sessionsSignIn) on its current browser, then move it again.'
  },
  cdpStateFailed: {
    layer: 'browser',
    meaning: "Reading the cookies and localStorage of a browser attached over CDP failed.",
    retryable: true,
    raisedIn: ['browser/move', 'python/browser'],
    action: 'Read the detail; check LOG_PYTHON has playwright, then run the move again. Nothing was changed on the account.'
  },
  adsPowerProfileMissing: {
    layer: 'adsPower',
    meaning: 'The account has no AdsPower profile linked in the account store (socialAccounts.adsPowerProfileId).',
    retryable: false,
    raisedIn: ['browser/adsPower', 'python/browserDriver'],
    action: 'Run `log adsPower sync --apply` (it makes the profile and links it).'
  },
  braveNotFound: {
    layer: 'browser',
    meaning: 'The account runs on Brave and no Brave was found at LOG_BRAVE_PATH or the standard install places.',
    retryable: false,
    raisedIn: ['python/browserDriver'],
    action: 'Install Brave, or set LOG_BRAVE_PATH to its executable.'
  },
  braveProfileMissing: {
    layer: 'browser',
    meaning: "A Brave session was asked for without the account's id, so it has no profile folder of its own.",
    retryable: false,
    raisedIn: ['python/browserDriver'],
    action: 'Tell the owner: the caller must pass accountId in the session config.'
  },
  camouwolfNotFound: {
    layer: 'browser',
    meaning: 'The account runs on Camouwolf and no Camouwolf build was found at LOG_CAMOUWOLF_PATH or installed for this machine.',
    retryable: false,
    raisedIn: ['python/browserDriver'],
    action: 'Run `camouwolf fetch` where a build exists for this machine, or set LOG_CAMOUWOLF_PATH to a camouwolf executable.'
  },
  camouwolfProfileMissing: {
    layer: 'browser',
    meaning: "A Camouwolf session was asked for without the account's id, so it has no profile folder of its own.",
    retryable: false,
    raisedIn: ['python/browserDriver'],
    action: 'Tell the owner: the caller must pass accountId in the session config.'
  },
  browserDriverUnknown: {
    layer: 'browser',
    meaning: "The account's browserDriver, or LOG_BROWSER_DRIVER, names a browser log does not drive.",
    retryable: false,
    raisedIn: ['browser/driver', 'python/browserDriver'],
    action: 'Set it to one of camoufox, adsPower or brave (`log localAccount add --browser <name>`), or leave it empty for Camoufox.'
  },
  groupRefInvalid: {
    layer: 'group',
    meaning: '--group names no Facebook group (a facebook.com/groups/<id or name>/ URL, the id, or the name in the URL).',
    retryable: false,
    raisedIn: ['facebook/group/join'],
    action: "Copy the group's URL from the browser and pass it as --group."
  },
  groupBrowserNotOpen: {
    layer: 'group',
    meaning: "The account's browser is not open: a join or a read is a step in it, never a launch of its own (rule 35).",
    retryable: false,
    raisedIn: ['cli/join', 'cli/read'],
    action: 'Open it first: log inspect start --account <a> (or log facebook host start), then run the join or the read again.'
  },
  groupPageNotOpened: {
    layer: 'group',
    meaning: "The group page did not open in the account's browser.",
    retryable: true,
    raisedIn: ['facebook/group/join.opening'],
    action: "Read the run's step folder (rule 25): its screenshot and HAR show where the page went."
  },
  groupGateUnknown: {
    layer: 'group',
    meaning: 'The group page showed neither a Join nor a Joined button: a page not recorded yet.',
    retryable: false,
    raisedIn: ['facebook/group/join.reading'],
    action: "Read the step's snapshot.yml and screenshot: name the page's button in facebook/group/join/helpers/readGroupPage.ts from that recording (rule 29)."
  },
  groupQuestionsNotReopened: {
    layer: 'group',
    meaning: 'The group page shows no way back into its questions: no "Answer questions" button and no open dialog.',
    retryable: false,
    raisedIn: ['facebook/group/answer.choosing', 'facebook/group/answer.reopening'],
    action: "Read the opening step's snapshot (rule 25): a public group's participation questions have no recorded way back in yet. Record one with log inspect before filling it (rule 29)."
  },
  groupFillIncomplete: {
    layer: 'group',
    meaning: "A fill step had no element in the dialog, or one failed: the draft and the dialog don't match.",
    retryable: false,
    raisedIn: ['facebook/group/answer.planning', 'facebook/group/answer.filling'],
    action: "Read the reading step's snapshot.yml: the questions may have changed (run the stepper again: log facebook join group --answer), or a type isn't recorded yet."
  },
  groupSubmitNotConfirmed: {
    layer: 'group',
    meaning: 'Submit was pressed and the dialog stayed open, or the click failed. It is not pressed again.',
    retryable: false,
    raisedIn: ['facebook/group/answer.submitting', 'facebook/group/answer.checking'],
    action: "Read the submitting and checking steps' recordings (rule 25) before another --submit."
  },
  groupJoinNotConfirmed: {
    layer: 'group',
    meaning: 'Join was pressed and the page did not change, or the click failed. It is not pressed again.',
    retryable: false,
    raisedIn: ['facebook/group/join.joining', 'facebook/group/join.checking'],
    action: "Read the joining and checking steps' recordings (rule 25) before another --live run."
  },
  groupIdUnknown: {
    layer: 'group',
    meaning: "The group page never gave the group's numeric id (the read keeps a post only with its group's id).",
    retryable: true,
    raisedIn: ['facebook/group/read.opening'],
    action: "Read the opening step's recording (rule 25), or pass the group's numeric id as --group."
  },
  groupNoAccount: {
    layer: 'group',
    meaning: 'No account in the account store is in this group (no agencyGroups row with its id), so none can read it.',
    retryable: false,
    raisedIn: ['cli/read.worker'],
    action: 'Join it first with one account: log facebook join group --account <a> --group <id> --live.'
  },
  groupReadStepFailed: {
    layer: 'group',
    meaning: "A step of the group read failed in the account's browser (a scroll, a post page, its comments).",
    retryable: true,
    raisedIn: ['facebook/group/read.scrolling', 'facebook/group/read.openingPost', 'facebook/group/read.scrollingComments'],
    action: "Read the step's recording (rule 25): its screenshot and HAR show where the page was."
  },
  controlMissing: {
    layer: 'browser',
    meaning: "No visible control of the step's role has its name as its accessible name, aria-label, label, text or placeholder (case and spacing ignored), inside the dialog the step names.",
    retryable: false,
    raisedIn: ['inspectSession.by_role'],
    action: "Read the step's snapshot.yml: the page changed or a state came up first. Record the page again with log inspect and rebuild the flow (rule 29)."
  },
  controlAmbiguous: {
    layer: 'browser',
    meaning: 'More than one visible, enabled control matches the step, so none is clicked: the step never guesses.',
    retryable: false,
    raisedIn: ['inspectSession.by_role'],
    action: "Give the step the dialog it sits in (`within`, from the recording's snapshot) or record the page again (rule 29)."
  },
  controlDisabled: {
    layer: 'browser',
    meaning: "The step's control is there but stayed disabled until the step's wait ran out: what it waits on never finished.",
    retryable: true,
    raisedIn: ['inspectSession.by_role'],
    action: "Read the previous step's answers (rule 73): the call that enables it did not come back."
  },
  noHomeRegion: {
    layer: 'account',
    meaning: "The account's home city has no state or province in CITY_REGIONS, so its Marketplace location can't be typed as \"City, State\" written out (rule 72).",
    retryable: false,
    raisedIn: ['cli/preflight', 'host.setLocation'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Add the city with its state or province code to CITY_REGIONS in src/platformKit/home/types.ts.'
  },
  twoStepNoAuthApp: {
    layer: 'account',
    meaning: "Facebook asked for a passkey and its method picker (TwoStepVerificationChallengePickerDialogQuery) offered no authentication app (TOTP), or disabled it, so the account's authenticator secret can't sign it in.",
    retryable: false,
    raisedIn: ['host.signIn'],
    publish: 'blocked',
    monitor: 'blocked',
    action: tellOwner
  },
  overlayNotCleared: {
    layer: 'browser',
    meaning: "A known overlay (the browser-notifications notice, an ended 'What happened' notice) stayed over the page after its key, or its clearing call didn't answer as it must, so the flow's first click never happens.",
    retryable: true,
    raisedIn: ['flow.clearOverlays'],
    action: "Read the press step's snapshot and exchanges (rule 73): the overlay may have changed. Record it with log inspect and update its page state (rule 54)."
  },
  adsPowerKernelMissing: {
    layer: 'adsPower',
    meaning: "The SunBrowser kernel a profile starts is not downloaded, so it can't start: with ua_auto that is the Chrome version in the profile's own user agent (Scranton's is 154, Exeter's 156), not the newest.",
    retryable: true,
    raisedIn: ['host.openBrowser', 'cli/preflight'],
    action: 'Run `log facebook preflight --apply`: it downloads the kernel and waits for it.'
  },
  noAdsPowerProfile: {
    layer: 'adsPower',
    meaning: 'The account has no AdsPower profile linked (adsPowerProfileId is empty).',
    retryable: false,
    raisedIn: ['cli/preflight'],
    action: 'Run `log adsPower sync --apply`.'
  },
  sessionOpen: {
    layer: 'runtime',
    meaning: "A live session already holds the account's browser, so another can't open it.",
    retryable: true,
    raisedIn: ['cli/preflight'],
    action: 'Use that session, or close it: log repl stop --account <a>.'
  },
  proxyWrongCountry: {
    layer: 'account',
    meaning: "The proxy answers, but its exit is in another country than the account's home.",
    retryable: false,
    raisedIn: ['cli/preflight'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log proxy assign --account <id>`.'
  },
  proxyCheckFailed: {
    layer: 'account',
    meaning: 'The proxy check itself could not run (the worker or the run folder failed), so the proxy is unknown.',
    retryable: true,
    raisedIn: ['cli/preflight'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Run `log proxy check --account <id>` and read its error.'
  },
  opensSpent: {
    layer: 'runtime',
    meaning: "The host already opened the account's browser the most times allowed today (rule 35).",
    retryable: true,
    raisedIn: ['lifecycle.opening', 'cli/preflight'],
    action: 'It opens again tomorrow, local time. Only the owner resets it: log facebook account resetOpens <a> (rule 37).'
  },
  assemblyAiKeyMissing: {
    layer: 'runtime',
    meaning: 'ASSEMBLYAI_API_KEY is not set, so no voice note can be transcribed. Nothing was read from a platform and nothing was sent to AssemblyAI.',
    retryable: false,
    raisedIn: ['cli/transcribe', 'media/voiceNotes'],
    action: 'Tell the owner: the AssemblyAI key goes in ~/.logCli/.env (or the repo .env.local, or a file named in LOG_ENV_FILES) as ASSEMBLYAI_API_KEY. Never print it.'
  },
  transcriptionFailed: {
    layer: 'runtime',
    meaning: "AssemblyAI didn't give a transcript for a voice note: its upload, its transcript request or its poll answered with an error, or it was still not done after 15 minutes.",
    retryable: true,
    raisedIn: ['cli/transcribe', 'media/voiceNotes'],
    action: "Read AssemblyAI's answer in the detail. The background queue tries it again up to 5 times; after that `log transcribe catchUp --retryFailed` does. What is done is kept by its file's hash and isn't sent again."
  },
  voiceNoteNotSaved: {
    layer: 'store',
    meaning: "A voice note's words are kept but could not be written into its message in log.db, usually because the database was locked or the disk was full.",
    retryable: true,
    raisedIn: ['media/voiceQueue'],
    action: 'Nothing is paid for again: the queue writes the kept words on its next try. If it stays, check the free disk space.'
  },
  reactInvalid: {
    layer: 'runtime',
    meaning: 'A reaction was missing its chat, its message id or an emoji the platform takes (Slack reacts by name, and an emoji the kit has no name for is refused). Nothing was sent.',
    retryable: false,
    raisedIn: ['cli/react', 'python/twitterApi', 'python/discordApi', 'python/slackApi', 'python/instagramApi'],
    action: "Give the chat and the message's id from the platform's read, and the emoji or its name (joy, fire, eyes; on Slack the emoji's Slack name)."
  },
  reactRefused: {
    layer: 'runtime',
    meaning: "The platform answered the reaction with a refusal (X's errors or no data, Discord's non-204, Instagram's error). Nothing was retried.",
    retryable: false,
    raisedIn: ['python/twitterApi', 'python/discordApi', 'python/instagramApi'],
    action: "Read the platform's answer in the detail. On X a message only X Chat holds may not take the old DM reaction. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  listInvalid: {
    layer: 'runtime',
    meaning: "An X list change was missing what it needs: create needs the list's name, add needs a list the account has (by name or id) and the person's handle or user id. Nothing was sent.",
    retryable: false,
    raisedIn: ['cli/twitter', 'python/twitterApi'],
    action: 'Run log twitter list show for the lists and their ids, then give the list and the person.'
  },
  listRefused: {
    layer: 'runtime',
    meaning: "X answered a list change with no list: the list wasn't made, or the person wasn't added. Nothing was retried.",
    retryable: false,
    raisedIn: ['python/twitterApi'],
    action: "Read X's answer in the detail. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  reactFailed: {
    layer: 'runtime',
    meaning: "Discord didn't answer the reaction at all (no status). Whether it landed is unknown.",
    retryable: false,
    raisedIn: ['python/discordApi'],
    action: 'Read the chat again to see whether the reaction is there before anything else; never react again blind (rule 94).'
  },
  voiceKeyMissing: {
    layer: 'runtime',
    meaning: "The voice provider's key (INWORLD_API_KEY or FISH_API_KEY) is not set, so it was not called. Nothing was cloned or generated.",
    retryable: false,
    raisedIn: ['cli/clone', 'cli/voiceNote', 'extensions/voiceClone', 'extensions/inworld', 'extensions/voiceClone'],
    action: 'Put the provider key in .env.local (or ~/.logCli/.env); its name is in .env.example. Never print it.'
  },
  voiceProviderRefused: {
    layer: 'runtime',
    meaning: "The voice provider answered a clone or a text to speech with a refusal (its status and message are in the detail). Nothing was retried.",
    retryable: false,
    raisedIn: ['cli/clone', 'cli/voiceNote', 'extensions/voiceClone', 'extensions/inworld', 'extensions/voiceClone'],
    action: "Read the provider's answer in the detail. A 402, or a 403 saying a limit is reached, means the account needs credit: only the owner decides whether to spend (rule 41). Another provider can be picked with --provider or LOG_VOICE_PROVIDER."
  },
  voiceProviderUnknown: {
    layer: 'runtime',
    meaning: 'The voice provider or its speech model named by --provider, LOG_VOICE_PROVIDER or --model is not one log knows. Nothing was called.',
    retryable: false,
    raisedIn: ['cli/clone', 'cli/voiceNote', 'extensions/voiceClone'],
    action: "Name inworld or fishAudio, and one of that provider's models (log clone speak --help lists them)."
  },
  voiceCloneMissing: {
    layer: 'runtime',
    meaning: "There is no clone of the owner's voice on that provider yet (~/.logCli/voice/clone.json), so no voice note can be made.",
    retryable: false,
    raisedIn: ['cli/clone', 'cli/voiceNote', 'extensions/voiceClone'],
    action: 'Run `log clone voice` to see the recordings it would use, then `log clone voice --apply` once (per provider).'
  },
  voiceRecordingsMissing: {
    layer: 'runtime',
    meaning: "Too few of the owner's own voice notes (fromMe, at least 5 s each, within the provider's limit) were found to clone their voice: the provider needs its least (Inworld 3 s, Fish 10 s). Nothing was sent to the provider.",
    retryable: false,
    raisedIn: ['cli/clone', 'extensions/voiceClone'],
    action: 'Read their chats so the engines keep their voice notes (log discord read, log instagram dms), then run log clone voice again. Never clone anyone else\'s voice.'
  },
  callTimingMissing: {
    layer: 'runtime',
    meaning: "No call with that id is stored in log.db's spans table: the id was mistyped, the call ran before timing existed, or it is older than the 90 days timings are kept.",
    retryable: false,
    raisedIn: ['cli/timing'],
    action: "Copy the call id from the call's ▶ or ■ line in the live log (~/.logCli/mcp/<day>.log), or run log timing without --call for the report."
  },
  tregFailed: {
    layer: 'runtime',
    meaning: "treg answered with an error, or couldn't be run: the endpoint id is wrong, its params were refused, the team balance is out, or treg isn't on this machine's PATH.",
    retryable: false,
    raisedIn: ['cli/treg', 'extensions/treg'],
    action: "Read treg's own words in the refusal. Check the id with log treg search, its params with log treg get, the balance with log balance; set TREG_BIN if treg isn't on the PATH."
  },
  tregParamsInvalid: {
    layer: 'runtime',
    meaning: "The params given to log treg call weren't a JSON object of query params.",
    retryable: false,
    raisedIn: ['cli/treg'],
    action: 'Pass --params as a JSON object, e.g. {"query":"kick streamer managers","domain_type":"web"}; log treg get lists the params the endpoint takes.'
  },
  tregTrimInvalid: {
    layer: 'runtime',
    meaning: "The trimming given to log treg call was malformed: --where wasn't key=value pairs, or --maxItems wasn't a whole number from 1 to 1000.",
    retryable: false,
    raisedIn: ['cli/treg'],
    action: 'Pass --where as key=value[,key=value] (e.g. isReply=false), --maxItems as a whole number and --fields as comma-separated keys (e.g. id,text,createdUtc).'
  },
  logMcpRestarted: {
    layer: 'runtime',
    meaning: "The log MCP server restarted while this call ran (it crashed, or its new code was swapped in), so the call's answer was lost. The proxy Claude Code talks to stayed up.",
    retryable: true,
    raisedIn: ['mcp/reload'],
    action: 'Call the tool again. If it keeps happening, read the live log (~/.logCli/mcp/<day>.log) for why the server exited.'
  },
  xchatPinMissing: {
    layer: 'runtime',
    meaning: "X Chat couldn't be opened to send, because the X account has no X Chat PIN saved. Sending in X Chat needs the conversation key, which only the PIN unlocks. Nothing was sent.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'python/twitterApi'],
    action: 'The owner saves the PIN once in a terminal with log twitter chat pin --account <a>; then send again.'
  },
  voiceNoteInvalid: {
    layer: 'runtime',
    meaning: "A voice note was given no text, too much text, or an audio file instead of text; or an engine was handed audio log didn't make itself. A voice note is only ever made from words, in the owner's cloned voice.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'extensions/voiceClone', 'python/discordApi', 'python/instagramApi', 'python/slackApi', 'python/twitterApi'],
    action: 'Give --text with what the owner says, in their words. Never pass an audio file: log makes the voice note itself.'
  },
  voiceNoteConvertFailed: {
    layer: 'runtime',
    meaning: "ffmpeg couldn't turn the generated speech into the platform's voice note format (ogg/opus for Discord, AAC in .m4a for Instagram and Slack). Nothing was sent.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'extensions/voiceClone'],
    action: 'Check ffmpeg is installed with libopus and aac (ffmpeg -encoders), then send it again.'
  },
  pronunciationUnknown: {
    layer: 'runtime',
    meaning: "The voice note's text has an acronym that isn't in the spoken lexicon (SPOKEN_LEXICON), so whether the owner says it as a word or as letters isn't known. Nothing was spoken or sent.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'cli/clone', 'extensions/voiceClone'],
    action: 'Write the word out the way the owner says it, or add it to SPOKEN_LEXICON with how they say it (a word or letters) once they have said, then send it again.'
  },
  spokenMismatch: {
    layer: 'runtime',
    meaning: "The voice note was spoken, transcribed back with AssemblyAI and didn't say what was written: a lexicon word heard as something else or spelled out as letters, or too many words different. Nothing was sent.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'cli/clone', 'extensions/voiceClone'],
    action: 'Read what was heard in the detail, then rewrite the word the clone got wrong (or fix its lexicon entry) and send it again.'
  },
  spokenCheckFailed: {
    layer: 'runtime',
    meaning: "The voice note was spoken but couldn't be transcribed back to check its words (AssemblyAI's key missing, a refusal or no word timings). Nothing was sent: an unchecked voice note never goes out.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'cli/clone', 'extensions/voiceClone'],
    action: 'Check ASSEMBLYAI_API_KEY (or ASSEMBLY_AI_KEY) in .env.local and the AssemblyAI answer in the detail, then send it again.'
  },
  voiceProcessingFailed: {
    layer: 'runtime',
    meaning: "ffmpeg couldn't read or write the spoken audio while shaping it like the owner's own voice notes (their room tone, phone squash, mic drift and saturation). Nothing was sent.",
    retryable: false,
    raisedIn: ['cli/voiceNote', 'cli/clone', 'extensions/voiceClone'],
    action: 'Check ffmpeg runs (ffmpeg -version) and the detail, then send it again.'
  },
  voiceNoteRefused: {
    layer: 'runtime',
    meaning: "The platform refused the voice note's upload or its message (its answer is in the detail). Nothing was retried.",
    retryable: false,
    raisedIn: ['python/discordApi', 'python/instagramApi', 'python/slackApi'],
    action: "Read the platform's answer in the detail. Nothing more goes out on that account until the owner says so (rule 94)."
  },
  voiceNoteFailed: {
    layer: 'runtime',
    meaning: "Discord didn't answer the voice note's message at all (no status). Whether it landed is unknown.",
    retryable: false,
    raisedIn: ['python/discordApi'],
    action: 'Read the chat again to see whether the voice note is there before anything else; never send it again blind (rule 94).'
  },
  fileRefused: {
    layer: 'runtime',
    meaning: "A file to attach isn't under OUTBOX or ~/.logCli, isn't a file, or is over Discord's 10 MB upload limit. Nothing was sent.",
    retryable: false,
    raisedIn: ['src/cli/discord', 'python/discordApi'],
    action: 'Put the file in OUTBOX (or ~/.logCli), keep it under 10 MB, and send again.'
  },
  chatMovedOn: {
    layer: 'account',
    meaning: 'Someone wrote in the chat after the voice gate read it, so the draft answers an older moment. Nothing was sent.',
    retryable: true,
    raisedIn: ['inbox/claims', 'src/cli/discord', 'src/cli/slack', 'src/cli/twitter'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Read what they said (it is in the refusal), redraft to answer it, gate it and send again.'
  },
  inputInvalid: {
    layer: 'tool',
    meaning: "An input isn't one the command takes: an unknown or repeated field, a missing required one, a value of the wrong kind or out of its range, or a group of inputs given wrongly. The refusal names the input.",
    retryable: false,
    raisedIn: ['cli/runner', 'mcp/server'],
    action: "Read the input's kind and range in the tool's schema (logGet), fix that input, and call again."
  },
  runtimeLinkExpired: {
    layer: 'tool',
    meaning: "The link code expired before anyone approved this computer in the console.",
    retryable: true,
    raisedIn: ['cli/runtime'],
    action: 'Run log runtime link again and press Approve in the browser within 10 minutes.'
  },
  runtimeLinkRefused: {
    layer: 'tool',
    meaning: "The control service would not start, approve or finish linking this computer.",
    retryable: false,
    raisedIn: ['cli/runtime'],
    action: 'Read the detail, check the origin and that you are signed in to the team that should own this computer, then run log runtime link again.'
  },
  commandFailed: {
    layer: 'tool',
    meaning: "The command ended without success and gave no catalog code of its own; its reason is in stderr (or stdout).",
    retryable: false,
    raisedIn: ['cli/runner'],
    action: 'Read stderr for the reason. Nothing is retried through a platform refusal (rule 94).'
  },
  toolUnknown: {
    layer: 'tool',
    meaning: 'No tool or command has that name.',
    retryable: false,
    raisedIn: ['mcp/server', 'cli/runner'],
    action: 'Find the tool for the job with logSearch, then call the name it gives.'
  },
  terminalOnly: {
    layer: 'tool',
    meaning: 'That command only runs in a terminal: it prompts for a secret or holds a long-lived service.',
    retryable: false,
    raisedIn: ['mcp/server'],
    action: 'The owner runs it in a terminal; the refusal says the command line.'
  },
  liveNotConfirmed: {
    layer: 'tool',
    meaning: 'A live tool was called without confirmLive: true, so nothing acted.',
    retryable: false,
    raisedIn: ['mcp/server'],
    action: 'Call it again with confirmLive: true only when the owner asked for this live run (rule 8).'
  },
  approvalRequired: {
    layer: 'tool',
    meaning: 'A live tool reached the hosted runtime, where a live run needs an approval that is not built yet, so nothing ran.',
    retryable: false,
    raisedIn: ['platformKit/gates'],
    action: 'The owner runs it from a local client, where confirmLive and approvedBy are the approval.'
  },
  playMissing: {
    layer: 'tool',
    meaning: 'A tool that sends as the owner was called with no play loaded for the caller, so nothing was sent.',
    retryable: false,
    raisedIn: ['mcp/server'],
    action: 'Load the play that fits with getGuide({ useCase }), the refusal lists them, then call again.'
  },
  playNotCovering: {
    layer: 'tool',
    meaning: 'A tool that sends as the owner was called under a play that neither names it nor is filed under its platform, so nothing was sent.',
    retryable: false,
    raisedIn: ['mcp/server'],
    action: 'End the play with getGuide({ clearPlay: true }) or load the play that fits, then call again.'
  },
  chatClaimLost: {
    layer: 'account',
    meaning: 'The claim on this chat was lost (expired, taken over, or another send took it) before the first part went out. Nothing was sent.',
    retryable: true,
    raisedIn: ['inbox/claims', 'src/cli/twitter'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Check `log inbox actions --chat <id>` for who holds it now; claim it again only if nobody else is answering, then send."
  },
  accountCheckBusy: {
    layer: 'account',
    meaning: 'Another check or sign-in of this account is running, held by a live process. Nothing was sent.',
    retryable: true,
    raisedIn: ['platformKit/sessionCheck', 'platformKit/signIn'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Wait for the running check to finish, then check again.'
  },
  accountCheckStopped: {
    layer: 'account',
    meaning: "The account is held stopped: its status, its session or its last check was a platform refusal, so it isn't checked or signed in again (rule 94). Nothing was sent.",
    retryable: false,
    raisedIn: ['platformKit/sessionCheck'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'The owner looks at the stop first; it lifts once a newer session check or sign-in is recorded.'
  },
  sessionPlatformInvalid: {
    layer: 'tool',
    meaning: "The platform given isn't one log knows.",
    retryable: false,
    raisedIn: ['platformKit/sessionCheck'],
    action: 'Give one of the platforms log lists in its usage, or leave the platform out to check every account.'
  },
  signInRouteUnavailable: {
    layer: 'account',
    meaning: "The platform doesn't sign in by that route: browser needs a platform with a browser, cookies a platform with a cookie prompt. Nothing was opened.",
    retryable: false,
    raisedIn: ['platformKit/signIn'],
    publish: 'blocked',
    monitor: 'blocked',
    action: 'Sign in by the route the refusal names (X: cookies).'
  },
  sessionSaveUnconfirmed: {
    layer: 'browser',
    meaning: 'The browser closed but no save of its session was recorded, so the sign-in is not known to have saved anything. The stored session was left as it was.',
    retryable: true,
    raisedIn: ['platformKit/signIn'],
    action: 'Check the account again; sign in again if it still needs it.'
  },
  browserOperationRefused: {
    layer: 'browser',
    meaning: 'log refused a browser step of the sign-in (opening or closing the account browser). Nothing was retried.',
    retryable: false,
    raisedIn: ['platformKit/signIn', 'console/browserCheck'],
    action: 'Read the refusal it quotes (an account gate, a missing browser profile), fix that, then sign in again.'
  },
  accountNotConfigured: {
    layer: 'account',
    meaning: "No account by that name is set up in this workspace (on that platform, when one was given), so there is nothing to sign in. The answer carries the platform and the step that adds it.",
    retryable: false,
    raisedIn: ['platformKit/signIn', 'platformKit/sessionCheck'],
    publish: 'blocked',
    monitor: 'blocked',
    action: "Add the account (the console's Connections page, or log localAccount add), then sign it in."
  },
  signInLinkInvalid: {
    layer: 'tool',
    meaning: 'The sign-in link is unknown, already used or more than ten minutes old. A link works once and grants nothing by itself.',
    retryable: false,
    raisedIn: ['platformKit/signInLink'],
    action: 'Ask for sign-in again (sessionsSignIn) to get a new link.'
  },
  signInLinkNotYours: {
    layer: 'tool',
    meaning: 'The sign-in link was made for another person. It was not used up; only the person who asked for the sign-in can open it.',
    retryable: false,
    raisedIn: ['platformKit/signInLink'],
    action: 'The person who asked for the sign-in opens the link, signed in to the console as themself.'
  },
  credentialInputInvalid: {
    layer: 'auth',
    meaning: "The provider is not one log keeps keys for, a value is missing, holds a quote or a line break, or doesn't fit its field (a country list, a local API URL). Nothing was saved.",
    retryable: false,
    raisedIn: ['auth/credentials', 'console/credentials'],
    action: 'Give a known provider and every field it needs, each on one line.'
  },
  credentialRejected: {
    layer: 'auth',
    meaning: 'The provider refused the key when log checked it. Nothing was saved.',
    retryable: false,
    raisedIn: ['auth/credentials'],
    action: "Copy the key again from the provider's dashboard and save it again."
  },
  credentialRateLimited: {
    layer: 'auth',
    meaning: 'The provider answered 429 while log checked the key. Nothing was saved.',
    retryable: true,
    raisedIn: ['auth/credentials'],
    action: 'Save it again in a minute.'
  },
  credentialValidationUnavailable: {
    layer: 'auth',
    meaning: "The provider didn't answer the key check, or answered in a shape log doesn't know. Nothing was saved.",
    retryable: true,
    raisedIn: ['auth/credentials'],
    action: "Check the network and the provider's status, then save it again."
  },
  credentialSaveUnconfirmed: {
    layer: 'auth',
    meaning: 'The key passed its check, but reading the settings file back did not show it saved.',
    retryable: true,
    raisedIn: ['auth/credentials', 'console/credentials'],
    action: 'Check the settings file (LOG_USER_ENV) is writable, then save it again.'
  },
  secretStoreLocked: {
    layer: 'auth',
    meaning: "log.db holds sealed secrets, but none of the store key's holders (OS keystore, LOG_STORE_PASSPHRASE) opened them on this machine.",
    retryable: false,
    raisedIn: ['storage/secrets'],
    action: 'On a new machine or after a reinstall, run `log storage recovery set` in a terminal with the recovery passphrase (or set LOG_STORE_RECOVERY); otherwise run it as the user that sealed them or with the LOG_STORE_PASSPHRASE used then. `log storage status` names the holders.'
  },
  secretStoreNoCipher: {
    layer: 'auth',
    meaning: 'The Python that runs the engines has no AES-GCM library (cryptography or pycryptodome), so it cannot open or seal secrets in log.db.',
    retryable: false,
    raisedIn: ['storage/secrets'],
    action: 'Install it into LOG_PYTHON (uv pip install --python <LOG_PYTHON> cryptography), or run `log update`, which installs it with the other Python vendors.'
  },
  secretTampered: {
    layer: 'auth',
    meaning: 'A sealed secret in log.db failed its AES-GCM check (changed, copied to another ref or corrupted), so it was not used.',
    retryable: false,
    raisedIn: ['storage/secrets'],
    action: 'Save that secret again (its cookies save, credentials save or localAccount login); nothing was read from it.'
  },
  browserPathNotFound: {
    layer: 'tool',
    meaning: 'No browser program is at the path given for Brave or Camouwolf. Nothing was saved.',
    retryable: false,
    raisedIn: ['auth/credentials'],
    action: "Give the full path to the browser's program file on this machine, then save it again."
  },
  browserProviderUnavailable: {
    layer: 'adsPower',
    meaning: "The browser provider's local API didn't answer at the address given. Nothing was saved.",
    retryable: true,
    raisedIn: ['auth/credentials'],
    action: 'Start the browser provider on this machine, check its local API URL, then save it again.'
  },
  signInInputInvalid: {
    layer: 'tool',
    meaning: 'The sign-in input is missing a field, names no known platform or method, or a value is empty, too long or holds a line break. Nothing was saved.',
    retryable: false,
    raisedIn: ['console/signIn'],
    action: 'Give the platform, the account and each value on one line.'
  },
  passwordSignInUnavailable: {
    layer: 'tool',
    meaning: "The platform doesn't sign in from a saved email and password. Nothing was saved.",
    retryable: false,
    raisedIn: ['console/signIn'],
    action: 'Sign the account in by its own route (sessionsSignIn names it).'
  },
  reportFieldInvalid: {
    layer: 'tool',
    meaning: "A report's input doesn't fit its source's fields: a field is missing, of the wrong kind, or one the source doesn't take. Nothing was read.",
    retryable: false,
    raisedIn: ['mcp/apps/report', 'cli/report'],
    action: 'Fix the fields the refusal names and ask again.'
  },
  reportSourceNoData: {
    layer: 'tool',
    meaning: 'log.db holds no conversations on that platform, so there is nothing to count.',
    retryable: false,
    raisedIn: ['inbox/senders'],
    action: "Read that platform's inbox first, or ask about a platform that has chats."
  },
  engagersOperationUnknown: {
    layer: 'twitter',
    meaning: "X's live Favoriters or Retweeters operation (the query id and feature switches its own web app sends) isn't in xOperations.json, so a post's likers or reposters weren't asked for. X was not called.",
    retryable: false,
    raisedIn: ['python/twitterApi'],
    action: "Run log twitter session webClient for the account so X's current operations are read, then run the notifications read again."
  },
  identityProfileMissing: {
    layer: 'tool',
    meaning: 'log.db holds no stored profile for that person on that platform. No platform was asked.',
    retryable: false,
    raisedIn: ['inbox/profiles'],
    action: 'Profiles are kept when a session check or a followers read sees the person; ask after one has.'
  },
  relateMachineNoGraph: {
    layer: 'tool',
    meaning: 'This log.db has no Relate graph yet, so there is nothing to draw the state machine from.',
    retryable: false,
    raisedIn: ['relate/machine'],
    action: 'Run log relate build, then ask again.'
  },
  relateMachineNobody: {
    layer: 'tool',
    meaning: 'Nobody in the Relate graph matches that handle or name.',
    retryable: false,
    raisedIn: ['relate/machine'],
    action: 'Check the handle (log people or search finds it), or rebuild the graph with log relate build if they are new.'
  },
  relateMachineNoMatch: {
    layer: 'tool',
    meaning: 'No room or server in the Relate graph has that name, or the Cypher query returned no nodes to draw.',
    retryable: false,
    raisedIn: ['relate/machine'],
    action: 'Check the name (log relate query lists rooms and servers), or return nodes, relationships or paths from the query.'
  },
  relateMachineReadOnly: {
    layer: 'tool',
    meaning: 'The Cypher query for the log Map would write to the Relate graph; the map only reads.',
    retryable: false,
    raisedIn: ['relate/machine'],
    action: 'Ask with a read-only query: MATCH and RETURN, no CREATE, MERGE, SET or DELETE.'
  },
  graphUnreadable: {
    layer: 'tool',
    meaning: "The current Relate graph file can't be opened read-only; a process may still hold it open for writing.",
    retryable: true,
    raisedIn: ['relate/graph'],
    action: 'Run log relate build to write a fresh graph, then ask again.'
  },
  ownActivityRefused: {
    layer: 'tool',
    meaning: "The platform didn't answer the read of the owner's own replies, likes or follows, so what he did by hand is unknown.",
    retryable: true,
    raisedIn: ['twitter/ownActivity'],
    action: "Read the platform's answer: a governor refusal waits for tomorrow's budget, a 429 waits for its reset, a dead session needs the account's session check. A queue holds its sends until this read works.",
  },
} as const satisfies Record<string, ErrorEntry>

export type ErrorCode = keyof typeof ERROR_CATALOG

export type CodeOfLayer<L extends ErrorLayer> = {
  [C in ErrorCode]: (typeof ERROR_CATALOG)[C]['layer'] extends L ? C : never
}[ErrorCode]

export type CaptchaStopReason = {
  [C in ErrorCode]: (typeof ERROR_CATALOG)[C] extends { publish: 'needsPerson' } ? C : never
}[ErrorCode]

export interface CodedFailure {
  ok: false
  code: ErrorCode
  detail?: string
}
