export const openingCss = `.opening{position:fixed;inset:0;z-index:10;display:grid;place-items:center;padding:24px;pointer-events:none;color:var(--color-text-secondary,#85827b);font:500 15px/21px system-ui,sans-serif;text-align:center;transition:opacity .18s ease-out}
.opening[data-state="landed"],.opening[data-state="idle"],.opening[data-state="held"]{opacity:0}
.openingCard{position:relative;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;width:min(460px,100%);min-height:min(260px,calc(100vh - 48px));padding:28px;border-radius:28px;background:rgba(127,127,127,.09);box-shadow:inset 0 0 0 1px rgba(127,127,127,.2);overflow:hidden}
.openingCard::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(160,160,160,.14) 50%,transparent 65%);transform:translateX(-100%);animation:openingSweep 1.7s ease-in-out infinite}
.opening:not([data-state="loading"]) .openingCard::after{display:none}
.openingAgain{pointer-events:auto;padding:9px 18px;border:0;border-radius:999px;background:var(--color-background-inverse,#4a4843);color:var(--color-text-inverse,#faf9f5);font:600 14px/20px system-ui,sans-serif;cursor:pointer}
.openingAgain:focus-visible{outline:2px solid var(--color-ring-primary,#85827b);outline-offset:2px}
.openingAgain[hidden]{display:none}
@keyframes openingSweep{to{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.openingCard::after{animation:none;display:none}.opening{transition:none}}`;

export const waitNoteCss = `.waitNote{position:fixed;left:50%;bottom:22px;z-index:9;transform:translateX(-50%);max-width:calc(100% - 48px);padding:9px 16px;border-radius:999px;background:#1e1f23;color:#f4f4f5;font:500 13px/1.4 "Satoshi",sans-serif;box-shadow:0 0 0 .75px rgba(255,255,255,.12),0 8px 24px rgba(0,0,0,.28);pointer-events:none}`;

export const openingHtml = `<div class="opening" id="opening" data-state="idle" role="status"><div class="openingCard"><div id="openingWords">Opening\u2026</div><button class="openingAgain" id="openingAgain" type="button" hidden>Try again</button></div></div>`;
