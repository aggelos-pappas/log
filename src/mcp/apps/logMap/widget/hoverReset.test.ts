import { describe, expect, test } from "bun:test";
import { resetMapHoverOnViewChange } from "./hoverReset.ts";

type Dom = { window: { document: Document } };
const { JSDOM } = (await import("jsdom" as string)) as { JSDOM: new (html: string) => Dom };

const page = `<div aria-label="Sort the map"><button id="time" type="button">Time</button></div><div role="group" aria-label="Map" id="map"></div>`;

function countClears(doc: Document): { count: () => number } {
  let cleared = 0;
  doc.getElementById("map")?.addEventListener("pointerleave", () => {
    cleared += 1;
  });
  return { count: () => cleared };
}

describe("resetMapHoverOnViewChange", () => {
  test("a view-rail click clears the map hover", () => {
    const doc = new JSDOM(page).window.document;
    const cleared = countClears(doc);
    resetMapHoverOnViewChange(doc);
    doc.getElementById("time")?.click();
    expect(cleared.count()).toBe(1);
  });

  test("a click outside the view rail leaves the hover alone", () => {
    const doc = new JSDOM(page).window.document;
    const cleared = countClears(doc);
    resetMapHoverOnViewChange(doc);
    doc.getElementById("map")?.click();
    expect(cleared.count()).toBe(0);
  });

  test("stopping it removes the listener", () => {
    const doc = new JSDOM(page).window.document;
    const cleared = countClears(doc);
    const stop = resetMapHoverOnViewChange(doc);
    stop();
    doc.getElementById("time")?.click();
    expect(cleared.count()).toBe(0);
  });
});
