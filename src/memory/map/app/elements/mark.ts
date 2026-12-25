import { svgOf } from "./glyphs.ts";
import type { LineMark } from "./line.ts";

export function markOf({ icon, words, tone, load }: LineMark): HTMLElement {
  const mark = Object.assign(document.createElement("span"), { className: "sentMark" });
  const sign = Object.assign(document.createElement("span"), { className: "sentMarkIcon" });
  if (tone) sign.dataset.tone = tone;
  sign.append(svgOf(icon));
  mark.append(sign, words);
  void load?.().then((ready) => {
    if (!ready) return;
    sign.style.backgroundImage = `url("${ready.replace(/"/g, "%22")}")`;
    sign.replaceChildren();
  });
  return mark;
}
