/**
 * What the drawn lines of a board of lines through numbers show: a path
 * through the numbers in order, or a line joining two like numbers. Each
 * piece of line takes the color of the number it reaches, a number is done
 * once its lines are whole, a piece that breaks a rule is broken whole, and
 * the win flash travels the lines as the numbers are read.
 */

import {
  across,
  edgeBetween,
  pieceThrough,
  type SquareEdges,
  sideOf,
} from "../board/square-edges.ts";
import { FREE_RAMP } from "../color/colors.ts";
import { type PieceBox, spreadColors } from "../render/spread-colors.ts";
import type { NumberedLines } from "./line-ahead.ts";

/** How many of the free colors chains take: all but the gray, whose line in
 * the dark scheme sits near the white of a line reaching no number. */
export const CHAIN_COLORS = 9;

/** The numbered board as its colors and its pieces read it. */
export type ChainedLines = Pick<
  NumberedLines,
  "g" | "lined" | "numberAt" | "ordered" | "highest"
>;

/**
 * Each number's color below {@link CHAIN_COLORS}, by the number.
 *
 * Numbers in order take one along {@link FREE_RAMP}, the color of the line
 * from it to the next, so that two consecutive numbers never share one:
 * round the hue wheel again when the numbers outrun the ramp. Like numbers
 * take one a pair, its two squares' box spread over the set
 * (`spreadColors`), so that pairs given near each other differ.
 */
export function chainColors(
  w: number,
  numbers: ArrayLike<number>,
  ordered: boolean,
): Int32Array {
  if (ordered) {
    let last = 0;
    for (let i = 0; i < numbers.length; i++) last = Math.max(last, numbers[i]);
    return Int32Array.from(
      { length: last + 1 },
      (_, n) => FREE_RAMP[(n - 1 + FREE_RAMP.length) % FREE_RAMP.length],
    );
  }
  const boxes: PieceBox[] = [];
  for (let i = 0; i < numbers.length; i++) {
    const n = numbers[i];
    if (n === 0) continue;
    const [x, y] = [i % w, Math.floor(i / w)];
    const b = boxes[n - 1];
    if (b) {
      b.x0 = Math.min(b.x0, x);
      b.y0 = Math.min(b.y0, y);
      b.x1 = Math.max(b.x1, x);
      b.y1 = Math.max(b.y1, y);
    } else boxes[n - 1] = { x0: x, y0: y, x1: x, y1: y };
  }
  return Int32Array.of(0, ...spreadColors(boxes, CHAIN_COLORS));
}

/**
 * The squares of every piece of line that breaks a rule, `from` holding the
 * squares it breaks at: a piece is red whole, wherever on it the rule breaks.
 */
export function brokenPieces(
  { g, lined }: ChainedLines,
  from: Iterable<number>,
): Uint8Array {
  const out = new Uint8Array(g.cells);
  for (const i of from)
    if (!out[i]) for (const j of pieceThrough(g, lined, i)) out[j] = 1;
  return out;
}

export interface ChainLook {
  /** The number each square takes its color from, 0 where its piece reaches
   * none, or is broken. */
  readonly reach: Uint8Array;
  /** The numbers whose lines are whole. */
  readonly done: ReadonlySet<number>;
  /** On a square whose line changes color, the side it changes on, -1
   * elsewhere; and the number that side's color is from. */
  readonly arrives: Int8Array;
  readonly arrivesFrom: Uint8Array;
}

/** What the lines show, with `broken` the squares of broken pieces
 * ({@link brokenPieces}). */
export function chainLook(lines: ChainedLines, broken: Uint8Array): ChainLook {
  return lines.ordered ? orderedLook(lines, broken) : likeLook(lines, broken);
}

/** A piece takes the number it reaches, and a number is done where a line
 * joins its two squares, with nothing broken on it. */
function likeLook(lines: ChainedLines, broken: Uint8Array): ChainLook {
  const { g, lined, numberAt } = lines;
  const reach = new Uint8Array(g.cells);
  const done = new Set<number>();
  const seen = new Uint8Array(g.cells);
  for (let start = 0; start < g.cells; start++) {
    if (seen[start] || broken[start]) continue;
    const piece = pieceThrough(g, lined, start);
    const numbered = piece.filter((i) => numberAt(i) !== 0);
    const number = numbered.length > 0 ? numberAt(numbered[0]) : 0;
    if (numbered.length === 2 && numberAt(numbered[1]) === number) done.add(number);
    for (const i of piece) {
      seen[i] = 1;
      reach[i] = number;
    }
  }
  return {
    reach,
    done,
    arrives: new Int8Array(g.cells).fill(-1),
    arrivesFrom: new Uint8Array(g.cells),
  };
}

