import { enginePython } from '../../config/enginePython/index'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commandBrowser } from '../../browser/run/index'
import { commandWordOfKey, isPlatform, PLATFORM_LABELS, PLATFORMS } from '../../cli/runner/helpers/platforms'
import { homeOf } from '../../platformKit/home/index'
import { engineRoute, parseProxyUrl } from '../../platformKit/socialAccount/index'
import type { FacebookAccount } from '../../platformKit/socialAccount/index'
import { setStatusAndReplace } from '../../facebook/marketplace/replacement/index'
import type { AccountStore } from '../../accounts/store/index'
import { accountHasSession, cookiesOf, lastJsonLine, netscape, sessionStateOf } from './helpers/index'
import type { LocalEngineState, CommandEngine, DirectGate, DirectOutcome, DirectRoute, EngineAnswer, EngineSpec, GovernorStatus, SessionState } from './types'
import { WRITES_PER_DAY_DEFAULT, writesPerDayOf } from './types'
import { governorDailyCap, governorDay } from '../governor/helpers/index'
import { GOVERNOR_FILE } from '../governor/types'
import { timedEngineSync } from '../../observability/timing/index'
import { logHome } from '../../config/logHome/index'


function localClock(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getMonth() + 1}/${at.getDate()} ${pad(at.getHours())}:${pad(at.getMinutes())} the owner's time`
}
export const DIRECT_ROUTES: Readonly<Record<string, DirectRoute>> = {
  facebookRead: { platform: 'facebook', library: 'fbk', only: false, surface: 'groups', method: 'feed_read', when: 'read group without --live on a numeric group id', seam: 'directRead' },
  twitterSession: { platform: 'twitter', library: 'twikit', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directTwitter' },
  twitterFollows: { platform: 'twitter', library: 'twikit', only: true, surface: 'friendships', method: 'show', when: 'follows read', seam: 'directTwitter' },
  twitterFollowers: { platform: 'twitter', library: 'twikit', only: true, surface: 'friendships', method: 'followers', when: 'followers read', seam: 'directTwitter' },
  twitterPosts: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'get_user_tweets', when: 'posts read', seam: 'directTwitter' },
  twitterNotifications: { platform: 'twitter', library: 'twikit', only: true, surface: 'notifications', method: 'get_notifications_page', when: 'notifications read (new, or back through the history with --full)', seam: 'directTwitter' },
  twitterOwn: { platform: 'twitter', library: 'twikit', only: true, surface: 'own activity', method: 'get_user_tweets', when: "the owner's own replies, likes and follows read", seam: 'directTwitter' },
  twitterChat: { platform: 'twitter', library: 'twikit', only: true, surface: 'xchat', method: 'unlock_xchat', when: 'chat pin (the PIN is checked against Juicebox before it is saved), chat watch (X pushes each message over wss://chat-ws.x.com, nothing polled)', seam: 'directTwitter' },
  twitterCookies: { platform: 'twitter', library: 'twikit', only: true, surface: 'account', method: 'ping', when: 'cookies save (the cookies are checked with X before they are saved)', seam: 'directTwitter' },
  twitterDms: { platform: 'twitter', library: 'twikit', only: true, surface: 'messages', method: 'inbox', when: 'dms read (the inbox, or one conversation)', seam: 'directTwitter' },
  twitterReply: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'create_tweet', when: 'reply', seam: 'directTwitter' },
  twitterQuote: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'create_tweet', when: 'quote', seam: 'directTwitter' },
  twitterPost: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'create_tweet', when: 'post (media uploaded first with upload_media)', seam: 'directTwitter' },
  twitterList: { platform: 'twitter', library: 'twikit', only: true, surface: 'lists', method: 'get_lists, create_list, add_list_member', when: 'list show, list create --live, list add --live', seam: 'directTwitter' },
  twitterReact: { platform: 'twitter', library: 'twikit', only: true, surface: 'messages', method: 'add_reaction_to_message', when: 'react --live (--remove takes it off)', seam: 'directTwitter' },
  twitterLike: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'favorite_tweet', when: 'like', seam: 'directTwitter' },
  twitterRepost: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'retweet', when: 'repost', seam: 'directTwitter' },
  twitterDelete: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'delete_tweet', when: 'delete', seam: 'directTwitter' },
  twitterFollow: { platform: 'twitter', library: 'twikit', only: true, surface: 'users', method: 'follow_user', when: 'follow', seam: 'directTwitter' },
  twitterDm: { platform: 'twitter', library: 'twikit', only: true, surface: 'messages', method: 'send_dm', when: 'dm', seam: 'directTwitter' },
  twitterQueue: { platform: 'twitter', library: 'twikit', only: true, surface: 'tweets', method: 'create_tweet', when: 'queue run --live (each like and reply)', seam: 'directTwitter' },
  redditSession: { platform: 'reddit', library: 'reverseChud', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directReddit' },
  redditSearch: { engine: 'browser', platform: 'reddit', library: 'shared inspect browser', only: false, surface: 'search', method: 'posts', when: 'global post search with optional direct community listings', seam: 'sendInspect' },
  redditRead: { platform: 'reddit', library: 'reverseChud', only: true, surface: 'account', method: 'posts', when: 'subreddits, posts, the home feed and one post', seam: 'directReddit' },
  redditPost: { platform: 'reddit', library: 'reverseChud', only: true, surface: 'posts', method: 'create', when: 'a text post', seam: 'directReddit' },
  redditReply: { platform: 'reddit', library: 'reverseChud', only: true, surface: 'posts', method: 'reply', when: 'a comment or reply', seam: 'directReddit' },
  redditVote: { platform: 'reddit', library: 'reverseChud', only: true, surface: 'posts', method: 'vote', when: 'a vote', seam: 'directReddit' },
  discordSession: { platform: 'discord', library: 'endcord', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directDiscord' },
  discordSecrets: { platform: 'discord', library: 'endcord', only: true, surface: 'account', method: 'none', when: 'secrets (a Clack prompt; the email, password and 2FA secret go to the account store, Discord is not called)', seam: 'directDiscord' },
  discordChats: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'get_dms', when: 'chats (the DMs and group DMs)', seam: 'directDiscord' },
  discordRead: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'get_messages', when: 'read (a chat or channel, paged with before)', seam: 'directDiscord' },
  discordServers: { platform: 'discord', library: 'endcord', only: true, surface: 'account', method: 'get_guilds', when: 'servers (the servers the account is in)', seam: 'directDiscord' },
  discordChannels: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'get_channels', when: 'channels (one server, by category and kind)', seam: 'directDiscord' },
  discordAway: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'get_channels', when: 'away add (the server list and that server\'s channels, to find the room) and away look (each listed room\'s latest messages); on, off, status and remove touch only log.db', seam: 'directDiscord' },
  discordPosts: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'get_threads', when: 'posts (a forum or media channel, threads/search)', seam: 'directDiscord' },
  discordSearch: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'search', when: 'search (a whole server, messages/search)', seam: 'directDiscord' },
  discordWatch: { platform: 'discord', library: 'endcord', only: true, surface: 'gateway', method: 'Gateway', when: 'watch (Discord pushes each message over wss://gateway.discord.gg, nothing polled)', seam: 'directDiscordLive' },
  discordRoom: { platform: 'discord', library: 'endcord', only: true, surface: 'gateway', method: 'voice.Gateway', when: 'room join --live (the server list and that server\'s channels to find the voice channel, then the watch\'s gateway asks for the room and the voice connection opens with the microphone off), room leave --live and room status', seam: 'directDiscord' },
  discordVoice: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'send_voice_message', when: 'voice --live (a voice note in the voice cloned from the owner, flags 8192)', seam: 'directDiscord' },
  discordReact: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'send_reaction', when: 'react --live (--remove takes it off)', seam: 'directDiscord' },
  discordSend: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'send_message', when: 'send --live', seam: 'directDiscord' },
  discordDelete: { platform: 'discord', library: 'endcord', only: true, surface: 'messages', method: 'delete_message', when: 'delete --live (only the account own messages, each read first)', seam: 'directDiscord' },
  discordFriend: { platform: 'discord', library: 'endcord', only: true, surface: 'relationships', method: 'request', when: 'friend --live (a friend request by user id)', seam: 'directDiscord' },
  linkedinSession: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directLinkedin' },
  linkedinPost: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'posts', method: 'post', when: 'a feed post, with an optional image (LinkedIn composer calls recorded from a real post)', seam: 'directLinkedin' },
  linkedinDelete: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'posts', method: 'deletePost', when: 'deleting one of the accounts own posts', seam: 'directLinkedin' },
  linkedinSuggestions: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'network', method: 'suggestions', when: 'the people LinkedIn suggests on My Network (calls recorded from a real visit)', seam: 'directLinkedin' },
  linkedinConnect: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'network', method: 'connect', when: 'one invitation to a suggested person, the request its own Connect button carries', seam: 'directLinkedin' },
  linkedinLike: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'posts', method: 'like', when: 'a like on one post, the request the feed Like button sends', seam: 'directLinkedin' },
  linkedinRepost: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'posts', method: 'repost', when: 'an instant repost of one post, the request the feed Repost menu sends', seam: 'directLinkedin' },
  linkedinMessage: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'messages', method: 'message', when: 'writing in one existing conversation, typing then createMessage per part', seam: 'directLinkedin' },
  linkedinPosts: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'posts', method: 'get_profile_posts', when: 'the account own posts with their reactions, comments and reposts (profileUpdatesV2)', seam: 'directLinkedin' },
  linkedinInbox: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'messages', method: 'inbox', when: 'the 20 newest conversations (messengerConversations, recorded from a real visit)', seam: 'directLinkedin' },
  linkedinMessages: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'messages', method: 'messages', when: 'one conversation in full (messengerMessages)', seam: 'directLinkedin' },
  linkedinCookies: { platform: 'linkedin', library: 'openLinkedinApi', only: true, surface: 'account', method: 'ping', when: 'cookies save (the cookies are checked with LinkedIn before they are saved)', seam: 'directLinkedin' },
  slackSession: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'account', method: 'exchange_cookie', when: 'session check (and auth.test with --workspace)', seam: 'directSlack' },
  slackWorkspaces: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'account', method: 'exchange_cookie', when: 'workspaces (the ones the d cookie is signed in to)', seam: 'directSlack' },
  slackChats: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'messages', method: 'conversations.list', when: 'chats (the DMs and group DMs)', seam: 'directSlack' },
  slackRead: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'messages', method: 'conversations.history', when: 'read (a chat, paged by cursor)', seam: 'directSlack' },
  slackWatch: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'websocket', method: 'connect', when: 'watch (Slack pushes each event over wss-primary.slack.com, nothing polled)', seam: 'directSlackLive' },
  slackVoice: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'messages', method: 'files.completeUploadExternal', when: 'voice --live (a voice note in the voice cloned from the owner, uploaded then shared)', seam: 'directSlack' },
  slackReact: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'messages', method: 'reactions.add', when: 'react --live (--remove takes it off)', seam: 'directSlack' },
  slackSend: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'messages', method: 'chat.postMessage', when: 'send --live', seam: 'directSlack' },
  slackCookies: { platform: 'slack', library: 'gabrielSlack', only: true, surface: 'account', method: 'exchange_cookie', when: 'cookies save (the d cookie is checked with Slack before it is saved)', seam: 'directSlack' },
  instagramSession: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directInstagram' },
  instagramDms: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'messages', method: 'direct_threads', when: 'dms (the inbox, or one thread with --with)', seam: 'directInstagram' },
  twitterVoice: { platform: 'twitter', library: 'twikit', only: true, surface: 'messages', method: 'SendMessageCreateMutation', when: 'voice --live (a voice note in the voice cloned from the owner, encrypted with chat-xdk and sent as an X Chat AUDIO attachment)', seam: 'directTwitter' },
  instagramVoice: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'messages', method: 'direct_send_voice', when: 'voice --live (a voice note in the voice cloned from the owner, its upload on curl_cffi)', seam: 'directInstagram' },
  instagramReact: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'messages', method: 'direct_send_reaction', when: 'react --live (--remove takes it off)', seam: 'directInstagram' },
  instagramSend: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'messages', method: 'direct_send', when: 'send --live (text one message per line, and --photo through direct_send_photo)', seam: 'directInstagram' },
  instagramPost: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'posts', method: 'clip_upload', when: 'post --live (a Reel: upload_settings, rupload_igvideo, the cover through photo_rupload, then media/configure_to_clips)', seam: 'directInstagram' },
  instagramProfile: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'profile', method: 'account_edit', when: 'profile show (accounts/current_user) and edit --live (account_edit, account_set_biography, account_change_picture, then the profile read again)', seam: 'directInstagram' },
  instagramComment: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'comments', method: 'media_comment', when: 'comment --live (media_comment) and comment delete --live (comment_bulk_delete)', seam: 'directInstagram' },
  instagramWatch: { platform: 'instagram', library: 'instagrapi', only: true, surface: 'websocket', method: 'realtime_connect', when: 'watch (Instagram pushes each DM over its realtime MQTT, edge-mqtt.facebook.com, nothing polled)', seam: 'directInstagramLive' },
  tiktokSearch: { engine: 'browser', platform: 'tiktok', library: 'shared inspect browser', only: false, surface: 'search', method: 'videos', when: 'text or hashtag video searches', seam: 'sendInspect' },
  tiktokScrape: { engine: 'browser', platform: 'tiktok', library: 'bundled omkarcloud/tiktok-scraper', only: false, surface: 'videos', method: 'details', when: 'browser query discovery followed by governed internal video extraction; a supplied link uses the internal engine', seam: 'directTiktok' },
  tiktokSession: { platform: 'tiktok', library: 'tiktokApi (curl_cffi, TikTok Studio calls)', only: true, surface: 'account', method: 'ping', when: 'session check (/tiktokstudio/api/web/user)', seam: 'directTiktok' },
  tiktokStats: { platform: 'tiktok', library: 'tiktokApi (curl_cffi, TikTok Studio calls)', only: true, surface: 'posts', method: 'stats', when: 'stats (multiGetFollowRelationCount, then creator/manage/item_list/v1 paged)', seam: 'directTiktok' },
  tiktokPost: { platform: 'tiktok', library: 'tiktokApi (curl_cffi, TikTok Studio calls)', only: true, surface: 'posts', method: 'post', when: 'post --live (upload/auth, ApplyUploadInner signed AWS4, the video to TikTok storage, then project/post/v1)', seam: 'directTiktok' },
  tiktokDelete: { platform: 'tiktok', library: 'tiktokApi (curl_cffi, TikTok Studio calls)', only: true, surface: 'posts', method: 'deletePost', when: 'delete --live (post/edit/v1 with delete_type 1)', seam: 'directTiktok' },
  youtubeSession: { platform: 'youtube', library: 'youtubeApi (curl_cffi, YouTube Studio calls)', only: true, surface: 'account', method: 'ping', when: 'session check (studio.youtube.com/ config, then creator/get_creator_channels signed with SAPISIDHASH)', seam: 'directYoutube' },
  youtubeDelete: { platform: 'youtube', library: 'youtubeApi (curl_cffi) for the session check, then the youtubeDelete browser flow', only: true, surface: 'posts', method: 'ping', when: 'delete --live (checks the session on the direct-API engine, then deletes the video in the account own browser through the youtubeDelete flow)', seam: 'directYoutube' },
  youtubePost: { platform: 'youtube', library: 'youtubeApi (curl_cffi) for the session check, then the youtubePublish browser flow', only: true, surface: 'posts', method: 'ping', when: 'post --live (checks the session on the direct-API engine, then publishes the video in the account own browser through the youtubePublish flow, so Studio makes the BotGuard-signed calls)', seam: 'directYoutube' },
  youtubeCookies: { platform: 'youtube', library: 'youtubeApi (curl_cffi, YouTube Studio calls)', only: true, surface: 'account', method: 'ping', when: 'cookies save (the cookies are checked with YouTube Studio before they are saved)', seam: 'directYoutube' },
  fiverrSession: { platform: 'fiverr', library: 'no client vendored yet', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directFiverr' },
  telegramSession: { platform: 'telegram', library: 'telegramClient', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directTelegram' },
  telegramChats: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'messages', method: 'messages.getDialogs', when: 'chats (newest first, paged)', seam: 'directTelegram' },
  telegramRead: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'messages', method: 'messages.getHistory', when: 'read (one chat, paged back by message id)', seam: 'directTelegram' },
  telegramGroup: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'groups', method: 'channels.leaveChannel', when: 'group info (channels.getFullChannel), leave --live (channels.leaveChannel or messages.deleteChatUser, then read back) and join --live (channels.joinChannel or messages.importChatInvite)', seam: 'directTelegram' },
  telegramApi: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'api', method: 'any Telegram Web A method', when: 'api call (reads straight away, a method that acts only with --live)', seam: 'directTelegram' },
  telegramWatch: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'updates', method: 'updates.getState', when: 'watch (Telegram pushes each update on the account\'s MTProto connection, nothing polled; catch-up with updates.getDifference)', seam: 'directTelegramLive' },
  telegramSend: { platform: 'telegram', library: 'telegramClient (Telegram Web A schema)', only: true, surface: 'messages', method: 'messages.sendMessage', when: 'send --live (one message per line)', seam: 'directTelegram' },
  gmailSession: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'account', method: 'ping', when: 'session check', seam: 'directGmail' },
  gmailList: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'threads', when: 'list', seam: 'directGmail' },
  gmailRead: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'thread', when: 'read', seam: 'directGmail' },
  gmailSend: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'compose', when: 'send --live (saves the draft, then sends it)', seam: 'directGmail' },
  gmailReply: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'reply', when: 'reply --live (saves the draft, then sends it)', seam: 'directGmail' },
  gmailChange: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'change', when: 'change --live', seam: 'directGmail' },
  gmailWatch: { platform: 'gmail', library: 'working (workingGmail, a Python port)', only: true, surface: 'messages', method: 'threads', when: 'watch (asks for new mail every 5 minutes)', seam: 'directGmailLive' }
}

