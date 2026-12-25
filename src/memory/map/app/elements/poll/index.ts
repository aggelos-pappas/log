import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { piece } from "../kit.ts";
import type { RichElement } from "../types.ts";

function pollOf(part: ContentPartOf<"poll">): HTMLElement {
  const poll = piece("div", "sentList");
  const all = part.votes ?? (part.options ?? []).reduce((sum, option) => sum + (option.votes ?? 0), 0);
  poll.append(piece("div", "sentKicker", ["Poll", all ? `${all.toLocaleString("en")} vote${all === 1 ? "" : "s"}` : "", part.closed ? "closed" : ""].filter(Boolean).join(" \u00b7 ")));
  if (part.title) poll.append(piece("div", "sentName", part.title));
  for (const { text, votes = 0 } of part.options ?? []) {
    const option = piece("div", "sentOption");
    const share = `${all ? Math.min(100, Math.round((votes / all) * 100)) : 0}%`;
    option.dataset.votes = "";
    const bar = piece("span", "sentBar");
    bar.style.setProperty("--share", share);
    bar.append(document.createElement("i"));
    option.append(piece("span", "", text), piece("span", "sentLong", share), bar);
    poll.append(option);
  }
  return poll;
}

export const pollElement: RichElement<"poll"> = {
  css: `.sentBar{grid-column:1/-1;height:5px;border-radius:3px;background:var(--wellRing);overflow:hidden}
.sentBar i{display:block;height:100%;width:var(--share);border-radius:3px;background:#3291ff}`,
  draw: pollOf,
  mark: () => ({ glyph: "chart" }),
};
