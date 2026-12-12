import { readFileSync } from "node:fs";

const faces: [string, string][] = [["satoshiMedium", "100 550"], ["satoshiBold", "551 750"], ["satoshiBlack", "751 1000"]];
let inlined: string | null = null;

export function satoshiFaces(): string {
  inlined ??= faces.map(([file, weight]) => `@font-face{font-family:"Satoshi";src:url(data:font/woff;base64,${readFileSync(new URL(`./fonts/${file}.woff`, import.meta.url)).toString("base64")}) format("woff");font-weight:${weight};font-display:block}`).join("");
  return inlined;
}

export const satoshiStack = `"Satoshi",sans-serif`;