export function commandEngine(command: string, name: string = command): CommandEngine {
  const route = DIRECT_ROUTES[command]
  if (route?.engine === 'browser') return 'browser'
  if (route) return route.only ? 'directApiOnly' : 'directApiFirst'
  return commandBrowser(name) === 'none' ? 'none' : 'browser'
}

export function engineHead(route: DirectRoute): string {
  if (route.engine === 'browser') return `the account's existing Log inspect browser, with recorded navigation and scroll steps for ${route.when}`
  if (route.platform === 'twitter') return `the direct-API engine only (twikit, vendored in vendor/twikit, ${route.surface}.${route.method} for the ${route.when}; no browser; direct unless the account has a proxy, rule 80)`
  if (route.platform !== 'facebook') return `the direct-API engine only (${route.library}, vendored in vendor/${route.library}, ${route.surface}.${route.method} for the ${route.when}; no browser)`
  return `the direct-API engine first (fbk ${route.surface}.${route.method}, no browser) for ${route.when}, when the account has a saved c_user + xs session, a proxy in its home country`
}

export function platformEngineText(platform: string): string {
  if (platform === 'twitter') return `X's own answer decides: the session check's HTTP status first (401 or 403 is loggedOut, 200 or 404 loggedIn), then the call's own answer, read into one event (sent, dropped, throttled, dailyLimit, gone, automated, duplicate, sessionDead, restricted). Each account has its own governor under ~/.logCli/twitter/<account> (sends count as writes, ${writesPerDayOf('twitter')} a day), refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.`
  if (platform !== 'facebook') {
    const label = isPlatform(platform) ? PLATFORM_LABELS[platform] : platform
    return `${label}'s own answer decides. Each account has its own governor under ~/.logCli/${platform}/<account>, refreshed cookies are merged back into its account row, and the session state is written to socialAccounts.sessionState.`
  }
  return `Facebook's own page decides, not accountStatus: loggedIn reads; checkpoint stops and deactivates the account; loggedOut or accountWarning hands over to the browser path. Each account has its own governor (gaps of 4 s or more, 120 an hour, 500 a day, 40 writes a day, a 15-minute pause on a soft block, 6 hours on a checkpoint) and its result is written to socialAccounts.sessionState.`
}

