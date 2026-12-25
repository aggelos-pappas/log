export const asksCss = `.cardAsk,.askThread{display:flex;flex-direction:column;gap:10px;color:var(--ink);font-family:"Satoshi",sans-serif;cursor:default}
.cardAsk{margin-top:2px}
.askThread[hidden]{display:none}
.askBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.talkCard[data-replies] .talkLine:nth-last-child(n+7){display:none}
.talkCard[data-replies] .talkLine:nth-last-child(6) .personSpeakerPicture{visibility:visible}
.talkCard[data-replies] .talkWords{-webkit-line-clamp:4}
.askButtons{display:flex;flex-wrap:wrap;gap:8px}
.askButton{appearance:none;flex:none;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 15px;border:0;border-radius:20px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);font:700 14px/20px "Satoshi",sans-serif;cursor:pointer}
.askButton[data-tone="primary"]{background:#0a6fe8;box-shadow:none;color:#fff}
.askButton:focus-visible,.askRow:focus-visible,.askSend:focus-visible{outline:2px solid #0a6fe8;outline-offset:2px}
.askField{flex:1 1 170px;min-width:0;display:flex;align-items:center;gap:4px;height:40px;margin:0;padding:0 4px 0 15px;box-sizing:border-box;border-radius:20px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.askCard>.askField{flex:none}
.askField:focus-within{box-shadow:inset 0 0 0 2px #0a6fe8}
.askField input{flex:1;min-width:0;height:100%;padding:0;border:0;outline:0;background:none;color:var(--ink);font:500 16px/20px "Satoshi",sans-serif}
.askField input::placeholder{color:var(--ink);opacity:.74}
[data-html-in-canvas-host] .askField input,[data-html-in-canvas-host] .askDraft textarea{user-select:text;-webkit-user-select:text}
.askSend{appearance:none;flex:none;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:#0a6fe8;color:#fff;cursor:pointer}
.askSend svg{width:18px;height:18px}
.askSaid{align-self:flex-end;max-width:92%;box-sizing:border-box;padding:9px 13px 10px;border-radius:17px 17px 6px 17px;background:#0a6fe8;color:#fff;font-size:14.5px;font-weight:500;line-height:20px;overflow-wrap:anywhere;white-space:pre-wrap}
.askState{padding:0 3px;font-size:13px;font-weight:500;line-height:18px;overflow-wrap:anywhere}
.askAnswer{display:flex;flex-direction:column;gap:8px}
.askCard{display:flex;flex-direction:column;gap:9px;padding:13px 14px 14px;border-radius:20px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.askParts{display:flex;flex-direction:column;gap:10px}
.askParts>.askField{flex:none}
.askParts:empty,.askBar[hidden],.askWrite[hidden],.askReplies[hidden]{display:none}
.askReplyWords{flex:1;min-width:0;font-size:14.5px;font-weight:500;line-height:20px;overflow-wrap:anywhere;white-space:pre-wrap}
.askLeadText{display:flex;align-items:center;gap:11px}
.askLeadText .askText{min-width:0}
.askChartBox{display:flex;flex-direction:column;gap:3px}
.askFigure{font-size:24px;font-weight:700;line-height:30px}
.askChart{display:block;width:100%;height:auto;overflow:visible}
.askAxis{display:flex;justify-content:space-between;font-size:12px;font-weight:500;line-height:16px}
.shownCard{position:relative;display:flex;flex-direction:column;gap:13px;width:460px;box-sizing:border-box;padding:16px 18px 18px 16px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.shownHead{display:flex;align-items:center;gap:14px}
.shownWords{flex:1;min-width:0}
.shownTitle{font-size:16px;font-weight:700;line-height:21px;overflow-wrap:anywhere}
.shownCard .personHow{white-space:normal}
.shownProgress{height:5px;margin-top:8px;border-radius:3px;background:linear-gradient(90deg,#0a6fe8 var(--done),var(--wellRing) var(--done))}
.askTitle{font-size:16px;font-weight:700;line-height:21px}
.askUnder,.askRowDetail,.askDraftTo{font-size:13px;font-weight:500;line-height:18px}
.askHeading,.askPairLabel{font-size:12px;font-weight:700;line-height:18px}
.askText{font-size:14.5px;font-weight:500;line-height:21px;white-space:pre-wrap;overflow-wrap:anywhere}
.askNote{font-size:13.5px;font-weight:500;line-height:19px}
.askLink{color:#1457c4;font-size:14px;font-weight:700;line-height:20px;text-decoration:none;overflow-wrap:anywhere}
.askRows{display:flex;flex-direction:column;gap:6px}
.askRow{appearance:none;display:flex;align-items:center;gap:10px;width:100%;min-height:42px;box-sizing:border-box;padding:7px 12px;border:0;border-radius:14px;background:var(--barFill);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);font-family:"Satoshi",sans-serif;text-align:left}
button.askRow{cursor:pointer}
.askRow[data-on]{box-shadow:inset 0 0 0 1.5px #0a6fe8}
.askRowWords{flex:1;min-width:0;display:flex;flex-direction:column}
.askRowTitle{font-size:14.5px;font-weight:700;line-height:20px;overflow-wrap:anywhere}
.askRowDetail{overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.askRowEnd{flex:none;font-size:13px;font-weight:500}
.askNumber{flex:none;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:rgba(10,111,232,.16);font-size:12px;font-weight:700;line-height:20px;text-align:center}
.askButton[data-tone="primary"] .askNumber{background:rgba(255,255,255,.26)}
.askRow .chatAvatar,.askRow .chatPicture{width:32px;height:32px}
.askRow .chatPicture{font-size:14px}
.askRow .chatBadge{width:15px;height:15px;border-radius:5px}
.askRow .chatBadge svg{width:9px;height:9px}
.askPairs{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 12px}
.askPairValue{font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere}
.askTable{border-collapse:collapse;font-size:13px;line-height:18px}
.askTable th,.askTable td{padding:4px 10px 4px 0;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.askDivider{height:1px;background:var(--wellRing)}
.askPictures{display:flex;flex-wrap:wrap;gap:6px}
.askPicture{position:relative;width:96px;height:96px;border-radius:12px;background:var(--pictureFill) center/cover no-repeat;overflow:hidden}
.askDraft{display:flex;flex-direction:column;gap:5px}
.askDraft textarea{width:100%;box-sizing:border-box;margin:0;padding:10px 13px;border:0;outline:0;border-radius:14px;resize:none;background:var(--barFill);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);font:500 15px/21px "Satoshi",sans-serif}
.askDraft textarea:focus{box-shadow:inset 0 0 0 2px #0a6fe8}
html[data-kit-theme="dark"] .askLink{color:#9cc6ff}
.glassCard .cardAsk{margin-top:14px}`;
