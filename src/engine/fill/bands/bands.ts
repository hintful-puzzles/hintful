/**
 * A board of rubber bands (`play.bands`): lines stretched between pegs, one
 * band of several lines laid on another, seen in one color. The answer is
 * which two lines that share a peg are one band, on the edges of the lines'
 * space (`solve/describe-runtime/laid.ts`); the player says it by painting
 * lines, two alike being one band. Two painted differently are not said to be
 * two, since the player may find later that two pieces are one band.
 *
 * The lines are dealt under {@link LINES}, which the game ID writes and no
 * rule names: the rules read the space made from them.
 */

import { Dsf } from "../../board/dsf.ts";
import {
  type GridSpace,
  type LaidLines,
  laidSpace,
} from "../../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { type Clue, type Clues, isFieldClue } from "../clues.ts";
import type { Edit } from "../edit.ts";
import { hasModeKey } from "../mode-keys.ts";
import { boardSlot } from "../state.ts";

/** Two lines at a peg that are one band, and two that are not, as the
 * answer's values. */
export const JOINED = 1;
export const APART = 2;

/** The name a board's lines are dealt under. */
export const LINES = "laidLines";

const areLaid = (x: Clue): x is LaidLines => isFieldClue(x) && "above" in x;

const NO_LINES: LaidLines = { n: 0, a: [], b: [], above: [] };
/** The lines of a board dealt `dealt`, none before the deal lays them. */
export function linesOf(dealt: Clues): LaidLines {
  const lines: Clue | null = dealt[LINES] ?? null;
  if (lines === null) return NO_LINES;
  if (!areLaid(lines)) throw new Error("bands: the board's lines are not laid");
  return lines;
}

/** A board of bands' own space, its lines'; `null` on another board. */
export const bandsSpace = (
  module: FillModule,
  b: { readonly w: number; readonly h: number; readonly dealt: Clues },
): GridSpace | null =>
  hasModeKey("bands", module) ? laidSpace(linesOf(b.dealt), b.w, b.h) : null;

export const spaceOfBands = (b: FillBoard): GridSpace =>
  laidSpace(linesOf(b.dealt), b.w, b.h);

/** The lines from the lowest to the highest, each after every line it lies
 * over, or `null` where some go round in a circle. */
export function layingOrder(l: LaidLines): number[] | null {
  const under = l.above.map(() => 0);
  for (const above of l.above) for (const c of above) under[c]++;
  const order = [...under.keys()].filter((c) => under[c] === 0);
  for (const c of order)
    for (const d of l.above[c]) if (--under[d] === 0) order.push(d);
  return order.length === l.n ? order : null;
}

/** What the player has painted: each line's color, numbered from 1, 0 for
 * none. */
export interface Painted {
  readonly colors: Uint8Array;
}

const paintSlot = boardSlot<Painted>("bands");

export const colorsOf = (b: FillBoard): Uint8Array => paintSlot.of(b).colors;

/** The two lines of pair `e`. */
export const pairOf = (sp: GridSpace, e: number): readonly [number, number] => [
  sp.edgeEnds[2 * e],
  sp.edgeEnds[2 * e + 1],
];

/** The lines joined in one piece by the pairs `values` has as {@link JOINED}. */
export function piecesOf(sp: GridSpace, values: ArrayLike<number>): Dsf {
  const pieces = new Dsf(sp.cells.length);
  for (const e of sp.edges) if (values[e] === JOINED) pieces.merge(...pairOf(sp, e));
  return pieces;
}

/**
 * What the paint says of each pair of lines at a peg: one band where they are
 * alike, and once a line is joined there, not one with any other line there.
 * Any other pair is open, two colors included.
 */
export function pairsPainted(sp: GridSpace, colors: Uint8Array): Int16Array {
  const out = new Int16Array(sp.edges.length);
  for (const pairs of sp.faceEdges) {
    const taken = new Set<number>();
    for (const e of pairs) {
      const [c, d] = pairOf(sp, e);
      if (colors[c] === 0 || colors[c] !== colors[d]) continue;
      out[e] = JOINED;
      taken.add(c).add(d);
    }
    for (const e of pairs)
      if (out[e] === 0 && pairOf(sp, e).some((c) => taken.has(c))) out[e] = APART;
  }
  return out;
}

/** The answer pairs `values` read as whole: each pair not joined at a peg where
 * one of its lines is joined to another is apart, and `null` where a line is
 * joined to none at one of its pegs. */
export function wholePairs(
  sp: GridSpace,
  values: ArrayLike<number>,
): Int16Array | null {
  const out = Int16Array.from(sp.edges, (e) => (values[e] === JOINED ? JOINED : APART));
  for (const [p, lines] of sp.faceCells.entries())
    for (const c of lines)
      if (!sp.faceEdges[p].some((e) => out[e] === JOINED && pairOf(sp, e).includes(c)))
        return null;
  return out;
}

/** The lines of each color, by the color. */
function wearing(colors: Uint8Array): Map<number, number[]> {
  const by = new Map<number, number[]>();
  for (const [c, k] of colors.entries()) {
    if (k === 0) continue;
    const lines = by.get(k);
    if (lines === undefined) by.set(k, [c]);
    else lines.push(c);
  }
  return by;
}

/** The pairs as the answer check reads them: open (0) while a line is not
 * painted, or two bands that share no peg wear one color, which no pair
 * shows. */
export function judgedPairs(b: FillBoard): Int16Array {
  const sp = spaceOfBands(b);
  const colors = colorsOf(b);
  const pieces = piecesOf(sp, b.values);
  const alike = [...wearing(colors).values()].every((lines) =>
    lines.every((c) => pieces.equivalent(c, lines[0])),
  );
  if (alike && !colors.includes(0)) return b.values;
  return new Int16Array(b.values.length);
}

