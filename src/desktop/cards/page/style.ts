import { lookCss } from "../../../memory/map/app/look/index.ts";
import { groupFaceCss } from "../../../memory/map/app/cards/groupFace.ts";
import { elementsCss } from "../../../memory/map/app/elements/index.ts";
import { notificationCardCss } from "../../../memory/map/app/screens/notificationCard.ts";
import { wordsCss } from "../../../memory/map/app/words/index.ts";
import { satoshiFaces } from "../../../mcp/apps/mapCards/widget/cardFont.ts";
import { litEdge } from "../../../mcp/apps/widgetKit/glass.ts";

const night = `html[data-kit-theme="dark"]`;

export const desktopCss = `${satoshiFaces}
${lookCss}
${notificationCardCss}
${elementsCss}
${groupFaceCss}
${wordsCss}
:root{--paneTop:rgba(246,250,255,.98);--paneBottom:rgba(226,237,252,.96);--paneRing:rgba(13,42,76,.12);--glow:rgba(17,126,255,.42);--glowFar:rgba(17,126,255,.16);--soft:rgba(13,42,76,.08);--picked:#117eff;--shade:0 10px 26px rgba(13,42,76,.2)}
${night}{--paneTop:rgba(40,46,60,.98);--paneBottom:rgba(21,25,34,.96);--paneRing:rgba(255,255,255,.1);--glow:rgba(17,126,255,.46);--glowFar:rgba(17,126,255,.18);--soft:rgba(255,255,255,.1);--shade:0 10px 28px rgba(0,0,0,.45)}
.glassFace[data-initials]{letter-spacing:-.02em;font-size:calc(var(--face)*.37)}
body{font-family:"Satoshi",sans-serif;color:var(--ink);user-select:none;-webkit-user-select:none;cursor:default}
.stage{position:fixed;display:flex;gap:14px;padding:16px;box-sizing:border-box;align-items:flex-start;flex-direction:row-reverse;right:0;top:0}
.stage[data-place^="top"]{padding-top:48px}
.stage[data-place$="Left"]{flex-direction:row;right:auto;left:0}
.stage[data-place^="bottom"]{top:auto;bottom:0;align-items:flex-end}
.stage[data-place="middle"]{right:50%;top:50%;transform:translate(50%,-50%)}
.pane{position:relative;background:linear-gradient(180deg,var(--paneTop),var(--paneBottom));box-shadow:0 0 0 .75px var(--paneRing),var(--shade)}
.pane::after{${litEdge}}
.pill{display:flex;flex-direction:column;gap:7px;padding:6px;border-radius:999px;flex:none;z-index:20}
.pillButton{position:relative;width:38px;height:38px;border:0;padding:0;border-radius:50%;display:grid;place-items:center;color:inherit;background:var(--soft);cursor:pointer;transition:transform .35s cubic-bezier(.2,.8,.2,1),background .2s}
.pillButton:hover{transform:scale(1.07)}
.pillButton:active{transform:scale(.95)}
.pillButton:focus-visible,.choice:focus-visible,.switch:focus-visible,.textButton:focus-visible{outline:2px solid #3291ff;outline-offset:2px}
.pillLogo svg{width:24px;height:24px;border-radius:6px;display:block}
.pillCog svg{width:20px;height:20px;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.pillCog:hover svg,.pillCog[aria-expanded="true"] svg{transform:rotate(90deg)}
.settings{width:300px;border-radius:26px;padding:18px 20px 16px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;transform-origin:var(--from,top right);animation:settingsIn .28s cubic-bezier(.2,.8,.2,1) both;z-index:15;flex:none}
.settings[data-leaving]{animation:settingsOut .18s ease-in both}
@keyframes settingsIn{from{opacity:0;transform:scale(.4)}}
@keyframes settingsOut{to{opacity:0;transform:scale(.6)}}
.settingsTitle{font-size:18px;line-height:22px;font-weight:700}
.settingsPart{display:flex;flex-direction:column;gap:9px}
.settingsLabel{display:flex;justify-content:space-between;align-items:center;font-size:14px;line-height:20px;font-weight:700}
.choices{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.choice{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;border-radius:12px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px;line-height:15px;font-weight:500}
.choiceScreen{position:relative;display:block;width:100%;height:46px;border-radius:11px;background:var(--soft);box-shadow:inset 0 0 0 1px var(--paneRing);transition:box-shadow .2s}
.choice[aria-checked="true"] .choiceScreen{box-shadow:inset 0 0 0 2px var(--picked)}
.choiceSpot{position:absolute;width:17px;height:11px;border-radius:4px;background:var(--picked)}
.choice[data-look] .choiceScreen{height:38px}
.choice[data-look="light"] .choiceScreen{background:#f2f6fc}
.choice[data-look="dark"] .choiceScreen{background:#1b202b}
.choice[data-look="system"] .choiceScreen{background:linear-gradient(105deg,#f2f6fc 50%,#1b202b 50.5%)}
.switch{position:relative;width:40px;height:24px;border:0;padding:0;border-radius:999px;background:var(--soft);box-shadow:inset 0 0 0 1px var(--paneRing);cursor:pointer;transition:background .2s}
.switch::before{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.switch[aria-checked="true"]{background:var(--picked)}
.switch[aria-checked="true"]::before{transform:translateX(16px)}
.volume{width:100%;margin:2px 0;accent-color:var(--picked);cursor:pointer}
.volume:disabled{opacity:.4}
.textButton{align-self:flex-start;font:inherit;font-size:13px;line-height:18px;font-weight:500;color:inherit;border:0;padding:7px 13px;border-radius:999px;background:var(--soft);cursor:pointer}
.stack{display:grid;align-items:center;justify-items:end;isolation:isolate;padding:0 12px 0 0;margin:26px 0}
.stage[data-place$="Left"] .stack{justify-items:start;padding:0 0 0 12px}
.notice{grid-area:1/1;position:relative;width:340px;z-index:calc(10 - var(--depth));--way:-1;transform:translateX(calc(var(--slot)*54px*var(--way))) scale(calc(1 - var(--depth)*.05));transition:transform .46s cubic-bezier(.2,.8,.2,1),opacity .46s ease;cursor:grab;touch-action:none}
.stage[data-place$="Left"] .notice{--way:1}
.notice[data-unseen="true"]{opacity:0;pointer-events:none}
.noticeMove{position:relative;animation:noticeIn .62s cubic-bezier(.16,.9,.24,1) backwards;transition:scale .4s cubic-bezier(.2,1.3,.3,1);will-change:transform,translate}
.notice[data-held] .noticeMove{scale:1.035}
.heldLight{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;corner-shape:inherit;z-index:-1;pointer-events:none}
@keyframes noticeIn{from{opacity:0;translate:calc(var(--way)*-90px) 0;scale:.94}}
.noticeMove::before{content:"";position:absolute;inset:-58px -66px -66px;z-index:-1;border-radius:50%;pointer-events:none;background:radial-gradient(closest-side,var(--glow) 0%,var(--glow) 42%,var(--glowFar) 74%,transparent 100%)}
.notice:not([data-depth="0"]) .noticeMove::before{opacity:0}
.noticeMove::before{transition:opacity .46s ease}
.stack .notice .glassCard{isolation:isolate;width:100%;max-height:560px;padding:19px 20px;overflow:hidden;background:linear-gradient(180deg,var(--paneTop),var(--paneBottom))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 0 0 .75px var(--paneRing),var(--shade)!important;transition:height .46s cubic-bezier(.2,.8,.2,1)}
.notice .glassCard *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
.notice .glassCard>*{transition:opacity .26s ease}
.notice:not([data-depth="0"]) .glassCard>*{opacity:0}
.notice .glassTitle{pointer-events:none}
.notice .glassTurns{margin-top:12px;gap:0}
.notice .glassSheet+.glassSheet{margin-top:-7px}
.stack .notice .glassSheet{width:max-content;max-width:246px;min-width:0;background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.86))!important}
${night} .stack .notice .glassSheet{background:linear-gradient(180deg,#39414f,#2a313d)!important}
.notice .glassButtons{margin:16px -4px 0}
.notice .glassButton{height:42px;font-size:15px}
.notice[data-depth="0"] .glassApp{cursor:pointer;transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.notice[data-depth="0"] .glassApp:hover{transform:scale(1.18)}
.notice[data-held]{cursor:grabbing}
.notice[data-thrown]{transition:transform .34s cubic-bezier(.3,.1,.6,1),opacity .34s ease;opacity:0!important}
.notice[data-leaving]{transition:opacity .9s ease-in;opacity:0!important;pointer-events:none}
@media (prefers-reduced-motion:reduce){.noticeMove,.settings{animation-duration:.01s}.notice,.notice .glassCard{transition-duration:.01s!important}}`;
