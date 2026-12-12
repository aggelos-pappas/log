import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { FIND_DRIVER } from "./findDriver.ts";

const settle = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function card(find: string | null, boxFirst = false) {
  const window = new Window({ url: "https://kit.invalid/" });
  const document = window.document;
  document.body.innerHTML = "<span>Ask log</span><button>Ask log</button>";
  const typed: string[] = [];
  const openBox = (): void => {
    const box = document.createElement("textarea");
    box.placeholder = "Search or ask";
    box.addEventListener("input", () => typed.push(box.value));
    document.body.appendChild(box);
  };
  const button = document.querySelector("button")!;
  button.addEventListener("click", () => {
    button.remove();
    openBox();
  });
  if (boxFirst) openBox();
  (window as unknown as { __kitSearch: string }).__kitSearch = find === null ? "" : `find=${encodeURIComponent(find)}`;
  window.eval(FIND_DRIVER);
  return { document, typed, button };
}

describe("the find driver", () => {
  test("clicks Ask, then types the find words the way React reads them", async () => {
    const { document, typed } = card("otto");
    await settle(700);
    const box = document.querySelector("textarea") as unknown as { value: string } | null;
    expect(box?.value).toBe("otto");
    expect(typed).toEqual(["otto"]);
    expect(document.querySelector("span")?.textContent).toBe("Ask log");
  });

  test("fills a box that is already open without clicking anything", async () => {
    const { document, typed } = card("grace", true);
    await settle(700);
    expect(typed).toEqual(["grace"]);
    expect(document.querySelectorAll("textarea").length).toBe(1);
  });

  test("leaves the kit alone when there are no find words", async () => {
    const { document, button } = card(null);
    await settle(700);
    expect(document.querySelector("textarea")).toBeNull();
    expect(button.isConnected).toBe(true);
    expect(document.querySelector("span")?.textContent).toBe("Ask log");
  });
});
