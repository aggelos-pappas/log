export const REPLY_QUOTE_CHARS = 60

export const MENTION = /<@!?([A-Za-z0-9]{5,24})>/g

export const OWNER_MENTION = '@you'

export const UNKNOWN_MENTION = '@someone log has no name for'

export const UNKNOWN_REPLY = "a message log doesn't hold"

export interface NearMessage {
  id: string
  from: string
  fromMe?: boolean
  text: string
}
