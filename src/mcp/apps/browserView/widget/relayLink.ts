export interface RelayControl {
  origin: string;
  control: string;
  generation: string;
  expiresIn: number;
}

export interface RelayAnswer<T> {
  ok: boolean;
  status: number;
  error: string | null;
  view: T | null;
}

export function relayOf(value: unknown): RelayControl | null {
  const row = value as Partial<RelayControl> | null;
  if (!row || typeof row.origin !== "string" || typeof row.control !== "string" || typeof row.generation !== "string") return null;
  if (!/^(http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{1,5}|https:\/\/[A-Za-z0-9.-]+(:\d{1,5})?)$/.test(row.origin)) return null;
  return { origin: row.origin, control: row.control, generation: row.generation, expiresIn: typeof row.expiresIn === "number" ? row.expiresIn : 0 };
}

function query(relay: RelayControl, account: string): string {
  return `account=${encodeURIComponent(account)}&control=${encodeURIComponent(relay.control)}`;
}

export function relayStreamUrl(relay: RelayControl, account: string): string {
  return `${relay.origin}/browserStream?${query(relay, account)}`;
}

async function answerOf<T>(response: Response): Promise<RelayAnswer<T>> {
  const body = (await response.json().catch(() => null)) as { view?: T; error?: string } | null;
  return { ok: response.ok, status: response.status, error: response.ok ? null : (body?.error ?? "browserViewerUnavailable"), view: body?.view ?? null };
}

export async function relayState<T>(relay: RelayControl, account: string): Promise<RelayAnswer<T>> {
  return answerOf<T>(await fetch(`${relay.origin}/browserState?${query(relay, account)}`, { method: "GET", cache: "no-store" }));
}

export async function relayInput<T>(relay: RelayControl, account: string, revision: string | null, event: unknown): Promise<RelayAnswer<T>> {
  return answerOf<T>(await fetch(`${relay.origin}/browserInput?${query(relay, account)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ revision, event }) }));
}

export function callsUnavailable(error: unknown): boolean {
  return /IPC not available|not supported|Method not found|-32601|-32603/i.test(error instanceof Error ? error.message : String(error));
}