export function engineLine(command: string): string | null {
  const route = DIRECT_ROUTES[command]
  if (!route) return null
  if (route.engine === 'browser') return `Engine: ${engineHead(route)}. Uses the existing account session and shared inspect gates; stops on checkpoints and rate limits.`
  return `Engine: ${engineHead(route)}. ${platformEngineText(route.platform)}`
}

export function fbkStateRoot(): string {
  return process.env.LOG_FBK_STATE || join(logHome(), 'fbk')
}

export function twitterStateRoot(): string {
  return process.env.LOG_TWITTER_STATE || join(logHome(), 'twitter')
}

export function platformStateRoot(platform: string): string {
  return process.env.LOG_PLATFORM_STATE ? join(process.env.LOG_PLATFORM_STATE, platform) : join(logHome(), platform)
}

export function allEngineStates(now: Date = new Date()): LocalEngineState[] {
  const others = PLATFORMS.filter((p) => p !== 'facebook' && p !== 'twitter').flatMap((p) => localEngineStates(platformStateRoot(p), now).map((s) => ({ ...s, account: `${p} ${s.account}`, writesPerDay: writesPerDayOf(p) })))
  return [...localEngineStates(fbkStateRoot(), now), ...localEngineStates(twitterStateRoot(), now).map((s) => ({ ...s, account: `twitter ${s.account}`, writesPerDay: writesPerDayOf('twitter') })), ...others]
}

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return null
  }
}

