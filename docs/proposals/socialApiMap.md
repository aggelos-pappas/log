# SocialAPI's schema against log

Each of the 225 operations in [SocialAPI.ai's schema](../../vendor/socialApi/VENDORED.md), and the log tool that does the same job. It is the starting point for [log's own SDK](../../plans/sdk/logSdk.md).

Written by `bun run docs:build` from [the map](../../src/sdk/socialApi/map.yaml). The build stops if an operation is missing from it, or if it names a tool log doesn't have or has retired. Not edited by hand. Every log tool is in [the reference](../reference.md), and what the SDK does today is in [its spec](../specs/sdk.md).

## In numbers

| Does log do it | Operations | Meaning |
| --- | --- | --- |
| Yes | 16 | The tools named do the job on the platforms they cover |
| Partly | 33 | The note says what is left out |
| No | 56 | No tool does it. Paid public reads through treg aren't counted |
| Not a log platform | 90 | Only for a platform log doesn't have |
| Their service only | 30 | Runs their hosted service: keys, customers, sign-in steps, file storage |

## Platform by platform

The 7 platforms both have. The first word in each cell is SocialAPI's, from [their support table](https://github.com/SocialAPI-AI/docs/blob/59d6f62e468a785de948325e99131c866c2f6354/platforms/overview.mdx). After it comes log's tool, or "none". What a tool leaves out is in the note on its operation, further down.

| Action | Instagram | Facebook | TikTok | LinkedIn | X | Telegram | YouTube |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Read comments | yes / none | yes / none | yes / none | conditional / none | yes / `twitterNotifications` | no / none | yes / none |
| Reply to a comment | yes / `instagramComment` | yes / `facebookFlowPostComment` | yes / none | yes / none | yes / `twitterReply` | no / none | yes / none |
| Hide a comment | yes / none | yes / none | conditional / none | no / none | conditional / none | no / none | yes / none |
| Delete a comment | yes / `instagramCommentDelete` | yes / none | conditional / none | yes / none | conditional / `twitterDelete` | no / none | conditional / none |
| Like a comment | partial / none | yes / none | yes / none | yes / none | no / `twitterLike` | no / none | no / none |
| DM a commenter | yes / `instagramSend` | yes / none | no / none | no / none | no / none | no / none | no / none |
| Direct messages | yes / `chatsList`, `messagesRead`, `messagesSend`, `instagramSend` | yes / none | no / none | no / `linkedinInbox`, `linkedinMessages`, `linkedinMessage` | yes / `chatsList`, `messagesRead`, `messagesSend`, `twitterDm` | conditional / `chatsList`, `messagesRead`, `messagesSend` | no / none |
| Mentions | partial / none | partial / none | conditional / none | conditional / none | yes / `twitterNotifications` | no / none | no / none |
| Publish | yes / `instagramPost` | yes / `facebookFlowProfilePost`, `facebookFlowProfilePhotoPost` | yes / `tiktokPost` | yes / `linkedinPost` | yes / `twitterPost` | no / none | yes / `youtubePost` |
| Update a post | no / none | partial / none | no / none | no / none | no / none | no / none | yes / none |
| Delete a post | partial / none | yes / `facebookFlowDeletePost` | no / `tiktokDelete` | yes / `linkedinDelete` | yes / `twitterDelete` | no / none | yes / `youtubeDelete` |

Only log has Reddit, Discord, Slack, Fiverr and Gmail.

## What log does that their schema has no operation for

