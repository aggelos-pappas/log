import type { LogMapGrouping } from "./types.ts";

const dots = (points: readonly (readonly [number, number, number])[]): string => points.map(([x, y, radius]) => `<circle cx="${x}" cy="${y}" r="${radius}"/>`).join("");

const shapes: Readonly<Record<LogMapGrouping, string>> = {
  topics: dots([[10, 10, 1.5], [10, 5.6, 1.3], [13.8, 7.8, 1.3], [13.8, 12.2, 1.3], [10, 14.4, 1.3], [6.2, 12.2, 1.3], [6.2, 7.8, 1.3], [10, 1.9, 0.9], [17, 5.9, 0.9], [17, 14.1, 0.9], [10, 18.1, 0.9], [3, 14.1, 0.9], [3, 5.9, 0.9]]),
  time: dots([[3, 13, 1.2], [3, 9.8, 1.2], [7.7, 13, 1.2], [7.7, 9.8, 1.2], [7.7, 6.6, 1.2], [12.3, 13, 1.2], [17, 13, 1.2], [17, 9.8, 1.2], [17, 6.6, 1.2], [17, 3.4, 1.2]]) + `<rect x="1.5" y="16" width="17" height="1.1" rx=".55"/>`,
  apps: dots([[5, 5, 1.4], [8.2, 5, 1.4], [5, 8.2, 1.4], [8.2, 8.2, 1.4], [15, 5, 1.4], [15, 8.2, 1.4], [5, 15, 1.4], [8.2, 15, 1.4], [15, 15, 1.4], [12, 15, 1.4]]),
  people: `<circle cx="10" cy="6.4" r="3.3"/><path d="M3.6 17c.5-3.7 3-5.7 6.4-5.7s5.9 2 6.4 5.7c0 .5-.4.8-.9.8H4.5c-.5 0-.9-.3-.9-.8z"/>`,
};

export function railIcon(grouping: LogMapGrouping): SVGElement {
  const holder = document.createElement("div");
  holder.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true">${shapes[grouping]}</svg>`;
  return holder.firstElementChild as SVGElement;
}
