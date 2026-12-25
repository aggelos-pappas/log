export interface Flight {
  going: HTMLElement;
  lands: HTMLElement;
  byX: number;
  byY: number;
  grows: number;
}

const faces = ".condensedFace,.chatAvatar,.glassMark,.glassApp,.glassFace,.personPicture,.miniPicture,.likePicture,.xPostPicture";
const oneLine = 1.7;
const headMost = 96;

interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}

function spotIn(element: Element, home: DOMRect, scale: number): Spot {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left: (left - home.left) * scale, top: (top - home.top) * scale, width: width * scale, height: height * scale };
}

function wordsIn(body: HTMLElement): HTMLElement[] {
  return [...body.querySelectorAll<HTMLElement>("*")].filter((one) => {
    const text = one.textContent?.trim() ?? "";
    const pressed = one.closest("button");
    return !one.childElementCount && text.length > 1 && !(one instanceof SVGElement) && (!pressed || pressed === body);
  });
}

function sitsOnOneLine(element: HTMLElement): boolean {
  const { lineHeight, fontSize } = getComputedStyle(element);
  return element.offsetHeight > 0 && element.offsetHeight < (parseFloat(lineHeight) || parseFloat(fontSize) * 1.2) * oneLine;
}

export function flightsOf(face: HTMLElement, body: HTMLElement, restWidth: number): Flight[] {
  const from = face.getBoundingClientRect();
  const to = body.getBoundingClientRect();
  if (!from.width || !to.width) return [];
  const bodyScale = restWidth / to.width;
  const pairs: [HTMLElement, HTMLElement][] = [];
  const goingFace = face.querySelector<HTMLElement>(faces);
  const landingFace = body.querySelector<HTMLElement>(faces);
  if (goingFace && landingFace) pairs.push([goingFace, landingFace]);
  const landings = wordsIn(body);
  for (const going of wordsIn(face)) {
    const at = landings.findIndex((one) => one.textContent?.trim() === going.textContent?.trim() && sitsOnOneLine(one));
    if (at < 0 || !sitsOnOneLine(going) || goingFace?.contains(going)) continue;
    pairs.push([going, landings.splice(at, 1)[0]!]);
  }
  return pairs.flatMap(([going, lands]) => {
    const start = spotIn(going, from, 1);
    const end = spotIn(lands, to, bodyScale);
    if (!start.height || !end.height || end.top > headMost) return [];
    const picture = going === goingFace;
    const grows = picture ? end.height / start.height : (parseFloat(getComputedStyle(lands).fontSize) * (to.width / body.offsetWidth) * bodyScale) / parseFloat(getComputedStyle(going).fontSize);
    return [{ going, lands, byX: end.left - start.left, byY: end.top + end.height / 2 - start.top - (start.height * grows) / 2, grows }];
  });
}

export function stayingBehind(face: HTMLElement, flights: readonly Flight[]): HTMLElement[] {
  const keeps = new Set<Element>();
  for (const { going } of flights) for (let one: Element | null = going; one && one !== face; one = one.parentElement) keeps.add(one);
  const left: HTMLElement[] = [];
  const walk = (parent: Element): void => {
    for (const child of parent.children) {
      if (!keeps.has(child)) left.push(child as HTMLElement);
      else if (!flights.some(({ going }) => going === child)) walk(child);
    }
  };
  walk(face);
  return left;
}
