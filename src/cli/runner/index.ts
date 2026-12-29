import { chatCommand, cookiesCommand, dmCommand, dmsCommand, followersCommand, followCommand, followsCommand, likeCommand, listCommand, notificationsCommand, ownCommand, postCommand, postsCommand, repostCommand, deleteCommand, queueCommand, quoteCommand, replyCommand, sessionCommand, voiceCommand } from "../twitter/index.ts";
import { accountCommand, accountsCommand } from "../account/index.ts";
import { adsPowerCommand } from "../adsPower/index.ts";
import { localAccountCommand } from "../localAccount/index.ts";
import { workspaceAccountsCommand } from "../accounts/index.ts";
import { credentialsCommand } from "../credentials/index.ts";
import { campaignCommand } from "../campaign/index.ts";
import { conversationCommand, conversationsCommand } from "../conversation/index.ts";
import { errorsCommand, graphCommand } from "../errors/index.ts";
import { captureCommand } from "../capture/index.ts";
import { checkCommand } from "../check/index.ts";
import { launchCommand } from "../launch/index.ts";
import { setupCommand } from "../setup/index.ts";
import { consoleCommand } from "../console/index.ts";
import { lifecycleCommand } from "../lifecycle/index.ts";
import { preflightCommand } from "../preflight/index.ts";
import { listingCommand, listingsCommand } from "../listing/index.ts";
import { connectCommand, doctorCommand, scanCommand, statusCommand } from "../live/index.ts";
import { profileCommand } from "../profile/index.ts";
import { flowCommand } from "../flow/index.ts";
import { hostCommand } from "../host/index.ts";
import { inspectCommand, replCommand } from "../inspect/index.ts";
import { joinCommand } from "../join/index.ts";
import { messengerCommand } from "../messenger/index.ts";
import { discordSecretsCommand } from "../discord/index.ts";
import { searchCommand } from "../search/index.ts";
import { factsCommand, indexCommand } from "../indexPass/index.ts";
import { memoryCommand } from "../memory/index.ts";
import { runtimeCommand } from "../runtime/index.ts";
import { memelordCommand } from "../memelord/index.ts";
import { tregCommand } from "../treg/index.ts";
import { balanceCommand } from "../balance/index.ts";
import { governorCommand } from "../governor/index.ts";
import { sessionsCommand } from "../sessions/index.ts";
import { chatsCommand, messagesCommand, voiceNotesCommand } from "../capabilities/index.ts";
import { watchersCommand } from "../watchers/index.ts";
import { desktopCommand } from "../desktop/index.ts";
import { cloneCommand } from "../clone/index.ts";
import { discordVoiceCommand, instagramVoiceCommand, slackVoiceCommand, twitterVoiceCommand } from "../voiceNote/index.ts";
import { transcribeCommand } from "../transcribe/index.ts";
import { pollCommand } from "../poll/index.ts";
import { proxyCommand } from "../proxy/index.ts";
import { readCommand } from "../read/index.ts";
import { routerCommand } from "../router/index.ts";
import { runsCommand } from "../runs/index.ts";
import { updateCommand } from "../update/index.ts";
import { modelsCommand } from "../models/index.ts";
import { versionCommand } from "../version/index.ts";
import { storageCommand } from "../storage/index.ts";
import { relateCommand } from "../relate/index.ts";
import { peopleCommand } from "../people/index.ts";
import { networkCommand } from "../network/index.ts";
import { timingCommand } from "../timing/index.ts";
import { toolCommand } from "../tool/index.ts";
import { inboxCommand } from "../inbox/index.ts";
import { harnessCommand } from "../harness/index.ts";
import { appHostCommand } from "../appHost/index.ts";
import { mediaCommand } from "../media/index.ts";
import { browsersCommand } from "../browsers/index.ts";
import { browserCommand } from "../browser/index.ts";
import { reportCommand } from "../report/index.ts";
import { jobCommand } from "../job/index.ts";
import { newCommand } from "../new/index.ts";
import { platformCommand } from "../platform/index.ts";
import { publishCommand } from "../publish/index.ts";
import { warmupCommand } from "../warmup/index.ts";
import { watchCommand } from "../watch/index.ts";
import { dispatchWith, runWith } from "./client.ts";
import type { Command, CommandContext } from "./types.ts";
import { redditSearchCommand, redditPostCommand, redditReadCommand, redditReplyCommand, redditSessionCommand, redditVoteCommand } from "../reddit/index.ts";
import { discordAwayCommand, discordRoomCommand, discordChannelsCommand, discordChatsCommand, discordDeleteCommand, discordFriendCommand, discordPostsCommand, discordReadCommand, discordSearchCommand, discordSendCommand, discordServersCommand, discordSessionCommand, discordWatchCommand } from "../discord/index.ts";
import { linkedinConnectCommand, linkedinCookiesCommand, linkedinDeleteCommand, linkedinInboxCommand, linkedinPostsCommand, linkedinLikeCommand, linkedinMessageCommand, linkedinMessagesCommand, linkedinRepostCommand, linkedinPostCommand, linkedinSessionCommand, linkedinSuggestionsCommand } from "../linkedin/index.ts";
import { slackChatsCommand, slackCookiesCommand, slackReadCommand, slackSendCommand, slackSessionCommand, slackWatchCommand, slackWorkspacesCommand } from "../slack/index.ts";
import { instagramCommentCommand, instagramDmsCommand, instagramPostCommand, instagramProfileCommand, instagramSendCommand, instagramSessionCommand, instagramWatchCommand } from "../instagram/index.ts";
import { discordReactCommand, instagramReactCommand, slackReactCommand, twitterReactCommand } from "../react/index.ts";
import { saidByCommand } from "../saidBy/index.ts";
import { tiktokDeleteCommand, tiktokPostCommand, tiktokSessionCommand, tiktokStatsCommand } from "../tiktok/index.ts";
import { tiktokSearchCommand, tiktokScrapeCommand } from "../tiktok/index.ts";
import { youtubeCookiesCommand, youtubeDeleteCommand, youtubePostCommand, youtubeSessionCommand } from "../youtube/index.ts";
import { fiverrSessionCommand } from "../fiverr/index.ts";
import { telegramApiCommand, telegramChatsCommand, telegramGroupCommand, telegramReadCommand, telegramSendCommand, telegramSessionCommand, telegramWatchCommand } from "../telegram/index.ts";
import { gmailChangeCommand, gmailListCommand, gmailReadCommand, gmailReplyCommand, gmailSendCommand, gmailSessionCommand, gmailWatchCommand } from "../gmail/index.ts";

