/**
 * Where a picture and words go in a cell of the map, and how large the words
 * can be: a cell is a convex shape of any kind, so what fits is found by trying
 * the shape itself and not a width it has at one height.
 */
import type { MapSpot } from "../engine/contract/catalog-map.ts";

interface Point {
  readonly x: number;
  readonly y: number;
}

/** One line of words, centered on `x`, with its baseline at `y`. */
export interface FittedLine {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface Fitted {
  /** The middle of everything, across. */
  readonly x: number;
  /** The top of the picture. */
  readonly top: number;
  readonly picture: number;
  /** The lines of each text asked for, in order. */
  readonly texts: readonly (readonly FittedLine[])[];
  /** The size of the words, before a text's own `by`. */
  readonly size: number;
}

/** What is to be fitted, from the top down. */
export interface Content {
  /** The picture's sides to try, the one wanted most first; none for words
   * alone. */
  readonly pictures: readonly number[];
  readonly texts: readonly {
    readonly text: string;
    /** Its size beside the others'. */
    readonly by?: number;
    /** Room kept at the start of its first line, in its own size. */
    readonly lead?: number;
  }[];
  readonly largest: number;
  readonly smallest: number;
}

/** Kept clear inside a cell's edge: half a country's border, and a little. */
const EDGE = 6;
const LINE = 1.08;

const cornersOf = ({ path }: MapSpot): readonly Point[] =>
  path
    .slice(1, -1)
    .split("L")
    .map((p) => {
      const [x, y] = p.split(" ").map(Number);
      return { x, y };
    });

/** About how wide `text` is at a size of 1, in the app's semibold. */
export function widthOf(text: string): number {
  let sum = 0;
  for (const ch of text)
    sum += /[iljtfrI.,' ]/.test(ch)
      ? 0.36
      : /[mwMW]/.test(ch)
        ? 0.9
        : /[A-Z&]/.test(ch)
          ? 0.68
          : 0.59;
  return sum;
}

/** `text` in `count` lines, the widest as narrow as it can be. */
function broken(text: string, count: number): readonly string[] | null {
  const words = text.split(" ");
  if (words.length < count) return null;
  if (count === 1) return [text];
  let best: readonly string[] | null = null;
  const widest = (lines: readonly string[]) => Math.max(...lines.map(widthOf));
  for (let first = 1; first <= words.length - count + 1; first++) {
    const rest = broken(words.slice(first).join(" "), count - 1);
    if (rest === null) continue;
    const lines = [words.slice(0, first).join(" "), ...rest];
    if (best === null || widest(lines) < widest(best)) best = lines;
  }
  return best;
}

/** How far across a cell is free all the way from `y0` to `y1`. */
function free(corners: readonly Point[], y0: number, y1: number): [number, number] {
  let [left, right] = [-Infinity, Infinity];
  // Convex, so what is free at both heights is free between them.
  for (const y of [y0, y1]) {
    const xs: number[] = [];
    for (const [i, a] of corners.entries()) {
      const b = corners[(i + 1) % corners.length];
      if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
    }
    if (xs.length < 2) return [0, -1];
    left = Math.max(left, Math.min(...xs));
    right = Math.min(right, Math.max(...xs));
  }
  return [left + EDGE, right - EDGE];
}

interface Row {
  readonly height: number;
  readonly width: number;
}

/** Where `rows` can stand one under another, nearest the cell's middle. */
function place(corners: readonly Point[], middle: Point, rows: readonly Row[]) {
  const tall = rows.reduce((sum, r) => sum + r.height, 0);
  let best: { x: number; top: number; off: number } | null = null;
  const ys = corners.map((p) => p.y);
  for (
    let top = Math.min(...ys) + EDGE;
    top + tall <= Math.max(...ys) - EDGE;
    top += 2
  ) {
    let [from, to] = [-Infinity, Infinity];
    let y = top;
    for (const { height, width } of rows) {
      const [left, right] = free(corners, y, y + height);
      from = Math.max(from, left + width / 2);
      to = Math.min(to, right - width / 2);
      y += height;
    }
    if (from > to) continue;
    const x = Math.min(Math.max(middle.x, from), to);
    const off =
      Math.abs(top + tall / 2 - middle.y) + Math.abs((from + to) / 2 - middle.x);
    if (best === null || off < best.off)
      best = { x: (x + (from + to) / 2) / 2, top, off };
  }
  return best;
}

/** Every way to break `texts` into lines, up to three each. */
function breaks(texts: Content["texts"]): (readonly (readonly string[])[])[] {
  return texts.reduce<(readonly (readonly string[])[])[]>(
    (ways, { text }) =>
      ways.flatMap((way) =>
        [1, 2, 3, 4].flatMap((count) => {
          const lines = broken(text, count);
          return lines === null ? [] : [[...way, lines]];
        }),
      ),
    [[]],
  );
}

/** `content` in `cell`, its words as large as they can be: a smaller picture is
 * tried only where the words do not fit at their smallest. */
export function fitInside(cell: MapSpot, content: Content): Fitted {
  const corners = cornersOf(cell);
  const ways = breaks(content.texts);
  const pictures = content.pictures.length === 0 ? [0] : content.pictures;
  const at = (picture: number, size: number): Fitted | null => {
    for (const way of ways) {
      const sized = way.map((lines, i) => ({
        lines,
        size: size * (content.texts[i].by ?? 1),
        lead: content.texts[i].lead ?? 0,
      }));
      const rows = [
        ...(picture > 0 ? [{ height: picture, width: picture }] : []),
        ...sized.flatMap((t) =>
          t.lines.map((l, i) => ({
            height: t.size * LINE,
            width: t.size * (widthOf(l) + (i === 0 ? t.lead : 0)),
          })),
        ),
      ];
      const spot = place(corners, cell, rows);
      if (spot === null) continue;
      let y = spot.top + picture;
      const texts = sized.map((t) =>
        t.lines.map((text) => {
          y += t.size * LINE;
          return { text, x: spot.x, y: y - t.size * 0.26, size: t.size };
        }),
      );
      return { x: spot.x, top: spot.top, picture, texts, size };
    }
    return null;
  };
  for (const picture of pictures)
    for (let size = content.largest; size >= content.smallest; size -= 0.5) {
      const found = at(picture, size);
      if (found !== null) return found;
    }
  // Nothing fits, so it is as small as it may be and stands over the edge.
  for (let size = content.smallest; ; size -= 0.5) {
    const found = at(pictures[pictures.length - 1], size);
    if (found !== null || size < 4)
      return found ?? { x: cell.x, top: cell.y, picture: 0, texts: [], size: 0 };
  }
}
