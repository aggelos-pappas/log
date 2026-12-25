import type { Platform } from '../../cli/runner/helpers/platforms'
import type { NotificationAction, NotificationKindDoc, NotificationState } from './types'

const kind = (state: NotificationState, action: NotificationAction | null, label: string, upstream: string, about: string): NotificationKindDoc => ({ action, label, upstream, state, about })

const chatKinds = (upstream: string, places: string): NotificationKindDoc[] => [
  kind('stored', 'message', 'Message', upstream, `Someone wrote to you in ${places}.`),
  kind('stored', 'reply', 'Reply', upstream, 'A message that answers one of yours.'),
  kind('stored', 'mention', 'Mention', upstream, 'A message with your name in it.'),
]

export const NOTIFICATION_KINDS: Readonly<Record<Platform, readonly NotificationKindDoc[]>> = {
  twitter: [
    kind('stored', 'like', 'Like', 'heart_icon', 'Someone liked your post or reply. Likes X sends together stay together.'),
    kind('stored', 'reply', 'Reply', 'tweet entry', 'Someone replied to your post.'),
    kind('stored', 'quote', 'Quote', 'tweet entry', 'Someone quoted your post.'),
    kind('stored', 'repost', 'Repost', 'retweet_icon', 'Someone reposted your post.'),
    kind('stored', 'follow', 'Follow', 'person_icon', 'Someone followed you.'),
    kind('stored', 'mention', 'Mention', 'tweet entry', 'Someone named you in a post.'),
    kind('stored', 'message', 'Message', 'DM and XChat events', 'Someone wrote to you in a DM or a group.'),
    kind('stored', 'newPost', 'New post', 'other, by its words', 'Someone you asked X to tell you about posted.'),
    kind('stored', 'addedToList', 'Added to a list', 'other, by its words', 'Someone put you on a list.'),
    kind('stored', 'other', 'Not named yet', 'other', 'X sent it, and its words match no known type.'),
  ],
  discord: [
    ...chatKinds('MESSAGE_CREATE', 'a DM or a group'),
    kind('stored', 'call', 'Call', 'CALL_CREATE', 'A call started ringing. The event does not say who rang.'),
    kind('dropped', 'reaction', 'Reaction', 'MESSAGE_REACTION_ADD', 'Someone reacted to a message. log does not handle this event.'),
    kind('dropped', null, 'Unread mentions', 'READY read_state mention_count', 'How many mentions wait in each channel when log connects.'),
    kind('dropped', null, 'New thread', 'THREAD_CREATE', 'A thread opened in a server you are in.'),
  ],
  slack: [
    ...chatKinds('message', 'a DM, or a channel where you are named'),
    kind('stored', 'reaction', 'Reaction', 'reaction_added', 'Someone reacted. The emoji and the message are lost on the way in.'),
    kind('dropped', null, 'Activity item', 'activity', "Slack's own notification, with its type and message."),
    kind('recordedOnly', null, 'Thread activity', 'activity_v2 thread_v2', 'New replies in a thread you follow.'),
    kind('recordedOnly', null, '@channel and @everyone', 'activity_v2 at_channel, at_everyone', 'A message to the whole channel.'),
    kind('recordedOnly', null, 'Your group named', 'activity_v2 at_user_group', 'A user group you are in was named.'),
    kind('recordedOnly', null, 'Keyword', 'activity_v2 keyword', 'A word you follow was said.'),
    kind('recordedOnly', null, 'Invite', 'activity_v2 internal_channel_invite, external_channel_invite, external_dm_invite, shared_workspace_invite, team_joiner_invite', 'You were invited to a channel, a DM or a workspace.'),
    kind('recordedOnly', null, 'Added to a channel', 'activity_v2 quietly_added_to_channel', 'You were added without an invite.'),
    kind('recordedOnly', null, 'Named where you are not', 'activity_v2 unjoined_channel_mention', 'You were named in a channel you have not joined.'),
    kind('recordedOnly', null, 'List item', 'activity_v2 list_record_assigned, list_record_edited, list_user_mentioned, list_todo_notification, list_approval_request, list_approval_reviewed', 'A list item was given to you, changed or needs your approval.'),
    kind('recordedOnly', null, 'App messages', 'activity_v2 bot_dm_bundle', 'Messages from apps, bundled.'),
    kind('recordedOnly', null, 'Reminder', 'activity_v2 saved_reminder', 'A saved message is due.'),
    kind('recordedOnly', null, 'Code review', 'activity_v2 code_review_requested', 'Someone asked you for a code review.'),
    kind('recordedOnly', null, 'Missed huddle', 'alerts huddles_missed_huddle', 'You missed a huddle.'),
    kind('recordedOnly', null, 'Upcoming event', 'alerts calendar_upcoming_event', 'A calendar event is about to start.'),
  ],
  instagram: [
    kind('stored', 'message', 'Message', 'message (MQTT)', 'Someone wrote to you in a DM or a group. Shared reels, calls and photos arrive here too.'),
    kind('dropped', null, 'Comment', 'inapp_notification_subscribe_comment', 'log asks for these when it connects. What arrives has not been recorded.'),
    kind('dropped', null, 'Comment reply or mention', 'inapp_notification_subscribe_comment_mention_and_reply', 'log asks for these when it connects. What arrives has not been recorded.'),
    kind('noEvidence', null, 'Likes and follows', 'news/inbox/', 'The library can ask for this list. No answer has been recorded.'),
  ],
  telegram: [
    ...chatKinds('updateNewMessage, updateNewChannelMessage', 'a DM or a group'),
    kind('dropped', 'reaction', 'Reaction', 'updateMessageReactions', 'Someone reacted to a message.'),
    kind('dropped', null, 'Phone call', 'updatePhoneCall', 'Someone called you.'),
    kind('dropped', null, 'New sign-in', 'updateNewAuthorization', 'A new device signed in to your account.'),
    kind('dropped', null, 'Request to join', 'updatePendingJoinRequests', 'Someone asked to join a group you run.'),
    kind('dropped', null, 'Service notice', 'updateServiceNotification', 'A notice from Telegram itself.'),
  ],
  gmail: [
    kind('stored', 'message', 'Email', 'inbox read, every 5 minutes', 'A new email. Newsletters and automatic mail are kept quiet.'),
  ],
  facebook: [
    kind('recordedOnly', null, 'Named in a group post', 'group_post_mention', 'Someone named you in a group post.'),
    kind('recordedOnly', null, 'Group post approved', 'group_post_approved', 'Your group post went live.'),
    kind('recordedOnly', null, 'Allowed to take part', 'group_request_to_participate_approved', 'A group accepted your request to take part.'),
    kind('recordedOnly', null, 'Join approved', 'group_r2j_approved', 'A group let you in.'),
    kind('recordedOnly', null, 'Friend request', 'INCOMING_REQUEST', 'Someone asked to be your friend.'),
    kind('recordedOnly', null, 'Marketplace', 'CometMarketplaceNotificationsListContainerQuery', 'The list was empty when it was recorded, so its types are not known.'),
  ],
  reddit: [
    kind('recordedOnly', null, 'Inbox', 'svcShredditNotificationsInboxContentRoute', 'The page was recorded, but cut off before its rows, so its types are not known.'),
  ],
  linkedin: [
    kind('recordedOnly', null, 'Reaction to your post', 'REACTED_TO_YOUR_UPDATE', 'Someone reacted to something you posted.'),
    kind('recordedOnly', null, 'Your network reacted', 'REACTIONS_BY_YOUR_NETWORK', 'People you know reacted to a post.'),
    kind('recordedOnly', null, 'New jobs', 'NEW_JOBS_IN_SAVED_SEARCH', 'New jobs in a search you saved.'),
    kind('recordedOnly', null, 'Profile views', 'WVMP_V2', 'From its name, who viewed your profile. The recording does not say so in words.'),
    kind('recordedOnly', null, 'Social seeking', 'SOCIAL_SEEKING', "LinkedIn's own name for it. What it means has not been recorded."),
  ],
  tiktok: [kind('noEvidence', null, 'Notifications', '', 'log has never recorded a TikTok notification.')],
  youtube: [kind('noEvidence', null, 'Notifications', '', 'log has never recorded a YouTube notification.')],
  fiverr: [
    kind('recordedOnly', null, 'Unread notices', 'notificationItemsUnreadCount', 'Only a number was recorded. It does not say what they are.'),
    kind('recordedOnly', null, 'Unread messages', 'inboxCountersUnread', 'Only a number was recorded.'),
  ],
}
