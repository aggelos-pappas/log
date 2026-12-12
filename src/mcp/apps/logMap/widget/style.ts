import { LOG_MAP_HEIGHT, LOG_MAP_THREAD_WIDTH } from "../types.ts";

export function logMapCss(): string {
  return `html,body{margin:0;padding:0;background:transparent;font:14px/1.4 ui-sans-serif,system-ui,sans-serif;color:#1a1a1a}
#root{position:relative;block-size:${LOG_MAP_HEIGHT}px;border-radius:20px;overflow:hidden;background:#d5dadd}
#root iframe{position:absolute;inset:0;inline-size:100%;block-size:100%;border:0}
html.logKitMounted body>:not(#kit):not(script):not(#logMapLedger):not(.logKitText){display:none!important}
html.logMapInline,html.logMapInline body{inline-size:100%;block-size:100%;min-block-size:${LOG_MAP_HEIGHT}px;overflow:hidden}
html.logMapInline #kit{position:fixed;inset:0;inline-size:100%;block-size:100%}
html.logThreadInline,html.logThreadInline body{inline-size:100%;block-size:100%;min-block-size:${LOG_MAP_HEIGHT}px}
html.logThreadInline #kit{inline-size:100%;max-inline-size:${LOG_MAP_THREAD_WIDTH}px;block-size:100%;margin:0 auto}
html.logCardsInline,html.logCardsInline body{background:transparent!important;block-size:auto!important;overflow:visible!important;scrollbar-width:none}
html.logCardsInline #kit{position:static;inline-size:auto;block-size:auto}
[data-theme="dark"] body{color:#ececec}
[data-theme="dark"] #root{background:var(--logCanvas,#15171a)}
html:has(#root.logCardsRoot),body:has(#root.logCardsRoot){background:transparent!important;overflow:hidden;scrollbar-width:none}
html[data-theme="light"]:has(#root.logCardsRoot),html[data-kit-theme="light"].logCardsInline{color-scheme:only light}
html[data-theme="dark"]:has(#root.logCardsRoot),html[data-kit-theme="dark"].logCardsInline{color-scheme:only dark}
#root.logCardsRoot{block-size:auto;background:transparent;border-radius:0;overflow:visible}
#root.logCardsRoot iframe{position:static;display:block;inline-size:360px;max-inline-size:100%;block-size:200px;border:0}
#root.logThreadRoot{inline-size:${LOG_MAP_THREAD_WIDTH}px;max-inline-size:100%}
.logKitText{position:fixed;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none}
#root p{position:absolute;inset:0;margin:0;display:grid;place-items:center;padding:24px;text-align:center;opacity:.7}
`;
}
