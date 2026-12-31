/**
 * An answer of clumps in a joined ground (`sample.clumps`), and the mend that
 * brings its board to the asked tier. The ground is one group that covers no
 * two by two, and each clump holds one clue of the kind `deal.oneIn` deals.
 *
 * Such an answer drawn at random is seldom a board: at 10x10 the deductions
 * finished none of 68 as drawn, and mended, every one was dealt (2026-12-31).
 * So a square the ladder leaves open is turned, or a clue beside it moved
 * inside its clump, and the step is kept if it leaves no more squares open.
 */

import { countMend, drawRejected, MENDED } from "../../contract/deal-census.ts";
import { need } from "../../contract/need.ts";
import { randomUpto } from "../../random/index.ts";
import { clueList, type GridSpace } from "../../solve/describe-runtime.ts";
import { type Clues, listOf } from "../clues.ts";
import type { ClumpsSample } from "../sample.ts";
import { solveBoard } from "../solving.ts";
import type { DealContext } from "./context.ts";
import type { OneInKind } from "./one-in.ts";

/** Of ten squares that break a two by two of ground, how many are taken from
 * those that grow a clump, where one does: at none, over half the clumps were
 * single squares (2026-12-31). */
const GROWING_IN_TEN = 8;

/** The moves a mend may make without a new best before the answer is drawn
 * again, for each square of the board's longer side. At 12, 30 and 80 the
 * `clumping` fixture dealt slower at 7x7 and 10x10 (2026-12-31). */
const STALL_PER_SIDE = 4;

/** One move in this many may leave more squares open, by up to
 * {@link WORSE_BY}. */
const WORSE_ONE_IN = 8;
const WORSE_BY = 3;

/** The groups of the cells holding `value`. */
function groupsHolding(
  sp: GridSpace,
  g: ArrayLike<number>,
  value: number,
): readonly (readonly number[])[] {
  const seen = new Uint8Array(sp.cells.length);
  const out: number[][] = [];
  for (const start of sp.cells) {
    if (seen[start] || g[start] !== value) continue;
    seen[start] = 1;
    const group = [start];
    // The group grows under the loop.
    for (const c of group)
      for (const d of sp.adj4[c])
        if (!seen[d] && g[d] === value) {
          seen[d] = 1;
          group.push(d);
        }
    out.push(group);
  }
  return out;
}

/** `g` with `c` holding `value`. */
function turned(g: Int16Array, c: number, value: number): Int16Array {
  const next = g.slice();
  next[c] = value;
  return next;
}

/** The two by twos of the board, as their cells. */
function blocksOf(sp: GridSpace): readonly (readonly number[])[] {
  const { w, h } = sp;
  return sp.cells
    .filter((c) => c % w < w - 1 && c < w * (h - 1))
    .map((c) => [c, c + 1, c + w, c + w + 1]);
}

/** The most squares a clump may have: a number, or a size the params give. */
function mostOf({ clumps: { most } }: ClumpsSample, cx: DealContext): number {
  if (typeof most === "number") return most;
  const { w, h } = cx.sp;
  // The context's sizes are those beyond the grid's.
  const sizes: Readonly<Record<string, number>> = { ...cx.sizes, w, h };
  return need(sizes[most], `the size ${most}`);
}

/** Whether the clumps of `g` are within the sample's bounds: none past the
 * most, and no more single squares than their share. */
function within(sample: ClumpsSample, cx: DealContext, g: Int16Array): boolean {
  const { value, alone } = sample.clumps;
  const groups = groupsHolding(cx.sp, g, value);
  const most = mostOf(sample, cx);
  return (
    groups.every((group) => group.length <= most) &&
    groups.filter((group) => group.length === 1).length <= alone * groups.length
  );
}

/**
 * An answer drawn: all ground at first, then a random two by two of it broken
 * at a time, at a square that leaves the ground one group and its clump within
 * the most. `null` where a two by two has no such square, or the clumps are
 * out of the sample's bounds.
 */