| What | log's tools | Note |
| --- | --- | --- |
| Message someone the account has no chat with yet | `twitterDm`, `discordSend`, `linkedinMessage`, `instagramSend`, `gmailSend` | Their sendMessage needs a conversation that already exists. Only a private reply to a commenter or a WhatsApp template opens one. |
| Like, repost, quote, follow or vote on someone else's post | `twitterLike`, `twitterRepost`, `twitterQuote`, `twitterFollow`, `linkedinLike`, `linkedinRepost`, `redditVote` |  |
| Read other people's posts | `twitterPosts`, `redditReadPosts`, `discordPosts`, `tiktokSearch`, `tiktokScrape` |  |
| Grow a network | `linkedinConnect`, `linkedinSuggestions`, `discordFriend`, `twitterFollowers`, `twitterFollows` |  |
| Voice notes in the owner's own voice, and theirs turned into text | `voiceNotesSend`, `cloneSpeak`, `transcribe` |  |
| Search every conversation by keyword and meaning | `search`, `saidBy`, `discordSearch` |  |
| Know who someone is across platforms | `peopleShow`, `peopleFacts`, `relateAsk`, `memorySearch` |  |
| Who is waiting for an answer, across platforms | `inboxWaiting` |  |
| One session per chat, so nobody is answered twice | `inboxClaim`, `inboxRelease`, `inboxClaims` |  |
| Check a draft sounds like the owner before it goes | `voice` |  |
| Record a page once and repeat it | `inspectStart`, `flowFromInspect`, `flowRun` |  |

## Every operation

### Accounts

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listAccounts` | List connected accounts | Yes | `accountsList`, `localAccountList` |  |
| `connectAccount` | Connect a social account | Yes | `sessionsSignIn`, `localAccountAdd` | Theirs is OAuth. log signs the account in once in its own browser and keeps that session. |
| `getPendingConnection` | Get a pending account selection | Their service only |  | A step of their OAuth sign-in. |
| `selectPendingConnection` | Select the account or Pages to connect from a pending connection | Their service only |  | A step of their OAuth sign-in. |
| `updateAccountPermissions` | Update an account's permissions or settings | Their service only |  | Chooses which data their servers keep for an account. |
| `disconnectAccount` | Disconnect a social account | No |  | No tool removes an account. |
| `listPinterestBoards` | List Pinterest boards | Not a log platform |  |  |
| `createPinterestBoard` | Create Pinterest board | Not a log platform |  |  |
| `updatePinterestBoard` | Update Pinterest board | Not a log platform |  |  |
| `deletePinterestBoard` | Delete Pinterest board | Not a log platform |  |  |
| `getCreatorInfo` | Get creator info for publishing | No |  | TikTok only. tiktokPost takes a visibility but doesn't list what the account may choose. |
| `listAccountPages` | List account pages | No |  | log has no Page tools. |
| `updateAccountPage` | Update account page | No |  | log has no Page tools. |
| `getAccountSyncStatus` | Get the post sync status of a connected account | No |  | Posts are read when asked for, so there is no sync to follow. |
| `syncAccountPosts` | Start a sync of a connected account's posts | Partly | `twitterPosts`, `linkedinPosts`, `tiktokStats` | Each call reads the newest posts then. Nothing refreshes them in the background. |
| `exchangeOauthCode` | Exchange OAuth code | Their service only |  | A step of their OAuth sign-in. |
| `listPinterestPins` | List Pinterest pins | Not a log platform |  |  |
| `getPinterestAccountSummary` | Get Pinterest account summary | Not a log platform |  |  |

### Ads

Not a log platform: Meta, Google and TikTok ad accounts. 43 operations: `getAdAccount`, `listAdSets`, `createAdSet`, `getAdSet`, `updateAdSet`, `deleteAdSet`, `listAds`, `createAd`, `getAd`, `updateAd`, `deleteAd`, `listAdAssets`, `listAdAudiences`, `createAdAudience`, `getAdAudience`, `updateAdAudience`, `deleteAdAudience`, `addAdAudienceMembers`, `removeAdAudienceMembers`, `boostPost`, `listAdCampaigns`, `createAdCampaign`, `getAdCampaign`, `updateAdCampaign`, `deleteAdCampaign`, `sendAdConversions`, `listAdCreatives`, `createAdCreative`, `getAdCreative`, `deleteAdCreative`, `getAdInsights`, `listAdKeywords`, `createAdKeyword`, `updateAdKeyword`, `deleteAdKeyword`, `listAdLeadForms`, `getAdLeadForm`, `getAdLeadWebhook`, `listAdLeads`, `getAdLead`, `uploadAdMedia`, `runAdsQuery`, `searchAdTargeting`.

### Analytics

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getAccountAnalytics` | Get account analytics history | Partly | `tiktokStats` | TikTok followers and post figures as they are now. No daily history. |
| `getAccountBestTimes` | Get best times to post | No |  |  |
| `getAnalyticsOverview` | Get analytics overview | No |  |  |
| `getBrandAnalytics` | Get brand analytics history | No |  |  |
| `getPostAnalytics` | Get post analytics history | No |  | log has a post's current figures (getPostMetrics), not its history. |

