import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { glyph } from "../glyphs.ts";
import { piece } from "../kit.ts";
import type { RichElement } from "../types.ts";

function checklistOf(part: ContentPartOf<"checklist">): HTMLElement {
  const list = piece("div", "sentList");
  const options = part.options ?? [];
  list.append(piece("div", "sentKicker", ["To-do list", options.length ? `${options.filter((one) => one.done).length} of ${options.length} done` : ""].filter(Boolean).join(" \u00b7 ")));
  if (part.title) list.append(piece("div", "sentName", part.title));
  for (const { text, done } of options) {
    const option = piece("div", "sentOption");
    const tick = piece("span", "sentTick");
    if (done) {
      tick.dataset.done = "";
      tick.append(glyph("check"));
    }
    option.append(tick, piece("span", "", text));
    list.append(option);
  }
  return list;
}

export const checklistElement: RichElement<"checklist"> = {
  css: `.sentTick{flex:none;width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor;display:grid;place-items:center}
.sentTick svg{width:13px;height:13px;fill:#fff}
.sentTick[data-done]{background:#3291ff;box-shadow:none}`,
  draw: checklistOf,
  mark: () => ({ glyph: "check" }),
};
