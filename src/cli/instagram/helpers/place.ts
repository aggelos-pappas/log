import { chatOfSaid, severalChatsLine } from "../../../inbox/saidChat/index.ts";

export type InstagramPlace = { ok: true; label: string; chatId: string; sendTo: string; who: { conversationId?: string; handle?: string } } | { ok: false; detail: string };

export function instagramPlaceOf(account: string, said: string): InstagramPlace {
  const held = chatOfSaid("instagram", account, said);
  if (held.found === "several") return { ok: false, detail: severalChatsLine(said, held.chats) };
  if (held.found === "none") return { ok: true, label: said, chatId: said, sendTo: said, who: /^\d+$/.test(said) ? { conversationId: said } : { handle: said } };
  const { conversationId, title, handle } = held.chat;
  const saidHandle = !!handle && said.replace(/^@/, "").toLowerCase() === handle.toLowerCase();
  return { ok: true, label: handle ? `@${handle}` : title, chatId: conversationId, sendTo: saidHandle ? said : conversationId, who: { conversationId } };
}
