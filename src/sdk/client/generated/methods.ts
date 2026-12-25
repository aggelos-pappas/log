import type { Method } from "../types.ts"

export interface ToolInputs {
  accountsList: { limit?: number; cursor?: string; json?: boolean }
  adsPowerProfiles: { json?: boolean }
  adsPowerStatus: Record<string, never>
  adsPowerSync: { account?: string; homes?: readonly string[]; json?: boolean }
  adsPowerSyncLive: { account?: string; homes?: readonly string[]; json?: boolean; confirmLive: true }
  balance: { provider?: "subq" | "jina" | "inworld" | "fishAudio" | "assemblyAi" | "parallel" | "treg" | "twoCaptcha" | "byteful"; json?: boolean }
  browserMove: { account?: string; to?: "camoufox" | "brave" | "camouwolf"; all?: boolean; release?: boolean; approvedBy?: string; json?: boolean }
  browserMoveLive: { account?: string; to?: "camoufox" | "brave" | "camouwolf"; all?: boolean; release?: boolean; approvedBy: string; json?: boolean; confirmLive: true }
  browserView: { account: string; json?: boolean }
  browsers: { json?: boolean }
  captureDocs: { platform?: string; noRea?: boolean; waitMs?: number }
  captureHar: { har: string; out?: string; noRea?: boolean; json?: boolean; waitMs?: number }
  captureSettle: { captureDir: string; waitMs?: number }
  chatsList: { account: string; space?: string; limit?: number; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  cloneSpeak: { text: string; provider?: "inworld" | "fishAudio"; model?: string; format?: "mp3" | "wav"; json?: boolean }
  cloneVoice: { provider?: "inworld" | "fishAudio"; from?: readonly string[]; replace?: boolean; json?: boolean }
  cloneVoiceLive: { provider?: "inworld" | "fishAudio"; from?: readonly string[]; replace?: boolean; json?: boolean; confirmLive: true }
  consoleAiClients: { client?: "claudeCode" | "codex" | "opencode" | "hermes" | "grok" | "antigravity"; json?: boolean }
  consoleConnections: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  consoleEvents: { kind?: string; status?: "recorded" | "succeeded" | "failed" | "unknown"; by?: "you" | "log" | "them"; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; page?: number; pageSize?: number; json?: boolean }
  consolePlatforms: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  consoleSettings: { json?: boolean }
  consoleStart: { json?: boolean }
  consoleUsage: { days?: "1" | "7" | "30"; json?: boolean }
  credentialsRead: { provider: "adsPower" | "brave" | "camouwolf"; json?: boolean }
  desktopBuild: { json?: boolean }
  desktopInstall: { json?: boolean }
  desktopMute: { chat: string; undo?: boolean; json?: boolean }
  desktopStart: { json?: boolean }
  desktopStatus: { json?: boolean }
  desktopStop: { json?: boolean }
  discordAwayAdd: { account: string; server: string; channel?: string; by: string; json?: boolean }
  discordAwayLook: { account: string; json?: boolean }
  discordAwayOff: { account: string; by: string; json?: boolean }
  discordAwayOn: { account: string; by: string; json?: boolean }
  discordAwayRemove: { account: string; server: string; channel?: string; by: string; json?: boolean }
  discordAwayStatus: { account: string; json?: boolean }
  discordChannels: { account: string; server: string; json?: boolean }
  discordChats: { account: string; kind?: readonly string[]; name?: string; json?: boolean }
  discordDelete: { account: string; channel: string; message: readonly string[]; approvedBy?: string; json?: boolean }
  discordDeleteLive: { account: string; channel: string; message: readonly string[]; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordFriend: { account: string; userId: readonly string[]; approvedBy?: string; json?: boolean }
  discordFriendLive: { account: string; userId: readonly string[]; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordPosts: { account: string; channel: string; limit?: number; archived?: boolean; json?: boolean }
  discordReact: { account: string; channel: string; message: string; emoji: string; remove?: boolean; approvedBy?: string; json?: boolean }
  discordReactLive: { account: string; channel: string; message: string; emoji: string; remove?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordRead: { account: string; channel: string; limit?: number; after?: string; before?: string; noMedia?: boolean; json?: boolean; waitMs?: number }
  discordRoomJoin: { account: string; server?: string; room?: string; chat?: string; approvedBy?: string; json?: boolean }
  discordRoomJoinLive: { account: string; server?: string; room?: string; chat?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordRoomLeave: { account: string; approvedBy?: string; json?: boolean }
  discordRoomLeaveLive: { account: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordRoomStatus: { account: string; json?: boolean }
  discordSearch: { account: string; server?: string; with?: string; query: string; channel?: string; from?: string; limit?: number; json?: boolean }
  discordSend: { account: string; channel?: string; userId?: string; text: string; approvedBy?: string; file?: readonly string[]; brief?: boolean; replyTo?: string; asOne?: boolean; overGate?: boolean; followUp?: boolean; json?: boolean }
  discordSendLive: { account: string; channel?: string; userId?: string; text: string; approvedBy: string; file?: readonly string[]; brief?: boolean; replyTo?: string; asOne?: boolean; overGate?: boolean; followUp?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  discordServers: { account: string; json?: boolean }
  discordSessionCheck: { account: string; json?: boolean }
  discordVoice: { account: string; channel: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy?: string; json?: boolean }
  discordVoiceLive: { account: string; channel: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  discordWatch: { account: string; channel?: string; seconds?: number; inbox?: boolean; json?: boolean; waitMs?: number }
  errors: { layer?: "account" | "listing" | "photo" | "form" | "captcha" | "runtime" | "store" | "proxyVendor" | "auth" | "profile" | "tool"; code?: string; json?: boolean; markdown?: boolean }
  facebookAccountResave: { account: string; from: string }
  facebookAccountResetOpens: { account: string; reason?: string }
  facebookAccountShow: { account: string; json?: boolean }
  facebookAccountStatus: { account: string; status: "ACTIVE" | "WARMING" | "LIMITED" | "PAUSED" | "NEEDS_LOGIN" | "CHECKPOINT" | "RESTRICTED" | "BANNED" | "DEAD" | "DEACTIVATED"; reason?: string; detail?: string }
  facebookAccounts: { json?: boolean }
  facebookCampaignFill: { campaign: string; from: string; accounts: number; waitMs?: number }
  facebookCampaignHeal: { campaign: string; waitMs?: number }
  facebookCampaignRun: { campaign: string; waitMs?: number }
  facebookCampaignRunLive: { campaign: string; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookCampaignShow: { campaign: string; json?: boolean; waitMs?: number }
  facebookCheck: { account: string; json?: boolean; waitMs?: number }
  facebookConnect: { account: string; wait?: number; noPrompt?: boolean; now?: boolean; waitMs?: number }
  facebookConversationLead: { id: string; status: "NEW" | "CONTACTED" | "QUALIFIED" | "BOOKED" | "LOST" | "SPAM" }
  facebookConversationLink: { id: string; listing: string }
  facebookConversationRead: { id: string }
  facebookConversationRecord: { account: string; file: string }
  facebookConversationShow: { id: string; json?: boolean }
  facebookConversations: { account?: string; listing?: string; json?: boolean }
  facebookDoctor: { json?: boolean; waitMs?: number }
  facebookFlowDeletePost: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowDeletePostLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowGroupHeaderMenus: { account: string; groupId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowGroupHeaderMenusLive: { account: string; groupId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowGroupMembers: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowGroupMembersLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowGroupPostComments: { account: string; groupId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowGroupPostCommentsLive: { account: string; groupId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowGroupPostDialog: { account: string; groupId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowGroupPostDialogLive: { account: string; groupId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowGroupTabs: { account: string; groupId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowGroupTabsLive: { account: string; groupId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowLanguageEnglish: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowLanguageEnglishLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowMarketplaceListingDelete: { account: string; listingTitle: string; listingId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowMarketplaceListingDeleteLive: { account: string; listingTitle: string; listingId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowMarketplaceListingPublish: { account: string; location: string; photo1: string; photo2: string; title: string; price: string; description: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowMarketplaceListingPublishLive: { account: string; location: string; photo1: string; photo2: string; title: string; price: string; description: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowMessengerPinCreate: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowMessengerPinCreateLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowPostComment: { account: string; comment: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowPostCommentLive: { account: string; comment: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowProfilePhotoPost: { account: string; photo: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowProfilePhotoPostLive: { account: string; photo: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowProfilePost: { account: string; text: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowProfilePostLive: { account: string; text: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookFlowProfileSetup: { account: string; profilePhoto: string; coverPhoto: string; firstName: string; lastName: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowProfileSetupLive: { account: string; profilePhoto: string; coverPhoto: string; firstName: string; lastName: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowWarmupCreateAccessCheck: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowWarmupCreateAccessCheckLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowWarmupFeedBrowse: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowWarmupFeedBrowseLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowWarmupMarketplaceBrowse: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowWarmupMarketplaceBrowseLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowWarmupMessagesVisit: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowWarmupMessagesVisitLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookFlowWarmupSellingVisit: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  facebookFlowWarmupSellingVisitLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookHostSend: { event: "PERSON_DONE" | "PAUSE" | "RESUME" | "SHUTDOWN" | "LOST"; account: string; waitMs?: number }
  facebookHostStart: { account: string; now?: boolean; gapSeconds?: number; watchMinutes?: number; proxyMs?: number; waitMs?: number }
  facebookHostStartLive: { account: string; live?: boolean; likes?: boolean; now?: boolean; gapSeconds?: number; watchMinutes?: number; proxyMs?: number; confirmLive: true; waitMs?: number }
  facebookHostStatus: { account?: string; waitMs?: number }
  facebookJoinGroup: { account: string; group: string; show?: boolean; answer?: boolean; set?: Readonly<Record<string, string>>; agree?: boolean; fill?: boolean; submit?: boolean; json?: boolean; waitMs?: number }
  facebookJoinGroupLive: { account: string; group: string; show?: boolean; answer?: boolean; set?: Readonly<Record<string, string>>; agree?: boolean; fill?: boolean; submit?: boolean; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookLifecycle: { account?: string; json?: boolean }
  facebookLifecycleStates: Record<string, never>
  facebookLifecycleStatesLive: { confirmLive: true }
  facebookListing: { id: string; json?: boolean }
  facebookListingCreate: { account: string; file: string; json?: boolean }
  facebookListingLint: { file: string; json?: boolean }
  facebookListingRemove: { listing: string; now?: boolean; json?: boolean }
  facebookListingRemoveLive: { listing: string; now?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  facebookListingSweep: { json?: boolean }
  facebookListingSweepLive: { json?: boolean; confirmLive: true }
  facebookListings: { status?: "DRAFT" | "READY" | "PUBLISHING" | "UNCONFIRMED" | "FAILED" | "BLOCKED" | "REMOVED" | "ACCOUNT_LOST" | "REPLACED" | "ACTIVE" | "UNDER_REVIEW" | "DUPLICATE_TAKEDOWN" | "DELETED_BY_FB" | "POLICY_VIOLATION" | "COMMERCE_BAN" | "CHECKPOINT_REQUIRED" | "SOLD" | "RETRY_EXHAUSTED" | "UNKNOWN"; account?: string; campaign?: string; json?: boolean }
  facebookPoll: { group?: string; account?: string; howLong?: string; request?: string; waitMs?: number }
  facebookPreflight: { account?: string; homes?: readonly string[]; noProxy?: boolean; json?: boolean }
  facebookPreflightLive: { account?: string; homes?: readonly string[]; noProxy?: boolean; json?: boolean; confirmLive: true }
  facebookProfileSetup: { account: string; json?: boolean; waitMs?: number }
  facebookProfileSetupLive: { account: string; json?: boolean; confirmLive: true; waitMs?: number }
  facebookPublish: { listing: string; formUrl?: string; now?: boolean; json?: boolean; proxyMs?: number; waitMs?: number }
  facebookPublishLive: { listing: string; formUrl?: string; now?: boolean; json?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  facebookReadGroup: { account: string; group: string; scrolls?: number; commentPosts?: number; show?: boolean; json?: boolean; waitMs?: number }
  facebookReadGroupLive: { account: string; group: string; scrolls?: number; commentPosts?: number; show?: boolean; json?: boolean; confirmLive: true; waitMs?: number }
  facebookReadMembers: { account: string; group: string; count: number; secondsPerScroll?: number; maxScrolls?: number; owners?: boolean; json?: boolean; waitMs?: number }
  facebookScan: { account: string; json?: boolean; waitMs?: number }
  facebookStatus: { listingId: string; account: string; json?: boolean; waitMs?: number }
  facebookWatch: { account: string; checks?: number; interval?: number; json?: boolean; waitMs?: number }
  fiverrSessionCheck: { account: string; json?: boolean }
  flowDocs: { name: string; waitMs?: number }
  flowFromInspect: { runDir: string; name: string; summary?: string; rename?: Readonly<Record<string, string>>; waitMs?: number }
  flowList: { waitMs?: number }
  flowRun: { name: string; account: string; set?: Readonly<Record<string, string>>; now?: boolean; proxyMs?: number; json?: boolean; waitMs?: number }
  flowRunLive: { name: string; account: string; set?: Readonly<Record<string, string>>; now?: boolean; proxyMs?: number; json?: boolean; confirmLive: true; waitMs?: number }
  flowShow: { name: string; waitMs?: number }
  gmailChange: { account: string; thread: string; to: "read" | "unread" | "archive" | "inbox" | "trash" | "star" | "unstar" | "notSpam"; approvedBy?: string; json?: boolean }
  gmailChangeLive: { account: string; thread: string; to: "read" | "unread" | "archive" | "inbox" | "trash" | "star" | "unstar" | "notSpam"; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  gmailList: { account: string; query?: string; limit?: number; page?: number; json?: boolean }
  gmailRead: { account: string; thread: string; quotes?: boolean; saveTo?: string; json?: boolean }
  gmailReply: { account: string; thread: string; text: string; all?: boolean; file?: readonly string[]; draft?: boolean; overGate?: boolean; approvedBy?: string; json?: boolean }
  gmailReplyLive: { account: string; thread: string; text: string; all?: boolean; file?: readonly string[]; draft?: boolean; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  gmailSend: { account: string; to: readonly string[]; subject: string; text: string; cc?: readonly string[]; bcc?: readonly string[]; file?: readonly string[]; draft?: boolean; overGate?: boolean; approvedBy?: string; json?: boolean }
  gmailSendLive: { account: string; to: readonly string[]; subject: string; text: string; cc?: readonly string[]; bcc?: readonly string[]; file?: readonly string[]; draft?: boolean; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  gmailSessionCheck: { account: string; json?: boolean }
  gmailWatch: { account: string; seconds?: number; inbox?: boolean; json?: boolean; waitMs?: number }
  governorReset: { platform: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account: string; by: string; reason?: string; json?: boolean }
  governorResetLaunches: { account: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; by: string; reason?: string; json?: boolean }
  governorShow: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  graph: { machine: "publish" | "monitor" }
  harnessOff: { by: string; json?: boolean }
  harnessOn: { by: string; json?: boolean }
  harnessStatus: { json?: boolean }
  inboxActions: { platform?: string; account?: string; chat?: string; limit?: number; json?: boolean }
  inboxClaim: { platform: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account: string; chat: string; event?: string; json?: boolean }
  inboxClaims: { json?: boolean }
  inboxIgnore: { platform: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; server?: string; chat?: string; by: string; undo?: boolean; json?: boolean }
  inboxIgnored: { json?: boolean }
  inboxLabel: { platform: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account: string; chat?: string; as?: "warming" | "readyToAsk" | "askedWaiting" | "friend" | "client" | "cold" | "skip"; who?: string; where?: string; by: string; undo?: boolean; json?: boolean }
  inboxLabelQueue: { platform?: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account?: string; limit?: number; json?: boolean }
  inboxLabelTeach: { platform?: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account?: string; limit?: number; apply?: boolean; json?: boolean }
  inboxLabelTrain: { json?: boolean }
  inboxLabels: { label?: "warming" | "readyToAsk" | "askedWaiting" | "friend" | "client" | "cold" | "skip"; who?: string; where?: string; platform?: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account?: string; limit?: number; json?: boolean }
  inboxOutcomes: { platform?: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account?: string; feelings?: boolean; json?: boolean }
  inboxPending: { reader: string; json?: boolean }
  inboxQuiet: { minutes: number; by: string; json?: boolean }
  inboxRelease: { platform: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account: string; chat: string; json?: boolean }
  inboxResume: { platform: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account: string; by: string; json?: boolean }
  inboxSessions: { json?: boolean }
  inboxWaiting: { platform?: "twitter" | "discord" | "slack" | "instagram" | "telegram" | "gmail"; account?: string; limit?: number; tail?: number; oldest?: boolean; json?: boolean }
  inspectFinding: { step?: string; point?: string; evidence?: string; explain?: string; fixes?: number; fix?: string; account?: string; waitMs?: number }
  inspectGoal: { set?: string; account?: string; json?: boolean; waitMs?: number }
  inspectMap: { runDir?: string; all?: boolean; waitMs?: number }
  inspectRead: { stepFolder: string; account: string; goal?: string; json?: boolean; waitMs?: number }
  inspectSessions: { waitMs?: number }
  inspectStart: { account: string; url?: string; now?: boolean; noIdleMouse?: boolean; detach?: boolean; goal?: string; window?: "hidden" | "visible"; ownerDriven?: boolean; ownerSignsIn?: boolean; proxyMs?: number; waitMs?: number }
  instagramComment: { account: string; post: string; text: string; approvedBy?: string; json?: boolean }
  instagramCommentDelete: { account: string; post: string; id: string; approvedBy?: string; json?: boolean }
  instagramCommentDeleteLive: { account: string; post: string; id: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramCommentLive: { account: string; post: string; text: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramDms: { account: string; with?: string; limit?: number; json?: boolean }
  instagramPost: { account: string; video: string; caption: string; cover?: string; tag?: readonly string[]; aiLabel?: boolean; approvedBy?: string; json?: boolean }
  instagramPostLive: { account: string; video: string; caption: string; cover?: string; tag?: readonly string[]; aiLabel?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramProfileEdit: { account: string; name?: string; bio?: string; link?: string; username?: string; approvedBy?: string; json?: boolean }
  instagramProfileEditLive: { account: string; name?: string; bio?: string; link?: string; username?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramProfileShow: { account: string; json?: boolean }
  instagramReact: { account: string; thread: string; message: string; emoji: string; remove?: boolean; approvedBy?: string; json?: boolean }
  instagramReactLive: { account: string; thread: string; message: string; emoji: string; remove?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramSend: { account: string; with: string; text?: string; photo?: string; asOne?: boolean; overGate?: boolean; approvedBy?: string; json?: boolean }
  instagramSendLive: { account: string; with: string; text?: string; photo?: string; asOne?: boolean; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramSessionCheck: { account: string; json?: boolean }
  instagramVoice: { account: string; with: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy?: string; json?: boolean }
  instagramVoiceLive: { account: string; with: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  instagramWatch: { account: string; seconds?: number; inbox?: boolean; json?: boolean; waitMs?: number }
  jobCancel: { jobId: string }
  jobList: { json?: boolean }
  jobStatus: { jobId: string; afterLine?: number; waitMs?: number; json?: boolean }
  linkedinConnect: { account: string; profile: string; approvedBy?: string; json?: boolean }
  linkedinConnectLive: { account: string; profile: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinDelete: { account: string; activity: string; approvedBy?: string; json?: boolean }
  linkedinDeleteLive: { account: string; activity: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinInbox: { account: string; json?: boolean }
  linkedinLike: { account: string; post: string; approvedBy?: string; json?: boolean }
  linkedinLikeLive: { account: string; post: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinMessage: { account: string; with?: string; conversation?: string; text: string; asOne?: boolean; approvedBy?: string; json?: boolean }
  linkedinMessageLive: { account: string; with?: string; conversation?: string; text: string; asOne?: boolean; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinMessages: { account: string; with?: string; conversation?: string; json?: boolean }
  linkedinPost: { account: string; text: string; image?: string; video?: string; approvedBy?: string; json?: boolean }
  linkedinPostLive: { account: string; text: string; image?: string; video?: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinPosts: { account: string; limit?: number; views?: boolean; json?: boolean }
  linkedinRepost: { account: string; post: string; approvedBy?: string; json?: boolean }
  linkedinRepostLive: { account: string; post: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  linkedinSessionCheck: { account: string; json?: boolean }
  linkedinSessionScripts: { account: string; json?: boolean }
  linkedinSuggestions: { account: string; json?: boolean }
  localAccountAdd: { platform: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account: string; browser?: "camoufox" | "adsPower" | "brave" | "camouwolf"; adsPower?: string; proxy?: string; home?: string; city?: string }
  localAccountList: { json?: boolean }
  mediaDescribe: { path: string; wait?: number; json?: boolean }
  mediaDescriber: { json?: boolean }
  mediaStatus: { json?: boolean }
  mediaView: { id: string; json?: boolean }
  memelordSearch: { query: readonly string[]; type?: "meme" | "video" | "sticker"; method?: "context" | "combined" | "media" | "fulltext" | "fuzzy"; limit?: number; noTaste?: boolean; json?: boolean }
  memelordTaste: { build?: boolean; from?: string; json?: boolean }
  memelordTemplate: { id: string; json?: boolean }
  memelordTools: { category?: "imageToImage" | "imageTextToImage" | "textToImage"; json?: boolean }
  memelordTrending: { limit?: number; media?: "image" | "video"; json?: boolean }
  memoryRemember: { text: readonly string[]; title?: string; tags?: readonly string[]; json?: boolean }
  memorySearch: { query: readonly string[]; kind?: "rule" | "section" | "skill" | "doc" | "infra" | "memory" | "pageState" | "account" | "note"; limit?: number; json?: boolean }
  memoryShow: { key: string; json?: boolean }
  memorySync: { noAccounts?: boolean; json?: boolean }
  messagesReact: { account: string; chat: string; message: string; emoji: string; space?: string; approvedBy?: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; waitMs?: number }
  messagesReactLive: { account: string; chat: string; message: string; emoji: string; space?: string; approvedBy: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; confirmLive: true; waitMs?: number }
  messagesRead: { account: string; chat: string; space?: string; limit?: number; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; waitMs?: number }
  messagesSend: { account: string; chat: string; text: string; space?: string; asOne?: boolean; brief?: boolean; overGate?: boolean; approvedBy?: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; waitMs?: number }
  messagesSendLive: { account: string; chat: string; text: string; space?: string; asOne?: boolean; brief?: boolean; overGate?: boolean; approvedBy: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; confirmLive: true; waitMs?: number }
  messagesWatch: { account: string; chat?: string; space?: string; seconds?: number; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; waitMs?: number }
  models: { approvedBy?: string; json?: boolean }
  modelsLive: { approvedBy: string; json?: boolean; confirmLive: true }
  networkImport: { from?: string; account?: string; json?: boolean }
  networkStatus: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  newPlatform: { name: string; label?: string; accountPlatform?: string; library?: string; sessionCookies?: readonly string[]; cookieDomain?: string; hosts?: readonly string[]; home?: string; noProxy?: boolean; noBrowser?: boolean; json?: boolean }
  newPlatformLive: { name: string; label?: string; accountPlatform?: string; library?: string; sessionCookies?: readonly string[]; cookieDomain?: string; hosts?: readonly string[]; home?: string; noProxy?: boolean; noBrowser?: boolean; json?: boolean; confirmLive: true }
  people: { json?: boolean }
  peopleBots: { platform?: string; json?: boolean }
  peopleDescribe: { who?: string; limit?: number; person?: string; threads?: number; noLlm?: boolean; again?: boolean; json?: boolean }
  peopleDifferent: { first: string; second: string; approvedBy?: string; json?: boolean }
  peopleFacts: { who: string; all?: boolean; json?: boolean }
  peopleFactsExtract: { who?: string; since?: string; limit?: number; platform?: string; json?: boolean }
  peopleFactsRecall: { question: string; limit?: number; json?: boolean }
  peopleHate: { who: string; reason?: string; by?: string; json?: boolean }
  peopleHated: { json?: boolean }
  peopleLabelled: { labels?: readonly string[]; group?: string; followsMe?: boolean; notMessaged?: boolean; stale?: boolean; limit?: number; json?: boolean }
  peopleLink: { identities: readonly string[]; approvedBy?: string; name?: string; evidence?: string; json?: boolean }
  peopleShow: { who: string; json?: boolean }
  peopleSuggest: { limit?: number; check?: boolean; json?: boolean }
  peopleUnhate: { who: string; by?: string; json?: boolean }
  peopleUnlink: { identity: string; approvedBy?: string; json?: boolean }
  platformSchema: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; thing?: string; json?: boolean }
  proxyAssign: { account?: string; missing?: boolean; vendor?: "twoCaptcha" | "byteful"; city?: string; region?: string; anyCity?: boolean; minutes?: number; socks5?: boolean }
  proxyBalance: { json?: boolean }
  proxyCheck: { account: string; json?: boolean }
  proxyStatic: { json?: boolean }
  redditPost: { account: string; subreddit: string; title: string; text?: string; flair?: string; approvedBy?: string; json?: boolean }
  redditPostLive: { account: string; subreddit: string; title: string; text?: string; flair?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  redditReadHome: { account: string; json?: boolean; waitMs?: number }
  redditReadPost: { account: string; url: string; limit?: number; json?: boolean; waitMs?: number }
  redditReadPosts: { account: string; subreddit: string; days?: number; linksTo?: string; json?: boolean; waitMs?: number }
  redditReadSubreddits: { account: string; query: string; json?: boolean; waitMs?: number }
  redditReply: { account: string; url: string; text: string; comment?: string; approvedBy?: string; json?: boolean }
  redditReplyLive: { account: string; url: string; text: string; comment?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  redditSessionCheck: { account: string; json?: boolean }
  redditVote: { account: string; url?: string; target?: string; direction?: "up" | "down" | "none"; approvedBy?: string; json?: boolean }
  redditVoteLive: { account: string; url?: string; target?: string; direction?: "up" | "down" | "none"; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  relateAsk: { text: string; json?: boolean }
  relateBuild: { json?: boolean }
  relateQuery: { cypher: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  relateStatus: { owner?: string; json?: boolean }
  relateVerify: { json?: boolean }
  repl: { action: "goto" | "snapshot" | "click" | "clickEach" | "type" | "press" | "solve" | "upload" | "signIn" | "code" | "back" | "wait" | "stop" | "pin" | "clickRole" | "fillRole" | "uploadRole" | "waitRole" | "rowMenu" | "highlight" | "scroll" | "scrollIn" | "openAny" | "clickAny" | "closeTab" | "nextPost" | "likePost" | "postButton" | "dwell" | "saveState" | "pageText" | "sellLocation" | "setLocation" | "clearSession"; values?: readonly string[]; live?: boolean; newPlatform?: string; goal?: string; timeout?: number; account?: string; quick?: boolean; json?: boolean; confirmLive?: boolean; waitMs?: number }
  reportData: { source: "twitterDmsBySender" | "dmsBySender" | "identityProfile" | "waitingOnYou"; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account?: string; since?: string; limit?: number; userId?: string; handle?: string; json?: boolean }
  routerIndex: { apply?: boolean; json?: boolean }
  runsExchanges: Record<string, never>
  runsList: { json?: boolean }
  runsPrune: { before?: string }
  runsPruneLive: { before?: string; confirmLive: true }
  runsSpace: Record<string, never>
  saidBy: { name?: string; limit?: number; json?: boolean }
  search: { query: string; limit?: number; fusion?: string; platform?: string; account?: string; with?: string; after?: string; kind?: string; server?: string; channel?: string; full?: boolean; json?: boolean }
  searchBench: { rounds?: number; json?: boolean }
  searchIndex: { platform?: string; account?: string; saved?: boolean; rebuild?: boolean; json?: boolean }
  sessionsCheck: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account?: string; json?: boolean; waitMs?: number }
  sessionsSignIn: { account: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; route?: "browser" | "cookies"; done?: boolean; wait?: number; open?: boolean; json?: boolean; waitMs?: number }
  setup: { json?: boolean; dryRun?: boolean; platforms?: readonly string[]; extensions?: readonly string[]; harnesses?: readonly string[]; config?: string }
  slackChats: { account: string; workspace?: string; limit?: number; json?: boolean }
  slackReact: { account: string; chat: string; message: string; emoji: string; workspace?: string; remove?: boolean; approvedBy?: string; json?: boolean }
  slackReactLive: { account: string; chat: string; message: string; emoji: string; workspace?: string; remove?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  slackRead: { account: string; chat: string; workspace?: string; limit?: number; json?: boolean; waitMs?: number }
  slackSend: { account: string; chat: string; text: string; workspace?: string; approvedBy?: string; asOne?: boolean; json?: boolean }
  slackSendLive: { account: string; chat: string; text: string; workspace?: string; approvedBy: string; asOne?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  slackSessionCheck: { account: string; workspace?: string; json?: boolean }
  slackVoice: { account: string; chat: string; text: string; workspace?: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy?: string; json?: boolean }
  slackVoiceLive: { account: string; chat: string; text: string; workspace?: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  slackWatch: { account: string; workspace?: string; chat?: string; seconds?: number; inbox?: boolean; json?: boolean; waitMs?: number }
  slackWorkspaces: { account: string; json?: boolean }
  storageRebuild: { json?: boolean }
  storageRebuildLive: { json?: boolean; confirmLive: true }
  storageStatus: { json?: boolean }
  storageVerify: { json?: boolean }
  telegramApiCall: { account: string; method: string; params?: string; approvedBy?: string; json?: boolean }
  telegramApiCallLive: { account: string; method: string; params?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  telegramApiMethods: { search?: string; json?: boolean }
  telegramChats: { account: string; limit?: number; archived?: boolean; json?: boolean }
  telegramFlowChatsRead: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  telegramFlowChatsReadLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  telegramFlowOpen: { account: string; now?: boolean; proxyMs?: number; waitMs?: number }
  telegramFlowOpenLive: { account: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number }
  telegramGroupInfo: { account: string; chat: string; json?: boolean }
  telegramGroupJoin: { account: string; chat: string; approvedBy?: string; json?: boolean }
  telegramGroupJoinLive: { account: string; chat: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  telegramGroupLeave: { account: string; chat: string; approvedBy?: string; json?: boolean }
  telegramGroupLeaveLive: { account: string; chat: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  telegramRead: { account: string; chat: string; limit?: number; offsetId?: number; json?: boolean }
  telegramSend: { account: string; chat: string; text: string; asOne?: boolean; approvedBy?: string; json?: boolean }
  telegramSendLive: { account: string; chat: string; text: string; asOne?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  telegramSessionCheck: { account: string; json?: boolean }
  telegramSessionImport: { account: string; from?: string; json?: boolean }
  telegramSessionInfo: { account: string; json?: boolean }
  telegramSessionSignIn: { account: string; phone?: string; code?: string; password?: string; approvedBy?: string; json?: boolean }
  telegramSessionSignInLive: { account: string; phone?: string; code?: string; password?: string; approvedBy: string; json?: boolean; confirmLive: true }
  telegramWatch: { account: string; seconds?: number; inbox?: boolean; json?: boolean; waitMs?: number }
  tiktokDelete: { account: string; id: string; approvedBy?: string; json?: boolean }
  tiktokDeleteLive: { account: string; id: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  tiktokFlowDelete: { account: string; caption: string; now?: boolean; proxyMs?: number; waitMs?: number }
  tiktokFlowDeleteLive: { account: string; caption: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  tiktokFlowPost: { account: string; video: string; fileName: string; caption: string; now?: boolean; proxyMs?: number; waitMs?: number }
  tiktokFlowPostLive: { account: string; video: string; fileName: string; caption: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  tiktokPost: { account: string; video: string; caption: string; visibility?: string; approvedBy?: string; json?: boolean }
  tiktokPostLive: { account: string; video: string; caption: string; visibility?: string; approvedBy?: string; json?: boolean; confirmLive: true; playHandle?: string }
  tiktokScrape: { account: string; query?: string; url?: string; limit?: number; pages?: number; output?: string; json?: boolean }
  tiktokSearch: { account: string; query: string; limit?: number; pages?: number; json?: boolean }
  tiktokSessionCheck: { account: string; json?: boolean }
  tiktokStats: { account: string; limit?: number; json?: boolean }
  timing: { tool?: string; hours?: number; stages?: number; top?: number; all?: boolean; call?: string; turns?: boolean; landed?: boolean; json?: boolean }
  toolHealth: { days?: number; json?: boolean }
  toolScaffold: { name?: string; summary?: string; acts?: boolean; flags?: readonly string[]; area?: string; asks?: readonly string[]; guide?: string; json?: boolean }
  toolScaffoldLive: { name?: string; summary?: string; acts?: boolean; flags?: readonly string[]; area?: string; asks?: readonly string[]; guide?: string; json?: boolean; confirmLive: true }
  transcribe: { platform?: "twitter" | "discord"; account?: string; list?: boolean; noIndex?: boolean; json?: boolean }
  transcribeCatchUp: { approve?: boolean; retryFailed?: boolean; json?: boolean }
  transcribeFile: { path: string; json?: boolean }
  tregCall: { id: string; params?: string; path?: string; method?: string; data?: string; await?: boolean; maxItems?: number; fields?: readonly string[]; where?: readonly string[]; raw?: boolean; approvedBy?: string; json?: boolean }
  tregCallLive: { id: string; params?: string; path?: string; method?: string; data?: string; await?: boolean; maxItems?: number; fields?: readonly string[]; where?: readonly string[]; raw?: boolean; approvedBy?: string; json?: boolean; confirmLive: true }
  tregGet: { id: string; json?: boolean }
  tregSearch: { query: readonly string[]; limit?: number; json?: boolean }
  twitterDelete: { account: string; tweet: string; approvedBy?: string; force?: boolean; json?: boolean }
  twitterDeleteLive: { account: string; tweet: string; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterDm: { account: string; userId: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; asOne?: boolean; overGate?: boolean; followUp?: boolean; approvedBy?: string; force?: boolean; json?: boolean }
  twitterDmLive: { account: string; userId: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; asOne?: boolean; overGate?: boolean; followUp?: boolean; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterDms: { account: string; limit?: number; waiting?: boolean; with?: string; conversation?: string; full?: boolean; force?: boolean; json?: boolean }
  twitterFollow: { account: string; userId: string; approvedBy?: string; force?: boolean; json?: boolean }
  twitterFollowLive: { account: string; userId: string; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterFollowers: { account: string; limit?: number; json?: boolean }
  twitterFollows: { account: string; handles: readonly string[]; json?: boolean }
  twitterLike: { account: string; tweet: string; approvedBy?: string; force?: boolean; json?: boolean }
  twitterLikeLive: { account: string; tweet: string; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterListAdd: { account: string; list: string; handle?: string; userId?: string; approvedBy?: string; json?: boolean }
  twitterListAddLive: { account: string; list: string; handle?: string; userId?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  twitterListCreate: { account: string; name: string; description?: string; private?: boolean; approvedBy?: string; json?: boolean }
  twitterListCreateLive: { account: string; name: string; description?: string; private?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  twitterListShow: { account: string; json?: boolean }
  twitterNotifications: { account: string; type?: "likes" | "reposts" | "replies" | "quotes" | "follows" | "all"; since?: string; post?: string; full?: boolean; pages?: number; stored?: boolean; limit?: number; json?: boolean }
  twitterOwn: { account: string; with?: string; json?: boolean }
  twitterPost: { account: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy?: string; force?: boolean; json?: boolean }
  twitterPostLive: { account: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterPosts: { account: string; user: string; limit?: number; media?: boolean; json?: boolean }
  twitterQueueAdd: { queue: string; targets: string; action?: "reply" | "quote" | "dm" | "voice"; by: string; window?: string; minGap?: number; waitMs?: number }
  twitterQueueApprove: { queue: string; by: string; waitMs?: number }
  twitterQueueBuild: { targets: string; variations?: readonly string[]; out: string; account: string; action?: "reply" | "quote" | "dm" | "voice"; seed?: number; waitMs?: number }
  twitterQueueCheck: { queue: string; skipXChatCheck?: boolean; json?: boolean; waitMs?: number }
  twitterQueueEdit: { queue: string; n: number; text: string; by: string; window?: string; waitMs?: number }
  twitterQueueNudge: { queue: string; replies?: number; waitMs?: number }
  twitterQueuePlan: { queue: string; window: string; limit?: number; start?: string; minGap?: number; like?: boolean; likeChance?: number; waitMs?: number }
  twitterQueueRun: { queue: string; alertChannel?: string; alertReplyTo?: string; alertMention?: readonly string[]; force?: boolean; keepOpen?: boolean; json?: boolean; waitMs?: number }
  twitterQueueRunLive: { queue: string; alertChannel?: string; alertReplyTo?: string; alertMention?: readonly string[]; force?: boolean; keepOpen?: boolean; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
  twitterQueueShow: { queue: string; json?: boolean; waitMs?: number }
  twitterQueueStatus: { queue: string; json?: boolean; waitMs?: number }
  twitterQuote: { account: string; tweet: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy?: string; force?: boolean; json?: boolean }
  twitterQuoteLive: { account: string; tweet: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterReact: { account: string; chat: string; message: string; emoji: string; remove?: boolean; approvedBy?: string; json?: boolean }
  twitterReactLive: { account: string; chat: string; message: string; emoji: string; remove?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  twitterReply: { account: string; tweet: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy?: string; force?: boolean; json?: boolean }
  twitterReplyLive: { account: string; tweet: string; text: string; skipStyleCheck?: boolean; media?: readonly string[]; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterRepost: { account: string; tweet: string; approvedBy?: string; force?: boolean; json?: boolean }
  twitterRepostLive: { account: string; tweet: string; approvedBy: string; force?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  twitterSessionCheck: { account: string; json?: boolean }
  twitterSessionWebClient: { account: string; json?: boolean }
  twitterVoice: { account: string; with: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy?: string; json?: boolean }
  twitterVoiceLive: { account: string; with: string; text: string; provider?: "inworld" | "fishAudio"; ownersWords?: boolean; translationOf?: string; language?: string; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  updateLog: { to?: string; track?: "stable" | "nightly"; approvedBy?: string; json?: boolean }
  updateLogLive: { to?: string; track?: "stable" | "nightly"; approvedBy: string; json?: boolean; confirmLive: true }
  version: { check?: boolean; json?: boolean }
  voice: { to: string; text?: string; options?: readonly string[]; context?: string; with?: string; spoken?: boolean; publicReply?: boolean; json?: boolean }
  voiceAiIndex: { json?: boolean }
  voiceCalibrate: { count?: number; json?: boolean }
  voiceIndex: { json?: boolean }
  voiceNotesSend: { account: string; chat: string; text: string; space?: string; approvedBy?: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  voiceNotesSendLive: { account: string; chat: string; text: string; space?: string; approvedBy: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean; confirmLive: true }
  voiceTrain: { fresh?: number; spend?: number; drafts?: string; json?: boolean }
  warmup: { platform: "facebook"; activity: "reel" | "feed" | "persona" | "stages"; step?: "plan" | "record" | "run" | "log"; account?: string; now?: boolean; persona?: boolean; newPersona?: boolean; seed?: number; reels?: string; watch?: string; skip?: number; comments?: number; profile?: number; posts?: string; trafficMb?: number; only?: readonly string[]; gapSeconds?: number; lines?: number; follow?: boolean; seconds?: number; json?: boolean; waitMs?: number }
  warmupLive: { platform: "facebook"; activity: "reel" | "feed" | "persona" | "stages"; step?: "plan" | "record" | "run" | "log"; account?: string; live?: boolean; likes?: boolean; now?: boolean; persona?: boolean; newPersona?: boolean; seed?: number; reels?: string; watch?: string; skip?: number; comments?: number; profile?: number; posts?: string; trafficMb?: number; only?: readonly string[]; gapSeconds?: number; lines?: number; follow?: boolean; seconds?: number; json?: boolean; confirmLive: true; waitMs?: number }
  watchersStart: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account?: string; json?: boolean }
  watchersStatus: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account?: string; json?: boolean }
  watchersStop: { platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; account?: string; json?: boolean }
  youtubeDelete: { account: string; id: string; approvedBy?: string; now?: boolean; json?: boolean }
  youtubeDeleteLive: { account: string; id: string; approvedBy?: string; now?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  youtubeFlowDelete: { account: string; videoId: string; now?: boolean; proxyMs?: number; waitMs?: number }
  youtubeFlowDeleteLive: { account: string; videoId: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  youtubeFlowPublish: { account: string; channelId: string; video: string; title: string; description: string; now?: boolean; proxyMs?: number; waitMs?: number }
  youtubeFlowPublishLive: { account: string; channelId: string; video: string; title: string; description: string; now?: boolean; proxyMs?: number; confirmLive: true; waitMs?: number; playHandle?: string }
  youtubePost: { account: string; video: string; title: string; description?: string; visibility?: string; short?: boolean; madeForKids?: string; alteredContent?: boolean; channel?: string; tags?: string; approvedBy?: string; now?: boolean; json?: boolean }
  youtubePostLive: { account: string; video: string; title: string; description?: string; visibility?: string; short?: boolean; madeForKids?: string; alteredContent?: boolean; channel?: string; tags?: string; approvedBy?: string; now?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
  youtubeSessionCheck: { account: string; json?: boolean }
}

export type ToolName = keyof ToolInputs

export interface LogMethods {
  accounts: {
    list: Method<"accountsList">
  }
  adsPower: {
    profiles: Method<"adsPowerProfiles">
    status: Method<"adsPowerStatus">
    sync: Method<"adsPowerSync">
    syncLive: Method<"adsPowerSyncLive">
  }
  balance: Method<"balance">
  browser: {
    move: Method<"browserMove">
    moveLive: Method<"browserMoveLive">
    view: Method<"browserView">
  }
  browsers: Method<"browsers">
  capture: {
    docs: Method<"captureDocs">
    har: Method<"captureHar">
    settle: Method<"captureSettle">
  }
  chats: {
    list: Method<"chatsList">
  }
  clone: {
    speak: Method<"cloneSpeak">
    voice: Method<"cloneVoice">
    voiceLive: Method<"cloneVoiceLive">
  }
  console: {
    aiClients: Method<"consoleAiClients">
    connections: Method<"consoleConnections">
    events: Method<"consoleEvents">
    platforms: Method<"consolePlatforms">
    settings: Method<"consoleSettings">
    start: Method<"consoleStart">
    usage: Method<"consoleUsage">
  }
  credentials: {
    read: Method<"credentialsRead">
  }
  desktop: {
    build: Method<"desktopBuild">
    install: Method<"desktopInstall">
    mute: Method<"desktopMute">
    start: Method<"desktopStart">
    status: Method<"desktopStatus">
    stop: Method<"desktopStop">
  }
  discord: {
    awayAdd: Method<"discordAwayAdd">
    awayLook: Method<"discordAwayLook">
    awayOff: Method<"discordAwayOff">
    awayOn: Method<"discordAwayOn">
    awayRemove: Method<"discordAwayRemove">
    awayStatus: Method<"discordAwayStatus">
    channels: Method<"discordChannels">
    chats: Method<"discordChats">
    delete: Method<"discordDelete">
    deleteLive: Method<"discordDeleteLive">
    friend: Method<"discordFriend">
    friendLive: Method<"discordFriendLive">
    posts: Method<"discordPosts">
    react: Method<"discordReact">
    reactLive: Method<"discordReactLive">
    read: Method<"discordRead">
    roomJoin: Method<"discordRoomJoin">
    roomJoinLive: Method<"discordRoomJoinLive">
    roomLeave: Method<"discordRoomLeave">
    roomLeaveLive: Method<"discordRoomLeaveLive">
    roomStatus: Method<"discordRoomStatus">
    search: Method<"discordSearch">
    send: Method<"discordSend">
    sendLive: Method<"discordSendLive">
    servers: Method<"discordServers">
    sessionCheck: Method<"discordSessionCheck">
    voice: Method<"discordVoice">
    voiceLive: Method<"discordVoiceLive">
    watch: Method<"discordWatch">
  }
  errors: Method<"errors">
  facebook: {
    accountResave: Method<"facebookAccountResave">
    accountResetOpens: Method<"facebookAccountResetOpens">
    accountShow: Method<"facebookAccountShow">
    accountStatus: Method<"facebookAccountStatus">
    accounts: Method<"facebookAccounts">
    campaignFill: Method<"facebookCampaignFill">
    campaignHeal: Method<"facebookCampaignHeal">
    campaignRun: Method<"facebookCampaignRun">
    campaignRunLive: Method<"facebookCampaignRunLive">
    campaignShow: Method<"facebookCampaignShow">
    check: Method<"facebookCheck">
    connect: Method<"facebookConnect">
    conversationLead: Method<"facebookConversationLead">
    conversationLink: Method<"facebookConversationLink">
    conversationRead: Method<"facebookConversationRead">
    conversationRecord: Method<"facebookConversationRecord">
    conversationShow: Method<"facebookConversationShow">
    conversations: Method<"facebookConversations">
    doctor: Method<"facebookDoctor">
    flowDeletePost: Method<"facebookFlowDeletePost">
    flowDeletePostLive: Method<"facebookFlowDeletePostLive">
    flowGroupHeaderMenus: Method<"facebookFlowGroupHeaderMenus">
    flowGroupHeaderMenusLive: Method<"facebookFlowGroupHeaderMenusLive">
    flowGroupMembers: Method<"facebookFlowGroupMembers">
    flowGroupMembersLive: Method<"facebookFlowGroupMembersLive">
    flowGroupPostComments: Method<"facebookFlowGroupPostComments">
    flowGroupPostCommentsLive: Method<"facebookFlowGroupPostCommentsLive">
    flowGroupPostDialog: Method<"facebookFlowGroupPostDialog">
    flowGroupPostDialogLive: Method<"facebookFlowGroupPostDialogLive">
    flowGroupTabs: Method<"facebookFlowGroupTabs">
    flowGroupTabsLive: Method<"facebookFlowGroupTabsLive">
    flowLanguageEnglish: Method<"facebookFlowLanguageEnglish">
    flowLanguageEnglishLive: Method<"facebookFlowLanguageEnglishLive">
    flowMarketplaceListingDelete: Method<"facebookFlowMarketplaceListingDelete">
    flowMarketplaceListingDeleteLive: Method<"facebookFlowMarketplaceListingDeleteLive">
    flowMarketplaceListingPublish: Method<"facebookFlowMarketplaceListingPublish">
    flowMarketplaceListingPublishLive: Method<"facebookFlowMarketplaceListingPublishLive">
    flowMessengerPinCreate: Method<"facebookFlowMessengerPinCreate">
    flowMessengerPinCreateLive: Method<"facebookFlowMessengerPinCreateLive">
    flowPostComment: Method<"facebookFlowPostComment">
    flowPostCommentLive: Method<"facebookFlowPostCommentLive">
    flowProfilePhotoPost: Method<"facebookFlowProfilePhotoPost">
    flowProfilePhotoPostLive: Method<"facebookFlowProfilePhotoPostLive">
    flowProfilePost: Method<"facebookFlowProfilePost">
    flowProfilePostLive: Method<"facebookFlowProfilePostLive">
    flowProfileSetup: Method<"facebookFlowProfileSetup">
    flowProfileSetupLive: Method<"facebookFlowProfileSetupLive">
    flowWarmupCreateAccessCheck: Method<"facebookFlowWarmupCreateAccessCheck">
    flowWarmupCreateAccessCheckLive: Method<"facebookFlowWarmupCreateAccessCheckLive">
    flowWarmupFeedBrowse: Method<"facebookFlowWarmupFeedBrowse">
    flowWarmupFeedBrowseLive: Method<"facebookFlowWarmupFeedBrowseLive">
    flowWarmupMarketplaceBrowse: Method<"facebookFlowWarmupMarketplaceBrowse">
    flowWarmupMarketplaceBrowseLive: Method<"facebookFlowWarmupMarketplaceBrowseLive">
    flowWarmupMessagesVisit: Method<"facebookFlowWarmupMessagesVisit">
    flowWarmupMessagesVisitLive: Method<"facebookFlowWarmupMessagesVisitLive">
    flowWarmupSellingVisit: Method<"facebookFlowWarmupSellingVisit">
    flowWarmupSellingVisitLive: Method<"facebookFlowWarmupSellingVisitLive">
    hostSend: Method<"facebookHostSend">
    hostStart: Method<"facebookHostStart">
    hostStartLive: Method<"facebookHostStartLive">
    hostStatus: Method<"facebookHostStatus">
    joinGroup: Method<"facebookJoinGroup">
    joinGroupLive: Method<"facebookJoinGroupLive">
    lifecycle: Method<"facebookLifecycle">
    lifecycleStates: Method<"facebookLifecycleStates">
    lifecycleStatesLive: Method<"facebookLifecycleStatesLive">
    listing: Method<"facebookListing">
    listingCreate: Method<"facebookListingCreate">
    listingLint: Method<"facebookListingLint">
    listingRemove: Method<"facebookListingRemove">
    listingRemoveLive: Method<"facebookListingRemoveLive">
    listingSweep: Method<"facebookListingSweep">
    listingSweepLive: Method<"facebookListingSweepLive">
    listings: Method<"facebookListings">
    poll: Method<"facebookPoll">
    preflight: Method<"facebookPreflight">
    preflightLive: Method<"facebookPreflightLive">
    profileSetup: Method<"facebookProfileSetup">
    profileSetupLive: Method<"facebookProfileSetupLive">
    publish: Method<"facebookPublish">
    publishLive: Method<"facebookPublishLive">
    readGroup: Method<"facebookReadGroup">
    readGroupLive: Method<"facebookReadGroupLive">
    readMembers: Method<"facebookReadMembers">
    scan: Method<"facebookScan">
    status: Method<"facebookStatus">
    watch: Method<"facebookWatch">
  }
  fiverr: {
    sessionCheck: Method<"fiverrSessionCheck">
  }
  flow: {
    docs: Method<"flowDocs">
    fromInspect: Method<"flowFromInspect">
    list: Method<"flowList">
    run: Method<"flowRun">
    runLive: Method<"flowRunLive">
    show: Method<"flowShow">
  }
  gmail: {
    change: Method<"gmailChange">
    changeLive: Method<"gmailChangeLive">
    list: Method<"gmailList">
    read: Method<"gmailRead">
    reply: Method<"gmailReply">
    replyLive: Method<"gmailReplyLive">
    send: Method<"gmailSend">
    sendLive: Method<"gmailSendLive">
    sessionCheck: Method<"gmailSessionCheck">
    watch: Method<"gmailWatch">
  }
  governor: {
    reset: Method<"governorReset">
    resetLaunches: Method<"governorResetLaunches">
    show: Method<"governorShow">
  }
  graph: Method<"graph">
  harness: {
    off: Method<"harnessOff">
    on: Method<"harnessOn">
    status: Method<"harnessStatus">
  }
  inbox: {
    actions: Method<"inboxActions">
    claim: Method<"inboxClaim">
    claims: Method<"inboxClaims">
    ignore: Method<"inboxIgnore">
    ignored: Method<"inboxIgnored">
    label: Method<"inboxLabel">
    labelQueue: Method<"inboxLabelQueue">
    labelTeach: Method<"inboxLabelTeach">
    labelTrain: Method<"inboxLabelTrain">
    labels: Method<"inboxLabels">
    outcomes: Method<"inboxOutcomes">
    pending: Method<"inboxPending">
    quiet: Method<"inboxQuiet">
    release: Method<"inboxRelease">
    resume: Method<"inboxResume">
    sessions: Method<"inboxSessions">
    waiting: Method<"inboxWaiting">
  }
  inspect: {
    finding: Method<"inspectFinding">
    goal: Method<"inspectGoal">
    map: Method<"inspectMap">
    read: Method<"inspectRead">
    sessions: Method<"inspectSessions">
    start: Method<"inspectStart">
  }
  instagram: {
    comment: Method<"instagramComment">
    commentDelete: Method<"instagramCommentDelete">
    commentDeleteLive: Method<"instagramCommentDeleteLive">
    commentLive: Method<"instagramCommentLive">
    dms: Method<"instagramDms">
    post: Method<"instagramPost">
    postLive: Method<"instagramPostLive">
    profileEdit: Method<"instagramProfileEdit">
    profileEditLive: Method<"instagramProfileEditLive">
    profileShow: Method<"instagramProfileShow">
    react: Method<"instagramReact">
    reactLive: Method<"instagramReactLive">
    send: Method<"instagramSend">
    sendLive: Method<"instagramSendLive">
    sessionCheck: Method<"instagramSessionCheck">
    voice: Method<"instagramVoice">
    voiceLive: Method<"instagramVoiceLive">
    watch: Method<"instagramWatch">
  }
  job: {
    cancel: Method<"jobCancel">
    list: Method<"jobList">
    status: Method<"jobStatus">
  }
  linkedin: {
    connect: Method<"linkedinConnect">
    connectLive: Method<"linkedinConnectLive">
    delete: Method<"linkedinDelete">
    deleteLive: Method<"linkedinDeleteLive">
    inbox: Method<"linkedinInbox">
    like: Method<"linkedinLike">
    likeLive: Method<"linkedinLikeLive">
    message: Method<"linkedinMessage">
    messageLive: Method<"linkedinMessageLive">
    messages: Method<"linkedinMessages">
    post: Method<"linkedinPost">
    postLive: Method<"linkedinPostLive">
    posts: Method<"linkedinPosts">
    repost: Method<"linkedinRepost">
    repostLive: Method<"linkedinRepostLive">
    sessionCheck: Method<"linkedinSessionCheck">
    sessionScripts: Method<"linkedinSessionScripts">
    suggestions: Method<"linkedinSuggestions">
  }
  localAccount: {
    add: Method<"localAccountAdd">
    list: Method<"localAccountList">
  }
  media: {
    describe: Method<"mediaDescribe">
    describer: Method<"mediaDescriber">
    status: Method<"mediaStatus">
    view: Method<"mediaView">
  }
  memelord: {
    search: Method<"memelordSearch">
    taste: Method<"memelordTaste">
    template: Method<"memelordTemplate">
    tools: Method<"memelordTools">
    trending: Method<"memelordTrending">
  }
  memory: {
    remember: Method<"memoryRemember">
    search: Method<"memorySearch">
    show: Method<"memoryShow">
    sync: Method<"memorySync">
  }
  messages: {
    react: Method<"messagesReact">
    reactLive: Method<"messagesReactLive">
    read: Method<"messagesRead">
    send: Method<"messagesSend">
    sendLive: Method<"messagesSendLive">
    watch: Method<"messagesWatch">
  }
  models: Method<"models"> & {
    live: Method<"modelsLive">
  }
  network: {
    import: Method<"networkImport">
    status: Method<"networkStatus">
  }
  new: {
    platform: Method<"newPlatform">
    platformLive: Method<"newPlatformLive">
  }
  people: Method<"people"> & {
    bots: Method<"peopleBots">
    describe: Method<"peopleDescribe">
    different: Method<"peopleDifferent">
    facts: Method<"peopleFacts">
    factsExtract: Method<"peopleFactsExtract">
    factsRecall: Method<"peopleFactsRecall">
    hate: Method<"peopleHate">
    hated: Method<"peopleHated">
    labelled: Method<"peopleLabelled">
    link: Method<"peopleLink">
    show: Method<"peopleShow">
    suggest: Method<"peopleSuggest">
    unhate: Method<"peopleUnhate">
    unlink: Method<"peopleUnlink">
  }
  platform: {
    schema: Method<"platformSchema">
  }
  proxy: {
    assign: Method<"proxyAssign">
    balance: Method<"proxyBalance">
    check: Method<"proxyCheck">
    static: Method<"proxyStatic">
  }
  reddit: {
    post: Method<"redditPost">
    postLive: Method<"redditPostLive">
    readHome: Method<"redditReadHome">
    readPost: Method<"redditReadPost">
    readPosts: Method<"redditReadPosts">
    readSubreddits: Method<"redditReadSubreddits">
    reply: Method<"redditReply">
    replyLive: Method<"redditReplyLive">
    sessionCheck: Method<"redditSessionCheck">
    vote: Method<"redditVote">
    voteLive: Method<"redditVoteLive">
  }
  relate: {
    ask: Method<"relateAsk">
    build: Method<"relateBuild">
    query: Method<"relateQuery">
    status: Method<"relateStatus">
    verify: Method<"relateVerify">
  }
  repl: Method<"repl">
  report: {
    data: Method<"reportData">
  }
  router: {
    index: Method<"routerIndex">
  }
  runs: {
    exchanges: Method<"runsExchanges">
    list: Method<"runsList">
    prune: Method<"runsPrune">
    pruneLive: Method<"runsPruneLive">
    space: Method<"runsSpace">
  }
  saidBy: Method<"saidBy">
  search: Method<"search"> & {
    bench: Method<"searchBench">
    index: Method<"searchIndex">
  }
  sessions: {
    check: Method<"sessionsCheck">
    signIn: Method<"sessionsSignIn">
  }
  setup: Method<"setup">
  slack: {
    chats: Method<"slackChats">
    react: Method<"slackReact">
    reactLive: Method<"slackReactLive">
    read: Method<"slackRead">
    send: Method<"slackSend">
    sendLive: Method<"slackSendLive">
    sessionCheck: Method<"slackSessionCheck">
    voice: Method<"slackVoice">
    voiceLive: Method<"slackVoiceLive">
    watch: Method<"slackWatch">
    workspaces: Method<"slackWorkspaces">
  }
  storage: {
    rebuild: Method<"storageRebuild">
    rebuildLive: Method<"storageRebuildLive">
    status: Method<"storageStatus">
    verify: Method<"storageVerify">
  }
  telegram: {
    apiCall: Method<"telegramApiCall">
    apiCallLive: Method<"telegramApiCallLive">
    apiMethods: Method<"telegramApiMethods">
    chats: Method<"telegramChats">
    flowChatsRead: Method<"telegramFlowChatsRead">
    flowChatsReadLive: Method<"telegramFlowChatsReadLive">
    flowOpen: Method<"telegramFlowOpen">
    flowOpenLive: Method<"telegramFlowOpenLive">
    groupInfo: Method<"telegramGroupInfo">
    groupJoin: Method<"telegramGroupJoin">
    groupJoinLive: Method<"telegramGroupJoinLive">
    groupLeave: Method<"telegramGroupLeave">
    groupLeaveLive: Method<"telegramGroupLeaveLive">
    read: Method<"telegramRead">
    send: Method<"telegramSend">
    sendLive: Method<"telegramSendLive">
    sessionCheck: Method<"telegramSessionCheck">
    sessionImport: Method<"telegramSessionImport">
    sessionInfo: Method<"telegramSessionInfo">
    sessionSignIn: Method<"telegramSessionSignIn">
    sessionSignInLive: Method<"telegramSessionSignInLive">
    watch: Method<"telegramWatch">
  }
  tiktok: {
    delete: Method<"tiktokDelete">
    deleteLive: Method<"tiktokDeleteLive">
    flowDelete: Method<"tiktokFlowDelete">
    flowDeleteLive: Method<"tiktokFlowDeleteLive">
    flowPost: Method<"tiktokFlowPost">
    flowPostLive: Method<"tiktokFlowPostLive">
    post: Method<"tiktokPost">
    postLive: Method<"tiktokPostLive">
    scrape: Method<"tiktokScrape">
    search: Method<"tiktokSearch">
    sessionCheck: Method<"tiktokSessionCheck">
    stats: Method<"tiktokStats">
  }
  timing: Method<"timing">
  tool: {
    health: Method<"toolHealth">
    scaffold: Method<"toolScaffold">
    scaffoldLive: Method<"toolScaffoldLive">
  }
  transcribe: Method<"transcribe"> & {
    catchUp: Method<"transcribeCatchUp">
    file: Method<"transcribeFile">
  }
  treg: {
    call: Method<"tregCall">
    callLive: Method<"tregCallLive">
    get: Method<"tregGet">
    search: Method<"tregSearch">
  }
  twitter: {
    delete: Method<"twitterDelete">
    deleteLive: Method<"twitterDeleteLive">
    dm: Method<"twitterDm">
    dmLive: Method<"twitterDmLive">
    dms: Method<"twitterDms">
    follow: Method<"twitterFollow">
    followLive: Method<"twitterFollowLive">
    followers: Method<"twitterFollowers">
    follows: Method<"twitterFollows">
    like: Method<"twitterLike">
    likeLive: Method<"twitterLikeLive">
    listAdd: Method<"twitterListAdd">
    listAddLive: Method<"twitterListAddLive">
    listCreate: Method<"twitterListCreate">
    listCreateLive: Method<"twitterListCreateLive">
    listShow: Method<"twitterListShow">
    notifications: Method<"twitterNotifications">
    own: Method<"twitterOwn">
    post: Method<"twitterPost">
    postLive: Method<"twitterPostLive">
    posts: Method<"twitterPosts">
    queueAdd: Method<"twitterQueueAdd">
    queueApprove: Method<"twitterQueueApprove">
    queueBuild: Method<"twitterQueueBuild">
    queueCheck: Method<"twitterQueueCheck">
    queueEdit: Method<"twitterQueueEdit">
    queueNudge: Method<"twitterQueueNudge">
    queuePlan: Method<"twitterQueuePlan">
    queueRun: Method<"twitterQueueRun">
    queueRunLive: Method<"twitterQueueRunLive">
    queueShow: Method<"twitterQueueShow">
    queueStatus: Method<"twitterQueueStatus">
    quote: Method<"twitterQuote">
    quoteLive: Method<"twitterQuoteLive">
    react: Method<"twitterReact">
    reactLive: Method<"twitterReactLive">
    reply: Method<"twitterReply">
    replyLive: Method<"twitterReplyLive">
    repost: Method<"twitterRepost">
    repostLive: Method<"twitterRepostLive">
    sessionCheck: Method<"twitterSessionCheck">
    sessionWebClient: Method<"twitterSessionWebClient">
    voice: Method<"twitterVoice">
    voiceLive: Method<"twitterVoiceLive">
  }
  update: {
    log: Method<"updateLog">
    logLive: Method<"updateLogLive">
  }
  version: Method<"version">
  voice: Method<"voice"> & {
    aiIndex: Method<"voiceAiIndex">
    calibrate: Method<"voiceCalibrate">
    index: Method<"voiceIndex">
    train: Method<"voiceTrain">
  }
  voiceNotes: {
    send: Method<"voiceNotesSend">
    sendLive: Method<"voiceNotesSendLive">
  }
  warmup: Method<"warmup"> & {
    live: Method<"warmupLive">
  }
  watchers: {
    start: Method<"watchersStart">
    status: Method<"watchersStatus">
    stop: Method<"watchersStop">
  }
  youtube: {
    delete: Method<"youtubeDelete">
    deleteLive: Method<"youtubeDeleteLive">
    flowDelete: Method<"youtubeFlowDelete">
    flowDeleteLive: Method<"youtubeFlowDeleteLive">
    flowPublish: Method<"youtubeFlowPublish">
    flowPublishLive: Method<"youtubeFlowPublishLive">
    post: Method<"youtubePost">
    postLive: Method<"youtubePostLive">
    sessionCheck: Method<"youtubeSessionCheck">
  }
}

export const METHODS: Readonly<Record<ToolName, { path: string; json: boolean }>> = {
  accountsList: { path: "accounts.list", json: true },
  adsPowerProfiles: { path: "adsPower.profiles", json: true },
  adsPowerStatus: { path: "adsPower.status", json: false },
  adsPowerSync: { path: "adsPower.sync", json: true },
  adsPowerSyncLive: { path: "adsPower.syncLive", json: true },
  balance: { path: "balance", json: true },
  browserMove: { path: "browser.move", json: true },
  browserMoveLive: { path: "browser.moveLive", json: true },
  browserView: { path: "browser.view", json: true },
  browsers: { path: "browsers", json: true },
  captureDocs: { path: "capture.docs", json: false },
  captureHar: { path: "capture.har", json: true },
  captureSettle: { path: "capture.settle", json: false },
  chatsList: { path: "chats.list", json: true },
  cloneSpeak: { path: "clone.speak", json: true },
  cloneVoice: { path: "clone.voice", json: true },
  cloneVoiceLive: { path: "clone.voiceLive", json: true },
  consoleAiClients: { path: "console.aiClients", json: true },
  consoleConnections: { path: "console.connections", json: true },
  consoleEvents: { path: "console.events", json: true },
  consolePlatforms: { path: "console.platforms", json: true },
  consoleSettings: { path: "console.settings", json: true },
  consoleStart: { path: "console.start", json: true },
  consoleUsage: { path: "console.usage", json: true },
  credentialsRead: { path: "credentials.read", json: true },
  desktopBuild: { path: "desktop.build", json: true },
  desktopInstall: { path: "desktop.install", json: true },
  desktopMute: { path: "desktop.mute", json: true },
  desktopStart: { path: "desktop.start", json: true },
  desktopStatus: { path: "desktop.status", json: true },
  desktopStop: { path: "desktop.stop", json: true },
  discordAwayAdd: { path: "discord.awayAdd", json: true },
  discordAwayLook: { path: "discord.awayLook", json: true },
  discordAwayOff: { path: "discord.awayOff", json: true },
  discordAwayOn: { path: "discord.awayOn", json: true },
  discordAwayRemove: { path: "discord.awayRemove", json: true },
  discordAwayStatus: { path: "discord.awayStatus", json: true },
  discordChannels: { path: "discord.channels", json: true },
  discordChats: { path: "discord.chats", json: true },
  discordDelete: { path: "discord.delete", json: true },
  discordDeleteLive: { path: "discord.deleteLive", json: true },
  discordFriend: { path: "discord.friend", json: true },
  discordFriendLive: { path: "discord.friendLive", json: true },
  discordPosts: { path: "discord.posts", json: true },
  discordReact: { path: "discord.react", json: true },
  discordReactLive: { path: "discord.reactLive", json: true },
  discordRead: { path: "discord.read", json: true },
  discordRoomJoin: { path: "discord.roomJoin", json: true },
  discordRoomJoinLive: { path: "discord.roomJoinLive", json: true },
  discordRoomLeave: { path: "discord.roomLeave", json: true },
  discordRoomLeaveLive: { path: "discord.roomLeaveLive", json: true },
  discordRoomStatus: { path: "discord.roomStatus", json: true },
  discordSearch: { path: "discord.search", json: true },
  discordSend: { path: "discord.send", json: true },
  discordSendLive: { path: "discord.sendLive", json: true },
  discordServers: { path: "discord.servers", json: true },
  discordSessionCheck: { path: "discord.sessionCheck", json: true },
  discordVoice: { path: "discord.voice", json: true },
  discordVoiceLive: { path: "discord.voiceLive", json: true },
  discordWatch: { path: "discord.watch", json: true },
  errors: { path: "errors", json: true },
  facebookAccountResave: { path: "facebook.accountResave", json: false },
  facebookAccountResetOpens: { path: "facebook.accountResetOpens", json: false },
  facebookAccountShow: { path: "facebook.accountShow", json: true },
  facebookAccountStatus: { path: "facebook.accountStatus", json: false },
  facebookAccounts: { path: "facebook.accounts", json: true },
  facebookCampaignFill: { path: "facebook.campaignFill", json: false },
  facebookCampaignHeal: { path: "facebook.campaignHeal", json: false },
  facebookCampaignRun: { path: "facebook.campaignRun", json: false },
  facebookCampaignRunLive: { path: "facebook.campaignRunLive", json: false },
  facebookCampaignShow: { path: "facebook.campaignShow", json: true },
  facebookCheck: { path: "facebook.check", json: true },
  facebookConnect: { path: "facebook.connect", json: false },
  facebookConversationLead: { path: "facebook.conversationLead", json: false },
  facebookConversationLink: { path: "facebook.conversationLink", json: false },
  facebookConversationRead: { path: "facebook.conversationRead", json: false },
  facebookConversationRecord: { path: "facebook.conversationRecord", json: false },
  facebookConversationShow: { path: "facebook.conversationShow", json: true },
  facebookConversations: { path: "facebook.conversations", json: true },
  facebookDoctor: { path: "facebook.doctor", json: true },
  facebookFlowDeletePost: { path: "facebook.flowDeletePost", json: false },
  facebookFlowDeletePostLive: { path: "facebook.flowDeletePostLive", json: false },
  facebookFlowGroupHeaderMenus: { path: "facebook.flowGroupHeaderMenus", json: false },
  facebookFlowGroupHeaderMenusLive: { path: "facebook.flowGroupHeaderMenusLive", json: false },
  facebookFlowGroupMembers: { path: "facebook.flowGroupMembers", json: false },
  facebookFlowGroupMembersLive: { path: "facebook.flowGroupMembersLive", json: false },
  facebookFlowGroupPostComments: { path: "facebook.flowGroupPostComments", json: false },
  facebookFlowGroupPostCommentsLive: { path: "facebook.flowGroupPostCommentsLive", json: false },
  facebookFlowGroupPostDialog: { path: "facebook.flowGroupPostDialog", json: false },
  facebookFlowGroupPostDialogLive: { path: "facebook.flowGroupPostDialogLive", json: false },
  facebookFlowGroupTabs: { path: "facebook.flowGroupTabs", json: false },
  facebookFlowGroupTabsLive: { path: "facebook.flowGroupTabsLive", json: false },
  facebookFlowLanguageEnglish: { path: "facebook.flowLanguageEnglish", json: false },
  facebookFlowLanguageEnglishLive: { path: "facebook.flowLanguageEnglishLive", json: false },
  facebookFlowMarketplaceListingDelete: { path: "facebook.flowMarketplaceListingDelete", json: false },
  facebookFlowMarketplaceListingDeleteLive: { path: "facebook.flowMarketplaceListingDeleteLive", json: false },
  facebookFlowMarketplaceListingPublish: { path: "facebook.flowMarketplaceListingPublish", json: false },
  facebookFlowMarketplaceListingPublishLive: { path: "facebook.flowMarketplaceListingPublishLive", json: false },
  facebookFlowMessengerPinCreate: { path: "facebook.flowMessengerPinCreate", json: false },
  facebookFlowMessengerPinCreateLive: { path: "facebook.flowMessengerPinCreateLive", json: false },
  facebookFlowPostComment: { path: "facebook.flowPostComment", json: false },
  facebookFlowPostCommentLive: { path: "facebook.flowPostCommentLive", json: false },
  facebookFlowProfilePhotoPost: { path: "facebook.flowProfilePhotoPost", json: false },
  facebookFlowProfilePhotoPostLive: { path: "facebook.flowProfilePhotoPostLive", json: false },
  facebookFlowProfilePost: { path: "facebook.flowProfilePost", json: false },
  facebookFlowProfilePostLive: { path: "facebook.flowProfilePostLive", json: false },
  facebookFlowProfileSetup: { path: "facebook.flowProfileSetup", json: false },
  facebookFlowProfileSetupLive: { path: "facebook.flowProfileSetupLive", json: false },
  facebookFlowWarmupCreateAccessCheck: { path: "facebook.flowWarmupCreateAccessCheck", json: false },
  facebookFlowWarmupCreateAccessCheckLive: { path: "facebook.flowWarmupCreateAccessCheckLive", json: false },
  facebookFlowWarmupFeedBrowse: { path: "facebook.flowWarmupFeedBrowse", json: false },
  facebookFlowWarmupFeedBrowseLive: { path: "facebook.flowWarmupFeedBrowseLive", json: false },
  facebookFlowWarmupMarketplaceBrowse: { path: "facebook.flowWarmupMarketplaceBrowse", json: false },
  facebookFlowWarmupMarketplaceBrowseLive: { path: "facebook.flowWarmupMarketplaceBrowseLive", json: false },
  facebookFlowWarmupMessagesVisit: { path: "facebook.flowWarmupMessagesVisit", json: false },
  facebookFlowWarmupMessagesVisitLive: { path: "facebook.flowWarmupMessagesVisitLive", json: false },
  facebookFlowWarmupSellingVisit: { path: "facebook.flowWarmupSellingVisit", json: false },
  facebookFlowWarmupSellingVisitLive: { path: "facebook.flowWarmupSellingVisitLive", json: false },
  facebookHostSend: { path: "facebook.hostSend", json: false },
  facebookHostStart: { path: "facebook.hostStart", json: false },
  facebookHostStartLive: { path: "facebook.hostStartLive", json: false },
  facebookHostStatus: { path: "facebook.hostStatus", json: false },
  facebookJoinGroup: { path: "facebook.joinGroup", json: true },
  facebookJoinGroupLive: { path: "facebook.joinGroupLive", json: true },
  facebookLifecycle: { path: "facebook.lifecycle", json: true },
  facebookLifecycleStates: { path: "facebook.lifecycleStates", json: false },
  facebookLifecycleStatesLive: { path: "facebook.lifecycleStatesLive", json: false },
  facebookListing: { path: "facebook.listing", json: true },
  facebookListingCreate: { path: "facebook.listingCreate", json: true },
  facebookListingLint: { path: "facebook.listingLint", json: true },
  facebookListingRemove: { path: "facebook.listingRemove", json: true },
  facebookListingRemoveLive: { path: "facebook.listingRemoveLive", json: true },
  facebookListingSweep: { path: "facebook.listingSweep", json: true },
  facebookListingSweepLive: { path: "facebook.listingSweepLive", json: true },
  facebookListings: { path: "facebook.listings", json: true },
  facebookPoll: { path: "facebook.poll", json: false },
  facebookPreflight: { path: "facebook.preflight", json: true },
  facebookPreflightLive: { path: "facebook.preflightLive", json: true },
  facebookProfileSetup: { path: "facebook.profileSetup", json: true },
  facebookProfileSetupLive: { path: "facebook.profileSetupLive", json: true },
  facebookPublish: { path: "facebook.publish", json: true },
  facebookPublishLive: { path: "facebook.publishLive", json: true },
  facebookReadGroup: { path: "facebook.readGroup", json: true },
  facebookReadGroupLive: { path: "facebook.readGroupLive", json: true },
  facebookReadMembers: { path: "facebook.readMembers", json: true },
  facebookScan: { path: "facebook.scan", json: true },
  facebookStatus: { path: "facebook.status", json: true },
  facebookWatch: { path: "facebook.watch", json: true },
  fiverrSessionCheck: { path: "fiverr.sessionCheck", json: true },
  flowDocs: { path: "flow.docs", json: false },
  flowFromInspect: { path: "flow.fromInspect", json: false },
  flowList: { path: "flow.list", json: false },
  flowRun: { path: "flow.run", json: true },
  flowRunLive: { path: "flow.runLive", json: true },
  flowShow: { path: "flow.show", json: false },
  gmailChange: { path: "gmail.change", json: true },
  gmailChangeLive: { path: "gmail.changeLive", json: true },
  gmailList: { path: "gmail.list", json: true },
  gmailRead: { path: "gmail.read", json: true },
  gmailReply: { path: "gmail.reply", json: true },
  gmailReplyLive: { path: "gmail.replyLive", json: true },
  gmailSend: { path: "gmail.send", json: true },
  gmailSendLive: { path: "gmail.sendLive", json: true },
  gmailSessionCheck: { path: "gmail.sessionCheck", json: true },
  gmailWatch: { path: "gmail.watch", json: true },
  governorReset: { path: "governor.reset", json: true },
  governorResetLaunches: { path: "governor.resetLaunches", json: true },
  governorShow: { path: "governor.show", json: true },
  graph: { path: "graph", json: false },
  harnessOff: { path: "harness.off", json: true },
  harnessOn: { path: "harness.on", json: true },
  harnessStatus: { path: "harness.status", json: true },
  inboxActions: { path: "inbox.actions", json: true },
  inboxClaim: { path: "inbox.claim", json: true },
  inboxClaims: { path: "inbox.claims", json: true },
  inboxIgnore: { path: "inbox.ignore", json: true },
  inboxIgnored: { path: "inbox.ignored", json: true },
  inboxLabel: { path: "inbox.label", json: true },
  inboxLabelQueue: { path: "inbox.labelQueue", json: true },
  inboxLabelTeach: { path: "inbox.labelTeach", json: true },
  inboxLabelTrain: { path: "inbox.labelTrain", json: true },
  inboxLabels: { path: "inbox.labels", json: true },
  inboxOutcomes: { path: "inbox.outcomes", json: true },
  inboxPending: { path: "inbox.pending", json: true },
  inboxQuiet: { path: "inbox.quiet", json: true },
  inboxRelease: { path: "inbox.release", json: true },
  inboxResume: { path: "inbox.resume", json: true },
  inboxSessions: { path: "inbox.sessions", json: true },
  inboxWaiting: { path: "inbox.waiting", json: true },
  inspectFinding: { path: "inspect.finding", json: false },
  inspectGoal: { path: "inspect.goal", json: true },
  inspectMap: { path: "inspect.map", json: false },
  inspectRead: { path: "inspect.read", json: true },
  inspectSessions: { path: "inspect.sessions", json: false },
  inspectStart: { path: "inspect.start", json: false },
  instagramComment: { path: "instagram.comment", json: true },
  instagramCommentDelete: { path: "instagram.commentDelete", json: true },
  instagramCommentDeleteLive: { path: "instagram.commentDeleteLive", json: true },
  instagramCommentLive: { path: "instagram.commentLive", json: true },
  instagramDms: { path: "instagram.dms", json: true },
  instagramPost: { path: "instagram.post", json: true },
  instagramPostLive: { path: "instagram.postLive", json: true },
  instagramProfileEdit: { path: "instagram.profileEdit", json: true },
  instagramProfileEditLive: { path: "instagram.profileEditLive", json: true },
  instagramProfileShow: { path: "instagram.profileShow", json: true },
  instagramReact: { path: "instagram.react", json: true },
  instagramReactLive: { path: "instagram.reactLive", json: true },
  instagramSend: { path: "instagram.send", json: true },
  instagramSendLive: { path: "instagram.sendLive", json: true },
  instagramSessionCheck: { path: "instagram.sessionCheck", json: true },
  instagramVoice: { path: "instagram.voice", json: true },
  instagramVoiceLive: { path: "instagram.voiceLive", json: true },
  instagramWatch: { path: "instagram.watch", json: true },
  jobCancel: { path: "job.cancel", json: false },
  jobList: { path: "job.list", json: true },
  jobStatus: { path: "job.status", json: true },
  linkedinConnect: { path: "linkedin.connect", json: true },
  linkedinConnectLive: { path: "linkedin.connectLive", json: true },
  linkedinDelete: { path: "linkedin.delete", json: true },
  linkedinDeleteLive: { path: "linkedin.deleteLive", json: true },
  linkedinInbox: { path: "linkedin.inbox", json: true },
  linkedinLike: { path: "linkedin.like", json: true },
  linkedinLikeLive: { path: "linkedin.likeLive", json: true },
  linkedinMessage: { path: "linkedin.message", json: true },
  linkedinMessageLive: { path: "linkedin.messageLive", json: true },
  linkedinMessages: { path: "linkedin.messages", json: true },
  linkedinPost: { path: "linkedin.post", json: true },
  linkedinPostLive: { path: "linkedin.postLive", json: true },
  linkedinPosts: { path: "linkedin.posts", json: true },
  linkedinRepost: { path: "linkedin.repost", json: true },
  linkedinRepostLive: { path: "linkedin.repostLive", json: true },
  linkedinSessionCheck: { path: "linkedin.sessionCheck", json: true },
  linkedinSessionScripts: { path: "linkedin.sessionScripts", json: true },
  linkedinSuggestions: { path: "linkedin.suggestions", json: true },
  localAccountAdd: { path: "localAccount.add", json: false },
  localAccountList: { path: "localAccount.list", json: true },
  mediaDescribe: { path: "media.describe", json: true },
  mediaDescriber: { path: "media.describer", json: true },
  mediaStatus: { path: "media.status", json: true },
  mediaView: { path: "media.view", json: true },
  memelordSearch: { path: "memelord.search", json: true },
  memelordTaste: { path: "memelord.taste", json: true },
  memelordTemplate: { path: "memelord.template", json: true },
  memelordTools: { path: "memelord.tools", json: true },
  memelordTrending: { path: "memelord.trending", json: true },
  memoryRemember: { path: "memory.remember", json: true },
  memorySearch: { path: "memory.search", json: true },
  memoryShow: { path: "memory.show", json: true },
  memorySync: { path: "memory.sync", json: true },
  messagesReact: { path: "messages.react", json: true },
  messagesReactLive: { path: "messages.reactLive", json: true },
  messagesRead: { path: "messages.read", json: true },
  messagesSend: { path: "messages.send", json: true },
  messagesSendLive: { path: "messages.sendLive", json: true },
  messagesWatch: { path: "messages.watch", json: true },
  models: { path: "models", json: true },
  modelsLive: { path: "models.live", json: true },
  networkImport: { path: "network.import", json: true },
  networkStatus: { path: "network.status", json: true },
  newPlatform: { path: "new.platform", json: true },
  newPlatformLive: { path: "new.platformLive", json: true },
  people: { path: "people", json: true },
  peopleBots: { path: "people.bots", json: true },
  peopleDescribe: { path: "people.describe", json: true },
  peopleDifferent: { path: "people.different", json: true },
  peopleFacts: { path: "people.facts", json: true },
  peopleFactsExtract: { path: "people.factsExtract", json: true },
  peopleFactsRecall: { path: "people.factsRecall", json: true },
  peopleHate: { path: "people.hate", json: true },
  peopleHated: { path: "people.hated", json: true },
  peopleLabelled: { path: "people.labelled", json: true },
  peopleLink: { path: "people.link", json: true },
  peopleShow: { path: "people.show", json: true },
  peopleSuggest: { path: "people.suggest", json: true },
  peopleUnhate: { path: "people.unhate", json: true },
  peopleUnlink: { path: "people.unlink", json: true },
  platformSchema: { path: "platform.schema", json: true },
  proxyAssign: { path: "proxy.assign", json: false },
  proxyBalance: { path: "proxy.balance", json: true },
  proxyCheck: { path: "proxy.check", json: true },
  proxyStatic: { path: "proxy.static", json: true },
  redditPost: { path: "reddit.post", json: true },
  redditPostLive: { path: "reddit.postLive", json: true },
  redditReadHome: { path: "reddit.readHome", json: true },
  redditReadPost: { path: "reddit.readPost", json: true },
  redditReadPosts: { path: "reddit.readPosts", json: true },
  redditReadSubreddits: { path: "reddit.readSubreddits", json: true },
  redditReply: { path: "reddit.reply", json: true },
  redditReplyLive: { path: "reddit.replyLive", json: true },
  redditSessionCheck: { path: "reddit.sessionCheck", json: true },
  redditVote: { path: "reddit.vote", json: true },
  redditVoteLive: { path: "reddit.voteLive", json: true },
  relateAsk: { path: "relate.ask", json: true },
  relateBuild: { path: "relate.build", json: true },
  relateQuery: { path: "relate.query", json: true },
  relateStatus: { path: "relate.status", json: true },
  relateVerify: { path: "relate.verify", json: true },
  repl: { path: "repl", json: true },
  reportData: { path: "report.data", json: true },
  routerIndex: { path: "router.index", json: true },
  runsExchanges: { path: "runs.exchanges", json: false },
  runsList: { path: "runs.list", json: true },
  runsPrune: { path: "runs.prune", json: false },
  runsPruneLive: { path: "runs.pruneLive", json: false },
  runsSpace: { path: "runs.space", json: false },
  saidBy: { path: "saidBy", json: true },
  search: { path: "search", json: true },
  searchBench: { path: "search.bench", json: true },
  searchIndex: { path: "search.index", json: true },
  sessionsCheck: { path: "sessions.check", json: true },
  sessionsSignIn: { path: "sessions.signIn", json: true },
  setup: { path: "setup", json: true },
  slackChats: { path: "slack.chats", json: true },
  slackReact: { path: "slack.react", json: true },
  slackReactLive: { path: "slack.reactLive", json: true },
  slackRead: { path: "slack.read", json: true },
  slackSend: { path: "slack.send", json: true },
  slackSendLive: { path: "slack.sendLive", json: true },
  slackSessionCheck: { path: "slack.sessionCheck", json: true },
  slackVoice: { path: "slack.voice", json: true },
  slackVoiceLive: { path: "slack.voiceLive", json: true },
  slackWatch: { path: "slack.watch", json: true },
  slackWorkspaces: { path: "slack.workspaces", json: true },
  storageRebuild: { path: "storage.rebuild", json: true },
  storageRebuildLive: { path: "storage.rebuildLive", json: true },
  storageStatus: { path: "storage.status", json: true },
  storageVerify: { path: "storage.verify", json: true },
  telegramApiCall: { path: "telegram.apiCall", json: true },
  telegramApiCallLive: { path: "telegram.apiCallLive", json: true },
  telegramApiMethods: { path: "telegram.apiMethods", json: true },
  telegramChats: { path: "telegram.chats", json: true },
  telegramFlowChatsRead: { path: "telegram.flowChatsRead", json: false },
  telegramFlowChatsReadLive: { path: "telegram.flowChatsReadLive", json: false },
  telegramFlowOpen: { path: "telegram.flowOpen", json: false },
  telegramFlowOpenLive: { path: "telegram.flowOpenLive", json: false },
  telegramGroupInfo: { path: "telegram.groupInfo", json: true },
  telegramGroupJoin: { path: "telegram.groupJoin", json: true },
  telegramGroupJoinLive: { path: "telegram.groupJoinLive", json: true },
  telegramGroupLeave: { path: "telegram.groupLeave", json: true },
  telegramGroupLeaveLive: { path: "telegram.groupLeaveLive", json: true },
  telegramRead: { path: "telegram.read", json: true },
  telegramSend: { path: "telegram.send", json: true },
  telegramSendLive: { path: "telegram.sendLive", json: true },
  telegramSessionCheck: { path: "telegram.sessionCheck", json: true },
  telegramSessionImport: { path: "telegram.sessionImport", json: true },
  telegramSessionInfo: { path: "telegram.sessionInfo", json: true },
  telegramSessionSignIn: { path: "telegram.sessionSignIn", json: true },
  telegramSessionSignInLive: { path: "telegram.sessionSignInLive", json: true },
  telegramWatch: { path: "telegram.watch", json: true },
  tiktokDelete: { path: "tiktok.delete", json: true },
  tiktokDeleteLive: { path: "tiktok.deleteLive", json: true },
  tiktokFlowDelete: { path: "tiktok.flowDelete", json: false },
  tiktokFlowDeleteLive: { path: "tiktok.flowDeleteLive", json: false },
  tiktokFlowPost: { path: "tiktok.flowPost", json: false },
  tiktokFlowPostLive: { path: "tiktok.flowPostLive", json: false },
  tiktokPost: { path: "tiktok.post", json: true },
  tiktokPostLive: { path: "tiktok.postLive", json: true },
  tiktokScrape: { path: "tiktok.scrape", json: true },
  tiktokSearch: { path: "tiktok.search", json: true },
  tiktokSessionCheck: { path: "tiktok.sessionCheck", json: true },
  tiktokStats: { path: "tiktok.stats", json: true },
  timing: { path: "timing", json: true },
  toolHealth: { path: "tool.health", json: true },
  toolScaffold: { path: "tool.scaffold", json: true },
  toolScaffoldLive: { path: "tool.scaffoldLive", json: true },
  transcribe: { path: "transcribe", json: true },
  transcribeCatchUp: { path: "transcribe.catchUp", json: true },
  transcribeFile: { path: "transcribe.file", json: true },
  tregCall: { path: "treg.call", json: true },
  tregCallLive: { path: "treg.callLive", json: true },
  tregGet: { path: "treg.get", json: true },
  tregSearch: { path: "treg.search", json: true },
  twitterDelete: { path: "twitter.delete", json: true },
  twitterDeleteLive: { path: "twitter.deleteLive", json: true },
  twitterDm: { path: "twitter.dm", json: true },
  twitterDmLive: { path: "twitter.dmLive", json: true },
  twitterDms: { path: "twitter.dms", json: true },
  twitterFollow: { path: "twitter.follow", json: true },
  twitterFollowLive: { path: "twitter.followLive", json: true },
  twitterFollowers: { path: "twitter.followers", json: true },
  twitterFollows: { path: "twitter.follows", json: true },
  twitterLike: { path: "twitter.like", json: true },
  twitterLikeLive: { path: "twitter.likeLive", json: true },
  twitterListAdd: { path: "twitter.listAdd", json: true },
  twitterListAddLive: { path: "twitter.listAddLive", json: true },
  twitterListCreate: { path: "twitter.listCreate", json: true },
  twitterListCreateLive: { path: "twitter.listCreateLive", json: true },
  twitterListShow: { path: "twitter.listShow", json: true },
  twitterNotifications: { path: "twitter.notifications", json: true },
  twitterOwn: { path: "twitter.own", json: true },
  twitterPost: { path: "twitter.post", json: true },
  twitterPostLive: { path: "twitter.postLive", json: true },
  twitterPosts: { path: "twitter.posts", json: true },
  twitterQueueAdd: { path: "twitter.queueAdd", json: false },
  twitterQueueApprove: { path: "twitter.queueApprove", json: false },
  twitterQueueBuild: { path: "twitter.queueBuild", json: false },
  twitterQueueCheck: { path: "twitter.queueCheck", json: true },
  twitterQueueEdit: { path: "twitter.queueEdit", json: false },
  twitterQueueNudge: { path: "twitter.queueNudge", json: false },
  twitterQueuePlan: { path: "twitter.queuePlan", json: false },
  twitterQueueRun: { path: "twitter.queueRun", json: true },
  twitterQueueRunLive: { path: "twitter.queueRunLive", json: true },
  twitterQueueShow: { path: "twitter.queueShow", json: true },
  twitterQueueStatus: { path: "twitter.queueStatus", json: true },
  twitterQuote: { path: "twitter.quote", json: true },
  twitterQuoteLive: { path: "twitter.quoteLive", json: true },
  twitterReact: { path: "twitter.react", json: true },
  twitterReactLive: { path: "twitter.reactLive", json: true },
  twitterReply: { path: "twitter.reply", json: true },
  twitterReplyLive: { path: "twitter.replyLive", json: true },
  twitterRepost: { path: "twitter.repost", json: true },
  twitterRepostLive: { path: "twitter.repostLive", json: true },
  twitterSessionCheck: { path: "twitter.sessionCheck", json: true },
  twitterSessionWebClient: { path: "twitter.sessionWebClient", json: true },
  twitterVoice: { path: "twitter.voice", json: true },
  twitterVoiceLive: { path: "twitter.voiceLive", json: true },
  updateLog: { path: "update.log", json: true },
  updateLogLive: { path: "update.logLive", json: true },
  version: { path: "version", json: true },
  voice: { path: "voice", json: true },
  voiceAiIndex: { path: "voice.aiIndex", json: true },
  voiceCalibrate: { path: "voice.calibrate", json: true },
  voiceIndex: { path: "voice.index", json: true },
  voiceNotesSend: { path: "voiceNotes.send", json: true },
  voiceNotesSendLive: { path: "voiceNotes.sendLive", json: true },
  voiceTrain: { path: "voice.train", json: true },
  warmup: { path: "warmup", json: true },
  warmupLive: { path: "warmup.live", json: true },
  watchersStart: { path: "watchers.start", json: true },
  watchersStatus: { path: "watchers.status", json: true },
  watchersStop: { path: "watchers.stop", json: true },
  youtubeDelete: { path: "youtube.delete", json: true },
  youtubeDeleteLive: { path: "youtube.deleteLive", json: true },
  youtubeFlowDelete: { path: "youtube.flowDelete", json: false },
  youtubeFlowDeleteLive: { path: "youtube.flowDeleteLive", json: false },
  youtubeFlowPublish: { path: "youtube.flowPublish", json: false },
  youtubeFlowPublishLive: { path: "youtube.flowPublishLive", json: false },
  youtubePost: { path: "youtube.post", json: true },
  youtubePostLive: { path: "youtube.postLive", json: true },
  youtubeSessionCheck: { path: "youtube.sessionCheck", json: true },
}
