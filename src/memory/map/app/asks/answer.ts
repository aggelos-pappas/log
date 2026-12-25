import { badgedPicture, part } from "../cards/talk.ts";
import { pictureInto } from "../cards/pictureSlot.ts";
import { appTile } from "../screens/notificationCard.ts";
import { sayWords } from "../words/index.ts";
import type { KitCard, KitItem, KitLead, KitPart, KitRow } from "../../../../mcp/apps/kitCards/types.ts";

export type Pick = (words: string, label: string) => void;

const numberedFrom = 3;
const lineLetters = 46;
const mostDraftLines = 12;
const chartWide = 400;
const chartTall = 96;
const arrow = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5 12 5.5l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function pressed(label: string, className: string, press: () => void): HTMLButtonElement {
  const button = part("button", className, label) as HTMLButtonElement;
  button.type = "button";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    press();
  });
  return button;
}

export function askField(placeholder: string, send: (words: string) => void): HTMLElement {
  const form = part("form", "askField") as HTMLFormElement;
  const input = Object.assign(document.createElement("input"), { type: "text", placeholder, autocomplete: "off" });
  input.setAttribute("aria-label", placeholder);
  const go = part("button", "askSend") as HTMLButtonElement;
  go.type = "button";
  go.setAttribute("aria-label", "Send");
  go.innerHTML = arrow;
  form.addEventListener("click", (event) => event.stopPropagation());
  const sendIt = (): void => {
    const words = input.value.trim();
    if (words) send(words);
  };
  go.addEventListener("click", sendIt);
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") input.blur();
    if (event.key !== "Enter" || event.target !== input || event.isComposing) return;
    event.preventDefault();
    sendIt();
  });
  form.append(input, go);
  return form;
}

function linked(url: string, words: string): HTMLElement {
  return /^https?:\/\//i.test(url) ? Object.assign(part("a", "askLink", words), { href: url, target: "_blank", rel: "noopener noreferrer" }) : part("span", "", words);
}

export function repliesOf(options: readonly string[], picked: string | null, pick: (option: string) => void): HTMLElement[] {
  return options.map((option, index) => {
    const row = pressed("", "askRow askReply", () => pick(option));
    if (option === picked) row.dataset.on = "";
    row.append(part("span", "askNumber", String(index + 1)), part("span", "askReplyWords", option));
    return row;
  });
}

export function leadOf(lead: KitLead | undefined): HTMLElement | null {
  if (lead?.kind === "person") return badgedPicture(lead.platform ?? "", lead.picture ?? null, lead.name);
  if (lead?.kind === "app") return lead.place ? badgedPicture(lead.platform, lead.place.picture, lead.place.name, true) : appTile(lead.platform);
  return lead?.kind === "picture" ? badgedPicture("", lead.src, " ") : null;
}

function rowsOf(rows: readonly KitRow[], pick: Pick, platform: string): HTMLElement {
  const list = part("div", "askRows");
  const choices = rows.filter((row) => row.ask).length;
  rows.forEach((row, index) => {
    const element = row.ask ? pressed("", "askRow", () => pick(row.ask!, row.title)) : part("div", "askRow");
    if (row.on) element.dataset.on = "";
    const lead = leadOf(row.lead);
    if (lead) element.append(lead);
    else if (row.ask && choices > 1) element.append(part("span", "askNumber", String(index + 1)));
    const words = part("span", "askRowWords");
    words.append(row.url && !row.ask ? linked(row.url, row.title) : part("span", "askRowTitle", row.title));
    if (row.detail) words.append(sayWords(part("span", "askRowDetail"), row.detail, platform));
    element.append(words);
    if (row.end) element.append(part("span", "askRowEnd", row.end));
    list.append(element);
  });
  return list;
}

function leadText(lead: KitLead, markdown: string, platform: string): HTMLElement {
  const row = part("div", "askLeadText");
  row.append(leadOf(lead)!, sayWords(part("div", "askText"), markdown, platform));
  return row;
}

function pairs(rows: readonly (readonly [string, string])[]): HTMLElement {
  const list = part("div", "askPairs");
  for (const [label, value] of rows) list.append(part("span", "askPairLabel", label), part("span", "askPairValue", value));
  return list;
}

function tableOf(cells: readonly (readonly string[])[]): HTMLElement {
  const table = part("table", "askTable");
  cells.forEach((row, index) => {
    const line = document.createElement("tr");
    line.append(...row.map((cell) => Object.assign(document.createElement(index ? "td" : "th"), { textContent: cell })));
    table.append(line);
  });
  return table;
}