/** The squares the lines join square `i` to. */
function linked({ g, lined }: ChainedLines, i: number): number[] {
  const out: number[] = [];
  for (let d = 0; d < 4; d++) {
    const e = g.around[i * 4 + d];
    if (e >= 0 && lined(e)) out.push(across(g, e, i));
  }
  return out;
}

/** The squares of `piece` in order from one end to the other, or `null` where
 * it branches or closes a loop. */
function run(lines: ChainedLines, piece: readonly number[]): number[] | null {
  const end = piece.find((i) => linked(lines, i).length < 2);
  if (end === undefined || piece.some((i) => linked(lines, i).length > 2)) return null;
  const walk: number[] = [];
  for (let at = end, prev = -1; walk.length < piece.length; ) {
    walk.push(at);
    const next = linked(lines, at).find((j) => j !== prev);
    if (next === undefined) break;
    [prev, at] = [at, next];
  }
  return walk.length === piece.length ? walk : null;
}

/**
 * Along an unbroken piece, a square's color is that of the line from the
 * number behind it, the one it passed last going up: on a number's own
 * square, that number, but for the half of its line that arrives from the
 * number before. Before a piece's first number it is the line into that
 * number, and on a piece with only one number, whose way up the piece does
 * not yet show, every square takes that number's. A number is done where its
 * piece reaches the number before it and the one after, or only one of those
 * for the 1 and the highest. A piece whose numbers are out of order takes no
 * color.
 */
function orderedLook(lines: ChainedLines, broken: Uint8Array): ChainLook {
  const { g, lined, numberAt, highest } = lines;
  const reach = new Uint8Array(g.cells);
  const done = new Set<number>();
  const arrives = new Int8Array(g.cells).fill(-1);
  const arrivesFrom = new Uint8Array(g.cells);
  const seen = new Uint8Array(g.cells);
  for (let start = 0; start < g.cells; start++) {
    if (seen[start] || broken[start]) continue;
    const piece = pieceThrough(g, lined, start);
    for (const i of piece) seen[i] = 1;
    const walk = run(lines, piece);
    if (walk === null) continue;
    const numbers = walk.map(numberAt).filter((v) => v !== 0);
    const inOrder = numbers.every(
      (v, k) => k === 0 || Math.abs(v - numbers[k - 1]) === 1,
    );
    if (!inOrder || numbers.length === 0) continue;
    if (numbers.length > 1 && numbers[0] > numbers[1]) {
      walk.reverse();
      numbers.reverse();
    }
    let behind = numbers.length > 1 ? Math.max(1, numbers[0] - 1) : numbers[0];
    walk.forEach((i, t) => {
      const n = numberAt(i);
      if (n !== 0) {
        // The half of its line that comes up from the number before is that
        // stretch's, which only shows once the piece has two numbers.
        if (t > 0 && numbers.length > 1) {
          arrives[i] = sideOf(g, edgeBetween(g, i, walk[t - 1]), i);
          arrivesFrom[i] = behind;
        }
        behind = n;
      }
      reach[i] = behind;
    });
    const has = new Set(numbers);
    for (const n of numbers)
      if ((n === 1 || has.has(n - 1)) && (n === highest || has.has(n + 1))) done.add(n);
  }
  return { reach, done, arrives, arrivesFrom };
}

/**
 * Each square's step along the lines, numbers in order, so the win flash
 * travels them as they are read (owner, 2026-11-09): the one line from the 1,
 * or, between like numbers, the 1s' line from its first square in reading
 * order, then the 2s', and on. `null` where the lines do not reach every
 * square.
 */
export function chainSteps(lines: ChainedLines): Int32Array | null {
  const { g, numberAt } = lines;
  const first = new Map<number, number>();
  for (let i = g.cells - 1; i >= 0; i--)
    if (numberAt(i) !== 0) first.set(numberAt(i), i);
  const steps = new Int32Array(g.cells).fill(-1);
  let k = 0;
  for (let n = 1, start = first.get(1); start !== undefined; start = first.get(++n)) {
    for (let at = steps[start] < 0 ? start : -1; at >= 0; k++) {
      steps[at] = k;
      at = linked(lines, at).find((j) => steps[j] < 0) ?? -1;
    }
  }
  return steps.includes(-1) ? null : steps;
}

/** The edges of `g` whose squares are in `broken` and hold a line: the ones
 * drawn in error. */
export function brokenEdges(
  { g, lined }: { g: SquareEdges; lined(e: number): boolean },
  broken: Uint8Array,
): number[] {
  const out: number[] = [];
  for (let e = 0; e < g.edgeCount; e++) if (lined(e) && broken[g.a[e]]) out.push(e);
  return out;
}
