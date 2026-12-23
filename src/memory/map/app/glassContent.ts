export const glassContentCss = ".glassPicture{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none}";

const backgroundPattern = /url\(["']?([^"')]+)["']?\)/;

function swapOne(element: HTMLElement): void {
  const match = getComputedStyle(element).backgroundImage.match(backgroundPattern);
  if (!match) return;
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  const existing = element.querySelector<HTMLImageElement>(":scope > img.glassPicture");
  const picture = existing ?? Object.assign(document.createElement("img"), { className: "glassPicture", alt: "" });
  if (picture.src !== new URL(match[1], location.href).href) picture.src = match[1];
  element.style.backgroundImage = "none";
  if (!existing) element.prepend(picture);
}

function swapAll(root: HTMLElement): void {
  for (const element of [root, ...root.querySelectorAll<HTMLElement>("*")]) swapOne(element);
}

export function swapPictures(root: HTMLElement): () => void {
  let waiting = 0;
  const swap = (): void => {
    cancelAnimationFrame(waiting);
    if (root.isConnected) swapAll(root);
    else waiting = requestAnimationFrame(swap);
  };
  swap();
  const observer = new MutationObserver(swap);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "hidden", "class"] });
  return () => {
    cancelAnimationFrame(waiting);
    observer.disconnect();
  };
}
