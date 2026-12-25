import type { AskOffer } from "../asks/types.ts";
import type { ConnectBrowser, ConnectStanding, ConnectView } from "./types.ts";

export const standingWords: Readonly<Record<ConnectStanding, string>> = { signedIn: "Signed in", signedOut: "Signed out", stopped: "Stopped", unknown: "Not checked yet" };
export const standingTone: Readonly<Record<ConnectStanding, string>> = { signedIn: "good", signedOut: "bad", stopped: "bad", unknown: "" };

export function standingLine({ account, standing }: Pick<ConnectView, "account" | "standing">): string {
  return [account, standing ? standingWords[standing] : "Not connected"].filter(Boolean).join(" · ");
}

export type BrowserUse = "signIn" | "yours" | "needsYou" | "working";

export function browserUse({ signIn, ownerDriven, canInteract, phase }: ConnectBrowser): BrowserUse {
  if (signIn) return "signIn";
  if (ownerDriven) return "yours";
  return canInteract || phase === "needsAttention" ? "needsYou" : "working";
}

export const liveTitle = ({ label, browser }: Pick<ConnectView, "label" | "browser">): string => (browser && browserUse(browser) !== "signIn" ? `${label} browser` : `Sign in to ${label}`);

export function whyWords({ label, account, standing, said }: ConnectView): string {
  if (said) return said;
  if (!account || !standing) return `${label} isn't connected yet. Sign in here and log keeps it connected.`;
  if (standing === "signedOut") return `${label} signed you out. Sign in again here to keep it connected.`;
  if (standing === "stopped") return `${label} refused this account's last check, so log won't open it again until you say so in the chat.`;
  return standing === "signedIn" ? `You're signed in to ${label}.` : `log hasn't checked this ${label} account yet.`;
}

export function connectOffer(view: ConnectView): AskOffer {
  return { about: { card: `connect:${view.platform}`, title: liveTitle(view), platform: view.platform, person: null, chatId: null, text: standingLine(view) }, buttons: [], placeholder: "", replyIn: null };
}
