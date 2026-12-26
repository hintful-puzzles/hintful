/**
 * A rectangle divided at random into pentominoes, no two of one shape side by
 * side, or no two of one shape at all.
 *
 * Laid a piece at a time on the free cell the fewest pieces can cover, backed
 * out of where a cell has none or the free cells fall into a group whose size
 * is no multiple of five. A piece is chosen by its shape first and then by how
 * it lies, so that the I and the X, which lie few ways, are dealt as often as
 * their room allows. A division not found in {@link BUDGET} steps is begun
 * again.
 */

import { PENTOMINO_LETTERS, PENTOMINO_LYINGS } from "../board/pentominoes.ts";
import type { Lying } from "../board/polyominoes.ts";
import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";

/** The pieces tried before a division is begun again. */
const BUDGET = 2_000;

interface Laid {
  readonly shape: number;
  readonly cells: readonly number[];
  /** The cells beside it. */
  readonly beside: readonly number[];
}

/** Every place a piece can lie, by each cell it covers. */
function laidOver(sp: Pick<GridSpace, "w" | "h" | "cells" | "adj4">): Laid[][] {
  const over: Laid[][] = sp.cells.map(() => []);
  const lay = (way: Lying, x: number, y: number): void => {
    const cells = way.cells.map(([dx, dy]) => (y + dy) * sp.w + x + dx);
    const beside = [...new Set(cells.flatMap((c) => sp.adj4[c]))].filter(
      (c) => !cells.includes(c),
    );
    for (const c of cells) over[c].push({ shape: way.shape, cells, beside });
  };
  for (const way of PENTOMINO_LYINGS) {
    const wide = Math.max(...way.cells.map(([dx]) => dx));
    const high = Math.max(...way.cells.map(([, dy]) => dy));
    for (let y = 0; y + high < sp.h; y++)
      for (let x = 0; x + wide < sp.w; x++) lay(way, x, y);
  }
  return over;
}

/** Whether every group of free cells is a multiple of five. */
function roomLeft(sp: Pick<GridSpace, "cells" | "adj4">, shape: Int8Array): boolean {
  const seen = new Uint8Array(shape.length);
  for (const from of sp.cells) {
    if (shape[from] >= 0 || seen[from]) continue;
    seen[from] = 1;
    const group = [from];
    for (const c of group)
      for (const o of sp.adj4[c])
        if (shape[o] < 0 && !seen[o]) {
          seen[o] = 1;
          group.push(o);
        }
    if (group.length % 5 !== 0) return false;
  }
  return true;
}

/** `pieces` in a random order, each shape as likely to come first as any
 * other however many ways it lies. */
function byShape(pieces: readonly Laid[], rs: RandomState): Laid[] {
  const shapes = [...new Set(pieces.map((p) => p.shape))];
  shuffle(shapes, rs);
  return shapes.flatMap((s) => {
    const own = pieces.filter((p) => p.shape === s);
    shuffle(own, rs);
    return own;
  });
}

/** The board as it is laid: each cell's shape, -1 where it is free. */
interface Laying {
  readonly sp: Pick<GridSpace, "w" | "h" | "cells" | "adj4">;
  readonly over: readonly (readonly Laid[])[];
  readonly shape: Int8Array;
  readonly rs: RandomState;
  /** Where each shape is laid once at most, whether it is laid. */
  readonly used: Uint8Array | null;
}

/** The pieces that can cover the free cell the fewest can, a tie broken at
 * random; none where a cell has no piece, `null` on a full board. */
function tightest({ sp, over, shape, rs, used }: Laying): Laid[] | null {
  const free = (p: Laid): boolean =>
    used?.[p.shape] !== 1 &&
    p.cells.every((x) => shape[x] < 0) &&
    p.beside.every((x) => shape[x] !== p.shape);
  let best: Laid[] | null = null;
  let ties = 0;
  for (const c of sp.cells) {
    if (shape[c] >= 0) continue;
    const fits = over[c].filter(free);
    if (best !== null && fits.length > best.length) continue;
    if (best === null || fits.length < best.length) ties = 0;
    if (randomUpto(rs, ++ties) === 0) best = fits;
    if (fits.length === 0) return fits;
  }
  return best;
}

/** Each cell's piece, numbered in the order they were laid. The board's area
 * is a multiple of five and, with each shape laid `once`, no more than the
 * twelve cover. */
export function pentominoDivision(
  sp: Pick<GridSpace, "w" | "h" | "cells" | "adj4">,
  rs: RandomState,
  once: boolean,
): Int32Array {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h || n % 5 !== 0)
    throw new Error("divide: pentominoes on a board they cannot tile");
  if (once && n > 5 * PENTOMINO_LETTERS.length)
    throw new Error("divide: more pentominoes than there are shapes, each once");
  const shape = new Int8Array(n);
  const used = once ? new Uint8Array(PENTOMINO_LETTERS.length) : null;
  const at: Laying = { sp, over: laidOver(sp), shape, rs, used };
  const part = new Int32Array(n);
  let left = 0;
  const lay = (id: number): boolean => {
    if (!roomLeft(sp, shape)) return false;
    const pieces = tightest(at);
    if (pieces === null) return true;
    for (const p of byShape(pieces, rs)) {
      if (--left < 0) return false;
      for (const c of p.cells) {
        shape[c] = p.shape;
        part[c] = id;
      }
      if (used !== null) used[p.shape] = 1;
      if (lay(id + 1)) return true;
      for (const c of p.cells) shape[c] = -1;
      if (used !== null) used[p.shape] = 0;
    }
    return false;
  };
  const attempt = retryLimit(`generate: pentominoes (${sp.w}x${sp.h})`);
  for (;;) {
    attempt();
    left = BUDGET;
    shape.fill(-1);
    used?.fill(0);
    if (lay(0)) return part;
  }
}
