export type MarkTone = "missed";

export interface LineMark {
  icon: string;
  words: string;
  tone?: MarkTone;
  load?: () => Promise<string | null>;
}

export interface SentLine {
  text: string;
  marks: LineMark[];
}

export const markCss = `.sentMark{white-space:normal}
.sentMarkIcon{display:inline-grid;place-items:center;width:1.5em;height:1.5em;margin:0 .4em 0 0;border-radius:.45em;vertical-align:-.36em;background:rgba(127,127,127,.2) center/cover no-repeat;overflow:hidden}
.sentMarkIcon svg{width:1em;height:1em;fill:currentColor}
.sentMarkIcon[data-tone="missed"]{background-color:#e5484d;color:#fff}
.sentMark+.sentMark::before{content:"\\00b7";margin:0 .4em}`;
