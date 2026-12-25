import type { Html } from "@liquid-dom/core";

const registry = new WeakMap<HTMLElement, Html>();

export function registerCardHtml(element: HTMLElement, html: Html): void {
  registry.set(element, html);
}

export const cardHtmlOf = (element: HTMLElement): Html | undefined => registry.get(element);

export function refreshCardOf(node: Node | null): void {
  let current: Node | null = node;
  while (current) {
    if (current instanceof HTMLElement) {
      const html = registry.get(current);
      if (html) {
        html.refresh();
        return;
      }
    }
    current = current.parentNode;
  }
}
