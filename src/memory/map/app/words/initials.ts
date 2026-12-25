const pairs = [["#ff7a59", "#e0425e"], ["#ffa63d", "#e8662a"], ["#f2c230", "#d08a10"], ["#7ccf4e", "#2f9b52"], ["#3fcf9f", "#12857f"], ["#3cc4dc", "#1b7fb8"], ["#5aa2ff", "#2a5fe0"], ["#8b8cff", "#5747d6"], ["#b67bff", "#7f3ccc"], ["#ef7fd6", "#b83a9e"], ["#ff7ea6", "#cf3a6d"], ["#9aa6bd", "#58657f"]] as const;

export function initialsOf(name: string): string {
  const letters = name.split(/[\s_.|/\\-]+/u).map((word) => /[\p{L}\p{N}]/u.exec(word)?.[0]).filter((letter): letter is string => Boolean(letter));
  return (letters.slice(0, 2).join("") || "?").toUpperCase();
}

export function tintOf(name: string): string {
  let sum = 2166136261;
  for (const letter of name.trim().toLowerCase()) sum = Math.imul(sum ^ letter.codePointAt(0)!, 16777619) >>> 0;
  const [top, bottom] = pairs[((sum ^ (sum >>> 15)) >>> 0) % pairs.length]!;
  return `linear-gradient(180deg,${top},${bottom})`;
}