### Exports

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `createExport` | Create analytics export | Partly | `tiktokScrape` | TikTok video details to a JSON file. No spreadsheet. |
| `listExports` | List analytics exports | No |  |  |
| `getExport` | Get export status and result | No |  |  |
| `listExportVideos` | Get export videos | No |  |  |

### Usage

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getAccountLimits` | Get account limits | Yes | `governorShow` | log's own count of requests and writes for each account today. |
| `getUsage` | Get resource usage for the current billing period | Partly | `consoleUsage` | Calls by kind. log has no plan credits to count. |

### Mentions

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listMentions` | List brand mentions | Partly | `twitterNotifications`, `inboxWaiting` | Replies and quotes on X, and who named you in a chat. No tags on Instagram, Facebook, TikTok or LinkedIn. |
| `replyToMention` | Reply to a mention | Partly | `twitterReply`, `instagramComment` | By the post's link. On Instagram it is a new comment on the post, not an answer under one. |

### Automations

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listAutomations` | List Automations | No |  |  |
| `createAutomation` | Create an Automation | No |  | Rules that answer a comment or DM by themselves, on Instagram and Facebook. |
| `getAutomation` | Get an Automation | No |  |  |
| `updateAutomation` | Update an Automation | No |  |  |
| `deleteAutomation` | Delete an Automation | No |  |  |
| `listAutomationFirings` | List an Automation's runs | No |  |  |

### Brands

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listBrands` | List brands | Their service only |  | Groups their customers' accounts. |
| `createBrand` | Create a brand | Their service only |  |  |
| `updateBrand` | Update a brand | Their service only |  |  |
| `deleteBrand` | Delete a brand | Their service only |  |  |

### Events

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listEvents` | List developer events | Yes | `consoleEvents` |  |
| `getEventsSummary` | Event summary counts | Partly | `consoleUsage` | Counts by kind over 1, 7 or 30 days. |

### Inbox Comments

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listCommentedPosts` | List commented posts | Partly | `linkedinPosts`, `tiktokStats` | The account's own posts with their comment counts. |
| `listComments` | List comments on a post | Partly | `twitterNotifications`, `redditReadPost` | Replies to the account's X posts, and any Reddit post's comments. |
| `replyToComment` | Reply to a comment | Partly | `twitterReply`, `redditReply`, `instagramComment`, `facebookFlowPostComment` | X and Reddit answer under a comment. Instagram and Facebook write a new comment on the post, and Facebook only on the account's own newest post. |
| `deleteComment` | Delete a comment | Partly | `instagramCommentDelete`, `twitterDelete` | On X only the account's own reply. |
| `hideComment` | Hide a comment | No |  |  |
| `unhideComment` | Unhide a comment | No |  |  |
| `likeComment` | Like a comment | Partly | `twitterLike`, `redditVote` | On X a reply is a post, so twitterLike takes it. Their API can't like on X. |
| `unlikeComment` | Unlike a comment | Partly | `redditVote` | Reddit only, with direction none. |
| `sendPrivateReply` | Send a private reply to a commenter | Partly | `instagramSend` | A DM to the person's handle, not tied to the comment. |
| `listCommentReplies` | List replies to a comment | Partly | `redditReadPost` | Reddit only. |

