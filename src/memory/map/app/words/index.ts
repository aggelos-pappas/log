import { api } from "../api.ts";
import { imageUrl } from "../cards/imageUrl.ts";
import { attachMiniProfile } from "../cards/miniProfile.ts";
import { codeSource, codesIn, kindOfMark } from "./codes.ts";
import { known, timeText } from "./plain.ts";
import type { NameBook, NameCode, SpokenText } from "./types.ts";

export const wordsCss = `.wordMention{padding:0 4px;border-radius:6px;background:rgba(88,101,242,.17);color:#3a43b5;font-weight:700;box-decoration-break:clone;-webkit-box-decoration-break:clone;white-space:nowrap}
.wordMention[data-person],.wordMention[data-chat]{cursor:pointer}
.wordMention[data-mine]{background:rgba(250,168,26,.3);color:#6b4100}
.wordEmoji{display:inline-block;width:1.4em;height:1.4em;margin:0 1px;vertical-align:-.32em;object-fit:contain}
.wordEmoji[data-large]{width:2.6em;height:2.6em}
.wordCode{padding:1px 5px;border-radius:6px;background:rgba(13,42,76,.1);font:500 .88em/1.45 ui-monospace,"Cascadia Code",Consolas,monospace;overflow-wrap:anywhere;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.wordCode[data-block]{white-space:pre-wrap}
.wordQuote{padding-left:9px;box-shadow:inset 3px 0 0 rgba(13,42,76,.24);box-decoration-break:clone;-webkit-box-decoration-break:clone}
.wordHidden{border-radius:6px;background:rgba(13,42,76,.78);color:transparent}
.wordTime{padding:0 4px;border-radius:6px;background:rgba(13,42,76,.08)}
.wordLink{color:#1457c4;text-decoration:none;overflow-wrap:anywhere}
.wordSmall{font-size:.86em}
html[data-kit-theme="dark"] .wordMention{background:rgba(88,101,242,.42);color:#dfe2ff}
html[data-kit-theme="dark"] .wordMention[data-mine]{background:rgba(250,168,26,.3);color:#ffe0a8}
html[data-kit-theme="dark"] .wordCode,html[data-kit-theme="dark"] .wordTime{background:rgba(255,255,255,.13)}
html[data-kit-theme="dark"] .wordQuote{box-shadow:inset 3px 0 0 rgba(255,255,255,.3)}
html[data-kit-theme="dark"] .wordHidden{background:rgba(255,255,255,.6)}
html[data-kit-theme="dark"] .wordLink{color:#9cc6ff}`;

const waitMs = 1500;

const inlineSource = [
  "```(?:[\\w+-]*\\n)?(?<block>[\\s\\S]+?)```",
  "`(?<code>[^`\\n]+)`",
  codeSource,
  String.raw`\[(?<linkWords>[^\]\n]+)\]\(<?(?<linkTo>https?:\/\/[^\s)>]+)>?\)`,
  String.raw`(?<link>https?:\/\/[^\s<>]+)`,
  String.raw`(?<all>@everyone|@here)\b`,
  String.raw`\*\*(?<bold>[\s\S]+?)\*\*`,
  String.raw`__(?<under>[\s\S]+?)__`,
  String.raw`~~(?<struck>[\s\S]+?)~~`,
  String.raw`\|\|(?<hidden>[\s\S]+?)\|\|`,
  String.raw`(?<![\w*])\*(?![\s*])(?<slant>[^*\n]+?)(?<!\s)\*(?![\w*])`,
  String.raw`(?<![\w_])_(?![\s_])(?<lean>[^_\n]+?)(?<!\s)_(?![\w_])`,
].join("|");

const cutCode = /<(?:[@#]|a?:|t:)[^>\s]*$/;
const brokenLetter = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const onlyEmoji = /^(?:\s*<a?:\w+:\d+>\s*)+$/;

export async function gatherNames(said: readonly SpokenText[]): Promise<void> {
  const wanted = new Map<string, Map<string, NameCode>>();
  for (const { platform, text } of said) {
    for (const code of codesIn(text)) {
      if (code.kind === "role" || known.has(code.id)) continue;
      const codes = wanted.get(platform) ?? new Map<string, NameCode>();
      codes.set(code.id, code);
      wanted.set(platform, codes);
    }
  }
  const asked = [...wanted].map(async ([platform, codes]) => {
    const { names } = await api<{ names: NameBook }>("/api/names", { method: "POST", body: { platform, codes: [...codes.values()] } });
    for (const [id, name] of Object.entries(names)) known.set(id, name);
  });
  await Promise.race([Promise.all(asked.map((one) => one.catch(() => undefined))), new Promise((resolve) => setTimeout(resolve, waitMs))]);
}

function word(className: string, content: string | Node[], tag = "span"): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...(typeof content === "string" ? [content] : content));
  return element;
}

