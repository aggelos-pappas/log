# X use cases

Everything log-cli does on X, one page per job. Each page can be run from a fresh context: say "go on `docs/useCases/twitter/<page>.md`" and say what this round is for (the role, the post, the topic). The page tells the agent what to read, which tools to call in which order, and what counts as done.

| Page | The job | Sends? |
| --- | --- | --- |
| [recruiting.md](recruiting.md) | find people posting that they want work, reply with the job link | replies, through the queue |
| [topicReplies.md](topicReplies.md) | reply to everyone posting about one topic, each reply about their own post | replies, through the queue |
| [engagementReplies.md](engagementReplies.md) | answer the people who commented on your own posts | replies, through the queue |
| [notifications.md](notifications.md) | see who liked, reposted, replied to, quoted or followed, new and historical | nothing |
| [engagerDms.md](engagerDms.md) | DM the people who liked or reposted your post | dms, through the queue |
| [dmInbox.md](dmInbox.md) | read the DM inbox and list who is waiting on you | nothing |
| [affiliateMarketing.md](affiliateMarketing.md) | follow up the conversations about a tool you use, with your affiliate credit where it helps, and book the partner call | dms, one by one or through the queue |
| [followers.md](followers.md) | check who really follows you before saying so | nothing |
| [whoNeedsYou.md](whoNeedsYou.md) | find who needs something from you, or who matters, and how close each is to money | nothing |
| [followUps.md](followUps.md) | follow up the people you picked, each in your own voice | dms, one message per line, after you say yes |
| [getTheAction.md](getTheAction.md) | get everyone talking to you to do one thing (retweet, like, try it): each conversation explained to you in a line, then a reply that answers them and asks | dms, through the account's one queue |
| [networkMaxing.md](networkMaxing.md) | grow the network, the niche map: get to know everyone who messaged and new people from the niche map, each conversation about them | replies, follows, likes and openers, sent once the voice gate passes |
| [collabMaxxing.md](collabMaxxing.md) | turn open conversations and missed openings into collabs: scope it, position the open-source collab, then the small ask | dms, one by one or through the queue, once the voice gate passes |
| [nicheMapRegion.md](nicheMapRegion.md) | add a new world to the niche map (the YC 2026 batches, say), run it through the pipeline, then open on the warmest of it | follows, likes and openers, a few a day, once the voice gate passes |
| [managerMaxxing.md](managerMaxxing.md) | the managers of the biggest Kick streamers, category by category: find them on X, reply guy them with memes, then DM the ones who engaged their tweet, a line and a voice note | replies, then dms and voice notes, through the account's one queue |
| [replyGuyFunnel.md](replyGuyFunnel.md) | reply to each new person's post with a meme, open a DM on that post, build on what they say, then the ask | replies, then dms, through the queue |

DMs are their own pages. Recruiting is public replies only.

## The parts every X page uses

| Part | What | Where |
| --- | --- | --- |
| The account | a TWITTER `socialAccounts` row in the local account store. Its cookies live there and nowhere else. A new account is added with `log twitter cookies save --account <handle>` in a terminal (`skills/xPosting/SKILL.md`) | the account store |
| Copy style | the account's `copyStyle` (empty: house). Every send and queue check holds the copy to it | `src/twitter/copy/style` |
| Session check | first call of every run, sends nothing | `twitterSessionCheck` / `log twitter session check --account <account>` |
| Finding people and posts | an outside search, never X itself (rule 53). Say the price before a big sweep | [treg](https://treg.to/?ref=matthewdonse-aebsh)'s X search, profile, posts and comments reads |
| House style (`house`) | lowercase (a capital may open a line), no commas, no full stops, no dashes. Urls are fine. `twitterQueueSend` refuses anything else | `src/twitter/copy/style` |
| One send | dry run, then the `…Live` tool with `approvedBy` | `twitterReply`, `twitterQuote`, `twitterLike`, `twitterDm` (+ `…Live`) |
| The queue | any send to 2 or more people. Never a hand loop | `twitterQueueSend` (dry run), `twitterQueueSendLive`, `twitterQueueShow`, `twitterQueueChange`, `twitterQueueDrop` |
| Pacing | 2 minutes between sends by default (`minGap` 120), the window about 2 minutes per person; only longer when the owner asks. 240 writes a day per account. Any refusal from X (a 429, 226, 344, a soft block, the governor) stops the run, and nothing goes out until the owner starts it again (rule 94) | the account's governor, `~/.logCli/twitter/<account>`; `--force` goes past it only when the owner says so (rule 86) |

## The queue, step by step

The same calls on every sending page.

1. **Targets file**: a JSON list of `{handle, tweet_url, post_text}` for replies, or `{handle, user_id}` for dms. A target may carry its own `text`, a line written for that one person's post, and the queue keeps it.
2. **Lines file** (`variations`): a JSON list of copy lines for the targets without their own text. Build needs one unique line per such target, and isn't needed when every target has its own.
3. `twitterQueueSend` { account, targets, by: "<owner>" }: the dry run. It checks house style, targets and that no two read alike, and shows who gets what and when. It saves nothing and contacts nobody. Show that table to the owner. Add `newPeopleOnly: true` to drop anyone already in a conversation.
4. `twitterQueueSendLive` { the same, confirmLive: true } only when the owner asked for the live send. A few minutes apart by default (`window` spreads them further). Follow it with `jobStatus`, and start a Monitor on `~/.logCli/mcp/<UTC day>.log` first (rule 26). `jobCancel` stops it at its next wait.

One account has one queue and one run for everything it sends, dms, replies, quotes and voice notes together (rule 105), and there is no queue to name. A send while a run is going joins it. New words for someone still waiting or held replace the old ones, so nobody gets both, and the same words never go to the same person twice. `twitterQueueShow` { account } says what is next, waiting, held and sent. `twitterQueueChange` { account, n, text, by } changes one that is waiting and `twitterQueueDrop` { account, n, by } takes it out. What a stopped run left waiting goes out only with `targets: "waiting"`. Right before each send the run reads the person again and holds the item when anything happened since the draft (rule 109). Any refusal from X stops the run with the item pending; only a dropped connection with no answer is tried again. A deleted post or replies off (385/433) is skipped. What the run must do: [docs/specs/xQueue.md](../../specs/xQueue.md) and [docs/specs/fullContext.md](../../specs/fullContext.md).

The queue hook puts every held item, send, refusal and stop in front of the agent (`>>> QUEUE`). A held item: read them again (`twitterDms` { with }), redraft, gate it with `voice` and send it again with `twitterQueueSendLive`, which replaces the held one. A refusal or stop: tell the owner X's answer and the time; nothing goes out on that account until the owner says so (rule 94).

## Rules that hold on every page

- **The owner approves the list before anything goes out.** Show a table (who, which post, the exact copy) and wait for a yes.
- **One reply per person, ever.** Before approving, read the account's recent replies and skip anyone it already answered. Dedupe handles inside the queue. If someone replies back, answering them is fine.
- **Personal beats generic.** A line about the person's own post goes through; the same generic line with a link sent to strangers tends to come back as "no tweet created". Write each line for its post.
- **No claims you can't back up,** and no pay figures in public replies.
- **Log every send:** the reply url (`https://x.com/<account>/status/<id>`) or X's event, kept with the queue.

## Related

- Up: [All use cases](../README.md)
- [What log does on X](../../platformGuides/x.md) · [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
