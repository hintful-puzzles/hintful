/**
 * A dealt partition divided at random apart from the answer
 * (`deal.divide`), which a deal lays its clues on or searches its answer
 * under; or the answer itself, as the walls between its parts
 * (`sample.walls`). Three ways:
 *
 * - Into small parts, upstream keen.c's cages. Each cell in a random order
 *   is joined, at the odds `pairs`, to the first of its neighbors in that
 *   order still alone; then each cell left alone is joined to the first of
 *   its neighbors' parts under `most` cells. The pairs are laid
 *   first, so most parts stay pairs: Keen's difference and quotient sit on
 *   two cells, and a join under a largest size would deal parts at it.
 * - A part at a time, each grown to a size drawn from a list
 *   (`growToSize`): Seismic's areas, dealt before any number is.
 * - Into parts of one size that tile the board (`divvyRectangle`, upstream
 *   divvy.c): Solo's jigsaw blocks; with `trees`, each part's cells joined
 *   edge to edge a tree (`withoutRings`): Separate's regions.
 * - Into dominoes (`dominoLayout`, upstream laydomino.c), a square left
 *   alone where the area is odd: Magnets' tiles.
 * - Grown from seeds (`growFromSeeds`, upstream map.c's `genmap`), as many
 *   parts as a size says: Map's regions.
 * - Into rectangles (`rectangleDivision`, upstream rect.c's), on a base grid
 *   stretched by a decimal setting: Rectangles' answer.
 * - Into pentominoes, no two of one shape side by side, or at all where the
 *   variation `once` is on (`pentominoDivision`); or, where it is `cut`, with
 *   every second one of a shape taken off the board (`cutToOnce`).
 * - Grown symmetric about centers (`symmetricDivision`, upstream galaxies.c's),
 *   each part the same turned half a turn: Galaxies' answer.
 */

import { Dsf } from "../board/dsf.ts";
import { pentominoOf } from "../board/pentominoes.ts";
import { shuffle } from "../board/shuffle.ts";
import type { Under } from "../game-id/settings/under.ts";
import { cutToOnce } from "../generate/cut-division.ts";
import { growFromSeeds, growToSize, scatterSeeds } from "../generate/divide.ts";
import { divvyRectangle } from "../generate/divvy.ts";
import { dominoLayout } from "../generate/laydomino.ts";
import { pentominoDivision } from "../generate/pentomino-division.ts";
import { rectangleDivision } from "../generate/rectangles.ts";
import { withoutRings } from "../generate/redivide.ts";
import { symmetricDivision } from "../generate/symmetric.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { FillDivision } from "./game-id.ts";

/** The resolution the odds of a pair are drawn at. */
const CHANCE = 1 << 20;

/** What a board's params ask of its division beyond its sizes. */
export interface DivisionAsked {
  /** The value of a setting, by its id. */
  setting(id: string): number;
  /** Whether the board has a variation on, or is of a ruleset. */
  under(u: Under): boolean;
}

/** Each cell's part, numbered in the order the parts' first cells come, or
 * `OFF_BOARD`; `null` where a cell was left alone or the board could not be
 * cut, which the deal draws again. `sizes`
 * are the board's sizes beyond the grid's, which a list of sizes may be
 * chosen by; `asked` is the rest of what the board's params ask, which a
 * stretch, `once` and `cut` read. */
export function dividePartition(
  divide: FillDivision,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  rs: RandomState,
  asked?: DivisionAsked,
): Int32Array | null {
  if ("rectangles" in divide) return rectangleParts(divide, sp, rs, asked);
  if ("symmetric" in divide) return symmetricParts(sp, rs);
  if ("dominoes" in divide) return dominoParts(sp, rs);
  if ("pentominoes" in divide) return pentominoParts(divide, sp, rs, asked);
  if ("equal" in divide) return equalParts(divide, sp, sizes, rs);
  if ("seeds" in divide) return seedParts(divide, sp, sizes, rs);
  if ("sizes" in divide) return sizeParts(divide, sp, sizes, rs);
  return cageParts(divide, sp, rs);
}

type Way<K extends string> = Extract<FillDivision, Readonly<Record<K, unknown>>>;

/** Into rectangles, on a base grid stretched by a setting. */
function rectangleParts(
  divide: Way<"rectangles">,
  sp: GridSpace,
  rs: RandomState,
  asked?: DivisionAsked,
): Int32Array {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h)
    throw new Error("divide: rectangles laid on a board with holes");
  const { stretch } = divide;
  if (stretch !== undefined && asked === undefined)
    throw new Error(`divide: stretched by ${stretch}, and no setting read`);
  const by = stretch === undefined || asked === undefined ? 0 : asked.setting(stretch);
  const corners = rectangleDivision(sp.w, sp.h, by, rs);
  // Each rectangle is named by its top-left square, its first in reading
  // order.
  const part = new Int32Array(n);
  let parts = 0;
  for (const c of sp.cells) part[c] = corners[c] === c ? parts++ : part[corners[c]];
  return part;
}

/** Into pentominoes, each shape once where the board has the variation `once` on,
 * the whole grid or what a `cut` leaves of it; `null` where it leaves none. */
