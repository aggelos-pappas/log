import { glyph } from "../glyphs.ts";
import { piece } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const forwardElement: RichElement<"forward"> = {
  css: `.sentForward{position:relative;display:grid;gap:6px;padding-left:12px}
.sentForward::before{content:"";position:absolute;left:0;top:2px;bottom:2px;width:3px;border-radius:2px;background:currentColor;opacity:.35}
.sentFrom{display:flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;line-height:16px}
.sentFrom svg{flex:none;width:14px;height:14px;fill:currentColor}`,
  draw: ({ by, text, parts }, look) => {
    const box = piece("div", "sentForward");
    const from = piece("div", "sentFrom");
    from.append(glyph("forward"), piece("span", "", by ? `Forwarded from ${by}` : "Forwarded"));
    box.append(from, ...look.inside({ text: text ?? "", parts: parts ?? [] }));
    return box;
  },
  mark: () => ({ glyph: "forward" }),
};
