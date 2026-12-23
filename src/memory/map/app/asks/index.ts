import { part } from "../cards/talk.ts";
import { askField, pressed, renderAnswer, repliesOf, type Pick } from "./answer.ts";
import { hearAsks, sendAsk } from "./store.ts";
import type { AskOffer, CardAsk } from "./types.ts";

export { noticeOffer, offerOf, seenLine } from "./offers.ts";
export { showing } from "./seeing.ts";
export { gatherAsks } from "./store.ts";
export { asksCss } from "./style.ts";
export { itemWords, kitOffer, platformOf, renderKit } from "./shown.ts";
export type { AskOffer } from "./types.ts";

function stateWords(ask: CardAsk): string {
  if (ask.state === "answered") return ask.agent && !ask.inChat ? `Answered by ${ask.agent}` : "Answered";
  if (ask.state === "taken") return ask.inChat ? "Asked in this chat" : `${ask.agent ?? "Your agent"} is on it`;
  return ask.agent ? `Sent to ${ask.agent}` : "No agent is open. The next one you open gets this";
}

const replyWords = (title: string, option: string): string => `Draft this as my reply to ${title.trim().slice(0, 160)}, and send it only when I press Send: ${option}`;

function pickedIn(ask: CardAsk | undefined): string | null {
  const start = ask ? replyWords(ask.title, "") : "";
  return ask?.words.startsWith(start) ? ask.words.slice(start.length) : null;
}

function lastAsk(ask: CardAsk, pick: Pick): HTMLElement[] {
  const answer = ask.answers[ask.answers.length - 1];
  return [part("div", "askSaid", ask.label ?? ask.words), part("div", "askState", pickedIn(ask) && ask.state !== "answered" ? "Not sent yet. The draft comes back here for you to send" : stateWords(ask)), ...(answer ? [renderAnswer(answer.cards, pick, ask.platform)] : [])];
}

export function attachAsk(card: HTMLElement, offer: AskOffer, draw?: (pick: Pick) => HTMLElement): HTMLElement {
  const area = part("section", "cardAsk");
  const thread = part("div", "askThread");
  thread.hidden = true;
  const field = part("div", "askWrite");
  const bar = part("div", "askBar");
  const choices = part("div", "askRows askReplies");
  choices.hidden = true;
  let sending = false;
  const send = async (words: string, label: string | null) => {
    if (sending) return;
    sending = true;
    try {
      await sendAsk(offer, words, label);
      if (label === null) for (const input of field.querySelectorAll("input")) input.value = "";
    } catch (error) {
      thread.hidden = false;
      thread.append(part("div", "askState", `That didn't go through: ${error instanceof Error ? error.message : String(error)}`));
    } finally {
      sending = false;
    }
  };
  if (offer.placeholder) field.append(askField(offer.placeholder, (words) => void send(words, null)));
  bar.append(...offer.buttons.map(({ label, words }) => pressed(label, "askButton", () => void send(words, label))));
  for (const row of [field, bar]) row.hidden = !row.childElementCount;
  area.append(...(draw ? [draw((words, label) => void send(words, label))] : []), thread, field, bar, choices);
  card.append(area);
  let drawn = "";
  let offered = "";
  hearAsks(offer, area, (asks, replies) => {
    const last = asks[asks.length - 1];
    const picked = pickedIn(last);
    const written = JSON.stringify([replies, picked]);
    if (written !== offered) {
      offered = written;
      choices.hidden = !replies.length;
      if (replies.length) card.dataset.replies = "";
      else delete card.dataset.replies;
      choices.replaceChildren(...repliesOf(replies, picked, (option) => void send(replyWords(offer.about.title, option), option)));
    }
    const state = JSON.stringify(last ?? null);
    if (!last || state === drawn) return;
    drawn = state;
    thread.hidden = false;
    thread.replaceChildren(...lastAsk(last, (words, label) => void send(words, label)));
  });
  return card;
}
