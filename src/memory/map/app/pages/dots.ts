export const pageDotsCss = `.pageDots{position:fixed;z-index:5;right:14px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;padding:6px 2px;border-radius:999px;background:var(--barFill);backdrop-filter:blur(26px) saturate(1.7);-webkit-backdrop-filter:blur(26px) saturate(1.7);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.pageDots[hidden]{display:none}
.pageDots button{appearance:none;border:0;background:none;padding:0;width:16px;height:16px;display:grid;place-items:center;cursor:pointer}
.pageDots button::before{content:"";width:6px;height:6px;border-radius:999px;background:var(--ink);opacity:.28;transition:height .3s,opacity .3s}
.pageDots button[aria-current]::before{height:13px;opacity:.85}
.pageDots button:focus-visible{outline:2px solid #3291FF;border-radius:999px}
@media (max-width:700px){.pageDots{right:0;padding:0;background:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}.pageDots button{width:12px}.pageDots button::before{width:5px;height:5px}}`;

export function mountPageDots(go: (page: number) => void) {
  const element = Object.assign(document.createElement("nav"), { className: "pageDots", hidden: true });
  element.setAttribute("aria-label", "Pages");
  document.body.append(element);
  return {
    show: (count: number, at: number): void => {
      element.hidden = count < 2;
      if (element.childElementCount !== count) {
        element.replaceChildren(...Array.from({ length: count }, (_, page) => {
          const button = Object.assign(document.createElement("button"), { type: "button" });
          button.setAttribute("aria-label", `Page ${page + 1} of ${count}`);
          button.addEventListener("click", () => go(page));
          return button;
        }));
      }
      [...element.children].forEach((button, page) => button.toggleAttribute("aria-current", page === at));
    },
    remove: () => element.remove(),
  };
}
