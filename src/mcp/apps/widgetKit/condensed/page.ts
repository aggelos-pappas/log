import { markCss } from "../../../../memory/map/app/elements/line.ts";
import { litEdge, solidPiece } from "../glass.ts";
import { CONDENSED_MOST_LINES } from "./types.ts";

const spring = "cubic-bezier(.34,1.56,.64,1)";
const both = (property: string, light: string, dark: string): string => `${property}:${light};${property}:light-dark(${light},${dark})`;

const glassFill = both("--condensedTop", solidPiece.light.top, solidPiece.dark.top) + ";" + both("--condensedBottom", solidPiece.light.bottom, solidPiece.dark.bottom) + ";background:linear-gradient(180deg,var(--condensedTop),var(--condensedBottom))";
const glassShade = solidPiece.shade;

export const condensedCss = `.condensed{box-sizing:border-box;width:100%;padding:8px 10px 16px;font-family:"Satoshi",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
html:not([data-card="small"]) .condensed{display:none}
html[data-card="small"],html[data-card="small"] body{padding:0!important;background:transparent!important}
.condensedCard{position:relative;box-sizing:border-box;display:grid;grid-template-columns:48px minmax(0,1fr) auto;column-gap:14px;align-items:center;width:min(460px,100%);margin:0;padding:14px 16px;border:0;border-radius:28px;corner-shape:squircle;${glassFill};${both("color", "#1a1a1a", "rgba(242,246,252,.94)")};box-shadow:${glassShade};font:inherit;text-align:left;cursor:pointer;transition:transform .5s ${spring}}
.condensedCard::after,.condensedGround::after{${litEdge};corner-shape:inherit}
.condensedCard:hover{transform:scale(1.008)}
.condensedCard:active{transform:scale(.985);transition-duration:.12s}
.condensedCard:focus-visible,.condensedClose:focus-visible{outline:2px solid #3291ff;outline-offset:2px}
.condensedCard[data-shut]{cursor:default;transform:none}
.condensedFace{position:relative;width:48px;height:48px}
.condensedPicture{position:relative;box-sizing:border-box;width:48px;height:48px;border-radius:50%;overflow:hidden;display:grid;place-items:center;${both("background", "#d9e8fc", "#3a465c")};${both("color", "#23406b", "#e6eefc")};font-size:19px;font-weight:700}
.condensedPicture[data-square]{border-radius:13px}
.condensedPicture{box-shadow:0 3px 9px rgba(13,42,76,.2)}
.condensedFace::after,.condensedBadge::after{content:"";position:absolute;inset:-1.5px;padding:1.5px;border-radius:50%;background:linear-gradient(180deg,#fff,rgba(255,255,255,0));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}
.condensedFace:has(>.condensedPicture[data-square])::after{border-radius:14.5px}
.condensedBadge::after{border-radius:7.5px}
.condensedPicture>*{grid-area:1/1}
.condensedPicture .condensedArriving{position:absolute;inset:0;opacity:0;transition:opacity .22s ease-out}
.condensedPicture .condensedArriving[data-here]{opacity:1}
.condensedPicture img,.condensedPicture>svg{display:block;width:100%;height:100%;object-fit:cover}
.condensedPicture[data-loading]{color:transparent!important;${both("--condensedShimmer", "rgba(255,255,255,.85)", "rgba(255,255,255,.3)")};background-image:linear-gradient(100deg,transparent 34%,var(--condensedShimmer) 50%,transparent 66%);background-size:260% 100%;background-repeat:no-repeat;animation:condensedShimmer 1.35s linear infinite}
@keyframes condensedShimmer{from{background-position:100% 0}to{background-position:0 0}}
@media (prefers-reduced-motion:reduce){.condensedPicture[data-loading]{animation:none}}
.condensedPicture[data-app]>svg{width:26px;height:26px;fill:#fff}
.condensedBadge{position:absolute;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px;display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.28)}
.condensedBadge svg{width:12px;height:12px;fill:#fff}
.condensedFace[data-faces]::after{display:none}
.condensedFace[data-faces]>.condensedPicture{position:absolute;width:66%;height:66%;font-size:12px;box-shadow:0 0 0 1.5px rgba(255,255,255,.92),0 3px 9px rgba(13,42,76,.2)}
.condensedFace[data-faces="1"]>.condensedPicture{inset:0;width:100%;height:100%;font-size:19px}
.condensedFace[data-faces="2"]>.condensedPicture:nth-child(1){left:0;top:0}
.condensedFace[data-faces="2"]>.condensedPicture:nth-child(2){right:0;bottom:0}
.condensedFace[data-faces="3"]>.condensedPicture{width:57%;height:57%;font-size:11px}
.condensedFace[data-faces="3"]>.condensedPicture:nth-child(1){left:21.5%;top:-3%}
.condensedFace[data-faces="3"]>.condensedPicture:nth-child(2){left:-3%;bottom:0}
.condensedFace[data-faces="3"]>.condensedPicture:nth-child(3){right:-3%;bottom:0}
.condensedWhere>svg{width:15px;height:15px;margin-right:5px;vertical-align:-2.5px;fill:currentColor}
.condensedWords{display:block;min-width:0}
.condensedTop{display:flex;align-items:baseline;gap:10px}
.condensedTitle{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.condensedAge{flex:none;font-size:14px;font-weight:500;line-height:20px}
.condensedWhere{display:block;font-size:14px;font-weight:700;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.condensedLine{font-size:15px;font-weight:500;line-height:20px;display:-webkit-box;-webkit-line-clamp:${CONDENSED_MOST_LINES};-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.condensedCard[data-shut] .condensedLine{-webkit-line-clamp:6}
.condensedLine b{font-weight:700}
${markCss}
.condensedMore{display:block;margin-top:2px;font-size:13px;font-weight:700;line-height:18px;opacity:.72}
.condensedOpen{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(127,127,127,.13)}
.condensedOpen svg{width:15px;height:15px}
.condensedCard[data-shut] .condensedOpen{display:none}
.condensedCard[data-waiting] .condensedLine{opacity:.72}
.condensedCard[data-unnamed] .condensedPicture>svg{opacity:0}
.condensedCard[data-unnamed] .condensedTitle{color:transparent;background:linear-gradient(rgba(127,127,127,.24) 0 0) 0 50%/96px 11px no-repeat}
.condensedCard[data-quiet] .condensedLine{min-height:60px;color:transparent;background:linear-gradient(rgba(127,127,127,.2) 0 0) 0 13px/88% 10px no-repeat,linear-gradient(rgba(127,127,127,.2) 0 0) 0 35px/54% 10px no-repeat;animation:condensedBreathe 1.4s ease-in-out infinite alternate}
@keyframes condensedBreathe{to{opacity:.4}}
html:not([data-theme])[data-layout="stage"] .condensedCard{background:rgba(127,127,127,.12);color:transparent;box-shadow:none}
html:not([data-theme])[data-layout="stage"] .condensedFace{opacity:0}
.condensedClose{box-sizing:border-box;width:34px;height:34px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;${both("background", "#fff", "#30302e")};${both("color", "#1a1a1a", "rgba(242,246,252,.94)")};box-shadow:0 0 0 .75px rgba(127,127,127,.24),0 2px 7px rgba(0,0,0,.12);cursor:pointer;transition:transform .5s ${spring}}
.condensedClose:hover{transform:scale(1.06)}
.condensedClose:active{transform:scale(.94);transition-duration:.12s}
.condensedClose svg{width:14px;height:14px}
html[data-card="small"] .condensedClose,html:not([data-card]) .condensedClose{display:none}
.condensedClose[data-layout="stage"]{position:fixed;top:19px;right:14px;z-index:12}
.condensedClose[data-layout="flow"]{margin:2px 4px 8px auto}
html[data-layout="stage"] body>.condensed{position:relative;z-index:11}
html[data-warming] body>:not(.condensed){opacity:0!important}
html[data-warming] body>:not(.condensed),html[data-warming] body>:not(.condensed) *{pointer-events:none!important}
html[data-card="small"]:not([data-folding]):not([data-warming]) body>:not(.condensed),html[data-card="small"]:not([data-folding]):not([data-warming]) body>:not(.condensed) *{visibility:hidden!important;pointer-events:none!important}
html[data-layout="flow"][data-card="small"]:not([data-folding]) body>:not(.condensed):not(script):not(style){position:absolute!important;left:0;right:0;height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}
.condensedGrow{position:fixed;left:0;top:0;z-index:11;pointer-events:none;will-change:transform,width,height;font-family:"Satoshi",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.condensedGround,.condensedClip{position:absolute;inset:0;corner-shape:squircle}
.condensedGround{${glassFill};box-shadow:${glassShade}}
.condensedGrow .condensedCard::after{display:none}
.condensedClip{overflow:hidden}
.condensedFlies{display:inline-block}
.condensedGoing{position:absolute!important;left:0;top:0;margin:0!important;box-sizing:border-box;pointer-events:none}
.condensedGrow .condensedClip .condensedGoing:not(.condensedCard){background:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
.condensedGrow .condensedClip .condensedGoing:not(.condensedCard)::after{display:none!important}
.condensedGrow .condensedCard{width:auto;background:none;box-shadow:none;transition:none}
.condensedGrow .condensedOpen{opacity:0;transition:opacity .14s}
.condensedGrow[data-stage="held"] .condensedClip::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(160,160,160,.16) 50%,transparent 65%);transform:translateX(-100%);animation:condensedSweep 1.5s ease-in-out .35s infinite}
@keyframes condensedSweep{to{transform:translateX(100%)}}
html[data-folding] .condensed{visibility:hidden}
html[data-layout="flow"][data-folding] .condensed{position:absolute;left:0;right:0;top:0}
html[data-folding] body>:not(.condensed){pointer-events:none!important}
html[data-folding="fade"] body>:not(.condensed),html[data-folding="follow"] body>:not(.condensed):not(.placedCards):not(.connectOver),html[data-folding="follow"] .placedCards>*:not(:has([data-morphing])){opacity:0!important;transition:opacity .11s ease-out!important}
html[data-growing="waiting"] body>:not(.condensed){opacity:0!important}
html[data-growing="shown"] body>:not(.condensed){animation:condensedShown .19s ease-out .1s backwards}
@keyframes condensedShown{from{opacity:0}}
@media (prefers-reduced-motion:reduce){.condensedCard[data-quiet] .condensedLine{animation:none}.condensedCard,.condensedClose{transition:none}.condensedCard:hover,.condensedCard:active,.condensedClose:hover,.condensedClose:active{transform:none}}`;

export function condensedHtml(mark: string): string {
  return `<section class="condensed"><button class="condensedCard" type="button" data-waiting data-shut data-quiet data-unnamed><span class="condensedFace"><span class="condensedPicture" data-square>${mark}</span></span><span class="condensedWords"><span class="condensedTop"><span class="condensedTitle">log</span></span><span class="condensedLine" role="status">Opening\u2026</span></span></button><template class="condensedMark">${mark}</template></section>`;
}

export const condensedStart = (layout: "stage" | "flow"): string => `data-card="small" data-layout="${layout}"`;
