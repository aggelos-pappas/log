import type { Tab } from "./render.ts";
import { CONDENSED_MOST_HEIGHT } from "../../../src/mcp/apps/widgetKit/condensed/types.ts";

const LOOSE = 2;
const HELD_MS = 250;

export interface SmallCard {
  state: string | null;
  waiting: boolean;
  shut: boolean;
  title: string;
  text: string;
  height: number;
  cardHeight: number;
  outside: string[];
  inner: number;
  frame: number | null;
}

const LOOK = `(() => {
  const holder = document.querySelector('.condensed');
  const card = holder && holder.querySelector('.condensedCard');
  const seen = (el) => { const box = el.getBoundingClientRect(); const style = getComputedStyle(el); return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0; };
  const outside = [...document.body.querySelectorAll('*')].filter((el) => holder && !holder.contains(el) && !/^(STYLE|SCRIPT|TEMPLATE)$/.test(el.tagName) && seen(el)).slice(0, 4).map((el) => el.className || el.tagName);
  return {
    state: document.documentElement.dataset.card || null,
    waiting: Boolean(card && card.dataset.waiting !== undefined),
    shut: Boolean(card && card.dataset.shut !== undefined),
    title: (card && card.querySelector('.condensedTitle')?.textContent) || '',
    text: (card && card.innerText || '').trim(),
    height: holder ? holder.getBoundingClientRect().height : 0,
    cardHeight: card ? card.getBoundingClientRect().height : 0,
    outside,
    inner: innerHeight,
  };
})()`;

const heightOf = (tab: Tab): Promise<number | null> => tab.evaluate<number | null>("window.__mcpHost.height");
const fits = (height: number | null, wanted: number): boolean => height !== null && Math.abs(height - wanted) <= LOOSE;

export async function smallCard(tab: Tab): Promise<SmallCard> {
  await tab.waitWithin("document.querySelector('.condensedCard:not([data-waiting])')").catch(() => {});
  let look: SmallCard = { ...(await tab.within<Omit<SmallCard, "frame">>(LOOK)), frame: await heightOf(tab) };
  for (let tries = 0; tries < 12 && !(fits(look.frame, look.height) && fits(look.inner, look.height)); tries += 1) {
    await Bun.sleep(HELD_MS);
    look = { ...(await tab.within<Omit<SmallCard, "frame">>(LOOK)), frame: await heightOf(tab) };
  }
  return look;
}

export function smallTrouble(small: SmallCard, refusal: boolean): string[] {
  const { state, waiting, shut, text, height, outside, frame } = small;
  const said: string[] = [];
  if (state !== "small") said.push(`does not start as the small card (${state ?? "no small card in the page"})`);
  if (waiting) said.push(`its small card never stopped waiting (${JSON.stringify(text)})`);
  if (frame === null) said.push("never told the host its height");
  else if (frame > CONDENSED_MOST_HEIGHT) said.push(`starts ${Math.round(frame)} px tall, over the ${CONDENSED_MOST_HEIGHT} px a small card may take`);
  if (frame !== null && !fits(frame, height)) said.push(`its frame is ${Math.round(frame)} px but the small card needs ${Math.round(height)} px`);
  if (outside.length) said.push(`draws more than the small card before it is pressed (${outside.join(", ")})`);
  if (shut !== refusal) said.push(refusal ? "a refusal can be pressed open" : "its small card can't be pressed");
  if (text.length < 8) said.push(`its small card says almost nothing (${JSON.stringify(text)})`);
  return said;
}

export async function pressOpen(tab: Tab): Promise<string[]> {
  await tab.within("document.querySelector('.condensedCard').click()");
  const opened = await tab.within<string | null>("document.documentElement.dataset.card || null");
  return opened === "open" ? [] : [`pressing the small card left it ${opened ?? "without a state"}`];
}

export async function foldBack(tab: Tab, before: SmallCard): Promise<string[]> {
  const closer = await tab.within<boolean>("(() => { const close = document.querySelector('.condensedClose'); if (!close || close.getBoundingClientRect().width === 0) return false; close.click(); return true; })()");
  if (!closer) return ["shows no way back to the small card"];
  const after = await smallCard(tab);
  return smallTrouble(after, false).map((said) => `after closing: ${said}`).concat(after.title === before.title ? [] : [`after closing: its title went from ${before.title} to ${after.title}`]);
}

export async function biggerThenBack(tab: Tab, before: SmallCard, opensInline: boolean): Promise<string[]> {
  const mode = (): Promise<string> => tab.evaluate<string>("window.__mcpHost.mode");
  await tab.evaluate("window.__offerBigger()");
  await Bun.sleep(HELD_MS);
  const said = await pressOpen(tab);
  for (let tries = 0; tries < 8 && !opensInline && (await mode()) !== "fullscreen"; tries += 1) await Bun.sleep(HELD_MS);
  if (!opensInline && (await mode()) !== "fullscreen") return [...said, "does not ask for the bigger view when it opens taller than the chat shows"];
  if (opensInline) await tab.evaluate("window.__showAs('fullscreen')");
  await Bun.sleep(HELD_MS);
  await tab.evaluate("window.__showAs('inline')");
  const after = await smallCard(tab);
  return said.concat(smallTrouble(after, false).map((trouble) => `after the chat app closed its bigger view: ${trouble}`)).concat(after.title === before.title ? [] : [`after the bigger view closed: its title went from ${before.title} to ${after.title}`]);
}
