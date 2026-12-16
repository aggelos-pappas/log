import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { cssUrl } from "./imageUrl.ts";
import { attachMiniProfile } from "./miniProfile.ts";
import type { CardPerson, PersonContextCard } from "./types.ts";

export const personContextCss = `.personCard{position:relative;display:flex;flex-direction:column;gap:12px;width:460px;box-sizing:border-box;padding:16px 18px 18px 16px;border-radius:28px;color:#fff;font-family:"Satoshi",sans-serif;pointer-events:auto}
.personHead{display:grid;grid-template-columns:48px minmax(0,1fr) auto;column-gap:14px;align-items:center}
.personName{font-size:16px;font-weight:700;line-height:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.personHow{font-size:13px;font-weight:500;line-height:18px;color:rgba(235,235,245,.6);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.personWaiting{font-size:12px;font-weight:700;line-height:16px;padding:4px 10px;border-radius:999px;color:#ffb3b4;background:rgba(237,66,69,.18);box-shadow:inset 0 0 0 .75px rgba(237,66,69,.45);white-space:nowrap}
.personQuote{position:relative;padding:10px 13px 11px;border-radius:16px 16px 16px 6px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.personQuoteBy{display:block;font-size:12px;font-weight:700;line-height:16px;color:rgba(235,235,245,.6)}
.personQuoteText{display:block;margin-top:2px;font-size:15px;font-weight:500;line-height:20px;overflow-wrap:anywhere}
.personFacts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.personFact{padding:9px 12px 10px;border-radius:14px;background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.personFact:only-child,.personFact:last-child:nth-child(odd){grid-column:1 / -1}
.personFactLabel{display:block;font-size:12px;font-weight:700;line-height:16px;color:rgba(235,235,245,.6)}
.personFactValue{display:block;margin-top:2px;font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere}
.personRooms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.personRoom{display:grid;grid-template-columns:32px minmax(0,1fr);column-gap:10px;align-items:center;padding:8px 12px 8px 8px;border-radius:14px;background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.personRoom:only-child,.personRoom:last-child:nth-child(odd){grid-column:1 / -1}
.personRoomIcon{position:relative;width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.12) center/cover no-repeat;display:grid;place-items:center;font-size:13px;font-weight:700;color:rgba(255,255,255,.85)}
.personRoomServer{display:block;font-size:14px;font-weight:700;line-height:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.personRoomFaces{position:relative;width:32px;height:32px}
.personRoomFace{position:absolute;width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.16) center/cover no-repeat;box-shadow:0 0 0 2px rgba(22,22,26,.95);display:grid;place-items:center;font-size:10px;font-weight:700;color:rgba(255,255,255,.85)}
.personRoomFace:nth-child(1){left:0;top:0}
.personRoomFace:nth-child(2){right:0;bottom:0}
.personRoomKind{display:block;font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:rgba(235,235,245,.45)}
.personRoomChannel{display:block;font-size:12px;font-weight:500;line-height:16px;color:rgba(235,235,245,.6);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.personSpeaker{display:grid;grid-template-columns:28px minmax(0,1fr);column-gap:10px;align-items:start}
.personSpeakerPicture{position:relative;width:28px;height:28px;margin-top:2px;border-radius:50%;background:rgba(255,255,255,.14) center/cover no-repeat;display:grid;place-items:center;font-size:12px;font-weight:700;color:rgba(255,255,255,.8)}`;

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function initialOf(name: string): string {
  return name.replace(/^[^\p{L}\p{N}]+/u, "").slice(0, 1).toUpperCase() || "?";
}

function speakerPicture(url: string | null, name: string): HTMLElement {
  const picture = part("div", "personSpeakerPicture", url ? "" : initialOf(name));
  if (url) picture.style.backgroundImage = cssUrl(url);
  return picture;
}

function spoken(url: string | null, name: string, body: HTMLElement[]): HTMLElement {
  const row = part("div", "personSpeaker");
  const words = part("div", "");
  words.append(...body);
  row.append(speakerPicture(url, name), words);
  return row;
}

