export function peopleCardsCss(): string {
  return `
.lkp{--bg:#ffffff;--sunk:#f6f7f5;--fg:#17191c;--muted:#646a72;--faint:#9aa0a7;--line:#e5e7e3;--accent:#1f6f5c;--accentSoft:#e3f0ec;
--ok:#1e7a45;--okSoft:#e4f3ea;--warn:#9a5b00;--warnSoft:#fbf0dc;--bad:#b4321f;--badSoft:#fbe8e4;--info:#2d5bb8;--infoSoft:#e6eefb;
--violet:#6d4fd8;--violetSoft:#efeafd;--rose:#c2416b;--roseSoft:#fbe9ef;--blue:#2f6fd6;--blueSoft:#e7effc;--teal:#0f8a7e;--tealSoft:#e2f4f1;
--sky:#0a7fb8;--skySoft:#e3f2fa;--green:#1d8a4a;--greenSoft:#e3f4ea;--amber:#b86e00;--amberSoft:#fcf0dc;--discord:#5865f2;--xBg:#111214;--xFg:#ffffff;
--rTag:6px;--rCtl:8px;--rCard:12px;--rWin:16px;
font:14px/1.5 Inter,"Segoe UI",system-ui,sans-serif;color:var(--fg);-webkit-font-smoothing:antialiased}
.lkp.dark{--bg:#171a1c;--sunk:#131618;--fg:#eceeed;--muted:#9ba2a8;--faint:#6c737a;--line:#2a2e31;--accent:#5cc3a6;--accentSoft:#17302a;
--ok:#6fd39a;--okSoft:#15301f;--warn:#f0b45a;--warnSoft:#33270f;--bad:#f19a8a;--badSoft:#3a1c17;--info:#8fb2f5;--infoSoft:#182540;
--violet:#b5a2ff;--violetSoft:#272040;--rose:#f193b2;--roseSoft:#3a1f29;--blue:#8db4ff;--blueSoft:#1b2740;--teal:#6fd6c8;--tealSoft:#15302d;
--sky:#7cc8f0;--skySoft:#142c3a;--green:#7ad69d;--greenSoft:#16301f;--amber:#f5bf66;--amberSoft:#352813;--discord:#8891f7;--xBg:#f1f2f3;--xFg:#111214}
.lkp *{box-sizing:border-box}
.lkp button{font:inherit;color:inherit}
.lkp svg{display:block}
.lkpFrame{background:var(--bg);border:1px solid var(--line);border-radius:var(--rWin);overflow:hidden}
.lkpAv{width:40px;height:40px;border-radius:50%;flex:none;overflow:hidden;display:grid;place-items:center;font:600 14px/1 Inter,system-ui,sans-serif;color:#fff}
.lkpAv img{width:100%;height:100%;object-fit:cover}
.lkpAv.none{background:transparent!important;border:1.5px dashed var(--line);color:var(--faint)}
.lkpAv.lg{width:56px;height:56px;font-size:20px}
.lkpAv.sm{width:20px;height:20px;font-size:9px;border:2px solid var(--bg);margin-left:-6px}
.lkpAv.sm:first-child{margin-left:0}
.lkpStatus{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);white-space:nowrap}
.lkpDot{width:6px;height:6px;border-radius:50%;background:var(--faint);flex:none}
.lkpDot.talking,.lkpDot.followUp{background:var(--ok)}.lkpDot.yourTurn{background:var(--warn)}.lkpDot.new{background:var(--info)}.lkpDot.quiet{background:var(--bad)}.lkpDot.intro{background:var(--violet)}
.lkpLogo{width:14px;height:14px;flex:none;color:var(--muted)}
.lkpLogo.discord{color:var(--discord)}.lkpLogo.x{color:var(--fg)}.lkpLogo.web{color:var(--sky)}.lkpLogo.instagram{color:#d6249f}.lkpLogo.reddit{color:#ff4500}.lkpLogo.linkedin{color:#0a66c2}.lkpLogo.facebook{color:#1877f2}.lkpLogo.slack{color:#611f69}
.lkp.dark .lkpLogo.slack{color:#e8a1e2}
.lkpBtn{border:1px solid var(--accent);background:var(--accent);color:var(--bg)!important;border-radius:var(--rCtl);padding:4px 12px;line-height:24px;font-weight:500;font-size:13px;cursor:pointer;white-space:nowrap}
.lkpBtn:hover{filter:brightness(1.08)}
.lkpBtn:focus-visible,.lkpTab:focus-visible,.lkpRow:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.lkpTag{display:inline-flex;align-items:center;font-size:12px;font-weight:500;border-radius:var(--rTag);padding:2px 8px;background:var(--sunk);color:var(--muted)}
.lkpTag.talking,.lkpTag.followUp{background:var(--okSoft);color:var(--ok)}.lkpTag.yourTurn{background:var(--warnSoft);color:var(--warn)}.lkpTag.new{background:var(--infoSoft);color:var(--info)}.lkpTag.quiet{background:var(--badSoft);color:var(--bad)}.lkpTag.intro{background:var(--violetSoft);color:var(--violet)}

.lkpPerson{display:grid;grid-template-rows:auto auto auto auto minmax(0,1fr);max-height:640px}
.lkpHead{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:16px;align-items:center;padding:20px 20px 16px}
.lkpName{font:500 22px/1.25 "Space Grotesk",Inter,system-ui,sans-serif;margin:0;overflow-wrap:anywhere}
.lkpSub{font-size:14px;color:var(--muted);margin-top:2px}
.lkpIcons{display:flex;gap:4px}
.lkpIb{width:32px;height:32px;border:1px solid var(--line);border-radius:var(--rCtl);display:grid;place-items:center}
.lkpWhy{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;border-top:1px solid var(--line);padding:12px 20px}
.lkpWhy small{display:block;font-size:13px;font-weight:500;color:var(--accent)}
.lkpWhy b{display:block;font-weight:400;font-size:15px}
.lkpWhy span{display:block;font-size:13px;color:var(--muted)}
.lkpGap{border-top:1px solid var(--line);padding:12px 20px;color:var(--muted)}
.lkpFacts{display:flex;flex-wrap:wrap;gap:8px 20px;border-top:1px solid var(--line);padding:12px 20px}
.lkpFact{display:inline-flex;align-items:center;gap:6px}
.lkpFact svg{width:16px;height:16px}
.lkpFact.clock svg{color:var(--sky)}.lkpFact.follow svg{color:var(--teal)}.lkpFact.ring svg,.lkpFact.people svg{color:var(--blue)}
.lkpFact .lkpStatus{font-size:14px;color:var(--fg)}
.lkpTabs{display:flex;gap:4px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:0 16px}
.lkpTab{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:12px 8px;margin-bottom:-1px;border-bottom:2px solid transparent;color:var(--muted);font-weight:500}
.lkpTab svg{width:16px;height:16px}
.lkpTab b{font-weight:500;font-size:12px;line-height:18px;padding:0 6px;border-radius:var(--rTag);background:var(--sunk);border:1px solid var(--line);color:var(--muted)}
.lkpTab[aria-selected=true]{color:var(--fg);border-color:var(--accent)}
.lkpTab[aria-selected=true] svg{color:var(--accent)}
.lkpTab[aria-selected=true] b{background:var(--accentSoft);border-color:transparent;color:var(--accent)}
.lkpPane{overflow-y:auto;overscroll-behavior:contain;padding:16px 20px 20px;display:grid;gap:16px;align-content:start;min-height:0}
.lkpSparse{margin:16px 20px 20px;border:1px dashed var(--line);border-radius:var(--rCard);padding:16px;color:var(--muted);display:grid;gap:12px;justify-items:start}

.lkpFields{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:8px 16px;margin:0;align-items:center}
.lkpFields dt{display:flex;align-items:center;gap:8px;color:var(--muted)}
.lkpFields dd{margin:0}
.lkpChipIcon{width:24px;height:24px;padding:4px;border-radius:var(--rTag);flex:none}
.lkpChipIcon.runs,.lkpChipIcon.role,.lkpChipIcon.told,.lkpChipIcon.promised{color:var(--violet);background:var(--violetSoft)}
.lkpChipIcon.place{color:var(--rose);background:var(--roseSoft)}
.lkpChipIcon.team,.lkpChipIcon.closeness,.lkpChipIcon.common{color:var(--blue);background:var(--blueSoft)}
.lkpChipIcon.followers,.lkpChipIcon.follows{color:var(--teal);background:var(--tealSoft)}
.lkpChipIcon.website,.lkpChipIcon.met{color:var(--sky);background:var(--skySoft)}
.lkpChipIcon.money{color:var(--green);background:var(--greenSoft)}
.lkpChipIcon.groups,.lkpChipIcon.wants{color:var(--amber);background:var(--amberSoft)}
.lkpSect{display:grid;gap:8px;padding-top:16px;border-top:1px solid var(--line)}
.lkpPane>.lkpSect:first-child{border-top:0;padding-top:0}
.lkpSh{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500}
.lkpBio{font-size:15px}
.lkpSrc{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)}
.lkpPost{background:var(--sunk);border-radius:var(--rCtl);padding:12px}
.lkpNoteLine{font-size:13px;color:var(--muted)}

.lkpSum{margin:0}
.lkpGroup{display:flex;gap:8px;align-items:baseline;font-size:12px;font-weight:500;color:var(--muted)}
.lkpGroup span{font-weight:400;color:var(--faint)}
.lkpHl{list-style:none;margin:8px 0 0;padding:0}
.lkpH{display:grid;grid-template-columns:28px minmax(0,1fr);gap:12px;position:relative;padding-bottom:16px}
.lkpH:not(:last-child)::before{content:"";position:absolute;left:13.5px;top:28px;bottom:0;width:1px;background:var(--line)}
.lkpHi{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);border:1px solid var(--line);color:var(--muted)}
.lkpHi svg{width:12px;height:12px}
.lkpHi .lkpLogo{color:inherit}
.lkpHi.x{background:var(--xBg);color:var(--xFg);border-color:transparent}
.lkpHi.discord{background:var(--discord);color:#fff;border-color:transparent}
.lkpHi.next{background:var(--accentSoft);border:1px dashed var(--accent);color:var(--accent)}
.lkpHi.gap{background:transparent;border-style:dashed}
.lkpHb{display:grid;gap:4px;min-width:0;padding-top:4px}
.lkpHt{display:flex;justify-content:space-between;gap:12px}
.lkpHt b{font-weight:500}
.lkpHt time{font-size:12px;color:var(--faint);white-space:nowrap}
.lkpHt time.late{color:var(--bad)}
.lkpH.gap .lkpHt{color:var(--muted)}
.lkpQ{background:var(--sunk);border-radius:var(--rCtl);padding:8px 12px;overflow-wrap:anywhere}
.lkpH.mine .lkpQ{background:var(--accentSoft)}
.lkpHc{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lkpFile{display:inline-flex;align-items:center;gap:6px;font-size:12px;border:1px solid var(--line);border-radius:var(--rTag);padding:2px 8px}
.lkpFile svg{width:12px;height:12px;color:var(--muted)}
.lkpOut{font-size:12px;font-weight:500;color:var(--violet)}

.lkpNl{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.lkpNl li{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.lkpNx{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline}
.lkpNw{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--faint);white-space:nowrap}
.lkpAmt{font-size:13px;font-weight:500;border-radius:var(--rTag);padding:0 6px;background:var(--greenSoft);color:var(--green)}
.lkpAmt.open{background:var(--badSoft);color:var(--bad)}
.lkpGroups{display:flex;flex-wrap:wrap;gap:8px 16px}
.lkpGroups span{display:inline-flex;align-items:center;gap:6px}
.lkpGroups i{width:8px;height:8px;border-radius:50%;background:var(--amber)}

.lkpList{padding:8px}
.lkpListHead{display:grid;gap:12px;padding:8px 8px 12px}
.lkpListTitle{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.lkpListTitle b{font:500 16px/1.3 "Space Grotesk",Inter,system-ui,sans-serif}
.lkpListTitle span{font-size:12px;color:var(--faint)}
.lkpFilters{display:flex;flex-wrap:wrap;gap:4px}
.lkpFilter{font-size:12px;font-weight:500;padding:4px 8px;border-radius:var(--rTag);border:1px solid var(--line);color:var(--muted)}
.lkpFilter.on{background:var(--sunk);color:var(--fg)}
.lkpRows{list-style:none;margin:0;padding:0;display:grid}
.lkpRow{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 8px;border-radius:var(--rCtl)}
button.lkpRow{cursor:pointer}
button.lkpRow:hover{background:var(--sunk)}
.lkpRowName{display:flex;align-items:center;gap:6px;font-weight:500;font-size:15px;min-width:0}
.lkpRowName span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lkpRowLine{font-size:13.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lkpRowEnd{display:grid;justify-items:end;gap:4px;font-size:12px;color:var(--faint)}

.lkpReach{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.lkpCard{background:var(--bg);border:1px solid var(--line);border-radius:var(--rCard);padding:16px;display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px}
.lkpCardBody{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0}
.lkpCardBody p{margin:4px 0 0;max-width:100%;overflow-wrap:anywhere}
.lkpCardBody p b{font-weight:500}
.lkpCardMeta{display:flex;align-items:flex-start;gap:6px;font-size:12.5px;color:var(--muted);max-width:100%;min-width:0;overflow-wrap:anywhere}
.lkpCardMeta svg{margin-top:2px}
.lkpCardBody .lkpBtn{margin-top:auto}
.lkpCardBody .lkpGrow{flex:1;min-height:8px}
@media (max-width:560px){.lkpHead{grid-template-columns:48px minmax(0,1fr)}.lkpIcons{grid-column:1/-1}.lkpWhy{grid-template-columns:1fr}}
.lkpThread{display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;max-height:640px}
.lkpMsgs{overflow-y:auto;overscroll-behavior:contain;border-top:1px solid var(--line);background:var(--sunk);padding:8px 16px 16px;min-height:0}
.lkpDay{display:flex;justify-content:center;margin:12px 0 4px}
.lkpDay span{font-size:12px;font-weight:500;color:var(--muted);background:var(--bg);border:1px solid var(--line);border-radius:var(--rTag);padding:2px 8px}
.lkpMsg{display:grid;justify-items:start;margin-top:8px;max-width:82%}
.lkpMsg.cont{margin-top:2px}
.lkpMsg.mine{justify-items:end;margin-left:auto}
.lkpWho{font-size:12px;font-weight:500;color:var(--muted);margin:0 0 2px 4px}
.lkpBub{background:var(--bg);border:1px solid var(--line);border-radius:var(--rCard);padding:8px 12px;white-space:pre-wrap;overflow-wrap:anywhere;display:grid;gap:6px}
.lkpMsg.mine .lkpBub{background:var(--accent);border-color:var(--accent);color:var(--bg)}
.lkpMsg time{font-size:11px;color:var(--faint);margin:2px 4px 0}
.lkpDraft{border-top:1px solid var(--line);padding:12px 16px 16px;display:grid;gap:8px}
.lkpDraftHead{display:flex;align-items:center;justify-content:space-between;gap:8px}
.lkpDraftHead small{font-size:13px;font-weight:500;color:var(--warn)}
.lkpDraftMsgs{display:grid;gap:4px}
.lkpMsg.draft{margin-top:0}
.lkpMsg.draft .lkpBub{background:var(--warnSoft);border:1px dashed var(--warn);color:var(--fg)}
.lkpDraftActs{display:flex;gap:8px;justify-content:flex-end}
`
}