export function writeLocalSession(accountName: string, state: string, now: Date, root = fbkStateRoot(), extra: Record<string, string> = {}): void {
  const dir = join(root, accountName)
  mkdirSync(dir, { recursive: true })
  const held = readJson<Record<string, string>>(join(dir, 'session.json')) ?? {}
  const keep = held.accountId ? { accountId: held.accountId } : {}
  writeFileSync(join(dir, 'session.json'), JSON.stringify({ ...keep, ...extra, sessionState: state, checkedAt: now.toISOString() }))
}

export function localAccountId(accountName: string, root = fbkStateRoot()): string | null {
  return readJson<{ accountId?: string }>(join(root, accountName.trim().replace(/^@/, ''), 'session.json'))?.accountId ?? null
}

export function localEngineStates(root = fbkStateRoot(), now: Date = new Date()): LocalEngineState[] {
  if (!existsSync(root)) return []
  const out: LocalEngineState[] = []
  for (const name of readdirSync(root).sort()) {
    const session = readJson<{ sessionState: string; checkedAt: string }>(join(root, name, 'session.json'))
    const governor = readJson<{ day: string; hour_count: number; day_count: number; mutation_count: number; cooldown_until: number; soft_blocks_seen: number }>(join(root, name, GOVERNOR_FILE))
    if (!session && !governor) continue
    const cooldown = governor ? Math.max(0, Math.round(governor.cooldown_until - now.getTime() / 1000)) : 0
    out.push({ account: name, sessionState: session?.sessionState ?? null, checkedAt: session?.checkedAt ?? null, day: governor?.day ?? null, today: governor?.day_count ?? 0, mutations: governor?.mutation_count ?? 0, cooldownSeconds: cooldown, softBlocks: governor?.soft_blocks_seen ?? 0, session: openSession(join(root, name, 'host.json')) })
  }
  return out
}

