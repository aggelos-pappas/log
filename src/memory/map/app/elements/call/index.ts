import { callAbout, callName, callText } from "../../../../../media/content/words.ts";
import { iconOf, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const callElement: RichElement<"call"> = {
  draw: (part) => {
    const { glyph, tone } = callElement.mark(part);
    const icon = iconOf(glyph);
    if (tone) icon.dataset.tone = tone;
    const call = rowOf(icon, callName(part), callAbout(part));
    call.setAttribute("aria-label", callText(part));
    return call;
  },
  mark: ({ sort, change }) => ({ glyph: sort === "video" ? "camera" : "phone", ...(change === "missed" || change === "declined" ? { tone: "missed" } : {}) }),
};
