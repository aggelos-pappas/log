import type { LogMapGrouping, MapGroup, MapItem, MapLand, MapLayout, MapPart, Point } from "./types.ts";

const partGap = 2.1;
const landGap = 5.2;
const coastReach = 1.13;
const jitter = 0.26;
const rowHeight = Math.sqrt(3) / 2;
const noPerson = "No one in particular";
const noDate = "No date";
const monthName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

interface Circle extends Point {
  radius: number;
}

interface Bucket {
  key: string;
  title: string;
  members: number[];
}

export function chanceOf(words: string): () => number {
  let seed = 2166136261;
  for (const letter of words) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const radiusFor = (count: number): number => Math.sqrt((Math.max(1, count) * rowHeight) / Math.PI);

function coastOf(words: string, radius: number): (angle: number) => number {
  const chance = chanceOf(`coast:${words}`);
  const waves = [2, 3, 5, 7].map((turns, index) => ({ turns, high: [0.13, 0.09, 0.05, 0.03][index] * (0.6 + 0.8 * chance()), at: chance() * Math.PI * 2 }));
  return (angle) => radius * waves.reduce((sum, wave) => sum + wave.high * Math.sin(wave.turns * angle + wave.at), 1);
}

function landSpots(words: string, count: number): Point[] {
  const radius = radiusFor(count);
  const coast = coastOf(words, radius);
  const chance = chanceOf(`spots:${words}`);
  const reach = Math.ceil(radius * 1.6) + 2;
  const spots: (Point & { far: number })[] = [];
  for (let row = -Math.ceil(reach / rowHeight); row <= reach / rowHeight; row += 1) {
    for (let column = -reach; column <= reach; column += 1) {
      const x = column + (Math.abs(row) % 2) * 0.5 + (chance() - 0.5) * 2 * jitter;
      const y = row * rowHeight + (chance() - 0.5) * 2 * jitter;
      spots.push({ x, y, far: Math.hypot(x, y) / coast(Math.atan2(y, x)) });
    }
  }
  return spots.sort((left, right) => left.far - right.far).slice(0, count);
}

export function packCircles(radii: readonly number[], gap: number, words: string): Circle[] {
  const chance = chanceOf(`pack:${words}`);
  const placed: Circle[] = [];
  const answer: Circle[] = new Array(radii.length);
  const order = radii.map((radius, index) => ({ radius, index })).sort((left, right) => right.radius - left.radius || left.index - right.index);
  for (const { radius, index } of order) {
    let found: Circle = { x: 0, y: 0, radius };
    let best = Infinity;
    const area = placed.reduce((sum, circle) => sum + circle.radius ** 2, 0) || 1;
    const middle = placed.reduce((sum, circle) => ({ x: sum.x + (circle.x * circle.radius ** 2) / area, y: sum.y + (circle.y * circle.radius ** 2) / area }), { x: 0, y: 0 });
    for (const near of placed) {
      const reach = near.radius + radius + gap;
      const turned = chance() * Math.PI * 2;
      for (let step = 0; step < 72; step += 1) {
        const angle = turned + (step / 72) * Math.PI * 2;
        const x = near.x + Math.cos(angle) * reach;
        const y = near.y + Math.sin(angle) * reach;
        const far = Math.hypot(x - middle.x, y - middle.y) + radius;
        if (far >= best || placed.some((other) => Math.hypot(other.x - x, other.y - y) < other.radius + radius + gap - 1e-6)) continue;
        best = far;
        found = { x, y, radius };
      }
    }
    placed.push(found);
    answer[index] = found;
  }
  return answer;
}

function around(circles: readonly Circle[]): Circle {
  if (!circles.length) return { x: 0, y: 0, radius: 1 };
  let center = { x: circles[0].x, y: circles[0].y };
  let step = 0.5;
  for (let turn = 0; turn < 120; turn += 1) {
    const farthest = circles.reduce((most, circle) => (Math.hypot(circle.x - center.x, circle.y - center.y) + circle.radius > Math.hypot(most.x - center.x, most.y - center.y) + most.radius ? circle : most));
    center = { x: center.x + (farthest.x - center.x) * step * 0.2, y: center.y + (farthest.y - center.y) * step * 0.2 };
    step *= 0.965;
  }
  return { ...center, radius: Math.max(...circles.map((circle) => Math.hypot(circle.x - center.x, circle.y - center.y) + circle.radius)) };
}

function bucketsBy(items: readonly MapItem[], keyOf: (item: MapItem) => string, titleOf: (key: string) => string = (key) => key): Bucket[] {
  const buckets = new Map<string, Bucket>();
  items.forEach((item, index) => {
    const key = keyOf(item);
    const bucket = buckets.get(key) ?? { key, title: titleOf(key), members: [] };
    bucket.members.push(index);
    buckets.set(key, bucket);
  });
  return [...buckets.values()];
}

const newestFirst = (items: readonly MapItem[], members: readonly number[]): number[] => [...members].sort((left, right) => (items[right].at ?? "").localeCompare(items[left].at ?? "") || left - right);

function drawn(items: readonly MapItem[], groups: readonly { key: string; title: string; buckets: Bucket[] }[]): MapLayout {
  const spots: Point[] = new Array(items.length);
  const parts: MapPart[] = [];
  const lands: MapLand[] = [];
  const inside = groups.map((group) => {
    const circles = packCircles(group.buckets.map((bucket) => radiusFor(bucket.members.length) * coastReach), partGap, group.key);
    return { ...group, circles, whole: around(circles) };
  });
  const places = packCircles(inside.map((group) => group.whole.radius), landGap, "lands");
  inside.forEach((group, landIndex) => {
    const shift = { x: places[landIndex].x - group.whole.x, y: places[landIndex].y - group.whole.y };
    const partIndexes = group.buckets.map((bucket, index) => {
      const center = { x: group.circles[index].x + shift.x, y: group.circles[index].y + shift.y };
      const members = newestFirst(items, bucket.members);
      landSpots(`${group.key}/${bucket.key}`, members.length).forEach((spot, order) => {
        spots[members[order]] = { x: center.x + spot.x, y: center.y + spot.y };
      });
      parts.push({ key: `${group.key}/${bucket.key}`, title: bucket.title, land: landIndex, members, ...center, radius: group.circles[index].radius });
      return parts.length - 1;
    });
    const biggest = partIndexes.map((index) => parts[index]).sort((left, right) => right.members.length - left.members.length)[0];
    lands.push({
      key: group.key,
      title: group.title,
      parts: partIndexes,
      count: group.buckets.reduce((sum, bucket) => sum + bucket.members.length, 0),
      x: places[landIndex].x,
      y: places[landIndex].y,
      radius: group.whole.radius,
      name: { x: biggest.x, y: biggest.y },
    });
  });
  const whole = around(places);
  return { spots, parts, lands, center: { x: whole.x, y: whole.y }, extent: whole.radius };
}

const alone = (buckets: Bucket[]) => buckets.map((bucket) => ({ key: bucket.key, title: bucket.title, buckets: [bucket] }));

export function layoutOf(items: readonly MapItem[], groups: readonly MapGroup[], grouping: LogMapGrouping): MapLayout {
  if (grouping === "topics") {
    const buckets = new Map(bucketsBy(items, (item) => item.topic).map((bucket) => [bucket.key, bucket]));
    return drawn(items, groups.map((group) => ({ key: group.title, title: group.title, buckets: group.topics.flatMap((topic) => buckets.get(topic) ?? []) })).filter((group) => group.buckets.length));
  }
  if (grouping === "time") {
    return drawn(items, alone(bucketsBy(items, (item) => item.at?.slice(0, 7) ?? "", (month) => (month ? monthName.format(new Date(`${month}-15T12:00:00Z`)) : noDate))));
  }
  return drawn(items, alone(bucketsBy(items, (item) => (grouping === "apps" ? item.app : (item.person ?? noPerson)))));
}
