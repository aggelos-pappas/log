import { askField } from "../asks/answer.ts";
import { button, connectHead, part } from "./head.ts";
import { CONNECT_ACCOUNT } from "./types.ts";
import type { ConnectView } from "./types.ts";
import { standingLine, standingTone, whyWords } from "./words.ts";

export function renderConnectAsk(view: ConnectView, signIn: (account: string) => void): HTMLElement {
  const { platform, label, account, accounts, standing } = view;
  const card = part("article", "glassCard connectAsk");
  const head = connectHead(platform);
  head.say(standingLine(view), standing ? standingTone[standing] : "");
  card.append(head.element, part("div", "connectWords", whyWords(view)));
  if (!account) {
    card.append(askField(`Your ${label} username`, (words) => {
      const name = words.replace(/^@/, "");
      if (CONNECT_ACCOUNT.test(name)) signIn(name);
    }));
    return card;
  }
  const choices = part("div", "askButtons");
  if (standing === "signedOut" || standing === "unknown") choices.append(button("Sign in", () => signIn(account), "primary"));
  for (const other of accounts) if (other.account !== account && other.standing !== "stopped" && other.standing !== "signedIn") choices.append(button(`Sign in ${other.account}`, () => signIn(other.account)));
  if (choices.childElementCount) card.append(choices);
  return card;
}
