import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { BROWSER_VIEW_DESCRIPTION } from "./browserView/client.ts";
import { BROWSER_VIEW_TOOL, BROWSER_VIEW_URI, MCP_APP_MIME_TYPE } from "./browserView/types.ts";
import { logIcons } from "./icon.ts";
import { appToolMeta } from "./meta.ts";
import type { AntigravityEntrypoint, AppCsp } from "./meta.ts";
import { readReportResource, REPORT_RESOURCE_DESCRIPTION } from "./report/client.ts";
import { REPORT_TOOL, REPORT_URI, REPORT_VIEW_META_KEY, VIEW_TOOL } from "./report/types.ts";
import { SIGN_IN_TOOL } from "./signIn/types.ts";
import { readBlocksResource } from "./blocks/client.ts";
import { BLOCKS_DESCRIPTION, BLOCKS_TOOL, BLOCKS_URI, OVERVIEW_TOOL } from "./blocks/types.ts";
import { logMapCsp, readLogMapResource } from "./logMap/client.ts";
import { LOG_MAP_DESCRIPTION, LOG_MAP_TOOL, LOG_MAP_URI } from "./logMap/types.ts";
import { logMapUri } from "./logMap/helpers/buildId.ts";
import { kitDist } from "./logMap/helpers/kitServer.ts";
import { KIT_CARDS_TOOL } from "./kitCards/types.ts";
import { aroundCsp, readAroundResource } from "./mapCards/client.ts";
import { aroundUri, browserPageUri } from "./mapCards/helpers/buildId.ts";
import { AROUND_DESCRIPTION, AROUND_TOOL, AROUND_URI } from "./mapCards/types.ts";

export const VIEW_META_KEY = REPORT_VIEW_META_KEY;
export const CARD_MAX_PRIMARY_ACTIONS = 1;
export const CARD_MAX_ACTIONS = 2;