### Inbox

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listConversations` | List inbox conversations | Yes | `chatsList`, `linkedinInbox` |  |
| `getConversation` | Get a conversation | Yes | `messagesRead`, `linkedinMessages` | Comes with its messages. |
| `updateConversation` | Update conversation status | Partly | `gmailChange` | Gmail only: archive, or back to the inbox. |
| `listMessages` | List messages in a conversation | Yes | `messagesRead`, `linkedinMessages` |  |
| `sendMessage` | Send a message in a conversation | Partly | `messagesSend`, `linkedinMessage`, `twitterDm`, `discordSend`, `instagramSend`, `gmailReply` | Text everywhere. Files on X, Discord and Gmail, a photo on Instagram. No buttons, cards or quick replies. |
| `unsendMessage` | Unsend a message | Partly | `discordDelete`, `telegramApiCall` | Discord. On Telegram only as a raw method through telegramApiCall. |
| `addMessageReaction` | React to a message | Yes | `messagesReact`, `telegramApiCall` | On Telegram only as a raw method through telegramApiCall. |
| `removeMessageReaction` | Remove a reaction from a message | Yes | `twitterReact`, `discordReact`, `slackReact`, `instagramReact` | The same tool with remove. |
| `markConversationRead` | Mark conversation as read | Partly | `gmailChange` | Gmail only. |
| `sendSenderAction` | Show typing or mark seen | No |  | No tool shows typing or marks a DM as seen. |
| `getInboxMedia` | Get inbox media | Yes | `mediaView` | With what the picture shows, in words. |
| `listSavedReplies` | List saved replies | No |  |  |
| `createSavedReply` | Create a saved reply | No |  |  |
| `updateSavedReply` | Update a saved reply | No |  |  |
| `deleteSavedReply` | Delete a saved reply | No |  |  |
| `getInboxSyncStatus` | Get inbox sync status | Yes | `watchersStatus` |  |
| `startInboxSync` | Start an inbox sync | Yes | `watchersStart` | A watcher stays connected and catches up after a gap. |

### Inbox Reviews

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listReviewAccounts` | List Accounts with reviews | Not a log platform |  |  |
| `listReviews` | List reviews for an Account | Not a log platform |  |  |
| `replyToReview` | Reply to a review | Not a log platform |  |  |

### Invites

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listInvites` | List invites for a brand | Their service only |  |  |
| `createInvite` | Create an invite link | Their service only |  | A link for a customer to connect an account. |
| `revokeInvite` | Revoke an invite | Their service only |  |  |

### API Keys

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listApiKeys` | List API keys | Their service only |  |  |
| `createApiKey` | Create API key | Their service only |  |  |
| `listApiKeyScopes` | List API key scopes | Their service only |  |  |
| `updateApiKey` | Update API key | Their service only |  |  |
| `revokeApiKey` | Revoke API key | Their service only |  |  |
| `rotateApiKey` | Rotate API key | Their service only |  |  |

### Media

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listMedia` | List media files | Their service only |  | Their file store. log's post and send tools take a file on this machine. |
| `getMediaStorage` | Get storage usage | Their service only |  |  |
| `uploadMedia` | Upload media (server-side) | Their service only |  |  |
| `getMediaUploadUrl` | Get a presigned media upload URL | Their service only |  |  |
| `deleteMedia` | Delete a media file | Their service only |  |  |
| `verifyMediaUpload` | Verify a media upload | Their service only |  |  |

### Migration

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `startMigration` | Start a migration | Their service only |  | Moves a customer to them from another provider. |
| `getMigration` | Get a migration | Their service only |  |  |
| `stopMigration` | Stop a migration | Their service only |  |  |

### Facebook

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getFacebookDailyInsights` | Get daily Facebook Page insights | No |  | log has no Page tools. |
| `getFacebookPageSummary` | Get Facebook Page insights summary | No |  | log has no Page tools. |
| `listFacebookLoginPages` | List a Facebook login's Pages | No |  | log has no Page tools. |
| `assignFacebookPage` | Assign a Facebook Page to a brand | Their service only |  |  |

