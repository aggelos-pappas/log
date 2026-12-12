import { describe, expect, test } from "bun:test";
import { withKitPrelude } from "./kitServer.ts";

describe("the kit page prelude", () => {
  test("goes right after head, with the storage shim and the error relay", () => {
    const html = withKitPrelude("<!doctype html><html><head><title>x</title></head><body></body></html>");
    expect(html.indexOf("localStorage")).toBeGreaterThan(html.indexOf("<head>"));
    expect(html).toContain("logKitError");
    expect(html).toContain("<title>x</title>");
    expect(html.indexOf("</head>")).toBeGreaterThan(html.indexOf("logKitError"));
  });

  test("is put in front when there is no head", () => {
    const html = withKitPrelude("<div>x</div>");
    expect(html.startsWith("<script>")).toBe(true);
    expect(html.endsWith("<div>x</div>")).toBe(true);
  });

  test("drives the find words into the kit's box", () => {
    const html = withKitPrelude("<html><head></head><body></body></html>");
    expect(html).toContain('get("find")');
    expect(html).toContain('dispatchEvent(new Event("input"');
    expect(html).toContain('/^ask log$/i');
  });
});