function picturesOf(pictures: readonly string[], captions: readonly string[] = []): HTMLElement {
  const row = part("div", "askPictures");
  pictures.forEach((src, index) => {
    const picture = part("div", "askPicture");
    pictureInto(picture, src, { missing: () => picture.remove() });
    row.append(picture);
    if (captions[index]) row.append(part("div", "askNote", captions[index]));
  });
  return row;
}

function draftOf(draft: Extract<KitPart, { kind: "draft" }>, drafts: HTMLTextAreaElement[]): HTMLElement {
  const box = part("div", "askDraft");
  const about = [draft.to && `To ${draft.to}`, draft.subject].filter(Boolean).join(" · ");
  if (about) box.append(part("div", "askDraftTo", about));
  const words = document.createElement("textarea");
  words.defaultValue = draft.text;
  words.rows = Math.min(mostDraftLines, draft.text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / lineLetters)), 0));
  words.setAttribute("aria-label", "The draft. You can change it");
  words.addEventListener("click", (event) => event.stopPropagation());
  words.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") words.blur();
  });
  drafts.push(words);
  box.append(words);
  return box;
}

function lineOf(points: readonly number[], steps: boolean): SVGElement {
  const low = Math.min(...points);
  const tall = Math.max(...points) - low || 1;
  const at = points.map((point, index) => ({ x: points.length > 1 ? (index / (points.length - 1)) * chartWide : chartWide, y: chartTall - ((point - low) / tall) * chartTall }));
  const path = at.map(({ x, y }, index) => (index ? (steps ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`) : `M${x.toFixed(1)} ${y.toFixed(1)}`)).join("");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "askChart");
  svg.setAttribute("viewBox", `-3 -4 ${chartWide + 6} ${chartTall + 8}`);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="${path}V${chartTall + 4}H0Z" fill="#0a6fe8" fill-opacity=".14"/><path d="${path}" fill="none" stroke="#0a6fe8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg;
}

function chartOf(chart: Extract<KitPart, { kind: "chart" }>): HTMLElement {
  const box = part("div", "askChartBox");
  if (chart.label) box.append(part("div", "askHeading", chart.label));
  if (chart.value) box.append(part("div", "askFigure", chart.value));
  if (chart.points.length > 1) box.append(lineOf(chart.points, chart.shape === "steps"));
  if (chart.axis?.length) {
    const axis = part("div", "askAxis");
    axis.append(...chart.axis.map((label) => part("span", "", label)));
    box.append(axis);
  }
  const under = [chart.change, chart.period, chart.up && `In ${chart.up}`, chart.down && `Out ${chart.down}`].filter(Boolean).join(" · ");
  if (under) box.append(part("div", "askUnder", under));
  return box;
}

function partOf(one: KitPart, pick: Pick, platform: string, drafts: HTMLTextAreaElement[]): HTMLElement[] {
  const heading = (words: string | undefined) => (words ? [part("div", "askHeading", words)] : []);
  switch (one.kind) {
    case "text":
      return [one.lead && leadOf(one.lead) ? leadText(one.lead, one.markdown, platform) : sayWords(part("div", "askText"), one.markdown, platform)];
    case "note":
      return [sayWords(part("div", "askNote"), one.text, platform)];
    case "link":
      return [linked(one.url, one.label ?? one.url.replace(/^https?:\/\/(?:www\.)?/, ""))];
    case "rows":
      return [...heading(one.heading), rowsOf(one.rows, pick, platform)];
    case "draft":
      return [draftOf(one, drafts)];
    case "answer":
      return [askField(one.placeholder ?? "Your answer", (words) => pick(one.ask ? `${one.ask} ${words}` : words, words))];
    case "sources":
      return [rowsOf(one.sources, pick, platform)];
    case "pictures":
      return [picturesOf(one.pictures, one.captions)];
    case "poster":
      return [picturesOf([one.src], one.caption ? [one.caption] : [])];
    case "sheet":
    case "table":
      return [tableOf(one.cells)];
    case "divider":
      return [part("div", "askDivider")];
    case "facts":
      return [pairs(one.facts.map((fact) => [fact.label, [fact.was && `${fact.was} →`, fact.value, fact.note && `(${fact.note})`].filter(Boolean).join(" ")] as const))];
    case "quote":
      return [rowsOf([{ title: one.name ?? "They said", detail: one.text, lead: { kind: "person", name: one.name ?? "Someone", platform: one.platform, picture: one.picture } }], pick, platform)];
    case "people":
      return [...heading(one.heading), rowsOf(one.people.map((person) => ({ title: person.name, ...(person.missing ? { end: "Not on it yet" } : {}), lead: { kind: "person" as const, name: person.name, platform: person.platform, picture: person.picture } })), pick, platform)];
    case "days":
      return [pairs(one.days.filter((day) => day.on || day.note).map((day) => [`${day.label} ${day.day}`, day.note ?? "On"] as const))];
    case "chart":
      return [chartOf(one)];
    case "steps":
      return [pairs([[one.heading ?? one.label, `${one.done} of ${one.of}${one.detail ? `. ${one.detail}` : ""}`]])];
    case "player":
      return [rowsOf([{ title: one.title, detail: one.detail }], pick, platform)];
    case "files":
      return [rowsOf(one.files.map((file) => ({ title: file.name, detail: [file.type, file.detail].filter(Boolean).join(" · "), url: file.url })), pick, platform)];
  }
}

const whenWords = (at: number | undefined, allDay = false): string | undefined => (at === undefined ? undefined : new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", ...(allDay ? {} : { hour: "numeric", minute: "2-digit" }) }).format(at));

function itemParts(item: KitItem, pick: Pick, platform: string, title: string): HTMLElement[] {
  const facts = [["Subject", item.subject === title ? undefined : item.subject], ["Starts", whenWords(item.start, item.allDay)], ["Ends", whenWords(item.end, item.allDay)], ["Due", whenWords(item.due, true)], ["Where", item.place], ["Status", item.status], ["Going", item.attendees?.map((one) => one.name).join(", ")]].filter((fact): fact is [string, string] => Boolean(fact[1]));
  return [
    ...(item.title && item.title !== title ? [item.url ? linked(item.url, item.title) : part("div", "askRowTitle", item.title)] : []),
    ...(item.words ? [sayWords(part("div", "askText"), item.words, platform)] : []),
    ...(item.turns?.length ? [rowsOf(item.turns.map((turn) => ({ title: turn.mine ? "You" : (turn.name ?? "Them"), detail: turn.text })), pick, platform)] : []),
    ...(facts.length ? [pairs(facts)] : []),
    ...(item.src || item.picture ? [picturesOf([item.src ?? item.picture!])] : []),
    ...(item.join ? [linked(item.join, "Join the call")] : []),
  ];
}

export function answerParts(card: KitCard, pick: Pick, platform: string, title: string): HTMLElement {
  const box = part("div", "askParts");
  const drafts: HTMLTextAreaElement[] = [];
  const withDraft: Pick = (words, label) => {
    const changed = drafts.filter((draft) => draft.value.trim() !== draft.defaultValue.trim()).map((draft) => `I changed the draft to:\n${draft.value.trim()}`);
    pick([words, ...changed].join("\n\n"), label);
  };
  if (card.item) box.append(...itemParts(card.item, withDraft, platform, title));
  for (const one of card.parts) box.append(...partOf(one, withDraft, platform, drafts));
  if (!card.buttons.length) return box;
  const row = part("div", "askButtons");
  card.buttons.forEach((button, index) => {
    const element = pressed(button.label, "askButton", () => withDraft(button.ask, button.label));
    if (card.buttons.length >= numberedFrom) element.prepend(part("span", "askNumber", String(index + 1)));
    if (button.tone === "primary") element.dataset.tone = "primary";
    row.append(element);
  });
  box.append(row);
  return box;
}

function answerCard(card: KitCard, pick: Pick, platform: string): HTMLElement {
  const box = part("div", "askCard");
  const { head } = card;
  if (head.title) box.append(part("div", "askTitle", head.title));
  const progress = head.progress && `${head.progress.label}${head.progress.value === undefined ? "" : ` ${Math.round(head.progress.value)}%`}`;
  const under = [...(head.subtitle ?? []), progress].filter(Boolean).join(" · ");
  if (under) box.append(part("div", "askUnder", under));
  box.append(answerParts(card, pick, platform, head.title));
  return box;
}

export function renderAnswer(cards: readonly KitCard[], pick: Pick, platform: string): HTMLElement {
  const answer = part("div", "askAnswer");
  answer.append(...cards.map((card) => answerCard(card, pick, platform)));
  return answer;
}