export function openSession(path: string): { pid: number; since: string; calls: number } | null {
  const host = readJson<{ pid: number; startedAt: number; calls: number }>(path)
  if (!host?.pid) return null
  try {
    process.kill(host.pid, 0)
  } catch {
    return null
  }
  return { pid: host.pid, since: new Date(host.startedAt * 1000).toISOString(), calls: host.calls ?? 0 }
}

export function engineContext(states: LocalEngineState[] = allEngineStates(), now: Date = new Date(), dailyCap: number = governorDailyCap()): string {
  const today = governorDay(now)
  const lines = ['log-cli accounts: each one\'s session (the platform\'s own answer) and what its governor allowed today:']
  for (const s of states) {
    const pause = s.cooldownSeconds > 0 ? `, PAUSED ${Math.ceil(s.cooldownSeconds / 60)} min (governor cooldown)` : ''
    const used = s.day === today ? `${s.today}/${dailyCap} requests, ${s.mutations}/${s.writesPerDay ?? WRITES_PER_DAY_DEFAULT} writes today` : 'no requests today'
    const open = s.session ? `, its one session open (pid ${s.session.pid} since ${localClock(s.session.since)}, ${s.session.calls} calls)` : ''
    lines.push(`  ${s.account}: session ${s.sessionState ?? 'not read yet'}${s.checkedAt ? ` (${localClock(s.checkedAt)})` : ''}, ${used}${pause}${open}`)
  }
  return lines.join('\n')
}

