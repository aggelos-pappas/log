import { agentFor, agentLabel, askText, asksOn, noteSeeing, saveAsk } from "../../../cardAsks/index";
import { repliesFor } from "../../../cardReplies/index";
import type { CardAsk, CardAskInput } from "../../../cardAsks/index";

export function askFromCard(body: unknown): { ask: CardAsk; told: string } | null {
  const ask = saveAsk((body ?? {}) as CardAskInput);
  return ask ? { ask, told: askText(ask) } : null;
}

export const answerAsksRead = (cards: readonly string[], chats: readonly string[]): { asks: CardAsk[]; replies: Record<string, string[]> } => ({ asks: asksOn(cards.slice(0, 40)), replies: repliesFor(chats) });

export const seeingFromMap = (body: unknown): void => noteSeeing(body);

export function agentName(): string | null {
  const agent = agentFor(null);
  return agent ? agentLabel(agent) : null;
}
