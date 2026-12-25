import { glassCss, solidPiece } from "../../../../mcp/apps/widgetKit/glass.ts";
import { cardRadius } from "../appCard.ts";
import { askedStart } from "../start.ts";
import type { MapTheme } from "./backdrop.ts";
import { waitCss } from "../elements/wait.ts";
import { edgeFadeCss } from "./edgeFade.ts";

const chosen: MapTheme = askedStart().theme ?? "light";
const dark = [chosen === "dark" ? ":root" : `html[data-kit-theme="dark"]`];

const faces = ".chatPicture,.miniPicture,.miniRowPic,.personPicture,.personRoomFace,.personSpeakerPicture,.likePicture,.xPostPicture,.glassFace";
const logos = ".chatBadge,.miniBadge,.glassApp,.appLogo,.chatServerIcon,.personRoomIcon";
const ringOf = (selector: string): string => selector.split(",").map((one) => `${one}::after`).join(",");
const fadingRing = `content:"";position:absolute;inset:-2px!important;padding:2px!important;border-radius:inherit;background:linear-gradient(180deg,#fff,rgba(255,255,255,0))!important;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;z-index:1`;

const onGround = askedStart().ground && chosen === "light" ? ":root{--well:rgba(26,26,26,.045);--wellRing:rgba(26,26,26,.08);--barOn:rgba(26,26,26,.08)}" : "";

const pieces = [".appCard", ".glassCard", ".likeCard", ".chatCard:not(.mapOpened .chatCard)", ".personCard", ".talkCard", ".rowsCard", ".growSurface"];
const onePieceCss = `:root{--pieceTop:${solidPiece.light.top};--pieceBottom:${solidPiece.light.bottom}}
${dark[0]}{--pieceTop:${solidPiece.dark.top};--pieceBottom:${solidPiece.dark.bottom}}
${pieces.map((one) => `:root[data-one-piece] ${one}`).join(",")}{isolation:isolate;background:linear-gradient(180deg,var(--pieceTop),var(--pieceBottom))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:${solidPiece.shade}!important}
:root[data-one-piece] .placedCards>*{overflow:visible!important}
.cardLight{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}`;

export const lookCss = `:root{--ink:#1a1a1a;--well:linear-gradient(180deg,rgba(255,255,255,.58),rgba(255,255,255,.34));--wellRing:rgba(13,42,76,.1);--pictureFill:linear-gradient(180deg,#eaf3ff,#c4dcfb);--pictureInk:#23406b;--panel:rgba(236,244,255,.5);--wait:#a3151b;--waitFill:rgba(255,255,255,.62);--barFill:linear-gradient(180deg,rgba(255,255,255,.7),rgba(255,255,255,.48));--barOn:rgba(255,255,255,.85);--halo:rgba(255,255,255,.85);--leaveFill:#fff;--faceShadow:0 3px 9px rgba(13,42,76,.24);--badgeShadow:0 2px 6px rgba(13,42,76,.24);--shimmer:rgba(255,255,255,.85)}
${dark[0]}{--ink:rgba(242,246,252,.94);--well:linear-gradient(180deg,rgba(60,66,80,.5),rgba(36,40,50,.34));--wellRing:rgba(255,255,255,.1);--pictureFill:linear-gradient(180deg,#46526a,#2b3448);--pictureInk:#e6eefc;--panel:rgba(20,26,38,.5);--wait:#ffb3b4;--waitFill:rgba(237,66,69,.22);--barFill:linear-gradient(180deg,rgba(40,44,54,.72),rgba(24,27,34,.6));--barOn:rgba(255,255,255,.18);--halo:rgba(4,9,20,.85);--leaveFill:#2b2f39;--faceShadow:0 3px 9px rgba(0,0,0,.4);--badgeShadow:0 2px 6px rgba(0,0,0,.4);--shimmer:rgba(255,255,255,.3)}
${onGround}
${glassCss({
  surface: ".appCard, .glassCard, .likeCard, .chatCard:not(.mapOpened .chatCard), .personCard, .talkCard, .rowsCard, .mapOpened, .growSurface",
  inner: ".glassWell, .glassBubble, .glassSheet, .glassFact, .glassLine, .glassButton:not([data-tone='primary'])",
  avatar: ".glassFace, .glassApp",
  primary: ".glassButton[data-tone='primary']",
  dark,
})}
.appCard,.glassCard,.likeCard,.chatCard,.personCard,.talkCard,.rowsCard,.mapOpened,.growSurface{box-shadow:none!important;border-radius:${cardRadius}px;corner-shape:var(--corners,squircle)}
.appCard::after,.glassCard::after,.likeCard::after,.chatCard::after,.personCard::after,.talkCard::after,.rowsCard::after,.mapOpened::after,.growSurface::after{corner-shape:inherit}
${onePieceCss}
:root[data-one-piece] .growSurface,.growSurface{position:absolute;left:0;top:0;pointer-events:none}
[data-morphing][data-morphing][data-morphing][data-morphing]{background:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
[data-morphing][data-morphing][data-morphing]::after{display:none!important}
${faces}{box-shadow:var(--faceShadow)}
${logos}{box-shadow:var(--badgeShadow)!important}
${ringOf(`${faces},${logos}`)}{${fadingRing}}
[data-loading]{background-image:linear-gradient(100deg,transparent 34%,var(--shimmer) 50%,transparent 66%),var(--pictureFill)!important;background-size:260% 100%,100% 100%!important;background-repeat:no-repeat!important;animation:shimmer 1.35s linear infinite}
@keyframes shimmer{from{background-position:100% 0,0 0}to{background-position:0 0,0 0}}
@media (prefers-reduced-motion:reduce){[data-loading]{animation:none}}
${waitCss}
${edgeFadeCss}`;

export const panelGlass = chosen === "dark" ? { r: 0.09, g: 0.09, b: 0.11, a: 0.5 } : { r: 1, g: 1, b: 1, a: 0.42 };

export function applyTheme(): MapTheme {
  document.documentElement.dataset.kitTheme = chosen;
  document.documentElement.style.colorScheme = chosen;
  return chosen;
}