### Google

Not a log platform: Google Business Profile. 22 operations: `updateGoogleLocation`, `listGoogleAttributes`, `updateGoogleAttributes`, `listGoogleAvailableAttributes`, `getGoogleFoodMenus`, `updateGoogleFoodMenus`, `getGoogleInsights`, `listGoogleManagers`, `addGoogleManager`, `removeGoogleManager`, `listGoogleMedia`, `createGoogleMedia`, `getGoogleMedia`, `deleteGoogleMedia`, `listGooglePlaceActionLinks`, `createGooglePlaceActionLink`, `updateGooglePlaceActionLink`, `deleteGooglePlaceActionLink`, `listGooglePlaceActionTypes`, `listGoogleSearchKeywords`, `listGoogleLoginLocations`, `assignGoogleLocation`.

### Instagram

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `acceptInstagramCollab` | Accept an Instagram collaboration invite | No |  |  |
| `declineInstagramCollab` | Decline an Instagram collaboration invite | No |  |  |
| `listInstagramCollaborators` | List collaborators on an Instagram post | No |  |  |
| `getInstagramParticipantProfile` | Get an Instagram messaging participant's profile | Partly | `peopleShow` | What log has stored about the person. It doesn't check who follows whom. |
| `listInstagramStories` | List active Instagram stories | No |  |  |
| `getInstagramAccountSummary` | Get Instagram account insights summary | Partly | `instagramProfileShow` | Name, username, bio and link. No figures. |

### LinkedIn

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getLinkedinInsights` | Get LinkedIn insights | Partly | `linkedinPosts` | Each post's impressions and members reached, with views. No account totals. |
| `listLinkedinLoginProfiles` | List the profile and Pages of a LinkedIn login | No |  | log acts as the member, not a company Page. |
| `assignLinkedinProfile` | Connect a LinkedIn profile or Page from a login | Their service only |  |  |

### Threads

Not a log platform. 2 operations: `getThreadsInsights`, `lookupThreadsProfile`.

### TikTok

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listTiktokSounds` | List popular TikTok sounds | No |  |  |
| `getTiktokAccountSummary` | Get TikTok account summary | Yes | `tiktokStats` |  |
| `syncTiktokVideos` | Re-sync a TikTok account's videos | Partly | `tiktokStats` | Reads them when asked. Nothing refreshes them in the background. |
| `listTiktokSoundGenres` | List TikTok sound genres | No |  |  |

### WhatsApp

Not a log platform. 14 operations: `sendWhatsappTemplate`, `listWhatsappTemplates`, `createWhatsappTemplate`, `deleteWhatsappTemplate`, `deregisterWhatsappPhoneNumber`, `registerWhatsappPhoneNumber`, `requestWhatsappVerificationCode`, `getWhatsappPhoneNumberStatus`, `verifyWhatsappPhoneNumber`, `getWhatsappBusinessProfile`, `updateWhatsappBusinessProfile`, `validateWhatsappTemplate`, `getWhatsappTemplate`, `updateWhatsappTemplate`.

