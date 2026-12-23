import type { CardSize, PageAlign, PageArea, PageLayout } from "./types.ts";

const gap = 40;
const lookAhead = 4;
const smallest = 0.35;

interface Column {
  cards: number[];
  width: number;
  height: number;
}

const aroundZoom = 0.72;

const spread = (area: PageArea, align: PageAlign): PageArea => (align === "around" ? { ...area, width: area.width / aroundZoom } : area);

function columnsFor(sizes: readonly CardSize[], area: PageArea): number {
  const widest = Math.max(1, ...sizes.map((size) => size.width));
  return Math.max(1, Math.floor((area.width + gap) / (widest + gap)));
}

function shortest(columns: readonly Column[]): Column {
  return columns.reduce((best, one) => (one.height < best.height ? one : best));
}

function put(column: Column, card: number, size: CardSize): void {
  column.height += (column.cards.length ? gap : 0) + size.height;
  column.width = Math.max(column.width, size.width);
  column.cards.push(card);
}

const emptyColumns = (count: number): Column[] => Array.from({ length: count }, () => ({ cards: [], width: 0, height: 0 }));

export function planPages(sizes: readonly CardSize[], area: PageArea, align: PageAlign = "middle"): number[][] {
  const count = columnsFor(sizes, spread(area, align));
  const widest = Math.max(1, ...sizes.map((size) => size.width));
  const room = area.height / Math.max(smallest, Math.min(1, area.width / (count * widest + (count - 1) * gap)));
  const left = sizes.map((_, index) => index);
  const pages: number[][] = [];
  while (left.length) {
    const columns = emptyColumns(count);
    const page: number[] = [];
    let passed = 0;
    while (passed < left.length && passed <= lookAhead) {
      const card = left[passed]!;
      const column = shortest(columns);
      if (column.cards.length && column.height + gap + sizes[card]!.height > room) {
        passed += 1;
        continue;
      }
      put(column, card, sizes[card]!);
      page.push(card);
      left.splice(passed, 1);
    }
    pages.push(page);
  }
  return pages;
}

export function arrangeCards(sizes: readonly CardSize[], area: PageArea, align: PageAlign): PageLayout {
  const columns = emptyColumns(Math.min(columnsFor(sizes, spread(area, align)), Math.max(1, sizes.length)));
  sizes.forEach((size, card) => put(shortest(columns), card, size));
  const width = columns.reduce((sum, column) => sum + column.width, gap * (columns.length - 1));
  const height = Math.max(1, ...columns.map((column) => column.height));
  const zoom = Math.max(smallest, Math.min(1, area.width / Math.max(1, width), area.height / height));
  const middleX = area.left + area.width / 2;
  const middleY = area.top + area.height / 2;
  const spots = sizes.map(() => ({ x: middleX, y: middleY }));
  let across = -width / 2;
  for (const column of align === "around" && columns.length > 2 ? [columns[1]!, columns[0]!, ...columns.slice(2)] : columns) {
    let down = align === "top" ? -height / 2 : -column.height / 2;
    for (const card of column.cards) {
      spots[card] = { x: middleX + (across + column.width / 2) * zoom, y: middleY + (down + sizes[card]!.height / 2) * zoom };
      down += sizes[card]!.height + gap;
    }
    across += column.width + gap;
  }
  return { zoom, spots };
}
