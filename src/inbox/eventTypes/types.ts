export const EVENT_DOERS = ["them", "owner", "log"] as const;
export type EventDoer = (typeof EVENT_DOERS)[number];

export interface EventTypeDoc {
  label: string;
  about: string;
  by: EventDoer;
}

export const DOER_TEXT: Readonly<Record<EventDoer, string>> = { them: "Someone else", owner: "Your account: you by hand, or log when log sent it", log: "log" };

export const UNRECOGNISED_LABEL = "Not recognised yet";

export const EVENT_TYPES: Readonly<Record<string, EventTypeDoc>> = {
  message: { label: "Message received", about: "A message someone sent to one of your accounts.", by: "them" },
  ownMessage: { label: "Message sent", about: "A message your account sent, live or found when catching up on a chat.", by: "owner" },
  watching: { label: "Watching started", about: "The live watcher started listening to this account.", by: "log" },
  socket: { label: "Live connection changed", about: "The live connection to X or Instagram changed state, for example it dropped or opened again.", by: "log" },
  badge: { label: "Unread counts changed", about: "X's own unread counts for notifications and messages changed.", by: "log" },
  notification: { label: "Notification", about: "A new X notification arrived, such as a like, reply or follow.", by: "them" },
  pollRefused: { label: "Unread check refused", about: "X refused the regular check of its unread counts.", by: "log" },
  pollRestarted: { label: "Live check restarted", about: "One of X's regular checks (unread counts, your replies, your likes and follows) had stopped or stalled, so log started it again.", by: "log" },
  notificationsRefused: { label: "Notifications refused", about: "X refused to give the list of new notifications.", by: "log" },
  unopened: { label: "Encrypted DM not open yet", about: "An encrypted X DM couldn't be read yet: it is waiting, was opened later, or was given up on.", by: "log" },
  ownActivity: { label: "Your account's activity", about: "Something your own X account did, such as a post, reply or like.", by: "owner" },
  ownActivityRefused: { label: "Activity check refused", about: "X refused the check of your own account's recent activity.", by: "log" },
  open: { label: "Connection opened", about: "The live connection to Discord opened.", by: "log" },
  closed: { label: "Connection closed", about: "The live connection to Discord closed or dropped.", by: "log" },
  hello: { label: "Connection confirmed", about: "Slack confirmed the live connection is up.", by: "log" },
  reconnect_url: { label: "Reconnect address", about: "Slack handed over a fresh address to reconnect with later.", by: "log" },
  relayJoined: { label: "Session attached", about: "A session attached to the account's live feed; sent to that session only, never stored.", by: "log" },
  voiceRoom: { label: "Voice room", about: "The account joined, left or changed state in a Discord voice room.", by: "log" },
  voiceHeard: { label: "Heard in voice room", about: "Someone spoke in the voice room: how long, and the saved recording.", by: "them" },
  voiceSaid: { label: "Said in voice room", about: "The words someone said in the voice room, written out as text.", by: "them" },
  voiceCall: { label: "Voice call", about: "A Discord call rang, ran or ended in a chat.", by: "them" },
  attachmentsSeen: { label: "Attachment observed", about: "The files or pictures attached to a message.", by: "log" },
  messageEdited: { label: "Message edited", about: "A message's text changed since log last saved it.", by: "log" },
  conversationSeen: { label: "Conversation observed", about: "A chat was read, with its folder and who is in it.", by: "log" },
  identityLearned: { label: "Identity observed", about: "Which username and display name go with an account number.", by: "log" },
  accountIdentified: { label: "Account identified", about: "The account number of one of your own accounts.", by: "log" },
  profileSeen: { label: "Profile observed", about: "Someone's profile details, such as their bio or follower count.", by: "log" },
  notificationSeen: { label: "Notification filed", about: "Something someone did on X that log read from the notifications list later, not as it happened.", by: "them" },
  personNamed: { label: "Person named", about: "A person was created or given a name.", by: "log" },
  identityLinked: { label: "Account linked to a person", about: "An account was marked as belonging to a person.", by: "log" },
  identityUnlinked: { label: "Account unlinked from a person", about: "An account was taken off a person.", by: "log" },
  identityNotLinked: { label: "Accounts marked as different people", about: "Two accounts were marked as definitely not the same person.", by: "log" },
  personFactRecorded: { label: "Fact recorded", about: "A fact about a person was saved.", by: "log" },
  personDescribed: { label: "Person described", about: "A written description of a person was saved.", by: "log" },
  personHated: { label: "Added to the avoid list", about: "A person was added to the avoid list, with a reason.", by: "log" },
  personUnhated: { label: "Taken off the avoid list", about: "A person was taken off the avoid list.", by: "log" },
};