function pentominoParts(
  { once, cut }: Way<"pentominoes">,
  sp: GridSpace,
  rs: RandomState,
  asked?: DivisionAsked,
): Int32Array | null {
  if (once === undefined && cut === undefined) return pentominoDivision(sp, rs, false);
  if (asked === undefined)
    throw new Error("divide: pentominoes by a ruleset, and none read");
  if (cut !== undefined && asked.under(cut))
    return cutToOnce(
      sp,
      pentominoDivision(sp, rs, false),
      (G) => pentominoOf(sp.w, G),
      rs,
    );
  return pentominoDivision(sp, rs, once !== undefined && asked.under({ with: once }));
}

/** Grown symmetric about centers; `null` where the growth failed. */
function symmetricParts(sp: GridSpace, rs: RandomState): Int32Array | null {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h)
    throw new Error("divide: symmetric parts grown on a board with holes");
  const centers = symmetricDivision(sp.w, sp.h, rs);
  if (centers === null) return null;
  // Each part numbered in the order its first square comes.
  const ids = new Map<number, number>();
  return Int32Array.from(sp.cells, (c) => {
    const id = ids.get(centers[c]) ?? ids.size;
    ids.set(centers[c], id);
    return id;
  });
}

/** Into dominoes. */
function dominoParts(sp: GridSpace, rs: RandomState): Int32Array {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h) throw new Error("divide: dominoes laid on a board with holes");
  const partner = dominoLayout(sp.w, sp.h, rs);
  const dsf = new Dsf(n);
  for (const c of sp.cells) dsf.merge(c, partner[c]);
  return numbered(dsf, sp.cells);
}

/** Into parts of one size that tile the board, each a tree where asked;
 * `null` where none is. */
function equalParts(
  divide: Way<"equal">,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  rs: RandomState,
): Int32Array | null {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h) throw new Error("divide: a board with holes tiled");
  const k = equalSize(divide, sp, sizes);
  const parts = numbered(divvyRectangle(sp.w, sp.h, k, rs), sp.cells);
  return divide.trees === true ? withoutRings(sp, parts, k, rs) : parts;
}

/** Grown from seeds, as many as a size says. */
function seedParts(
  divide: Way<"seeds">,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  rs: RandomState,
): Int32Array {
  const n = sp.cells.length;
  if (n !== sp.w * sp.h) throw new Error("divide: seeds grown on a board with holes");
  const count = sizes[divide.seeds];
  if (count === undefined)
    throw new Error(`divide: no size ${divide.seeds} on the board`);
  return numbered(growFromSeeds(sp, scatterSeeds(sp, count, rs), rs), sp.cells);
}

/** A part at a time, each grown to a size drawn from a list. */
function sizeParts(
  divide: Way<"sizes">,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  rs: RandomState,
): Int32Array {
  const n = sp.cells.length;
  // Grown over the whole grid: a board of every cell.
  if (n !== sp.w * sp.h) throw new Error("divide: sizes grown on a board with holes");
  const { by } = divide;
  const list = divide.sizes[by === undefined ? 0 : (sizes[by.size] ?? by.min) - by.min];
  if (list === undefined) throw new Error("divide: no list of sizes for the board");
  return numbered(
    growToSize(sp, rs, () => list[randomUpto(rs, list.length)]),
    sp.cells,
  );
}

/** Into small parts, mostly pairs; `null` where a cell was left alone. */
function cageParts(
  divide: Way<"pairs">,
  sp: GridSpace,
  rs: RandomState,
): Int32Array | null {
  const n = sp.cells.length;
  const order = Array.from(sp.cells);
  shuffle(order, rs);
  const rank = new Int32Array(n);
  for (const [i, c] of order.entries()) rank[c] = i;
  const alone = new Uint8Array(n).fill(1);
  const dsf = new Dsf(n);
  /** The neighbor of `c` that `ok` takes and comes first in the order, or
   * -1. */
  const first = (c: number, ok: (o: number) => boolean): number => {
    let best = -1;
    for (const o of sp.adj4[c])
      if (ok(o) && (best < 0 || rank[o] < rank[best])) best = o;
    return best;
  };
  const odds = Math.round(divide.pairs * CHANCE);
  for (const c of sp.cells) {
    if (!alone[c]) continue;
    const o = first(c, (x) => alone[x] === 1);
    if (o >= 0 && randomUpto(rs, CHANCE) < odds) {
      alone[c] = alone[o] = 0;
      dsf.merge(c, o);
    }
  }
  for (const c of sp.cells) {
    if (!alone[c]) continue;
    const o = first(c, (x) => dsf.size(x) < divide.most);
    if (o < 0) return null;
    alone[c] = alone[o] = 0;
    dsf.merge(c, o);
  }
  return numbered(dsf, sp.cells);
}

/** The cells of each part a division into equal parts deals on the board
 * `sp` of the sizes `sizes`: a number, `w` the board's width, or a size. */
export function equalSize(
  divide: { readonly equal: number | string },
  sp: { readonly w: number },
  sizes: Readonly<Record<string, number>>,
): number {
  const { equal } = divide;
  if (typeof equal === "number") return equal;
  const k = equal === "w" ? sp.w : sizes[equal];
  if (k === undefined) throw new Error(`divide: no size ${equal} on the board`);
  return k;
}

/** Each of `cells`' part in `dsf`, numbered in the order of the parts'
 * first cells. */
function numbered(dsf: Dsf, cells: readonly number[]): Int32Array {
  const part = new Int32Array(cells.length).fill(-1);
  let parts = 0;
  for (const c of cells) {
    const root = dsf.canonify(c);
    if (part[root] < 0) part[root] = parts++;
    part[c] = part[root];
  }
  return part;
}
