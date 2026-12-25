export interface KnownName {
  label: string;
  handle: string | null;
  pictureUrl: string | null;
  mine: boolean;
  server: string | null;
}

export type NameKind = "person" | "role" | "channel";

export interface NameCode {
  kind: NameKind;
  id: string;
}

export type NameBook = Record<string, KnownName | null>;

export interface SpokenText {
  platform: string;
  text: string | null | undefined;
}
