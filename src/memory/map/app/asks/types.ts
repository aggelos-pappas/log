import type { CardAbout, CardAsk, MapSeeing } from "../../../cardAsks/types";

export type { CardAbout, CardAsk, MapSeeing };

export interface AskOffer {
  about: CardAbout;
  buttons: { label: string; words: string }[];
  placeholder: string;
  replyIn: string | null;
}
