export const connectCss = `.connectAsk{width:400px;padding:22px 22px 20px;gap:16px}
.connectAsk .askField{flex:none}
.connectSub{display:flex;align-items:center;gap:7px;white-space:nowrap}
.connectSub>span:last-child{overflow:hidden;text-overflow:ellipsis}
.connectDot{flex:none;width:8px;height:8px;border-radius:50%;background:#8a8a86}
.connectDot[data-tone="good"]{background:#2fa86a}
.connectDot[data-tone="bad"]{background:#ED4245}
.connectDot[data-tone="live"]{background:#3291FF}
.connectWords{font-size:15.5px;font-weight:500;line-height:21px;text-wrap:pretty}
.connectLive{width:var(--connectWidth);padding:14px 14px 12px;gap:11px;cursor:grab}
.connectLive .askButton{min-height:36px;flex:none}
.connectLive[data-room="short"]{width:max(var(--connectWidth),340px);padding:12px;gap:9px}
.connectLive[data-room="short"] .connectStage{width:calc(var(--connectWidth) - 24px);margin:0 auto}
.connectLive[data-room="short"] .connectFoot,.connectLive[data-room="short"] .connectBigger:not([hidden])~.askButton{display:none}
.connectLive[data-room="short"] .connectCover{gap:9px;padding:10px}
.connectLive[data-room="short"] .connectCover .connectWords{font-size:13px;line-height:17px}
.connectLive .glassApp{width:38px;height:38px;border-radius:10px}
.connectLive .glassHead{padding:0 4px}
.connectStage{position:relative;width:100%;aspect-ratio:16/10;border-radius:18px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);overflow:hidden}
.connectPage{position:absolute;inset:0}
.connectPage[data-takes="true"]{cursor:pointer}
.connectKeys{position:absolute;left:50%;top:50%;width:1px;height:1px;padding:0;border:0;opacity:0;resize:none;font-size:16px;pointer-events:none}
.connectCover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center}
.connectCover .connectWords{max-width:38ch;font-size:15.5px;line-height:21px;text-wrap:balance}
.connectCover[hidden],.connectLive [hidden]{display:none}
.connectFoot{display:flex;align-items:center;gap:12px;min-height:18px;padding:0 6px;font-size:13.5px;font-weight:500;line-height:18px}
.connectAddress{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.connectOver{position:fixed;left:0;top:0;z-index:3;overflow:hidden;border-radius:18px;visibility:hidden;pointer-events:none;transform-origin:0 0;color:var(--ink);font-family:"Satoshi",sans-serif}
.connectOver[data-typing="true"]::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2.5px #3291FF}
.connectScreen{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.connectOver[data-shows="rest"]{display:none}
.connectOver[data-shows="wait"] .connectScreen{visibility:hidden}
.connectLoad{position:absolute;inset:0;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;text-align:center;background:radial-gradient(120% 90% at 50% 38%,var(--connectTint),transparent 72%),var(--connectFill);transition:opacity .34s ease-out}
.connectOver[data-shows="live"] .connectLoad{opacity:0}
.connectOver[data-shows="live"] .connectLoad *,.connectOver[data-shows="live"] .connectLoad::before{animation-play-state:paused}
.connectLoad::before{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,var(--connectSheen) 50%,transparent 70%);animation:connectSweep 1.7s cubic-bezier(.45,0,.35,1) infinite}
.connectLoad .glassApp{width:60px;height:60px;border-radius:17px;animation:connectBreathe 1.7s ease-in-out infinite}
.connectLoad .glassApp svg{width:33px;height:33px}
.connectLoad .connectWords{position:relative;max-width:38ch;text-wrap:balance}
.connectOver{container-type:size}
@container (max-height:190px){.connectLoad{gap:9px;padding:10px}.connectLoad .glassApp{width:36px;height:36px;border-radius:10px}.connectLoad .glassApp svg{width:20px;height:20px}.connectLoad .connectWords{font-size:13px;line-height:17px}}
.connectBar{position:relative;width:132px;height:4px;border-radius:2px;background:var(--wellRing);overflow:hidden}
.connectBar::before{content:"";position:absolute;inset:0;width:42%;border-radius:inherit;background:#3291FF;animation:connectSlide 1.25s cubic-bezier(.45,0,.35,1) infinite}
:root{--connectFill:linear-gradient(180deg,#fdfeff,#e9eef4);--connectSheen:rgba(255,255,255,.9)}
html[data-kit-theme="dark"]{--connectFill:linear-gradient(180deg,#2a2e37,#1a1d23);--connectSheen:rgba(255,255,255,.075)}
@keyframes connectSweep{from{transform:translateX(-75%)}to{transform:translateX(75%)}}
@keyframes connectBreathe{50%{transform:scale(1.055)}}
@keyframes connectSlide{from{transform:translateX(-105%)}to{transform:translateX(240%)}}
@media (prefers-reduced-motion:reduce){.connectLoad::before,.connectLoad .glassApp{animation:none}.connectBar::before{animation-duration:3s}}`;
