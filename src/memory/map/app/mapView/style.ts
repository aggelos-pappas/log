import { cardRadius } from "../appCard.ts";
import { askedStart } from "../start.ts";

const dark = `html[data-kit-theme="dark"]`;
const ground = askedStart().ground ? "transparent" : "linear-gradient(180deg,#d2d8dc,#eef2f5)";
const nightGround = askedStart().ground ? "transparent" : "linear-gradient(180deg,#0c0f14,#1a1f27)";
const whiteEdge = `content:"";position:absolute;inset:0;padding:1.5px;border-radius:inherit;corner-shape:inherit;background:linear-gradient(180deg,#fff,rgba(255,255,255,0));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none`;

export const mapViewCss = `:root{--mapDot:rgb(20,22,26);--mapGlow:rgba(255,255,255,.2);--mapAir:rgba(70,130,255,.34);--mapGround:${ground};--mapCard:linear-gradient(180deg,#fff,#f6f8fa);--mapCardShadow:0 0 0 .5px rgba(16,32,52,.1),0 1px 2px rgba(16,32,52,.08),0 10px 28px rgba(16,32,52,.13);--mapSoft:rgba(26,26,26,.62)}
${dark}{--mapDot:rgb(236,240,247);--mapGlow:rgba(150,180,255,.1);--mapAir:rgba(96,150,255,.44);--mapGround:${nightGround};--mapCard:linear-gradient(180deg,#31353e,#24272e);--mapCardShadow:0 0 0 .5px rgba(0,0,0,.5),0 10px 28px rgba(0,0,0,.4);--mapSoft:rgba(242,246,252,.66)}
.mapLayer{position:fixed;inset:0;z-index:1;font-family:"Satoshi",sans-serif;color:var(--ink);background:var(--mapGround);overflow:hidden}
.mapLayer[hidden],.lensLayer[hidden],.mapOpenedLayer[hidden],.mapAbout[hidden]{display:none}
.mapGround{position:absolute;inset:0;touch-action:none;cursor:grab}
.mapGround[data-over]{cursor:pointer}
body[data-map-panning],body[data-map-panning] *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}
.mapDots{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.mapNames{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.mapName{position:absolute;left:0;top:0;appearance:none;border:0;display:block;max-width:250px;padding:8px 14px;border-radius:14px;corner-shape:squircle;background:var(--mapCard);box-shadow:var(--mapCardShadow);color:var(--ink);font:600 14px/19px "Satoshi",sans-serif;text-align:left;cursor:pointer;pointer-events:auto;visibility:hidden;contain:layout style;transform-origin:0 0}
.mapName[data-shown="true"]{visibility:visible;will-change:transform,opacity}
.mapNameTitle{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mapNameMore{display:grid;grid-template-rows:0fr;width:0;min-width:100%;opacity:0;transition:grid-template-rows .24s cubic-bezier(.2,.8,.2,1),opacity .18s ease-out}
.mapNameBody{overflow:hidden;min-height:0;display:block;font-weight:500;font-size:12.5px;line-height:17px;color:var(--mapSoft)}
.mapNameInside,.mapNameCount{display:block}
.mapNameInside{padding-top:2px}
.mapNameCount{padding-top:2px;font-variant-numeric:tabular-nums}
.mapName[data-on]{min-width:172px}
.mapName[data-on] .mapNameMore{grid-template-rows:1fr;opacity:1}
.mapPlate{position:absolute;z-index:4;display:flex;align-items:center;gap:2px;padding:4px;border-radius:999px;background:var(--mapCard);box-shadow:var(--mapCardShadow)}
body[data-map-open] canvas:not(.mapDots){visibility:hidden}
body[data-map-open] .screenBack{background:var(--mapCard);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:var(--mapCardShadow)}
.liveCards .cardSlot[data-flat]{overflow:hidden;border-radius:${cardRadius}px;corner-shape:squircle;background:var(--mapCard);box-shadow:var(--mapCardShadow)}
.liveCards .cardSlot[data-flat]>*{background:none!important;box-shadow:none!important}
.mapPlate button{appearance:none;border:0;background:none;color:var(--ink);font:600 14px/20px "Satoshi",sans-serif;border-radius:999px;cursor:pointer;white-space:nowrap}
.mapPlate button:focus-visible,.mapPlate input:focus-visible,.mapName:focus-visible{outline:2px solid #3291FF;outline-offset:-2px}
.mapCrumbs{top:20px;left:50%;transform:translateX(-50%);max-width:min(620px,calc(100vw - 430px))}
.mapCrumbs button{height:34px;padding:0 13px;min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--mapSoft)}
.mapCrumbs button:first-child{flex:none}
.mapCrumbs button+button{position:relative}
.mapCrumbs button+button::before{content:"›";margin-right:11px;margin-left:-6px;color:var(--mapSoft);font-weight:500}
.mapCrumbs button[aria-current]{color:var(--ink)}
.mapCrumbs button:hover{color:var(--ink)}
.mapRail{left:20px;top:50%;transform:translateY(-50%);flex-direction:column}
.mapRail button{display:grid;place-items:center;width:40px;height:40px;padding:0;color:var(--mapSoft)}
.mapRail button:hover{color:var(--ink)}
.mapRail button[aria-pressed="true"]{background:var(--barOn);color:var(--ink);box-shadow:0 1px 4px rgba(13,42,76,.14)}
.mapSearch{bottom:22px;left:50%;transform:translateX(-50%)}
.mapPlate input{appearance:none;border:0;background:none;color:var(--ink);font:500 15px/20px "Satoshi",sans-serif;width:min(300px,62vw);height:38px;padding:0 16px;border-radius:999px;box-sizing:border-box;text-align:center}
.mapPlate input::placeholder{color:var(--mapSoft)}
.mapPlate input::-webkit-search-cancel-button{display:none}
.mapTotal{position:absolute;z-index:3;right:24px;top:31px;font-size:13px;line-height:18px;font-weight:500;color:var(--mapSoft);font-variant-numeric:tabular-nums}
.mapAbout{position:absolute;z-index:3;right:20px;top:20px;width:262px;box-sizing:border-box;padding:16px 18px;border-radius:22px;corner-shape:squircle;background:var(--mapCard);box-shadow:var(--mapCardShadow);display:flex;flex-direction:column;gap:5px}
.mapAboutTitle{font-size:16px;font-weight:700;line-height:21px}
.mapAboutInside{font-size:13.5px;font-weight:500;line-height:19px;color:var(--mapSoft)}
.mapAboutCount{padding-top:7px;font-size:13px;font-weight:500;color:var(--mapSoft);font-variant-numeric:tabular-nums}
.mapNote{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:15px;font-weight:500;color:var(--ink);pointer-events:none}
.mapNote:empty{display:none}
.lensLayer{position:absolute;inset:0;z-index:2;overflow:hidden;touch-action:none;transition:opacity .28s ease-out}
.lensLayer[data-behind]{filter:blur(7px);opacity:.45;pointer-events:none}
.lensLayer[data-dragging],.lensLayer[data-dragging] *{cursor:grabbing!important;user-select:none}
.lensCard{position:absolute;left:0;top:0;width:392px;border-radius:26px;corner-shape:squircle;background:var(--mapCard);box-shadow:0 0 0 .5px rgba(16,32,52,.12),0 5px 14px rgba(16,32,52,.13);cursor:pointer;user-select:none;-webkit-user-select:none}
.lensCard::after{${whiteEdge}}
.lensCard{will-change:transform,opacity;contain:layout style}
.lensCard:not([data-focus]),.lensCard *{corner-shape:round}
.lensCard:not([data-focus]){border-radius:22px}
.lensCard:not([data-focus])::after{display:none}
.lensCard>*{pointer-events:none}
.lensCard[data-focus]{box-shadow:var(--mapCardShadow)}
.lensCard .chatCard{width:auto!important;background:none!important;backdrop-filter:none!important}
.lensCard .chatCard::before,.lensCard .chatCard::after{display:none!important}
.lensCard .chatText{-webkit-line-clamp:6}
.mapOpenedLayer{position:absolute;inset:0;z-index:3;display:grid;place-items:center;padding:84px 20px 92px;overflow:auto;box-sizing:border-box}
.mapOpenedLayer .mapOpened{position:relative;max-width:100%;background:var(--mapCard)!important;box-shadow:var(--mapCardShadow)!important;animation:mapOpen .3s cubic-bezier(.2,.9,.25,1)}
@keyframes mapOpen{from{transform:scale(.94);opacity:0}}
.mapOpened{display:flex;flex-direction:column;gap:14px;width:480px;box-sizing:border-box;padding:18px 20px 20px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.mapOpened .chatCard{width:auto;padding:0;border-radius:0}
.mapOpened .chatText{display:block}
.mapOpenedLines{display:flex;flex-direction:column;gap:6px}
.mapLine{align-self:flex-start;max-width:86%;padding:8px 12px;border-radius:16px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}
.mapLine[data-mine]{align-self:flex-end;background:linear-gradient(180deg,#2c2c2e,#111113);color:#fff}
.mapLineWho{font-size:12px;font-weight:500;color:var(--ink);padding:4px 12px 0}
.mapPlace{font-size:13px;font-weight:500;color:var(--ink)}
.mapEntry .appLogo{background:linear-gradient(160deg,#4a4a55,#23232a)!important}
@media (max-width:1080px){.mapAbout{top:74px;width:236px}}
@media (max-width:760px){.mapLayer[data-cards] .mapRail{opacity:0;pointer-events:none}}
@media (max-width:640px){.mapCrumbs{top:70px;max-width:calc(100vw - 24px)}}
@media (max-width:760px){.mapAbout{display:none}.mapRail{left:10px}.mapRail button{width:36px;height:36px}.mapTotal{right:16px}}
@media (max-width:640px),(max-height:520px){.mapLayer:not([data-deep]) .mapCrumbs{display:none}
.mapSearch{width:210px;height:36px;bottom:12px}.mapSearch input{height:36px;font-size:13px}
.mapRail{padding:3px}.mapRail button{width:30px;height:30px}.mapRail svg{width:16px;height:16px}
.mapNameTitle{font-size:12.5px}}
@media (prefers-reduced-motion:reduce){.mapNameMore,.lensLayer{transition:none}.mapOpenedLayer .mapOpened{animation:none}}`;
