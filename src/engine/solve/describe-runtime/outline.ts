/**
 * A board's outline: which squares of the stored grid it is played on
 * (`space.grid.outline`). The squares off it hold the outline's `off` clue. A
 * `sheared` board is a hexagon of rows (`hexagon.ts`), a `hexagonal` one a
 * large hexagon stored as wide as its middle row, two corners trimmed
 * (upstream's unreleased ascent.c), and a rim is a ring of squares round
 * either, or round a rectangle. A `dealt` one is each board's own: the deal
 * leaves squares off it, the ID writes them, and no param says which.
 */

import { hexStore, inHexagon } from "./hexagon.ts";

export type OutlineShape = "square" | "sheared" | "hexagonal" | "dealt";

export interface Outline {
  /** The one-valued clue kind every square off the board holds. */
  readonly off: string;
  /** The shape, or the size a setting gives that picks one: `shapes` by the
   * size less `from`, `from + usual` where the params name none. */
  readonly shape:
    | OutlineShape
    | {
        readonly by: string;
        readonly from: number;
        readonly usual: number;
        readonly shapes: readonly OutlineShape[];
      };
  /** The variation that rings the board with squares off it. */
  readonly rim?: string;
}

/** The outline of one board: its shape and whether it has a rim. */
export interface OutlineOn {
  readonly shape: OutlineShape;
  readonly rim: boolean;
}

export function outlineOn(
  o: Outline,
  sizes: Readonly<Record<string, number>>,
  variations: readonly string[],
): OutlineOn {
  const s = o.shape;
  const shape =
    typeof s === "string" ? s : s.shapes[(sizes[s.by] ?? s.from + s.usual) - s.from];
  if (shape === undefined) throw new Error(`outline: no shape for size ${o.shape}`);
  return { shape, rim: o.rim !== undefined && variations.includes(o.rim) };
}

/** The grid a board `w` by `h` of outline `on` is stored on. */
export function outlineStore(
  on: OutlineOn,
  w: number,
  h: number,
): { w: number; h: number } {
  const inner = on.shape === "sheared" ? hexStore(w, h) : { w, h };
  return on.rim ? { w: inner.w + 2, h: inner.h + 2 } : inner;
}

/** Whether square (`x`, `y`) of the store, `sw` by `sh`, is on the board. */
function onOutline(
  on: OutlineOn,
  sw: number,
  sh: number,
  x: number,
  y: number,
): boolean {
  const rim = on.rim ? 1 : 0;
  const [w, h, i, j] = [sw - 2 * rim, sh - 2 * rim, x - rim, y - rim];
  if (i < 0 || j < 0 || i >= w || j >= h) return false;
  if (on.shape === "dealt")
    throw new Error("outline: a dealt board's squares, asked of its params");
  if (on.shape === "sheared") return inHexagon(w, h, i, j);
  if (on.shape === "square") return true;
  const corner = Math.floor(h / 2);
  return i + j >= corner && w - 1 - i + (h - 1 - j) >= corner;
}

/** Why no board `w` by `h` has the shape of `on`, or `null`. A hexagonal
 * one is stored as wide as its middle row, half its height trimmed from two
 * corners. */
export function outlineRefusal(on: OutlineOn, w: number, h: number): string | null {
  if (on.shape !== "hexagonal") return null;
  if (h % 2 === 0) return "Height must be an odd number.";
  if (w <= Math.floor(h / 2))
    return "Width must be more than half the height for a hexagon grid.";
  return null;
}

/** Whether a board of outline `shape` is one of the same shape on its side: a
 * hexagon's is another grid. */
export const turnsOver = (shape: OutlineShape): boolean =>
  shape === "square" || shape === "dealt";

/** The clue kind each square off the board holds, where the params say which
 * squares those are; `null` on a board with no outline or a dealt one. */
export const offByParams = (o?: Outline): string | null =>
  o === undefined || o.shape === "dealt" ? null : o.off;

/** The squares of the store off the board, in reading order. */
export function offOutline(on: OutlineOn, sw: number, sh: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < sw * sh; c++)
    if (!onOutline(on, sw, sh, c % sw, Math.floor(c / sw))) out.push(c);
  return out;
}
