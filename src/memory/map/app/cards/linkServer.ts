import { threadOpenGraph } from "../../helpers/threadOpenGraph.ts";
import type { LinkPreview } from "./types.ts";

export async function linkPreview(href: string): Promise<LinkPreview | null> {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const open = await threadOpenGraph(href).catch(() => null);
  if (!open || !(open.title || open.description || open.image)) return null;
  return { href, host: url.host.replace(/^www\./, ""), title: open.title ?? null, description: open.description ?? null, image: open.image ?? null };
}