export interface CardResource {
  [key: string]: unknown;
  contents: { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[];
}

export interface AppCard {
  uri: string;
  name: string;
  description: string;
  tools: string[];
  asks: string;
  prompts: string[];
  invoking: string;
  invoked: string;
  uiOnly: boolean;
  entrypoints?: Readonly<Record<string, readonly AntigravityEntrypoint[]>>;
  csp: () => AppCsp;
  read: () => Promise<CardResource>;
}

const aroundPage = { uri: aroundUri(), description: AROUND_DESCRIPTION, csp: () => aroundCsp(), read: () => readAroundResource() as Promise<CardResource> };
const mapPage = kitDist() ? { uri: logMapUri(), description: LOG_MAP_DESCRIPTION, csp: () => logMapCsp(), read: () => readLogMapResource() as Promise<CardResource> } : aroundPage;

export const CARDS: AppCard[] = [
  {
    ...aroundPage,
    uri: browserPageUri(),
    read: async () => {
      const page = await aroundPage.read();
      return { ...page, contents: page.contents.map((content) => ({ ...content, uri: browserPageUri() })) };
    },
    name: "Live browser",
    description: BROWSER_VIEW_DESCRIPTION,
    tools: [BROWSER_VIEW_TOOL, SIGN_IN_TOOL],
    asks: "Show or open an account's live browser in the chat so the owner watches it, clicks in it, signs in or uses the page himself.",
    prompts: ["show me the browser for discord", "open the discord browser in the chat", "sign into discord", "show me the live browser for instagram"],
    invoking: "Opening the live browser",
    invoked: "Live browser",
    uiOnly: false,
  },
  {
    uri: REPORT_URI,
    name: "View",
    description: REPORT_RESOURCE_DESCRIPTION,
    tools: [VIEW_TOOL],
    asks: "Draw your own view in the chat with code: a React component in JSX in its own page, for a chart, table or dashboard log's cards can't draw.",
    prompts: ["draw my own view of my dms with code", "write a react component that shows who messaged me", "show your own view of who is waiting on me in jsx", "code a custom view of my x dms"],
    invoking: "Drawing the view",
    invoked: "View drawn",
    uiOnly: true,
    csp: () => ({ connectDomains: [], resourceDomains: [] }),
    read: () => readReportResource() as Promise<CardResource>,
  },
  {
    uri: BLOCKS_URI,
    name: "Blocks",
    description: BLOCKS_DESCRIPTION,
    tools: [BLOCKS_TOOL, OVERVIEW_TOOL],
    asks: "Draw GenUI blocks in the chat: checklists, timelines, calendars, tiles, flows, steps, forms and kpis; or the log overview card of which accounts are signed in and which are in cooldown.",
    prompts: ["show me the log overview of my accounts", "show the log overview card of signed in accounts", "show these steps as a checklist block", "draw a timeline and calendar of blocks"],
    invoking: "Drawing the blocks",
    invoked: "Blocks drawn",
    uiOnly: true,
    entrypoints: {
      [OVERVIEW_TOOL]: [
        { type: "aux_pane", title: "log Overview" },
        { type: "global", title: "log Overview" },
      ],
    },
    csp: () => ({ connectDomains: [], resourceDomains: [] }),
    read: () => readBlocksResource() as Promise<CardResource>,
  },
  {
    ...mapPage,
    name: "log Map",
    tools: [LOG_MAP_TOOL],
    asks: "Show the log map in the chat: everything log remembers (notes, facts about people, pictures and files) as regions to zoom into, grouped by topics, time, apps or people, with a card for each item.",
    prompts: ["show me my log map", "open the log map by people", "show what log remembers as a map", "show where I am with grace_ships on the map", "draw the people in Agent Builders on the map", "search the log map for the hackathon"],
    invoking: "Drawing the log map",
    invoked: "log Map drawn",
    uiOnly: true,
    entrypoints: {
      [LOG_MAP_TOOL]: [
        { type: "aux_pane", title: "log Map" },
        { type: "global", title: "log Map" },
      ],
    },
  },
  {
    ...mapPage,
    name: "log Map",
    tools: [KIT_CARDS_TOOL, REPORT_TOOL],
    asks: "Draw cards in the chat for the owner to read and answer: a drafted message to approve, a question with answers, something proposed, or a job that is running, each with a head, a body and buttons.",
    prompts: ["show me the draft as a card", "ask me that as a card with choices", "show the reply to approve as a card", "show the running job as a card"],
    invoking: "Drawing the cards",
    invoked: "Cards drawn",
    uiOnly: true,
  },
  {
    ...aroundPage,
    name: "Around",
    tools: [AROUND_TOOL],
    asks: "Show a person, a chat or an app's notifications as cards to click, type in and answer from, with everything around them from every platform: what was said, where the two of you are, who is connected to them across platforms, who could introduce you, shared people and rooms.",
    prompts: ["show me what's around this person", "open everything around sam on discord", "show my x mentions as cards I can answer", "show who is connected to them across platforms", "show the newest telegram notifications as cards"],
    invoking: "Gathering what's around them",
    invoked: "Cards drawn",
    uiOnly: true,
    entrypoints: {
      [AROUND_TOOL]: [
        { type: "aux_pane", title: "log cards" },
        { type: "global", title: "log cards" },
      ],
    },
  },
];

export function cardOfTool(name: string): AppCard | null {
  return CARDS.find((card) => card.tools.includes(name)) ?? null;
}

export function cardOfUri(uri: string): AppCard | null {
  const exact = CARDS.find((card) => card.uri === uri);
  if (exact) return exact;
  const base = [LOG_MAP_URI, AROUND_URI, BROWSER_VIEW_URI].find((one) => uri === one || uri.startsWith(`${one}/`));
  return base ? (CARDS.find((card) => card.uri.startsWith(`${base}/`)) ?? cardOfTool(LOG_MAP_TOOL)) : null;
}

export function withCard<T extends { name: string; _meta?: Record<string, unknown> }>(tool: T, capable = true): T {
  const card = cardOfTool(tool.name);
  if (!card || (card.uiOnly && !capable)) return tool;
  const entrypoints = card.entrypoints?.[tool.name];
  return { ...tool, icons: logIcons(), _meta: { ...(tool._meta ?? {}), ...appToolMeta(card.uri, { invoking: card.invoking, invoked: card.invoked, ...(entrypoints ? { entrypoints } : {}) }) } };
}

export function cardResources(capable: boolean) {
  return CARDS.filter((card, i) => (capable || !card.uiOnly) && CARDS.findIndex((other) => other.uri === card.uri) === i).map((card) => ({ uri: card.uri, name: card.name, description: card.description, mimeType: MCP_APP_MIME_TYPE }));
}

export async function readCard(uri: string): Promise<CardResource | null> {
  const card = cardOfUri(uri);
  if (!card) return null;
  const page = await card.read();
  return { ...page, contents: page.contents.map((content) => ({ ...content, uri })) };
}

export function cardResult(text: string, summary: Record<string, unknown>, view: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text }], structuredContent: summary, _meta: { [VIEW_META_KEY]: view } };
}

export function viewOfResult(result: { structuredContent?: Record<string, unknown>; _meta?: Record<string, unknown> }): Record<string, unknown> {
  const view = result._meta?.[VIEW_META_KEY];
  return view && typeof view === "object" ? (view as Record<string, unknown>) : (result.structuredContent ?? {});
}

export interface CardToolFacts {
  name: string;
  platform: string | null;
  summary: string;
  flags: string[];
  required: string[];
  notes: string;
  effect: string;
}

export function withCardAsks<T extends CardToolFacts>(facts: T[], extra: Record<string, { flags: string[]; required: string[]; title: string }>): CardToolFacts[] {
  const named = new Set(facts.map((fact) => fact.name));
  const out: CardToolFacts[] = facts.map((fact) => {
    const card = cardOfTool(fact.name);
    return card ? { ...fact, notes: [fact.notes, card.asks].filter(Boolean).join(" ") } : fact;
  });
  for (const card of CARDS)
    for (const tool of card.tools) {
      if (named.has(tool) || !extra[tool]) continue;
      out.push({ name: tool, platform: null, summary: extra[tool].title, flags: extra[tool].flags, required: extra[tool].required, notes: card.asks, effect: "read" });
    }
  return out;
}
