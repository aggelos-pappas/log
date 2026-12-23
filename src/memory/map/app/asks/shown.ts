import { badgedPicture, part } from "../cards/talk.ts";
import { sayWords } from "../words/index.ts";
import { answerParts, leadOf, type Pick } from "./answer.ts";
import { attachAsk } from "./index.ts";
import type { KitCard, KitItem } from "../../../../mcp/apps/kitCards/types.ts";
import type { KitShown } from "../apiTypes.ts";
import type { AskOffer } from "./types.ts";

const stateWords: Readonly<Record<string, string>> = { working: "Working on it", done: "Done", failed: "Didn't work" };

export function platformOf({ head, item }: KitCard): string {
  const { lead } = head;
  return (lead?.kind === "person" || lead?.kind === "app" ? lead.platform : item?.platform) ?? "";
}

function pictureOf({ head, item }: KitCard, platform: string): HTMLElement | null {
  const lead = leadOf(head.lead);
  if (lead) return lead;
  if (item?.person) return badgedPicture(platform, item.person.picture ?? null, item.person.name);
  return platform ? badgedPicture(platform, null, platform) : null;
}

function headOf(card: KitCard, title: string): HTMLElement {
  const { head } = card;
  const progress = head.progress && `${head.progress.label}${head.progress.value === undefined ? "" : ` ${Math.round(head.progress.value)}%`}`;
  const under = [...head.subtitle, progress || (head.state && stateWords[head.state])].filter(Boolean).join(" · ");
  const element = part("div", "shownHead");
  const words = part("div", "shownWords");
  if (title) words.append(sayWords(part("div", "shownTitle"), title, platformOf(card)));
  if (under) words.append(part("div", "personHow", under));
  const picture = pictureOf(card, platformOf(card));
  if (picture) element.append(picture);
  element.append(words);
  if (head.progress?.value !== undefined) {
    const bar = part("div", "shownProgress");
    bar.style.setProperty("--done", `${Math.max(0, Math.min(100, head.progress.value))}%`);
    words.append(bar);
  }
  return element;
}

const titleOf = ({ head, item }: KitCard): string => head.title || item?.title || item?.subject || item?.person?.name || "";
const hasOwnField = (card: KitCard): boolean => card.parts.some((one) => one.kind === "answer");
export const itemWords = (item: KitItem | undefined): (string | undefined)[] => [item?.words, ...(item?.turns ?? []).map((turn) => turn.text)];

export function kitOffer({ kit, id, text, chat }: KitShown): AskOffer {
  return {
    about: { card: id, title: titleOf(kit) || "A card", platform: platformOf(kit), person: null, chatId: chat, text },
    buttons: [],
    placeholder: hasOwnField(kit) ? "" : "Ask, or say what to change",
    replyIn: null,
  };
}

export function renderKit(shown: KitShown): HTMLElement {
  const { kit } = shown;
  const title = titleOf(kit);
  const element = part("article", "shownCard");
  element.dataset.platform = platformOf(kit);
  if (title || kit.head.lead || kit.head.subtitle.length) element.append(headOf(kit, title));
  return attachAsk(element, kitOffer(shown), (pick: Pick) => answerParts(kit, pick, platformOf(kit), title));
}
