type Raw = Record<string, unknown>;

const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : null);

const kids = (block: Raw): Raw[] => {
  if (Array.isArray(block.children)) return block.children as Raw[];
  if (Array.isArray(block.groups)) return (block.groups as Raw[]).flatMap((group) => [...(str(group.label) ? [{ type: "heading", text: str(group.label)! }] : []), { type: "list", items: Array.isArray(group.items) ? group.items : [] }]);
  if (Array.isArray(block.tabs)) return (block.tabs as Raw[]).flatMap((tab) => [{ type: "heading", text: str(tab.label) ?? "" }, ...((Array.isArray(tab.children) ? tab.children : []) as Raw[])]);
  return [];
};

function itemLine(item: unknown): string | null {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return null;
  const it = item as Raw;
  const label = str(it.label) ?? str(it.title) ?? str(it.text) ?? str(it.name);
  const value = str(it.value) ?? str(it.time) ?? str(it.detail) ?? str(it.subtitle) ?? str(it.when) ?? str(it.date);
  if (label && value) return `${label}: ${value}${str(it.unit) ? ` ${str(it.unit)}` : ""}`;
  return label ?? value;
}

function tableLines(block: Raw): string[] {
  const columns = Array.isArray(block.columns) ? (block.columns as unknown[]).map((c) => (typeof c === "string" ? c : str((c as Raw)?.label) ?? str((c as Raw)?.key) ?? "")) : [];
  const rows = Array.isArray(block.rows) ? (block.rows as unknown[]) : [];
  const out = columns.length ? [columns.join(" | ")] : [];
  for (const row of rows.slice(0, 50)) out.push(Array.isArray(row) ? row.map((cell) => str(cell) ?? "").join(" | ") : Object.values((row ?? {}) as Raw).map((cell) => str(cell) ?? "").join(" | "));
  if (rows.length > 50) out.push(`… ${rows.length - 50} more rows`);
  return out;
}

function threadLines(block: Raw): string[] {
  const person = (block.person ?? {}) as Raw;
  const messages = Array.isArray(block.messages) ? (block.messages as Raw[]) : [];
  const draft = (block.draft ?? null) as Raw | null;
  const said = messages.map((m) => `${m.mine ? "me" : str(m.who) ?? str(person.name) ?? "them"}${str(m.when) ? ` (${[str(m.day), str(m.when)].filter(Boolean).join(" ")})` : ""}: ${str(m.text) ?? (Array.isArray(m.files) ? `[${(m.files as unknown[]).join(", ")}]` : "")}`);
  const proposed = draft && Array.isArray(draft.lines) ? [`${str(draft.label) ?? "Proposed reply, not sent"}${str(draft.score) ? ` (${str(draft.score)})` : ""}:`, ...(draft.lines as unknown[]).map((l) => `> ${str(l) ?? ""}`)] : [];
  return [`Chat with ${str(person.name) ?? "them"}`, ...said, ...proposed, ...(str(block.note) ? [str(block.note)!] : [])];
}

function blockLines(block: Raw, depth: number): string[] {
  const type = str(block.type) ?? "block";
  if (type === "heading") return [`## ${str(block.text) ?? ""}`];
  if (type === "text" || type === "source" || type === "callout") return [str(block.text) ?? str(block.title) ?? ""];
  if (type === "divider") return ["—"];
  if (type === "table") return [...(str(block.title) ? [str(block.title)!] : []), ...tableLines(block)];
  if (type === "thread") return threadLines(block);
  const person = block.person && typeof block.person === "object" ? (block.person as Raw) : null;
  const own = [str(block.title), str(person?.name), str(person?.line), str(block.text), str(block.label), str(block.summary)].filter(Boolean) as string[];
  const items = ["items", "events", "steps", "nodes", "rows", "states", "people", "cards"].flatMap((key) => (Array.isArray(block[key]) ? (block[key] as unknown[]).map(itemLine).filter(Boolean).map((line) => `- ${line}`) : []));
  const children = kids(block).flatMap((child) => blockLines(child, depth + 1));
  const lines = [...own, ...items, ...children];
  return lines.length ? lines : [`[${type}]`];
}

export function blocksText(blocks: Raw[], title?: string, subtitle?: string): string {
  const head = [title ? `# ${title}` : null, subtitle ?? null].filter(Boolean) as string[];
  return [...head, ...blocks.flatMap((block) => blockLines(block, 0))].filter((line) => line !== "").join("\n");
}
