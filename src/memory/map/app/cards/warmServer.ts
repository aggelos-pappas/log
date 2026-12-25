import { linkedTexts, linksIn, statusIdOf } from "../elements/plan.ts";
import { linkPreview } from "./linkServer.ts";
import { xPost } from "./xPostServer.ts";
import type { MapCard } from "./types.ts";

export function warmEmbeds(cards: readonly MapCard[]): void {
  const hrefs = new Set(cards.flatMap(linkedTexts).flatMap(linksIn));
  for (const href of hrefs) {
    const id = statusIdOf(href);
    void (id ? xPost(id) : linkPreview(href)).catch(() => undefined);
  }
}
