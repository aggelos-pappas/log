export interface KitMapTopic {
  id: string;
  parent: string;
  title: string;
  summary: string;
  count: number;
}

export interface KitMapItem {
  key: string;
  kind: string;
  at: number;
  topic: string;
  title: string;
  preview: string;
  by: string | null;
  place: string;
  lines: [string, string, number][];
}

export interface KitMap {
  me: string;
  rev: string;
  topics: KitMapTopic[];
  items: KitMapItem[];
}

export function mapOf(stored: unknown): KitMap | null {
  const result = (stored as { result?: { _meta?: Record<string, unknown> } } | null)?.result;
  const view = result?._meta?.["log/view"] as { data?: { map?: KitMap } } | undefined;
  const map = view?.data?.map;
  return map && Array.isArray(map.items) && Array.isArray(map.topics) ? map : null;
}

export function itemMatches(item: KitMapItem, words: string): boolean {
  const said = [item.title, item.preview, ...item.lines.map((line) => line[1])].join(" ").toLowerCase();
  return words.split(/\s+/).filter(Boolean).every((word) => said.includes(word));
}

export function mapShown(map: KitMap, find: string): KitMapItem[] {
  const words = find.trim().toLowerCase();
  return words ? map.items.filter((item) => itemMatches(item, words)) : map.items;
}

const when = (at: number): string => {
  const date = new Date(at);
  return Number.isFinite(at) ? `${date.toISOString().slice(0, 10)}` : "";
};

export function LogMapView({ map, find }: { map: KitMap; find: string }) {
  const shown = mapShown(map, find);
  const topics = new Map(map.topics.map((topic) => [topic.id, topic]));
  const groups = new Map<string, KitMapItem[]>();
  for (const item of shown) {
    const list = groups.get(item.topic) ?? [];
    list.push(item);
    groups.set(item.topic, list);
  }
  const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="logMapView">
      <div className="lm-head">
        <strong>{find.trim() ? `"${find.trim()}" on the log map` : "The log map"}</strong>
        <span>{`${shown.length} of ${map.items.length} memories`}</span>
      </div>
      {find.trim() && shown.length === 0 ? <p className="lm-empty">Nothing log remembers matches those words.</p> : null}
      {ordered.map(([topicId, items]) => (
        <section key={topicId} className="lm-topic">
          <h4>
            {topics.get(topicId)?.title ?? topicId} <span>{items.length}</span>
          </h4>
          {items.slice(0, 60).map((item) => (
            <article key={item.key} className="lm-item">
              <div className="lm-title">
                <span>{item.title || (item.lines[0]?.[0] ?? item.kind)}</span>
                <em>{[item.kind, when(item.at)].filter(Boolean).join(" · ")}</em>
              </div>
              {item.preview ? <p>{item.preview}</p> : null}
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