export * from "./helpers/index.ts";
export { ALIASES, createContext, defaultSendInspect, runFast, takeProxyMs } from "./client.ts";
export type { Command, CommandContext, CommandResult, MarketplaceData } from "./types.ts";

export const COMMANDS: Command[] = [
  launchCommand,
  setupCommand,
  consoleCommand,
  credentialsCommand,
  listingsCommand,
  listingCommand,
  accountsCommand,
  accountCommand,
  adsPowerCommand,
  localAccountCommand,
  workspaceAccountsCommand,
  lifecycleCommand,
  preflightCommand,
  doctorCommand,
  connectCommand,
  profileCommand,
  hostCommand,
  inspectCommand,
  replCommand,
  flowCommand,
  warmupCommand,
  joinCommand,
  readCommand,
  pollCommand,
  checkCommand,
  scanCommand,
  statusCommand,
  watchCommand,
  proxyCommand,
  publishCommand,
  campaignCommand,
  conversationsCommand,
  conversationCommand,
  messengerCommand,
  errorsCommand,
  graphCommand,
  captureCommand,
  routerCommand,
  runsCommand,
  storageCommand,
  versionCommand,
  updateCommand,
  modelsCommand,
  relateCommand,
  peopleCommand,
  networkCommand,
  timingCommand,
  toolCommand,
  inboxCommand,
  harnessCommand,
  appHostCommand,
  mediaCommand,
  browsersCommand,
  browserCommand,
  reportCommand,
  jobCommand,
  sessionCommand,
  followsCommand,
  dmsCommand,
  chatCommand,
  cookiesCommand,
  voiceCommand,
  searchCommand,
  indexCommand,
  factsCommand,
  memoryCommand,
  runtimeCommand,
  memelordCommand,
  tregCommand,
  balanceCommand,
  governorCommand,
  sessionsCommand,
  chatsCommand,
  messagesCommand,
  watchersCommand,
  desktopCommand,
  voiceNotesCommand,
  cloneCommand,
  transcribeCommand,
  followersCommand,
  postsCommand,
  ownCommand,
  notificationsCommand,
  replyCommand,
  quoteCommand,
  postCommand,
  likeCommand,
  listCommand,
  repostCommand,
  deleteCommand,
  followCommand,
  dmCommand,
  twitterReactCommand,
  queueCommand,
  newCommand,
  platformCommand,
  redditSessionCommand,
  redditReadCommand,
  redditSearchCommand,
  redditPostCommand,
  redditReplyCommand,
  redditVoteCommand,
  discordSessionCommand,
  discordSecretsCommand,
  discordChatsCommand,
  discordServersCommand,
  discordChannelsCommand,
  discordAwayCommand,
  discordRoomCommand,
  discordPostsCommand,
  discordSearchCommand,
  discordReadCommand,
  discordWatchCommand,
  discordSendCommand,
  discordDeleteCommand,
  discordFriendCommand,
  discordReactCommand,
  discordVoiceCommand,
  linkedinSessionCommand,
  linkedinCookiesCommand,
  linkedinPostCommand,
  linkedinDeleteCommand,
  linkedinSuggestionsCommand,
  linkedinConnectCommand,
  linkedinLikeCommand,
  linkedinRepostCommand,
  linkedinMessageCommand,
  linkedinInboxCommand,
  linkedinPostsCommand,
  linkedinMessagesCommand,
  slackSessionCommand,
  slackWorkspacesCommand,
  slackChatsCommand,
  slackReadCommand,
  slackWatchCommand,
  slackSendCommand,
  slackCookiesCommand,
  slackReactCommand,
  slackVoiceCommand,
  instagramSessionCommand,
  instagramDmsCommand,
  instagramSendCommand,
  instagramWatchCommand,
  instagramPostCommand,
  instagramProfileCommand,
  instagramCommentCommand,
  instagramReactCommand,
  instagramVoiceCommand,
  twitterVoiceCommand,
  tiktokSessionCommand,
  saidByCommand,
  tiktokStatsCommand,
  tiktokPostCommand,
  tiktokDeleteCommand,
  tiktokSearchCommand,
  tiktokScrapeCommand,
  youtubeSessionCommand,
  youtubePostCommand,
  youtubeDeleteCommand,
  youtubeCookiesCommand,
  fiverrSessionCommand,
  telegramSessionCommand,
  telegramChatsCommand,
  telegramReadCommand,
  telegramGroupCommand,
  telegramApiCommand,
  telegramWatchCommand,
  telegramSendCommand,
  gmailSessionCommand,
  gmailListCommand,
  gmailReadCommand,
  gmailSendCommand,
  gmailReplyCommand,
  gmailChangeCommand,
  gmailWatchCommand,
];

export async function runCli(argv: string[], context?: Partial<CommandContext>): Promise<number> {
  return runWith(argv, context, (ctx, rest) => dispatchWith(ctx, rest, COMMANDS));
}