export function drawClumps(sample: ClumpsSample, cx: DealContext): Int16Array | null {
  const { sp, rs } = cx;
  const { value } = sample.clumps;
  const { rest } = sample;
  const most = mostOf(sample, cx);
  const blocks = blocksOf(sp);
  let g: Int16Array = new Int16Array(sp.cells.length).fill(rest);
  // Each pass takes a square of the ground, so there are no more than it has.
  for (let left = sp.cells.length; left > 0; left--) {
    const whole = blocks.filter((b) => b.every((c) => g[c] === rest));
    if (whole.length === 0) return within(sample, cx, g) ? g : null;
    const ways: { next: Int16Array; grows: boolean }[] = [];
    for (const c of whole[randomUpto(rs, whole.length)]) {
      const next = turned(g, c, value);
      const size =
        groupsHolding(sp, next, value).find((group) => group.includes(c))?.length ?? 0;
      if (size <= most && groupsHolding(sp, next, rest).length === 1)
        ways.push({ next, grows: size > 1 });
    }
    if (ways.length === 0) return null;
    const growing = ways.filter((way) => way.grows);
    const from =
      growing.length > 0 && randomUpto(rs, 10) < GROWING_IN_TEN ? growing : ways;
    g = from[randomUpto(rs, from.length)].next;
  }
  return null;
}

/** A board on the way: its answer, its clues, and the squares the ladder at
 * the asked tier leaves open. */
interface Standing {
  readonly g: Int16Array;
  readonly clues: Clues;
  readonly open: readonly number[];
}

/** The one kind the deal puts one of in each clump. */
function clumpKind(cx: DealContext): readonly [string, OneInKind] {
  const kinds = Object.entries(cx.module.oneIn ?? {});
  if (kinds.length !== 1) throw new Error("deal sample clumps: one kind dealt one in");
  return kinds[0];
}

/** `g`'s clues, each clump's at one of its squares in `held` where it has any,
 * and at a random one of its own where not; `null` where a clump has no clue
 * that holds. */
function cluesOf(
  sample: ClumpsSample,
  cx: DealContext,
  g: Int16Array,
  held: ReadonlySet<number>,
): Clues | null {
  const { module, sp, rs, given } = cx;
  const [kind, { value: valueAt }] = clumpKind(cx);
  const bare = module.deriveClues(g, sp, {}, given, () => 0);
  const placed: { at: number; v: number }[] = [];
  for (const group of groupsHolding(sp, g, sample.clumps.value)) {
    const kept = group.filter((c) => held.has(c));
    const from = kept.length > 0 ? kept : group;
    const at = from[randomUpto(rs, from.length)];
    const v = valueAt(g, sp, bare, at);
    if (v === null) return null;
    placed.push({ at, v });
  }
  // A list holds its clues in cell order.
  placed.sort((a, b) => a.at - b.at);
  const list = clueList(
    placed.map((p) => p.at),
    placed.map((p) => p.v),
    sp.cells.length,
  );
  return { ...bare, [kind]: list };
}

/** The boards a mend at `tier` steps between: the one it starts from, and those
 * a move makes. */
