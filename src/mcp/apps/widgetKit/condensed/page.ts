import { CONDENSED_MOST_LINES } from "./types.ts";

const spring = "cubic-bezier(.34,1.56,.64,1)";
const both = (property: string, light: string, dark: string): string => `${property}:${light};${property}:light-dark(${light},${dark})`;

export const condensedCss = `.condensed{box-sizing:border-box;width:100%;padding:8px 10px 16px;font-family:"Satoshi",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
html:not([data-card="small"]) .condensed{display:none}
html[data-card="small"],html[data-card="small"] body{padding:0!important;background:transparent!important}
.condensedCard{position:relative;box-sizing:border-box;display:grid;grid-template-columns:48px minmax(0,1fr) auto;column-gap:14px;align-items:center;width:min(460px,100%);margin:0;padding:14px 16px;border:0;border-radius:28px;corner-shape:squircle;${both("background", "#fff", "#30302e")};${both("color", "#1a1a1a", "rgba(242,246,252,.94)")};box-shadow:0 0 0 .75px rgba(127,127,127,.24),0 3px 10px rgba(0,0,0,.07);font:inherit;text-align:left;cursor:pointer;transition:transform .5s ${spring}}
.condensedCard:hover{transform:scale(1.008)}
.condensedCard:active{transform:scale(.985);transition-duration:.12s}
.condensedCard:focus-visible,.condensedClose:focus-visible{outline:2px solid #3291ff;outline-offset:2px}
.condensedCard[data-shut]{cursor:default;transform:none}
.condensedFace{position:relative;width:48px;height:48px}
.condensedPicture{box-sizing:border-box;width:48px;height:48px;border-radius:50%;overflow:hidden;display:grid;place-items:center;${both("background", "#d9e8fc", "#3a465c")};${both("color", "#23406b", "#e6eefc")};font-size:19px;font-weight:700}
.condensedPicture[data-square]{border-radius:13px}
.condensedPicture img,.condensedPicture>svg{display:block;width:100%;height:100%;object-fit:cover}
.condensedPicture[data-app]>svg{width:26px;height:26px;fill:#fff}
.condensedBadge{position:absolute;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px;display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.28)}
.condensedBadge svg{width:12px;height:12px;fill:#fff}
.condensedWords{display:block;min-width:0}
.condensedTop{display:flex;align-items:baseline;gap:10px}
.condensedTitle{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.condensedAge{flex:none;font-size:14px;font-weight:500;line-height:20px}
.condensedWhere{display:block;font-size:14px;font-weight:700;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.condensedLine{font-size:15px;font-weight:500;line-height:20px;display:-webkit-box;-webkit-line-clamp:${CONDENSED_MOST_LINES};-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.condensedCard[data-shut] .condensedLine{-webkit-line-clamp:6}
.condensedLine b{font-weight:700}
.condensedMore{display:block;margin-top:2px;font-size:13px;font-weight:700;line-height:18px;opacity:.72}
.condensedOpen{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(127,127,127,.13)}
.condensedOpen svg{width:15px;height:15px}
.condensedCard[data-shut] .condensedOpen{display:none}
.condensedCard[data-waiting] .condensedLine{opacity:.72}
.condensedClose{box-sizing:border-box;width:34px;height:34px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;${both("background", "#fff", "#30302e")};${both("color", "#1a1a1a", "rgba(242,246,252,.94)")};box-shadow:0 0 0 .75px rgba(127,127,127,.24),0 2px 7px rgba(0,0,0,.12);cursor:pointer;transition:transform .5s ${spring}}
.condensedClose:hover{transform:scale(1.06)}
.condensedClose:active{transform:scale(.94);transition-duration:.12s}
.condensedClose svg{width:14px;height:14px}
html[data-card="small"] .condensedClose,html:not([data-card]) .condensedClose{display:none}
.condensedClose[data-layout="stage"]{position:fixed;top:19px;right:14px;z-index:12}
.condensedClose[data-layout="flow"]{margin:2px 4px 8px auto}
html[data-layout="stage"] body>.condensed{position:relative;z-index:11}
html[data-card="small"] body>:not(.condensed),html[data-card="small"] body>:not(.condensed) *{visibility:hidden!important;pointer-events:none!important}
html[data-layout="flow"][data-card="small"] body>:not(.condensed):not(script):not(style){position:absolute!important;left:0;right:0;height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}
@media (prefers-reduced-motion:reduce){.condensedCard,.condensedClose{transition:none}.condensedCard:hover,.condensedCard:active,.condensedClose:hover,.condensedClose:active{transform:none}}`;

export function condensedHtml(mark: string): string {
  return `<section class="condensed"><button class="condensedCard" type="button" data-waiting data-shut><span class="condensedFace"><span class="condensedPicture" data-square>${mark}</span></span><span class="condensedWords"><span class="condensedTop"><span class="condensedTitle">log</span></span><span class="condensedLine" role="status">Opening\u2026</span></span></button><template class="condensedMark">${mark}</template></section>`;
}

export const condensedStart = (layout: "stage" | "flow"): string => `data-card="small" data-layout="${layout}"`;
