import { initialsOf, tintOf } from "../words/initials.ts";
import { pictureInto } from "./pictureSlot.ts";

function wearInitials(element: HTMLElement, name: string): Text {
  const letters = document.createTextNode(initialsOf(name));
  element.style.backgroundImage = tintOf(name);
  element.style.color = "#fff";
  element.dataset.initials = "";
  element.prepend(letters);
  return letters;
}

export function wearFace(element: HTMLElement, name: string, url: string | null): HTMLElement {
  if (!url) {
    wearInitials(element, name);
    return element;
  }
  let letters: Text | null = null;
  pictureInto(element, url, {
    missing: () => (letters = wearInitials(element, name)),
    shown: () => {
      if (!letters) return;
      letters.remove();
      element.style.color = "";
      delete element.dataset.initials;
    },
  });
  return element;
}