/** The first color no line wears. */
export function freeColor(colors: Uint8Array): number {
  for (let k = 1; ; k++) if (!colors.includes(k)) return k;
}

/** Makes line `to`'s whole piece like line `from` in `colors`, both taking a
 * free color where neither is painted, and `from` taking `to`'s where only
 * `to` is. */
export function joinLines(
  sp: GridSpace,
  colors: Uint8Array,
  from: number,
  to: number,
): void {
  if (colors[from] === 0) colors[from] = colors[to] || freeColor(colors);
  if (colors[from] === colors[to]) return;
  const pieces = piecesOf(sp, pairsPainted(sp, colors));
  const lines =
    colors[to] === 0 ? [to] : sp.cells.filter((c) => pieces.equivalent(c, to));
  for (const c of lines) colors[c] = colors[from];
}

/** The two lines of pair `e`, first the one whose color a join keeps: the
 * painted one, or the one of the larger piece. */
export function pairToJoin(
  sp: GridSpace,
  colors: Uint8Array,
  e: number,
): readonly [number, number] {
  const [c, d] = pairOf(sp, e);
  if (colors[c] === 0 || colors[d] === 0) return colors[c] === 0 ? [d, c] : [c, d];
  const pieces = piecesOf(sp, pairsPainted(sp, colors));
  return pieces.size(c) < pieces.size(d) ? [d, c] : [c, d];
}

/** `b`'s colors after `edit`: the lines it paints, then the pairs it sets to
 * {@link JOINED} made alike. */
export function painted(b: FillBoard, edit: Edit): Painted {
  const { paint = [], set = [] } = edit;
  if (paint.length + set.length === 0) return paintSlot.of(b);
  const colors = colorsOf(b).slice();
  const at = (i: number, n: number): number => {
    if (!Number.isInteger(i) || i < 0 || i >= n) throw new Error(`edit: no line ${i}`);
    return i;
  };
  for (let i = 0; i < paint.length; i += 2) {
    const color = paint[i + 1];
    if (!Number.isInteger(color) || color < 0 || color > 255)
      throw new Error(`edit: no color ${color}`);
    colors[at(paint[i], colors.length)] = color;
  }
  const sp = spaceOfBands(b);
  for (let i = 0; i < set.length; i += 2)
    if (set[i + 1] === JOINED)
      joinLines(sp, colors, ...pairToJoin(sp, colors, at(set[i], sp.edges.length)));
  return { colors };
}

/** What the paint of `b` makes of its pairs. */
export const settleBands = (b: FillBoard): FillBoard => ({
  ...b,
  values: pairsPainted(spaceOfBands(b), colorsOf(b)),
});

/** The bands of the whole answer `values`, each its lines. */
const bandsOfAnswer = (sp: GridSpace, values: ArrayLike<number>): number[][] =>
  piecesOf(sp, values).classes();

/** The paint that shows the answer `values`, each band keeping the color most
 * of its lines wear where no larger share of another band wears it. */
export function paintAnswer(b: FillBoard, values: ArrayLike<number>): Edit {
  const sp = spaceOfBands(b);
  const colors = colorsOf(b);
  const bands = bandsOfAnswer(sp, values);
  const wants = bands
    .flatMap((lines, i) =>
      [...new Set(lines.map((c) => colors[c]))]
        .filter((k) => k !== 0)
        .map((k) => ({ i, k, n: lines.filter((c) => colors[c] === k).length })),
    )
    .sort((p, q) => q.n - p.n);
  const given = new Map<number, number>();
  const used = new Set<number>();
  for (const { i, k } of wants) {
    if (given.has(i) || used.has(k)) continue;
    given.set(i, k);
    used.add(k);
  }
  const paint: number[] = [];
  for (const [i, lines] of bands.entries()) {
    let k = given.get(i);
    if (k === undefined) {
      k = 1;
      while (used.has(k)) k++;
      used.add(k);
    }
    for (const c of lines) if (colors[c] !== k) paint.push(c, k);
  }
  return { paint };
}

/** The lines painted like one of another band of the answer: of each color,
 * those outside the band most of its lines are of. */
export function wrongPaint(b: FillBoard, answer: ArrayLike<number>): number[] {
  const pieces = piecesOf(spaceOfBands(b), answer);
  const out: number[] = [];
  for (const lines of wearing(colorsOf(b)).values()) {
    const share = (c: number) => lines.filter((d) => pieces.equivalent(c, d)).length;
    const most = lines.reduce((x, y) => (share(y) > share(x) ? y : x));
    out.push(...lines.filter((c) => !pieces.equivalent(c, most)));
  }
  return out.sort((x, y) => x - y);
}

/** The lines of each band `colors` has closed: a piece whose every line is
 * joined at both its pegs, none of its color elsewhere. */
export function closedBands(sp: GridSpace, colors: Uint8Array): number[][] {
  const values = pairsPainted(sp, colors);
  const pieces = piecesOf(sp, values);
  return [...wearing(colors).values()].filter((lines) =>
    lines.every(
      (c) =>
        pieces.equivalent(c, lines[0]) &&
        sp.cellEdges[c].filter((e) => values[e] === JOINED).length === 2,
    ),
  );
}

/** One line painted as the answer has it, or `null` where all are. */
export function revealLine(b: FillBoard, solved: FillBoard): Edit | null {
  const { paint = [] } = paintAnswer(b, judgedPairs(solved));
  return paint.length === 0 ? null : { paint: paint.slice(0, 2) };
}