const ENGINE = join(import.meta.dir, '..', '..', '..', 'python', 'directApi', 'engine.py')

function python(): string {
  return enginePython()
}

export function directGate(account: FacebookAccount): DirectGate {
  if (account.platform !== 'FACEBOOK') return { ok: false, detail: 'not a FACEBOOK account' }
  if (account.status === 'deactivated') return { ok: false, detail: 'deactivated' }
  if (!accountHasSession(account)) return { ok: false, detail: 'no saved c_user + xs session' }
  if (!account.proxy || !parseProxyUrl(account.proxy)) return { ok: false, detail: 'no usable proxy' }
  if (account.proxyExitCountry && account.homeCountry && account.proxyExitCountry !== account.homeCountry) {
    return { ok: false, detail: `proxy exits in ${account.proxyExitCountry}, home is ${account.homeCountry}` }
  }
  const home = homeOf(account)
  if (!home.ok) return { ok: false, detail: home.detail }
  return { ok: true }
}

function spawnEngine(spec: object): EngineAnswer {
  const action = 'method' in spec ? String((spec as { method: unknown }).method) : 'governorStatus' in spec ? 'governorStatus' : ''
  return timedEngineSync(`engine facebook ${action}`.trim(), {}, (trace) => spawnFbk(trace ? { ...spec, trace } : spec), (answer) => answer)
}

