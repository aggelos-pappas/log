import { api, hosted } from "../api.ts";
import { seeingNow } from "./seeing.ts";
import type { AskOffer, CardAsk } from "./types.ts";

type Hear = (asks: readonly CardAsk[], replies: readonly string[]) => void;

interface Hearing {
  element: HTMLElement;
  replyIn: string | null;
  hear: Hear;
  seen: boolean;
}

const freshMs = 24 * 60 * 60 * 1000;
const busyPollMs = 1500;
const calmPollMs = 7000;
const writingMs = 90_000;
const gatherWaitMs = 900;
const mostRead = 40;
const known = new Map<string, CardAsk[]>();
const replies = new Map<string, string[]>();
const takenAt = new Map<string, number>();
let reads = 0;
const hearing = new Map<string, Set<Hearing>>();
let polling = 0;

const repliesNow = (chat: string | null): readonly string[] => (chat && replies.get(chat)) || [];

export const asksNow = (card: string): readonly CardAsk[] => (known.get(card) ?? []).filter((ask) => Date.now() - Date.parse(ask.at) < freshMs);

function take(key: string, turn: number, set: () => void): void {
  if (turn < (takenAt.get(key) ?? 0)) return;
  takenAt.set(key, turn);
  set();
}

async function readAsks(cards: readonly string[], chats: readonly string[]): Promise<void> {
  for (let at = 0; at < Math.max(cards.length, chats.length); at += mostRead) {
    const some = cards.slice(at, at + mostRead);
    const spoken = chats.slice(at, at + mostRead);
    const turn = ++reads;
    const { asks, replies: written } = await api<{ asks: CardAsk[]; replies: Record<string, string[]> }>(`/api/asks?${new URLSearchParams([...some.map((card) => ["card", card]), ...spoken.map((chat) => ["chat", chat])])}`);
    for (const chat of spoken) take(`chat:${chat}`, turn, () => replies.set(chat, written[chat] ?? []));
    for (const card of some) take(`card:${card}`, turn, () => known.set(card, asks.filter((ask) => ask.card === card)));
  }
}

const chatsIn = (offers: readonly { replyIn: string | null }[]): string[] => [...new Set(offers.flatMap(({ replyIn }) => replyIn ?? []))];

export async function gatherAsks(offers: readonly AskOffer[]): Promise<void> {
  await Promise.race([readAsks(offers.map(({ about }) => about.card), chatsIn(offers)).catch(() => undefined), new Promise((resolve) => setTimeout(resolve, gatherWaitMs))]);
}

function tell(card: string): void {
  for (const one of hearing.get(card) ?? []) one.hear(asksNow(card), repliesNow(one.replyIn));
}

function connected(): string[] {
  for (const [card, ones] of hearing) {
    for (const one of ones) {
      if (one.element.isConnected) one.seen = true;
      else if (one.seen) ones.delete(one);
    }
    if (!ones.size) hearing.delete(card);
  }
  return [...hearing].filter(([, ones]) => [...ones].some((one) => one.element.isConnected)).map(([card]) => card);
}

function pollSoon(): void {
  window.clearTimeout(polling);
  polling = 0;
  if (!hearing.size) return;
  const writing = performance.now() < writingMs && [...hearing.values()].some((ones) => [...ones].some(({ replyIn }) => replyIn && !repliesNow(replyIn).length));
  const busy = writing || [...hearing.keys()].some((card) => asksNow(card).some((ask) => ask.state !== "answered"));
  polling = window.setTimeout(() => void poll(), busy ? busyPollMs : calmPollMs);
}

async function poll(): Promise<void> {
  const cards = connected();
  if (cards.length && document.visibilityState === "visible") {
    const stateOf = (card: string) => JSON.stringify([asksNow(card), [...(hearing.get(card) ?? [])].map(({ replyIn }) => repliesNow(replyIn))]);
    const before = new Map(cards.map((card) => [card, stateOf(card)]));
    await readAsks(cards, chatsIn(cards.flatMap((card) => [...(hearing.get(card) ?? [])]))).catch(() => undefined);
    for (const card of cards) if (stateOf(card) !== before.get(card)) tell(card);
  }
  pollSoon();
}

export function hearAsks({ about: { card }, replyIn }: AskOffer, element: HTMLElement, hear: Hear): void {
  const ones = hearing.get(card) ?? new Set<Hearing>();
  ones.add({ element, replyIn, hear, seen: false });
  hearing.set(card, ones);
  hear(asksNow(card), repliesNow(replyIn));
  if (!polling) pollSoon();
}

export async function sendAsk(offer: AskOffer, words: string, label: string | null): Promise<void> {
  const { ask } = await api<{ ask: CardAsk }>("/api/asks", { method: "POST", body: { about: offer.about, words, label, seeing: seeingNow(), inChat: hosted() } });
  take(`card:${ask.card}`, ++reads, () => known.set(ask.card, [...(known.get(ask.card) ?? []).filter((one) => one.id !== ask.id), ask]));
  tell(ask.card);
  pollSoon();
}