function avatarOf(card: PersonContextCard): HTMLElement {
  const avatar = part("div", "chatAvatar");
  const picture = part("div", "chatPicture", card.person.pictureUrl ? "" : initialOf(card.person.name));
  if (card.person.pictureUrl) picture.style.backgroundImage = cssUrl(card.person.pictureUrl);
  avatar.append(picture);
  const brand = PLATFORM_BRANDS.find((one) => one.platform === card.platform);
  if (brand) {
    const badge = part("div", "chatBadge");
    badge.style.setProperty("--brand", brand.background);
    badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
    avatar.append(badge);
  }
  return avatar;
}

export function renderPersonContext(card: PersonContextCard): HTMLElement {
  const element = part("article", "personCard");
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;

  const head = part("div", "personHead");
  const words = part("div", "");
  const person: CardPerson = { name: card.person.name, handle: card.person.handle, pictureUrl: card.person.pictureUrl, verified: null, followers: null, followsYou: null };
  const nameEl = part("div", "personName", card.person.name);
  attachMiniProfile(nameEl, person, card.platform, { underline: true });
  words.append(nameEl);
  const handle = card.person.handle && card.person.handle !== card.person.name ? `@${card.person.handle.replace(/^@/, "")}` : null;
  const how = [handle, card.how].filter(Boolean).join(" · ");
  if (how) {
    const howEl = part("div", "personHow", how);
    attachMiniProfile(howEl, person, card.platform, { underline: true });
    words.append(howEl);
  }
  head.append(avatarOf(card), words);
  if (card.person.waitingOnYou) head.append(part("span", "personWaiting", "Waiting on you"));
  element.append(head);

  if (card.said) {
    const quote = part("div", "personQuote");
    const quoteBy = part("span", "personQuoteBy", `${card.person.name} said`);
    attachMiniProfile(quoteBy, person, card.platform, { underline: true });
    quote.append(spoken(card.person.pictureUrl, card.person.name, [quoteBy, part("span", "personQuoteText", card.said.text)]));
    element.append(quote);
  }

  if (card.facts.length) {
    const facts = part("div", "personFacts");
    for (const fact of card.facts) {
      const well = part("div", "personFact");
      const byOwner = fact.by === "owner";
      well.append(spoken(byOwner ? card.ownerPictureUrl : card.person.pictureUrl, byOwner ? "You" : card.person.name, [part("span", "personFactLabel", fact.label), part("span", "personFactValue", fact.value)]));
      facts.append(well);
    }
    element.append(facts);
  }

  if (card.rooms.length) {
    const rooms = part("div", "personRooms");
    for (const room of card.rooms) {
      const block = part("div", "personRoom");
      const words = part("div", "");
      if (room.server) {
        const icon = part("div", "personRoomIcon", room.serverIconUrl ? "" : initialOf(room.server));
        if (room.serverIconUrl) icon.style.backgroundImage = cssUrl(room.serverIconUrl);
        words.append(part("span", "personRoomKind", "Server"), part("span", "personRoomServer", room.server), part("span", "personRoomChannel", `#${room.name} · ${room.others + 2} people`));
        block.append(icon, words);
      } else {
        const faces = part("div", "personRoomFaces");
        const shown = [{ name: card.person.name, pictureUrl: card.person.pictureUrl }, ...room.members].slice(0, 2);
        for (const member of shown) {
          const face = part("div", "personRoomFace", member.pictureUrl ? "" : initialOf(member.name));
          if (member.pictureUrl) face.style.backgroundImage = cssUrl(member.pictureUrl);
          faces.append(face);
        }
        const named = room.members.map((member) => member.name);
        const rest = Math.max(0, room.others - named.length);
        const who = ["You", card.person.name, ...named].join(", ") + (rest ? ` +${rest}` : "");
        words.append(part("span", "personRoomKind", "Group chat"), part("span", "personRoomServer", room.name), part("span", "personRoomChannel", who));
        block.append(faces, words);
      }
      rooms.append(block);
    }
    element.append(rooms);
  }
  return element;
}