### YouTube

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getYoutubeChannelSummary` | Get YouTube channel summary | No |  |  |
| `syncYoutubeVideos` | Re-sync a YouTube account's videos | No |  |  |
| `updateYoutubeVideo` | Edit a published YouTube video (title, description, visibility, Studio tags, cover) | No |  |  |
| `updateYoutubeComment` | Edit a YouTube comment | No |  |  |
| `moderateYoutubeComment` | Moderate a YouTube comment | No |  |  |

### Posts

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listPosts` | List all posts | Partly | `twitterPosts`, `linkedinPosts`, `tiktokStats` | One platform a call, newest first. No drafts or scheduled posts. |
| `createPost` | Create or schedule a post | Partly | `twitterPost`, `linkedinPost`, `instagramPost`, `tiktokPost`, `youtubePost`, `redditPost`, `facebookFlowProfilePost`, `facebookFlowProfilePhotoPost` | One account a call, posted at once. No drafts, schedule, first comment or X threads. Instagram takes one video, TikTok one video, YouTube posts as private. |
| `importPosts` | Bulk import posts from CSV | No |  |  |
| `getBatchPostMetrics` | Get metrics for several posts | Partly | `twitterPosts`, `linkedinPosts`, `tiktokStats` | The newest posts together, not a chosen list. |
| `getPlatformConstraints` | Get platform constraints | No |  | A post tool refuses what is over a limit, but no tool lists the limits. |
| `validatePost` | Validate post content | Yes | `twitterPost`, `linkedinPost`, `instagramPost`, `tiktokPost`, `youtubePost`, `redditPost` | Each post tool is a dry run. Only its Live twin posts. |
| `getPost` | Get a single post | Partly | `redditReadPost` | Reddit by its link. Elsewhere a post comes with the account's list. |
| `updatePost` | Update a post | No |  |  |
| `deletePost` | Delete or cancel a post | Yes | `twitterDelete`, `linkedinDelete`, `tiktokDelete`, `youtubeDelete`, `facebookFlowDeletePost` | On Facebook only the newest post on the account's own profile. |
| `getPostMetrics` | Get post metrics | Partly | `twitterPosts`, `linkedinPosts`, `tiktokStats` | X, LinkedIn and TikTok. |
| `publishPost` | Publish a draft post now | No |  | log has no drafts to publish. |
| `retryPost` | Retry a failed post | No |  | A refused write is never sent again without the owner (rule 94). |
| `unpublishPost` | Unpublish a post | Yes | `twitterDelete`, `linkedinDelete`, `tiktokDelete`, `youtubeDelete`, `facebookFlowDeletePost` | A log post is on one account, so this is the same as deleting it. |

### Queues

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listQueues` | List Queues | No |  |  |
| `createQueue` | Create a Queue | Partly | `twitterQueueBuild`, `twitterQueuePlan` | X replies, quotes, DMs and voice notes at random times in a window. Not posts, and no weekly times. |
| `getQueue` | Get a Queue | Partly | `twitterQueueShow`, `twitterQueueStatus` | X only. |
| `updateQueue` | Update a Queue | Partly | `twitterQueueEdit`, `twitterQueueAdd` | X only. |
| `deleteQueue` | Delete a Queue | No |  |  |
| `previewQueue` | Preview a Queue's next times | Partly | `twitterQueueShow` | X only: what each item will send. |

### Users

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `getCurrentUser` | Get current user | Their service only |  |  |
| `updateCurrentUser` | Update current user | Their service only |  |  |

### Webhooks

| Operation | What it does | Does log do it | log's tools | Note |
| --- | --- | --- | --- | --- |
| `listWebhooks` | List webhook endpoints | No |  |  |
| `createWebhook` | Create webhook endpoint | Partly | `messagesWatch`, `watchersStart` | New messages reach the caller as they land. log calls no outside address. |
| `listWebhookEventTypes` | List available webhook event types | No |  | The list is a page (docs/eventTypes.md), not a tool. |
| `getWebhook` | Get webhook endpoint | No |  |  |
| `updateWebhook` | Update webhook endpoint | No |  |  |
| `deleteWebhook` | Delete webhook endpoint | No |  |  |
| `listWebhookDeliveries` | List webhook deliveries | No |  |  |
| `getWebhookDelivery` | Get webhook delivery | No |  |  |
| `retryWebhookDelivery` | Retry webhook delivery | No |  |  |
| `testWebhook` | Send test webhook delivery | No |  |  |