function steps(sample: ClumpsSample, cx: DealContext, tier: number) {
  const { module, sp, rs, variations } = cx;
  const { value } = sample.clumps;
  const { rest } = sample;
  const [kind] = clumpKind(cx);
  const pick = <T>(from: readonly T[]): T => from[randomUpto(rs, from.length)];

  const standing = (g: Int16Array, held: ReadonlySet<number>): Standing | null => {
    const clues = cluesOf(sample, cx, g, held);
    if (clues === null || !module.isAnswer(g, sp, clues, variations)) return null;
    const { verdict, values } = solveBoard(module, cx.board(clues), tier);
    if (verdict === "impossible")
      throw new Error("deal: the ladder refuses the answer dealt");
    return { g, clues, open: sp.cells.filter((c) => values[c] === 0) };
  };
  const turnedNear = (g: Int16Array, near: readonly number[], held: Set<number>) => {
    const at = pick(near);
    const next = turned(g, at, g[at] === value ? rest : value);
    return within(sample, cx, next) ? standing(next, held) : null;
  };
  const clueMoved = (g: Int16Array, near: readonly number[], held: Set<number>) => {
    const beside = groupsHolding(sp, g, value).filter(
      (group) => group.length > 1 && group.some((d) => near.includes(d)),
    );
    if (beside.length === 0) return null;
    const group = pick(beside);
    const to = pick(group.filter((d) => !held.has(d)));
    for (const d of group) held.delete(d);
    return standing(g, held.add(to));
  };
  return {
    first: (g: Int16Array) => standing(g, new Set()),
    /** The board a move at or beside one of `cells` makes; `null` where it
     * breaks a rule or a bound, or moves nothing. */
    moved({ g, clues }: Standing, cells: readonly number[]): Standing | null {
      const c = pick(cells);
      const near = [c, ...sp.adj4[c]];
      const held = new Set(listOf(clues, kind).at);
      const move = randomUpto(rs, 2) === 0 ? turnedNear : clueMoved;
      return move(g, near, held);
    },
    own: ({ clues }: Standing): Clues => ({ [kind]: listOf(clues, kind) }),
  };
}

/** Says how a mend that left `open` squares open at the fewest ended, to a
 * deal's census. */
const ended = (cx: DealContext, why: string, open: number): void =>
  countMend({ why, open, cells: cx.sp.cells.length });

/** `at` moved until the ladder leaves none of it open; `null` where the moves
 * stop coming closer. */
function finished(
  cx: DealContext,
  { moved }: ReturnType<typeof steps>,
  from: Standing,
): Standing | null {
  const { sp, rs, spent } = cx;
  const stall = STALL_PER_SIDE * Math.max(sp.w, sp.h);
  let at = from;
  let fewest = at.open.length;
  for (let since = 0; at.open.length > 0; since++) {
    if (since >= stall) {
      ended(cx, `stalled, ${STALL_PER_SIDE} moves a side without a new best`, fewest);
      return drawRejected("fill: the clumps' mend stopped coming closer");
    }
    spent.moves++;
    const next = moved(at, at.open);
    const worse = randomUpto(rs, WORSE_ONE_IN) === 0 ? WORSE_BY : 0;
    if (next === null || next.open.length > at.open.length + worse) continue;
    at = next;
    if (at.open.length < fewest) {
      fewest = at.open.length;
      since = -1;
    }
  }
  return at;
}

/**
 * `drawn` mended until the ladder finishes its board at `tier` and not at the
 * tier below: that answer and the clues in its clumps. `null` where it is to be
 * drawn again.
 *
 * A board the tier below finishes too is walked on, each move keeping it
 * finished, for as many moves as the deal has spent mending: where boards come
 * right quickly a fresh draw is as cheap.
 */
export function mendedClumps(
  sample: ClumpsSample,
  cx: DealContext,
  drawn: Int16Array,
  tier: number,
): { readonly g: Int16Array; readonly own: Clues } | null {
  const to = steps(sample, cx, tier);
  const first = to.first(drawn);
  if (first === null) return drawRejected("fill: the clumps drawn break a rule");
  let at = finished(cx, to, first);
  if (at === null) return null;
  const tooEasy = ({ clues }: Standing) => tier > 0 && cx.finishes(clues, tier - 1);
  let easy = tooEasy(at);
  for (let walk = cx.spent.moves; easy; walk--) {
    if (walk <= 0) {
      ended(cx, "too easy, its walk to a harder board spent", 0);
      return drawRejected("fill: the tier below finishes the clumps mended");
    }
    const next = to.moved(at, cx.sp.cells);
    if (next === null || next.open.length > 0) continue;
    at = next;
    easy = tooEasy(at);
  }
  ended(cx, MENDED, 0);
  return { g: at.g, own: to.own(at) };
}
