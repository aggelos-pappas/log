import { KIT_CARDS_LIMITS } from "../../kitCards/types.ts";
import type { Cell, ReportBlock, ReportSpec } from "../types.ts";

interface DraftCard {
  head: { title: string; subtitle: string[] };
  parts: Record<string, unknown>[];
}

const shown = (value: Cell | undefined): string => (value === null || value === undefined ? "" : typeof value === "number" ? value.toLocaleString("en-US") : String(value));
const withUnit = (value: string | number, unit?: string): string => `${shown(value)}${unit ? ` ${unit}` : ""}`;

const personColumn = /^(person|name|who|sender|from|people|account)$/i;

function personLead(cell: string, platform: string | undefined): { name: string; detail?: string; lead: Record<string, unknown> } {
  const handle = /@([A-Za-z0-9_.]{1,40})\s*$/.exec(cell)?.[1];
  const name = handle ? cell.slice(0, cell.lastIndexOf("@")).trim() || handle : cell;
  return { name, ...(handle ? { detail: `@${handle}` } : {}), lead: { kind: "person", name: handle ?? name, ...(platform ? { platform } : {}) } };
}

function partsOf(block: ReportBlock, platform: string | undefined): { title?: string; parts: Record<string, unknown>[] } | null {
  if (block.type === "text") return { parts: [{ kind: "text", markdown: block.text }] };
  if (block.type === "stat") return { parts: [{ kind: "facts", facts: block.items.map((item) => ({ label: item.label, value: withUnit(item.value, item.unit), ...(item.delta || item.hint ? { note: [item.delta, item.hint].filter(Boolean).join(" · ") } : {}) })) }] };
  if (block.type === "barChart") return { title: block.title, parts: [{ kind: "rows", rows: block.data.slice(0, KIT_CARDS_LIMITS.rows).map((datum) => ({ title: datum.label, end: withUnit(datum.value, block.unit), ...(datum.hint ? { detail: datum.hint } : {}), ...(platform ? { lead: personLead(datum.label, platform).lead } : {}) })) }] };
  if (block.type === "table" && block.columns.length > 1 && personColumn.test(block.columns[0].label)) {
    const [who, ...rest] = block.columns;
    const short = rest.find((column) => rest.length > 1 && block.rows.every((row) => shown(row[column.key]).length <= 12));
    return { title: block.title, parts: [{ kind: "rows", rows: block.rows.slice(0, KIT_CARDS_LIMITS.rows).map((row) => {
      const person = personLead(shown(row[who.key]), platform);
      const detail = rest.filter((column) => column !== short).map((column) => shown(row[column.key])).filter(Boolean).join(" · ");
      return { title: person.name, lead: person.lead, ...(detail || person.detail ? { detail: detail || person.detail } : {}), ...(short ? { end: shown(row[short.key]) } : {}) };
    }) }] };
  }
  if (block.type === "lineChart") return { title: block.title, parts: block.series.slice(0, 4).map((series) => ({ kind: "chart", shape: "line", points: series.values, label: series.name, value: withUnit(series.values.at(-1) ?? 0, block.unit), axis: block.x.length > 1 ? [block.x[0], block.x.at(-1) ?? ""] : block.x })) };
  if (block.type === "table") return { title: block.title, parts: [{ kind: "table", cells: [block.columns.map((column) => column.label), ...block.rows.slice(0, KIT_CARDS_LIMITS.sheetRows).map((row) => block.columns.map((column) => shown(row[column.key])))] }] };
  if (block.type === "personList") return { title: block.title, parts: [{ kind: "rows", rows: block.people.slice(0, KIT_CARDS_LIMITS.rows).map((person) => ({ title: person.name, lead: { kind: "person", name: person.handle ?? person.name, ...(platform ? { platform } : {}) }, ...(person.handle || person.note ? { detail: [person.handle ? `@${person.handle}` : "", person.note ?? ""].filter(Boolean).join(" · ") } : {}), ...(person.count !== undefined ? { end: withUnit(person.count, block.unit) } : {}) })) }] };
  if (block.type === "callout") return { parts: [{ kind: "note", text: block.title ? `${block.title}: ${block.text}` : block.text }] };
  return null;
}

const ownCard = new Set(["barChart", "lineChart", "table", "personList"]);

export function reportCards(spec: ReportSpec, platform?: string): { title: string; cards: DraftCard[] } {
  const cards: DraftCard[] = [];
  let open: DraftCard | null = null;
  let named: string | null = null;
  const close = () => {
    if (open?.parts.length) cards.push(open);
    open = null;
  };
  const start = (title: string | undefined) => {
    close();
    const first = cards.length === 0;
    open = { head: { title: title || (first ? spec.title : ""), subtitle: first && spec.subtitle ? [spec.subtitle] : [] }, parts: [] };
  };
  for (const block of spec.blocks) {
    if (block.type === "heading") {
      close();
      named = block.text;
      continue;
    }
    const read = partsOf(block, platform);
    if (!read) continue;
    if (ownCard.has(block.type)) {
      start(named ?? read.title);
      open!.parts.push(...read.parts);
      close();
    } else {
      if (!open || named || (open as DraftCard).parts.length + read.parts.length > KIT_CARDS_LIMITS.parts) start(named ?? undefined);
      open!.parts.push(...read.parts);
    }
    named = null;
  }
  close();
  return { title: spec.title, cards: cards.slice(0, KIT_CARDS_LIMITS.cards) };
}