function spawnFbk(spec: object): EngineAnswer {
  const dir = mkdtempSync(join(tmpdir(), 'directApi'))
  try {
    const file = join(dir, 'spec.json')
    const body = 'cookies' in spec ? { ...spec, cookies: undefined, cookiesPath: join(dir, 'cookies.txt') } : spec
    if ('cookies' in spec) writeFileSync(join(dir, 'cookies.txt'), spec.cookies as string, { mode: 0o600 })
    writeFileSync(file, JSON.stringify(body), { mode: 0o600 })
    const run = spawnSync(python(), [ENGINE, file], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
    return lastJsonLine(run.stdout || '') ?? { ok: false, code: 'engineNoAnswer', detail: (run.stderr || 'no output').slice(-300) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function runEngine(account: FacebookAccount, spec: EngineSpec): EngineAnswer {
  const routed = engineRoute(account)
  if (!routed.ok) return { ok: false, code: routed.code, detail: routed.detail }
  return spawnEngine({ ...spec, account: account.accountName, route: routed.route, cookies: netscape(cookiesOf(account)) })
}

export function governorStatus(accountName: string): GovernorStatus | null {
  return spawnEngine({ governorStatus: true, account: accountName }).governor ?? null
}

export function outcomeOf<Row>(answer: EngineAnswer<Row>): DirectOutcome<Row> {
  const sessionState = sessionStateOf(answer)
  if (answer.ok) return { ok: true, rows: answer.rows ?? [], sessionState: sessionState ?? 'loggedIn', governor: answer.governor }
  return {
    ok: false,
    code: answer.code ?? 'engineFailed',
    detail: answer.detail ?? 'the direct-API call failed',
    sessionState,
    stop: sessionState === 'checkpoint' || answer.code === 'governorBlocked'
  }
}

export async function recordSessionState(store: AccountStore, account: FacebookAccount, state: SessionState | null, now: Date): Promise<string[]> {
  if (!state) return []
  await store.update('socialAccounts', account.id, { sessionState: state, sessionCheckedAt: now.toISOString() } as never)
  writeLocalSession(account.accountName, state, now)
  const lines = [`Local accounts: ${account.accountName} sessionState ${state} (Facebook's own page, read by the direct-API engine).`]
  if (state === 'checkpoint' && account.status !== 'deactivated') {
    await setStatusAndReplace(store, account, 'deactivated', 'checkpointed', "the direct-API engine's bootstrap read is_checkpointed", now)
    lines.push(`Local accounts: ${account.accountName} is checkpointed, so it is DEACTIVATED and its listings are marked lost.`)
  }
  return lines
}