function mentionOf(mark: string, id: string, label: string | undefined, platform: string): HTMLElement {
  const kind = kindOfMark(mark);
  const name = known.get(id);
  const sign = kind === "channel" ? "#" : "@";
  const shown = label || name?.label || (kind === "channel" ? "channel" : kind === "role" ? "role" : "someone");
  const element = word("wordMention", `${sign}${shown.replace(/^[@#]/, "")}`);
  if (name?.mine) element.dataset.mine = "";
  if (kind === "channel" && name) element.dataset.chat = `${platform}:${id}`;
  if (kind !== "person" || !name || name.mine) return element;
  element.dataset.person = `${platform}:${id}`;
  attachMiniProfile(element, { name: name.label, handle: name.handle, pictureUrl: name.pictureUrl, verified: null, followers: null, followsYou: null }, platform, { underline: true });
  return element;
}

function emojiOf(name: string, id: string, moving: boolean, large: boolean): HTMLElement {
  const image = Object.assign(document.createElement("img"), { className: "wordEmoji", alt: `:${name}:`, src: imageUrl(`https://cdn.discordapp.com/emojis/${id}.${moving ? "gif" : "webp"}?size=96`) });
  if (large) image.dataset.large = "";
  image.addEventListener("error", () => image.replaceWith(`:${name}:`), { once: true });
  return image;
}

function linkOf(href: string, words: string | Node[]): HTMLElement {
  return Object.assign(word("wordLink", words, "a"), { href, target: "_blank", rel: "noopener noreferrer" });
}

function inline(text: string, platform: string, large: boolean): Node[] {
  const nodes: Node[] = [];
  const plain = (words: string) => {
    if (words) nodes.push(document.createTextNode(words));
  };
  const within = (words: string) => inline(words, platform, false);
  let from = 0;
  for (const match of text.matchAll(new RegExp(inlineSource, "g"))) {
    plain(text.slice(from, match.index));
    from = match.index + match[0].length;
    const found = match.groups!;
    if (found.block) {
      const block = word("wordCode", found.block.replace(/\n$/, ""));
      block.dataset.block = "";
      nodes.push(block);
    } else if (found.code) nodes.push(word("wordCode", found.code));
    else if (found.mark) nodes.push(mentionOf(found.mark, found.id!, found.label, platform));
    else if (found.emoji) nodes.push(emojiOf(found.emoji, found.emojiId!, Boolean(found.moving), large));
    else if (found.when) nodes.push(word("wordTime", timeText(Number(found.when), found.style ?? "f")));
    else if (found.command) nodes.push(word("wordMention", `/${found.command}`));
    else if (found.guide) nodes.push(word("wordMention", `#${found.guide}`));
    else if (found.linkTo) nodes.push(linkOf(found.linkTo, within(found.linkWords!)));
    else if (found.link) nodes.push(linkOf(found.link, found.link.replace(/^https?:\/\/(?:www\.)?/, "")));
    else if (found.all) nodes.push(word("wordMention", found.all));
    else if (found.bold) nodes.push(word("", within(found.bold), "strong"));
    else if (found.under) nodes.push(word("", within(found.under), "u"));
    else if (found.struck) nodes.push(word("", within(found.struck), "s"));
    else if (found.hidden) nodes.push(word("wordHidden", found.hidden));
    else nodes.push(word("", within(found.slant ?? found.lean ?? ""), "em"));
  }
  plain(text.slice(from));
  return nodes;
}

function lineOf(line: string, platform: string): Node[] {
  const quoted = /^>\s+(.*)$/.exec(line)?.[1];
  if (quoted !== undefined) return [word("wordQuote", inline(quoted, platform, false))];
  const heading = /^#{1,3}\s+(.*)$/.exec(line)?.[1];
  if (heading !== undefined) return [word("", inline(heading, platform, false), "strong")];
  const small = /^-#\s+(.*)$/.exec(line)?.[1];
  if (small !== undefined) return [word("wordSmall", inline(small, platform, false))];
  return inline(line, platform, false);
}

export function wordsOf(text: string, platform: string): Node[] {
  const whole = text.replace(cutCode, "…").replace(brokenLetter, "");
  if (onlyEmoji.test(whole)) return inline(whole, platform, true);
  if (whole.includes("```")) return inline(whole, platform, false);
  return whole.split("\n").flatMap((line, index) => [...(index ? [document.createTextNode("\n")] : []), ...lineOf(line, platform)]);
}

export function sayWords(element: HTMLElement, text: string, platform: string): HTMLElement {
  element.replaceChildren(...wordsOf(text, platform));
  return element;
}
