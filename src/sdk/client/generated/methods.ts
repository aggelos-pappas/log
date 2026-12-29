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
  instagramSend: { account: string; with: string; text?: string; photo?: string; asOne?: boolean; followUp?: boolean; overGate?: boolean; approvedBy?: string; json?: boolean }
  instagramSendLive: { account: string; with: string; text?: string; photo?: string; asOne?: boolean; followUp?: boolean; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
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
  redditPost: { account: string; subreddit: string; title: string; text?: string; flair?: string; overGate?: boolean; approvedBy?: string; json?: boolean }
  redditPostLive: { account: string; subreddit: string; title: string; text?: string; flair?: string; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  redditReadHome: { account: string; json?: boolean; waitMs?: number }
  redditReadPost: { account: string; url: string; keepPartial?: boolean; limit?: number; json?: boolean; waitMs?: number }
  redditReadPosts: { account: string; subreddit: string; days?: number; linksTo?: string; json?: boolean; waitMs?: number }
  redditReadSubreddits: { account: string; query: string; json?: boolean; waitMs?: number }
  redditReply: { account: string; url: string; text: string; comment?: string; overGate?: boolean; approvedBy?: string; json?: boolean }
  redditReplyLive: { account: string; url: string; text: string; comment?: string; overGate?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  redditSearch: { account: string; query: string; absolute?: boolean; limit?: number; communities?: number; days?: number; json?: boolean; waitMs?: number }
  redditSearchLive: { account: string; query: string; absolute?: boolean; limit?: number; communities?: number; days?: number; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
  redditSessionCheck: { account: string; json?: boolean }
  redditVote: { account: string; url?: string; target?: string; direction?: "up" | "down" | "none"; approvedBy?: string; json?: boolean }
  redditVoteLive: { account: string; url?: string; target?: string; direction?: "up" | "down" | "none"; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
  relateAsk: { text: string; json?: boolean }
  relateBuild: { json?: boolean }
  relateQuery: { cypher: string; platform?: "facebook" | "twitter" | "reddit" | "discord" | "linkedin" | "slack" | "instagram" | "tiktok" | "youtube" | "fiverr" | "telegram" | "gmail"; json?: boolean }
  relateStatus: { owner?: string; json?: boolean }
  relateVerify: { json?: boolean }
  repl: { action: "goto" | "snapshot" | "click" | "clickEach" | "type" | "submitSearch" | "press" | "solve" | "upload" | "signIn" | "code" | "back" | "wait" | "stop" | "pin" | "clickRole" | "fillRole" | "uploadRole" | "waitRole" | "rowMenu" | "highlight" | "scroll" | "scrollIn" | "openAny" | "clickAny" | "closeTab" | "nextPost" | "likePost" | "postButton" | "dwell" | "saveState" | "pageText" | "sellLocation" | "setLocation" | "clearSession"; values?: readonly string[]; live?: boolean; newPlatform?: string; goal?: string; timeout?: number; account?: string; quick?: boolean; json?: boolean; confirmLive?: boolean; waitMs?: number }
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
  slackSend: { account: string; chat: string; text: string; workspace?: string; approvedBy?: string; asOne?: boolean; overGate?: boolean; json?: boolean }
  slackSendLive: { account: string; chat: string; text: string; workspace?: string; approvedBy: string; asOne?: boolean; overGate?: boolean; json?: boolean; confirmLive: true; playHandle?: string }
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
  telegramSend: { account: string; chat: string; text: string; asOne?: boolean; overGate?: boolean; followUp?: boolean; approvedBy?: string; json?: boolean }
  telegramSendLive: { account: string; chat: string; text: string; asOne?: boolean; overGate?: boolean; followUp?: boolean; approvedBy: string; json?: boolean; confirmLive: true; playHandle?: string }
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
  tiktokScrape: { account: string; query?: string; url?: string; mode?: string; limit?: number; pages?: number; output?: string; resume?: boolean; json?: boolean; waitMs?: number }
  tiktokScrapeLive: { account: string; query?: string; url?: string; mode?: string; limit?: number; pages?: number; output?: string; resume?: boolean; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
  tiktokSearch: { account: string; query: string; limit?: number; pages?: number; json?: boolean; waitMs?: number }
  tiktokSearchLive: { account: string; query: string; limit?: number; pages?: number; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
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
  twitterFollowers: { account: string; limit?: number; resume?: boolean; json?: boolean }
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
  twitterQueueChange: { account: string; n: number; by: string; text: string; window?: string; followUp?: boolean; waitMs?: number }
  twitterQueueDrop: { account: string; n: number; by: string; waitMs?: number }
  twitterQueueSend: { account: string; targets: string; by: string; action?: "reply" | "quote" | "dm" | "voice"; window?: string; minGap?: number; newPeopleOnly?: boolean; force?: boolean; json?: boolean; waitMs?: number }
  twitterQueueSendLive: { account: string; targets: string; by: string; action?: "reply" | "quote" | "dm" | "voice"; window?: string; minGap?: number; newPeopleOnly?: boolean; force?: boolean; json?: boolean; confirmLive: true; waitMs?: number; playHandle?: string }
  twitterQueueShow: { account: string; all?: boolean; json?: boolean; waitMs?: number }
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
    search: Method<"redditSearch">
    searchLive: Method<"redditSearchLive">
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
    scrapeLive: Method<"tiktokScrapeLive">
    search: Method<"tiktokSearch">
    searchLive: Method<"tiktokSearchLive">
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
    queueChange: Method<"twitterQueueChange">
    queueDrop: Method<"twitterQueueDrop">
    queueSend: Method<"twitterQueueSend">
    queueSendLive: Method<"twitterQueueSendLive">
    queueShow: Method<"twitterQueueShow">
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

export const METHODS: Readonly<Record<ToolName, { path: string; json: boolean; confirm: boolean }>> = {
  accountsList: { path: "accounts.list", json: true, confirm: false },
  adsPowerProfiles: { path: "adsPower.profiles", json: true, confirm: false },
  adsPowerStatus: { path: "adsPower.status", json: false, confirm: false },
  adsPowerSync: { path: "adsPower.sync", json: true, confirm: false },
  adsPowerSyncLive: { path: "adsPower.syncLive", json: true, confirm: true },
  balance: { path: "balance", json: true, confirm: false },
  browserMove: { path: "browser.move", json: true, confirm: false },
  browserMoveLive: { path: "browser.moveLive", json: true, confirm: true },
  browserView: { path: "browser.view", json: true, confirm: false },
  browsers: { path: "browsers", json: true, confirm: false },
  captureDocs: { path: "capture.docs", json: false, confirm: false },
  captureHar: { path: "capture.har", json: true, confirm: false },
  captureSettle: { path: "capture.settle", json: false, confirm: false },
  chatsList: { path: "chats.list", json: true, confirm: false },
  cloneSpeak: { path: "clone.speak", json: true, confirm: false },
  cloneVoice: { path: "clone.voice", json: true, confirm: false },
  cloneVoiceLive: { path: "clone.voiceLive", json: true, confirm: true },
  consoleAiClients: { path: "console.aiClients", json: true, confirm: false },
  consoleConnections: { path: "console.connections", json: true, confirm: false },
  consoleEvents: { path: "console.events", json: true, confirm: false },
  consolePlatforms: { path: "console.platforms", json: true, confirm: false },
  consoleSettings: { path: "console.settings", json: true, confirm: false },
  consoleStart: { path: "console.start", json: true, confirm: false },
  consoleUsage: { path: "console.usage", json: true, confirm: false },
  credentialsRead: { path: "credentials.read", json: true, confirm: false },
  desktopBuild: { path: "desktop.build", json: true, confirm: false },
  desktopInstall: { path: "desktop.install", json: true, confirm: false },
  desktopMute: { path: "desktop.mute", json: true, confirm: false },
  desktopStart: { path: "desktop.start", json: true, confirm: false },
  desktopStatus: { path: "desktop.status", json: true, confirm: false },
  desktopStop: { path: "desktop.stop", json: true, confirm: false },
  discordAwayAdd: { path: "discord.awayAdd", json: true, confirm: false },
  discordAwayLook: { path: "discord.awayLook", json: true, confirm: false },
  discordAwayOff: { path: "discord.awayOff", json: true, confirm: false },
  discordAwayOn: { path: "discord.awayOn", json: true, confirm: false },
  discordAwayRemove: { path: "discord.awayRemove", json: true, confirm: false },
  discordAwayStatus: { path: "discord.awayStatus", json: true, confirm: false },
  discordChannels: { path: "discord.channels", json: true, confirm: false },
  discordChats: { path: "discord.chats", json: true, confirm: false },
  discordDelete: { path: "discord.delete", json: true, confirm: false },
  discordDeleteLive: { path: "discord.deleteLive", json: true, confirm: true },
  discordFriend: { path: "discord.friend", json: true, confirm: false },
  discordFriendLive: { path: "discord.friendLive", json: true, confirm: true },
  discordPosts: { path: "discord.posts", json: true, confirm: false },
  discordReact: { path: "discord.react", json: true, confirm: false },
  discordReactLive: { path: "discord.reactLive", json: true, confirm: true },
  discordRead: { path: "discord.read", json: true, confirm: false },
  discordRoomJoin: { path: "discord.roomJoin", json: true, confirm: false },
  discordRoomJoinLive: { path: "discord.roomJoinLive", json: true, confirm: true },
  discordRoomLeave: { path: "discord.roomLeave", json: true, confirm: false },
  discordRoomLeaveLive: { path: "discord.roomLeaveLive", json: true, confirm: true },
  discordRoomStatus: { path: "discord.roomStatus", json: true, confirm: false },
  discordSearch: { path: "discord.search", json: true, confirm: false },
  discordSend: { path: "discord.send", json: true, confirm: false },
  discordSendLive: { path: "discord.sendLive", json: true, confirm: true },
  discordServers: { path: "discord.servers", json: true, confirm: false },
  discordSessionCheck: { path: "discord.sessionCheck", json: true, confirm: false },
  discordVoice: { path: "discord.voice", json: true, confirm: false },
  discordVoiceLive: { path: "discord.voiceLive", json: true, confirm: true },
  discordWatch: { path: "discord.watch", json: true, confirm: false },
  errors: { path: "errors", json: true, confirm: false },
  facebookAccountResave: { path: "facebook.accountResave", json: false, confirm: false },
  facebookAccountResetOpens: { path: "facebook.accountResetOpens", json: false, confirm: false },
  facebookAccountShow: { path: "facebook.accountShow", json: true, confirm: false },
  facebookAccountStatus: { path: "facebook.accountStatus", json: false, confirm: false },
  facebookAccounts: { path: "facebook.accounts", json: true, confirm: false },
  facebookCampaignFill: { path: "facebook.campaignFill", json: false, confirm: false },
  facebookCampaignHeal: { path: "facebook.campaignHeal", json: false, confirm: false },
  facebookCampaignRun: { path: "facebook.campaignRun", json: false, confirm: false },
  facebookCampaignRunLive: { path: "facebook.campaignRunLive", json: false, confirm: true },
  facebookCampaignShow: { path: "facebook.campaignShow", json: true, confirm: false },
  facebookCheck: { path: "facebook.check", json: true, confirm: false },
  facebookConnect: { path: "facebook.connect", json: false, confirm: false },
  facebookConversationLead: { path: "facebook.conversationLead", json: false, confirm: false },
  facebookConversationLink: { path: "facebook.conversationLink", json: false, confirm: false },
  facebookConversationRead: { path: "facebook.conversationRead", json: false, confirm: false },
  facebookConversationRecord: { path: "facebook.conversationRecord", json: false, confirm: false },
  facebookConversationShow: { path: "facebook.conversationShow", json: true, confirm: false },
  facebookConversations: { path: "facebook.conversations", json: true, confirm: false },
  facebookDoctor: { path: "facebook.doctor", json: true, confirm: false },
  facebookFlowDeletePost: { path: "facebook.flowDeletePost", json: false, confirm: false },
  facebookFlowDeletePostLive: { path: "facebook.flowDeletePostLive", json: false, confirm: true },
  facebookFlowGroupHeaderMenus: { path: "facebook.flowGroupHeaderMenus", json: false, confirm: false },
  facebookFlowGroupHeaderMenusLive: { path: "facebook.flowGroupHeaderMenusLive", json: false, confirm: true },
  facebookFlowGroupMembers: { path: "facebook.flowGroupMembers", json: false, confirm: false },
  facebookFlowGroupMembersLive: { path: "facebook.flowGroupMembersLive", json: false, confirm: true },
  facebookFlowGroupPostComments: { path: "facebook.flowGroupPostComments", json: false, confirm: false },
  facebookFlowGroupPostCommentsLive: { path: "facebook.flowGroupPostCommentsLive", json: false, confirm: true },
  facebookFlowGroupPostDialog: { path: "facebook.flowGroupPostDialog", json: false, confirm: false },
  facebookFlowGroupPostDialogLive: { path: "facebook.flowGroupPostDialogLive", json: false, confirm: true },
  facebookFlowGroupTabs: { path: "facebook.flowGroupTabs", json: false, confirm: false },
  facebookFlowGroupTabsLive: { path: "facebook.flowGroupTabsLive", json: false, confirm: true },
  facebookFlowLanguageEnglish: { path: "facebook.flowLanguageEnglish", json: false, confirm: false },
  facebookFlowLanguageEnglishLive: { path: "facebook.flowLanguageEnglishLive", json: false, confirm: true },
  facebookFlowMarketplaceListingDelete: { path: "facebook.flowMarketplaceListingDelete", json: false, confirm: false },
  facebookFlowMarketplaceListingDeleteLive: { path: "facebook.flowMarketplaceListingDeleteLive", json: false, confirm: true },
  facebookFlowMarketplaceListingPublish: { path: "facebook.flowMarketplaceListingPublish", json: false, confirm: false },
  facebookFlowMarketplaceListingPublishLive: { path: "facebook.flowMarketplaceListingPublishLive", json: false, confirm: true },
  facebookFlowMessengerPinCreate: { path: "facebook.flowMessengerPinCreate", json: false, confirm: false },
  facebookFlowMessengerPinCreateLive: { path: "facebook.flowMessengerPinCreateLive", json: false, confirm: true },
  facebookFlowPostComment: { path: "facebook.flowPostComment", json: false, confirm: false },
  facebookFlowPostCommentLive: { path: "facebook.flowPostCommentLive", json: false, confirm: true },
  facebookFlowProfilePhotoPost: { path: "facebook.flowProfilePhotoPost", json: false, confirm: false },
  facebookFlowProfilePhotoPostLive: { path: "facebook.flowProfilePhotoPostLive", json: false, confirm: true },
  facebookFlowProfilePost: { path: "facebook.flowProfilePost", json: false, confirm: false },
  facebookFlowProfilePostLive: { path: "facebook.flowProfilePostLive", json: false, confirm: true },
  facebookFlowProfileSetup: { path: "facebook.flowProfileSetup", json: false, confirm: false },
  facebookFlowProfileSetupLive: { path: "facebook.flowProfileSetupLive", json: false, confirm: true },
  facebookFlowWarmupCreateAccessCheck: { path: "facebook.flowWarmupCreateAccessCheck", json: false, confirm: false },
  facebookFlowWarmupCreateAccessCheckLive: { path: "facebook.flowWarmupCreateAccessCheckLive", json: false, confirm: true },
  facebookFlowWarmupFeedBrowse: { path: "facebook.flowWarmupFeedBrowse", json: false, confirm: false },
  facebookFlowWarmupFeedBrowseLive: { path: "facebook.flowWarmupFeedBrowseLive", json: false, confirm: true },
  facebookFlowWarmupMarketplaceBrowse: { path: "facebook.flowWarmupMarketplaceBrowse", json: false, confirm: false },
  facebookFlowWarmupMarketplaceBrowseLive: { path: "facebook.flowWarmupMarketplaceBrowseLive", json: false, confirm: true },
  facebookFlowWarmupMessagesVisit: { path: "facebook.flowWarmupMessagesVisit", json: false, confirm: false },
  facebookFlowWarmupMessagesVisitLive: { path: "facebook.flowWarmupMessagesVisitLive", json: false, confirm: true },
  facebookFlowWarmupSellingVisit: { path: "facebook.flowWarmupSellingVisit", json: false, confirm: false },
  facebookFlowWarmupSellingVisitLive: { path: "facebook.flowWarmupSellingVisitLive", json: false, confirm: true },
  facebookHostSend: { path: "facebook.hostSend", json: false, confirm: false },
  facebookHostStart: { path: "facebook.hostStart", json: false, confirm: false },
  facebookHostStartLive: { path: "facebook.hostStartLive", json: false, confirm: true },
  facebookHostStatus: { path: "facebook.hostStatus", json: false, confirm: false },
  facebookJoinGroup: { path: "facebook.joinGroup", json: true, confirm: false },
  facebookJoinGroupLive: { path: "facebook.joinGroupLive", json: true, confirm: true },
  facebookLifecycle: { path: "facebook.lifecycle", json: true, confirm: false },
  facebookLifecycleStates: { path: "facebook.lifecycleStates", json: false, confirm: false },
  facebookLifecycleStatesLive: { path: "facebook.lifecycleStatesLive", json: false, confirm: true },
  facebookListing: { path: "facebook.listing", json: true, confirm: false },
  facebookListingCreate: { path: "facebook.listingCreate", json: true, confirm: false },
  facebookListingLint: { path: "facebook.listingLint", json: true, confirm: false },
  facebookListingRemove: { path: "facebook.listingRemove", json: true, confirm: false },
  facebookListingRemoveLive: { path: "facebook.listingRemoveLive", json: true, confirm: true },
  facebookListingSweep: { path: "facebook.listingSweep", json: true, confirm: false },
  facebookListingSweepLive: { path: "facebook.listingSweepLive", json: true, confirm: true },
  facebookListings: { path: "facebook.listings", json: true, confirm: false },
  facebookPoll: { path: "facebook.poll", json: false, confirm: false },
  facebookPreflight: { path: "facebook.preflight", json: true, confirm: false },
  facebookPreflightLive: { path: "facebook.preflightLive", json: true, confirm: true },
  facebookProfileSetup: { path: "facebook.profileSetup", json: true, confirm: false },
  facebookProfileSetupLive: { path: "facebook.profileSetupLive", json: true, confirm: true },
  facebookPublish: { path: "facebook.publish", json: true, confirm: false },
  facebookPublishLive: { path: "facebook.publishLive", json: true, confirm: true },
  facebookReadGroup: { path: "facebook.readGroup", json: true, confirm: false },
  facebookReadGroupLive: { path: "facebook.readGroupLive", json: true, confirm: true },
  facebookReadMembers: { path: "facebook.readMembers", json: true, confirm: false },
  facebookScan: { path: "facebook.scan", json: true, confirm: false },
  facebookStatus: { path: "facebook.status", json: true, confirm: false },
  facebookWatch: { path: "facebook.watch", json: true, confirm: false },
  fiverrSessionCheck: { path: "fiverr.sessionCheck", json: true, confirm: false },
  flowDocs: { path: "flow.docs", json: false, confirm: false },
  flowFromInspect: { path: "flow.fromInspect", json: false, confirm: false },
  flowList: { path: "flow.list", json: false, confirm: false },
  flowRun: { path: "flow.run", json: true, confirm: false },
  flowRunLive: { path: "flow.runLive", json: true, confirm: true },
  flowShow: { path: "flow.show", json: false, confirm: false },
  gmailChange: { path: "gmail.change", json: true, confirm: false },
  gmailChangeLive: { path: "gmail.changeLive", json: true, confirm: true },
  gmailList: { path: "gmail.list", json: true, confirm: false },
  gmailRead: { path: "gmail.read", json: true, confirm: false },
  gmailReply: { path: "gmail.reply", json: true, confirm: false },
  gmailReplyLive: { path: "gmail.replyLive", json: true, confirm: true },
  gmailSend: { path: "gmail.send", json: true, confirm: false },
  gmailSendLive: { path: "gmail.sendLive", json: true, confirm: true },
  gmailSessionCheck: { path: "gmail.sessionCheck", json: true, confirm: false },
  gmailWatch: { path: "gmail.watch", json: true, confirm: false },
  governorReset: { path: "governor.reset", json: true, confirm: false },
  governorResetLaunches: { path: "governor.resetLaunches", json: true, confirm: false },
  governorShow: { path: "governor.show", json: true, confirm: false },
  graph: { path: "graph", json: false, confirm: false },
  harnessOff: { path: "harness.off", json: true, confirm: false },
  harnessOn: { path: "harness.on", json: true, confirm: false },
  harnessStatus: { path: "harness.status", json: true, confirm: false },
  inboxActions: { path: "inbox.actions", json: true, confirm: false },
  inboxClaim: { path: "inbox.claim", json: true, confirm: false },
  inboxClaims: { path: "inbox.claims", json: true, confirm: false },
  inboxIgnore: { path: "inbox.ignore", json: true, confirm: false },
  inboxIgnored: { path: "inbox.ignored", json: true, confirm: false },
  inboxLabel: { path: "inbox.label", json: true, confirm: false },
  inboxLabelQueue: { path: "inbox.labelQueue", json: true, confirm: false },
  inboxLabelTeach: { path: "inbox.labelTeach", json: true, confirm: false },
  inboxLabelTrain: { path: "inbox.labelTrain", json: true, confirm: false },
  inboxLabels: { path: "inbox.labels", json: true, confirm: false },
  inboxOutcomes: { path: "inbox.outcomes", json: true, confirm: false },
  inboxPending: { path: "inbox.pending", json: true, confirm: false },
  inboxQuiet: { path: "inbox.quiet", json: true, confirm: false },
  inboxRelease: { path: "inbox.release", json: true, confirm: false },
  inboxResume: { path: "inbox.resume", json: true, confirm: false },
  inboxSessions: { path: "inbox.sessions", json: true, confirm: false },
  inboxWaiting: { path: "inbox.waiting", json: true, confirm: false },
  inspectFinding: { path: "inspect.finding", json: false, confirm: false },
  inspectGoal: { path: "inspect.goal", json: true, confirm: false },
  inspectMap: { path: "inspect.map", json: false, confirm: false },
  inspectRead: { path: "inspect.read", json: true, confirm: false },
  inspectSessions: { path: "inspect.sessions", json: false, confirm: false },
  inspectStart: { path: "inspect.start", json: false, confirm: false },
  instagramComment: { path: "instagram.comment", json: true, confirm: false },
  instagramCommentDelete: { path: "instagram.commentDelete", json: true, confirm: false },
  instagramCommentDeleteLive: { path: "instagram.commentDeleteLive", json: true, confirm: true },
  instagramCommentLive: { path: "instagram.commentLive", json: true, confirm: true },
  instagramDms: { path: "instagram.dms", json: true, confirm: false },
  instagramPost: { path: "instagram.post", json: true, confirm: false },
  instagramPostLive: { path: "instagram.postLive", json: true, confirm: true },
  instagramProfileEdit: { path: "instagram.profileEdit", json: true, confirm: false },
  instagramProfileEditLive: { path: "instagram.profileEditLive", json: true, confirm: true },
  instagramProfileShow: { path: "instagram.profileShow", json: true, confirm: false },
  instagramReact: { path: "instagram.react", json: true, confirm: false },
  instagramReactLive: { path: "instagram.reactLive", json: true, confirm: true },
  instagramSend: { path: "instagram.send", json: true, confirm: false },
  instagramSendLive: { path: "instagram.sendLive", json: true, confirm: true },
  instagramSessionCheck: { path: "instagram.sessionCheck", json: true, confirm: false },
  instagramVoice: { path: "instagram.voice", json: true, confirm: false },
  instagramVoiceLive: { path: "instagram.voiceLive", json: true, confirm: true },
  instagramWatch: { path: "instagram.watch", json: true, confirm: false },
  jobCancel: { path: "job.cancel", json: false, confirm: false },
  jobList: { path: "job.list", json: true, confirm: false },
  jobStatus: { path: "job.status", json: true, confirm: false },
  linkedinConnect: { path: "linkedin.connect", json: true, confirm: false },
  linkedinConnectLive: { path: "linkedin.connectLive", json: true, confirm: true },
  linkedinDelete: { path: "linkedin.delete", json: true, confirm: false },
  linkedinDeleteLive: { path: "linkedin.deleteLive", json: true, confirm: true },
  linkedinInbox: { path: "linkedin.inbox", json: true, confirm: false },
  linkedinLike: { path: "linkedin.like", json: true, confirm: false },
  linkedinLikeLive: { path: "linkedin.likeLive", json: true, confirm: true },
  linkedinMessage: { path: "linkedin.message", json: true, confirm: false },
  linkedinMessageLive: { path: "linkedin.messageLive", json: true, confirm: true },
  linkedinMessages: { path: "linkedin.messages", json: true, confirm: false },
  linkedinPost: { path: "linkedin.post", json: true, confirm: false },
  linkedinPostLive: { path: "linkedin.postLive", json: true, confirm: true },
  linkedinPosts: { path: "linkedin.posts", json: true, confirm: false },
  linkedinRepost: { path: "linkedin.repost", json: true, confirm: false },
  linkedinRepostLive: { path: "linkedin.repostLive", json: true, confirm: true },
  linkedinSessionCheck: { path: "linkedin.sessionCheck", json: true, confirm: false },
  linkedinSessionScripts: { path: "linkedin.sessionScripts", json: true, confirm: false },
  linkedinSuggestions: { path: "linkedin.suggestions", json: true, confirm: false },
  localAccountAdd: { path: "localAccount.add", json: false, confirm: false },
  localAccountList: { path: "localAccount.list", json: true, confirm: false },
  mediaDescribe: { path: "media.describe", json: true, confirm: false },
  mediaDescriber: { path: "media.describer", json: true, confirm: false },
  mediaStatus: { path: "media.status", json: true, confirm: false },
  mediaView: { path: "media.view", json: true, confirm: false },
  memelordSearch: { path: "memelord.search", json: true, confirm: false },
  memelordTaste: { path: "memelord.taste", json: true, confirm: false },
  memelordTemplate: { path: "memelord.template", json: true, confirm: false },
  memelordTools: { path: "memelord.tools", json: true, confirm: false },
  memelordTrending: { path: "memelord.trending", json: true, confirm: false },
  memoryRemember: { path: "memory.remember", json: true, confirm: false },
  memorySearch: { path: "memory.search", json: true, confirm: false },
  memoryShow: { path: "memory.show", json: true, confirm: false },
  memorySync: { path: "memory.sync", json: true, confirm: false },
  messagesReact: { path: "messages.react", json: true, confirm: false },
  messagesReactLive: { path: "messages.reactLive", json: true, confirm: true },
  messagesRead: { path: "messages.read", json: true, confirm: false },
  messagesSend: { path: "messages.send", json: true, confirm: false },
  messagesSendLive: { path: "messages.sendLive", json: true, confirm: true },
  messagesWatch: { path: "messages.watch", json: true, confirm: false },
  models: { path: "models", json: true, confirm: false },
  modelsLive: { path: "models.live", json: true, confirm: true },
  networkImport: { path: "network.import", json: true, confirm: false },
  networkStatus: { path: "network.status", json: true, confirm: false },
  newPlatform: { path: "new.platform", json: true, confirm: false },
  newPlatformLive: { path: "new.platformLive", json: true, confirm: true },
  people: { path: "people", json: true, confirm: false },
  peopleBots: { path: "people.bots", json: true, confirm: false },
  peopleDescribe: { path: "people.describe", json: true, confirm: false },
  peopleDifferent: { path: "people.different", json: true, confirm: false },
  peopleFacts: { path: "people.facts", json: true, confirm: false },
  peopleFactsExtract: { path: "people.factsExtract", json: true, confirm: false },
  peopleFactsRecall: { path: "people.factsRecall", json: true, confirm: false },
  peopleHate: { path: "people.hate", json: true, confirm: false },
  peopleHated: { path: "people.hated", json: true, confirm: false },
  peopleLabelled: { path: "people.labelled", json: true, confirm: false },
  peopleLink: { path: "people.link", json: true, confirm: false },
  peopleShow: { path: "people.show", json: true, confirm: false },
  peopleSuggest: { path: "people.suggest", json: true, confirm: false },
  peopleUnhate: { path: "people.unhate", json: true, confirm: false },
  peopleUnlink: { path: "people.unlink", json: true, confirm: false },
  platformSchema: { path: "platform.schema", json: true, confirm: false },
  proxyAssign: { path: "proxy.assign", json: false, confirm: false },
  proxyBalance: { path: "proxy.balance", json: true, confirm: false },
  proxyCheck: { path: "proxy.check", json: true, confirm: false },
  proxyStatic: { path: "proxy.static", json: true, confirm: false },
  redditPost: { path: "reddit.post", json: true, confirm: false },
  redditPostLive: { path: "reddit.postLive", json: true, confirm: true },
  redditReadHome: { path: "reddit.readHome", json: true, confirm: false },
  redditReadPost: { path: "reddit.readPost", json: true, confirm: false },
  redditReadPosts: { path: "reddit.readPosts", json: true, confirm: false },
  redditReadSubreddits: { path: "reddit.readSubreddits", json: true, confirm: false },
  redditReply: { path: "reddit.reply", json: true, confirm: false },
  redditReplyLive: { path: "reddit.replyLive", json: true, confirm: true },
  redditSearch: { path: "reddit.search", json: true, confirm: false },
  redditSearchLive: { path: "reddit.searchLive", json: true, confirm: true },
  redditSessionCheck: { path: "reddit.sessionCheck", json: true, confirm: false },
  redditVote: { path: "reddit.vote", json: true, confirm: false },
  redditVoteLive: { path: "reddit.voteLive", json: true, confirm: true },
  relateAsk: { path: "relate.ask", json: true, confirm: false },
  relateBuild: { path: "relate.build", json: true, confirm: false },
  relateQuery: { path: "relate.query", json: true, confirm: false },
  relateStatus: { path: "relate.status", json: true, confirm: false },
  relateVerify: { path: "relate.verify", json: true, confirm: false },
  repl: { path: "repl", json: true, confirm: false },
  reportData: { path: "report.data", json: true, confirm: false },
  routerIndex: { path: "router.index", json: true, confirm: false },
  runsExchanges: { path: "runs.exchanges", json: false, confirm: false },
  runsList: { path: "runs.list", json: true, confirm: false },
  runsPrune: { path: "runs.prune", json: false, confirm: false },
  runsPruneLive: { path: "runs.pruneLive", json: false, confirm: true },
  runsSpace: { path: "runs.space", json: false, confirm: false },
  saidBy: { path: "saidBy", json: true, confirm: false },
  search: { path: "search", json: true, confirm: false },
  searchBench: { path: "search.bench", json: true, confirm: false },
  searchIndex: { path: "search.index", json: true, confirm: false },
  sessionsCheck: { path: "sessions.check", json: true, confirm: false },
  sessionsSignIn: { path: "sessions.signIn", json: true, confirm: false },
  setup: { path: "setup", json: true, confirm: false },
  slackChats: { path: "slack.chats", json: true, confirm: false },
  slackReact: { path: "slack.react", json: true, confirm: false },
  slackReactLive: { path: "slack.reactLive", json: true, confirm: true },
  slackRead: { path: "slack.read", json: true, confirm: false },
  slackSend: { path: "slack.send", json: true, confirm: false },
  slackSendLive: { path: "slack.sendLive", json: true, confirm: true },
  slackSessionCheck: { path: "slack.sessionCheck", json: true, confirm: false },
  slackVoice: { path: "slack.voice", json: true, confirm: false },
  slackVoiceLive: { path: "slack.voiceLive", json: true, confirm: true },
  slackWatch: { path: "slack.watch", json: true, confirm: false },
  slackWorkspaces: { path: "slack.workspaces", json: true, confirm: false },
  storageRebuild: { path: "storage.rebuild", json: true, confirm: false },
  storageRebuildLive: { path: "storage.rebuildLive", json: true, confirm: true },
  storageStatus: { path: "storage.status", json: true, confirm: false },
  storageVerify: { path: "storage.verify", json: true, confirm: false },
  telegramApiCall: { path: "telegram.apiCall", json: true, confirm: false },
  telegramApiCallLive: { path: "telegram.apiCallLive", json: true, confirm: true },
  telegramApiMethods: { path: "telegram.apiMethods", json: true, confirm: false },
  telegramChats: { path: "telegram.chats", json: true, confirm: false },
  telegramFlowChatsRead: { path: "telegram.flowChatsRead", json: false, confirm: false },
  telegramFlowChatsReadLive: { path: "telegram.flowChatsReadLive", json: false, confirm: true },
  telegramFlowOpen: { path: "telegram.flowOpen", json: false, confirm: false },
  telegramFlowOpenLive: { path: "telegram.flowOpenLive", json: false, confirm: true },
  telegramGroupInfo: { path: "telegram.groupInfo", json: true, confirm: false },
  telegramGroupJoin: { path: "telegram.groupJoin", json: true, confirm: false },
  telegramGroupJoinLive: { path: "telegram.groupJoinLive", json: true, confirm: true },
  telegramGroupLeave: { path: "telegram.groupLeave", json: true, confirm: false },
  telegramGroupLeaveLive: { path: "telegram.groupLeaveLive", json: true, confirm: true },
  telegramRead: { path: "telegram.read", json: true, confirm: false },
  telegramSend: { path: "telegram.send", json: true, confirm: false },
  telegramSendLive: { path: "telegram.sendLive", json: true, confirm: true },
  telegramSessionCheck: { path: "telegram.sessionCheck", json: true, confirm: false },
  telegramSessionImport: { path: "telegram.sessionImport", json: true, confirm: false },
  telegramSessionInfo: { path: "telegram.sessionInfo", json: true, confirm: false },
  telegramSessionSignIn: { path: "telegram.sessionSignIn", json: true, confirm: false },
  telegramSessionSignInLive: { path: "telegram.sessionSignInLive", json: true, confirm: true },
  telegramWatch: { path: "telegram.watch", json: true, confirm: false },
  tiktokDelete: { path: "tiktok.delete", json: true, confirm: false },
  tiktokDeleteLive: { path: "tiktok.deleteLive", json: true, confirm: true },
  tiktokFlowDelete: { path: "tiktok.flowDelete", json: false, confirm: false },
  tiktokFlowDeleteLive: { path: "tiktok.flowDeleteLive", json: false, confirm: true },
  tiktokFlowPost: { path: "tiktok.flowPost", json: false, confirm: false },
  tiktokFlowPostLive: { path: "tiktok.flowPostLive", json: false, confirm: true },
  tiktokPost: { path: "tiktok.post", json: true, confirm: false },
  tiktokPostLive: { path: "tiktok.postLive", json: true, confirm: true },
  tiktokScrape: { path: "tiktok.scrape", json: true, confirm: false },
  tiktokScrapeLive: { path: "tiktok.scrapeLive", json: true, confirm: true },
  tiktokSearch: { path: "tiktok.search", json: true, confirm: false },
  tiktokSearchLive: { path: "tiktok.searchLive", json: true, confirm: true },
  tiktokSessionCheck: { path: "tiktok.sessionCheck", json: true, confirm: false },
  tiktokStats: { path: "tiktok.stats", json: true, confirm: false },
  timing: { path: "timing", json: true, confirm: false },
  toolHealth: { path: "tool.health", json: true, confirm: false },
  toolScaffold: { path: "tool.scaffold", json: true, confirm: false },
  toolScaffoldLive: { path: "tool.scaffoldLive", json: true, confirm: true },
  transcribe: { path: "transcribe", json: true, confirm: false },
  transcribeCatchUp: { path: "transcribe.catchUp", json: true, confirm: false },
  transcribeFile: { path: "transcribe.file", json: true, confirm: false },
  tregCall: { path: "treg.call", json: true, confirm: false },
  tregCallLive: { path: "treg.callLive", json: true, confirm: true },
  tregGet: { path: "treg.get", json: true, confirm: false },
  tregSearch: { path: "treg.search", json: true, confirm: false },
  twitterDelete: { path: "twitter.delete", json: true, confirm: false },
  twitterDeleteLive: { path: "twitter.deleteLive", json: true, confirm: true },
  twitterDm: { path: "twitter.dm", json: true, confirm: false },
  twitterDmLive: { path: "twitter.dmLive", json: true, confirm: true },
  twitterDms: { path: "twitter.dms", json: true, confirm: false },
  twitterFollow: { path: "twitter.follow", json: true, confirm: false },
  twitterFollowLive: { path: "twitter.followLive", json: true, confirm: true },
  twitterFollowers: { path: "twitter.followers", json: true, confirm: false },
  twitterFollows: { path: "twitter.follows", json: true, confirm: false },
  twitterLike: { path: "twitter.like", json: true, confirm: false },
  twitterLikeLive: { path: "twitter.likeLive", json: true, confirm: true },
  twitterListAdd: { path: "twitter.listAdd", json: true, confirm: false },
  twitterListAddLive: { path: "twitter.listAddLive", json: true, confirm: true },
  twitterListCreate: { path: "twitter.listCreate", json: true, confirm: false },
  twitterListCreateLive: { path: "twitter.listCreateLive", json: true, confirm: true },
  twitterListShow: { path: "twitter.listShow", json: true, confirm: false },
  twitterNotifications: { path: "twitter.notifications", json: true, confirm: false },
  twitterOwn: { path: "twitter.own", json: true, confirm: false },
  twitterPost: { path: "twitter.post", json: true, confirm: false },
  twitterPostLive: { path: "twitter.postLive", json: true, confirm: true },
  twitterPosts: { path: "twitter.posts", json: true, confirm: false },
  twitterQueueChange: { path: "twitter.queueChange", json: false, confirm: false },
  twitterQueueDrop: { path: "twitter.queueDrop", json: false, confirm: false },
  twitterQueueSend: { path: "twitter.queueSend", json: true, confirm: false },
  twitterQueueSendLive: { path: "twitter.queueSendLive", json: true, confirm: true },
  twitterQueueShow: { path: "twitter.queueShow", json: true, confirm: false },
  twitterQuote: { path: "twitter.quote", json: true, confirm: false },
  twitterQuoteLive: { path: "twitter.quoteLive", json: true, confirm: true },
  twitterReact: { path: "twitter.react", json: true, confirm: false },
  twitterReactLive: { path: "twitter.reactLive", json: true, confirm: true },
  twitterReply: { path: "twitter.reply", json: true, confirm: false },
  twitterReplyLive: { path: "twitter.replyLive", json: true, confirm: true },
  twitterRepost: { path: "twitter.repost", json: true, confirm: false },
  twitterRepostLive: { path: "twitter.repostLive", json: true, confirm: true },
  twitterSessionCheck: { path: "twitter.sessionCheck", json: true, confirm: false },
  twitterSessionWebClient: { path: "twitter.sessionWebClient", json: true, confirm: false },
  twitterVoice: { path: "twitter.voice", json: true, confirm: false },
  twitterVoiceLive: { path: "twitter.voiceLive", json: true, confirm: true },
  updateLog: { path: "update.log", json: true, confirm: false },
  updateLogLive: { path: "update.logLive", json: true, confirm: true },
  version: { path: "version", json: true, confirm: false },
  voice: { path: "voice", json: true, confirm: false },
  voiceAiIndex: { path: "voice.aiIndex", json: true, confirm: false },
  voiceCalibrate: { path: "voice.calibrate", json: true, confirm: false },
  voiceIndex: { path: "voice.index", json: true, confirm: false },
  voiceNotesSend: { path: "voiceNotes.send", json: true, confirm: false },
  voiceNotesSendLive: { path: "voiceNotes.sendLive", json: true, confirm: true },
  voiceTrain: { path: "voice.train", json: true, confirm: false },
  warmup: { path: "warmup", json: true, confirm: false },
  warmupLive: { path: "warmup.live", json: true, confirm: true },
  watchersStart: { path: "watchers.start", json: true, confirm: false },
  watchersStatus: { path: "watchers.status", json: true, confirm: false },
  watchersStop: { path: "watchers.stop", json: true, confirm: false },
  youtubeDelete: { path: "youtube.delete", json: true, confirm: false },
  youtubeDeleteLive: { path: "youtube.deleteLive", json: true, confirm: true },
  youtubeFlowDelete: { path: "youtube.flowDelete", json: false, confirm: false },
  youtubeFlowDeleteLive: { path: "youtube.flowDeleteLive", json: false, confirm: true },
  youtubeFlowPublish: { path: "youtube.flowPublish", json: false, confirm: false },
  youtubeFlowPublishLive: { path: "youtube.flowPublishLive", json: false, confirm: true },
  youtubePost: { path: "youtube.post", json: true, confirm: false },
  youtubePostLive: { path: "youtube.postLive", json: true, confirm: true },
  youtubeSessionCheck: { path: "youtube.sessionCheck", json: true, confirm: false },
}
