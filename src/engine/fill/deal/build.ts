/**
 * An answer built by the ladder (`sample: build`), Unruly's and Light Up's
 * sampler (`samplers.ts`).
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { variationsOf } from "../../game-id/settings/flag.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { offByParams } from "../../solve/describe-runtime/outline.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { ladderTechniques, runLadder } from "../../solve/ladder-runtime.ts";
import { newBoard } from "../board.ts";
import { type FillDeal, type FillParams, sizesOf } from "../game-id.ts";
import type { BuiltSample } from "../sample.ts";
import { capsOf, marksOf } from "../solving.ts";
import { withLatin } from "./clue-steps.ts";
import {
  type DealContext,
  type DealtFillModule,
  type Grown,
  givenBy,
} from "./context.ts";
import { firstLaid } from "./first-laid.ts";
import { hiddenKinds } from "./hide-settings.ts";
import { keepingAll } from "./keeping.ts";
import { unmerged } from "./partition.ts";
import { sightlinesLaid } from "./sightlines.ts";

/** What a build returns where a placement left no answer or a cell undecided:
 * a sign that its ladder was too low to steer it. */
export const DEAD_END = "dead end";

/** The resolution a build's share is drawn at. */
const CHANCE = 1 << 20;

/** The draw refused at `stage`, a build having met a dead end or built an
 * answer that breaks a rule: the next builds at a tier higher
 * (`DealContext.buildTier`). */
export function climbBuild(cx: DealContext, stage: string): null {
  cx.buildTier = Math.min(cx.buildTier + 1, cx.module.tiers.length - 1);
  return drawRejected(stage);
}

/** The cells in the order the build visits them: bottom row first where
 * `upward`, else shuffled. */
function buildOrder(upward: boolean, sp: GridSpace, rs: RandomState): number[] {
  const order = Array.from(sp.cells);
  if (upward)
    order.sort((a, b) => Math.floor(b / sp.w) - Math.floor(a / sp.w) || a - b);
  else shuffle(order, rs);
  return order;
}

/** Places on `marks` each cell of `laid` that `start` leaves undecided. */
function placeLaid(
  marks: { place(c: number, v: number): void },
  sp: GridSpace,
  start: Int16Array,
  laid: Int16Array,
): void {
  for (const c of sp.cells)
    if (start[c] === 0 && laid[c] !== 0) marks.place(c, laid[c]);
}

/** What a build is dealt for. */
interface BuildBoard {
  readonly module: DealtFillModule;
  readonly deal: FillDeal;
  readonly sp: GridSpace;
  readonly p: FillParams;
  readonly rs: RandomState;
}

/** The cells laid first, and the clues the build reads off them, every other
 * kind blank. */
function blankOf(on: BuildBoard, sample: BuiltSample, draw: number, divided: Grown) {
  const { module, deal, sp, p, rs } = on;
  const { first } = sample;
  const start =
    first === undefined
      ? new Int16Array(sp.cells.length)
      : firstLaid(first, deal, p, rs, draw);
  const derived = module.deriveClues(
    start,
    sp,
    { ...unmerged(deal, sp), ...divided },
    givenBy(module, deal, p, sp),
  );
  // A Latin kind is a Latin square's on the cells built round, so the ladder
  // reads numbers none of which repeats (upstream singles.c's new_game_desc).
  const numbered = withLatin(derived, deal, sp, start, rs);
  // With nothing laid first, the build reads no clue the answer derives: a
  // blank board's are no answer's (a line's count of a letter is 0 on it,
  // ABCD's). A kind dealt apart from the answer is read: a Latin kind's
  // numbers (Singles'), and the squares off the outline (Bricks' corners).
  // Laid first, the build reads the shown kinds the domain reads (Light Up's
  // walls, Undead's mirrors), each other kind derived from the first cells
  // alone being no answer's (Undead's sightlines over a board of mirrors).
  const apart = [deal.latin?.kind, offByParams(deal.outline)];
  const hidden = first === undefined ? [] : hiddenKinds(deal, p, variationsOf(p));
  const read = (k: string): boolean =>
    first === undefined
      ? apart.includes(k)
      : (sample.reads ?? []).includes(k) && !hidden.includes(k);
  const blank = keepingAll(
    numbered,
    deal,
    Object.keys(deal.universes).filter((k) => !read(k)),
    sp,
    [],
  );
  return { start, blank };
}

/** How a build of `sample` goes on after a placement: `settled` runs the
 * ladder, and says how the build ends, or "on" where it goes on. */
function settlerOf(
  { module, sp, p }: BuildBoard,
  sample: BuiltSample,
  marks: CellMarks,
  ladder: ReturnType<typeof ladderTechniques>,
) {
  const fallback = sample.fallback?.value ?? null;
  const most = fallback === null ? 0 : fallbackMost(module, sp, p);
  let fell = 0;
  /** Gives each of `cells` the fallback, false where that is past its most. */
  const fallBack = (cells: readonly number[]): boolean => {
    fell += cells.length;
    if (fallback === null || fell > most) return false;
    for (const c of cells) marks.force(c, fallback);
    return true;
  };
  /** The ladder run, and where it leaves an undecided cell no value, that
   * cell given the fallback and the ladder run again (upstream rome.c's
   * goals): `"past"` where the fallback goes past its most. */
  const settle = (): typeof DEAD_END | "past" | null => {
    while (runLadder(marks, ladder)) {
      if (fallback === null) return DEAD_END;
      const stuck = sp.cells.filter(
        (c) => marks.grid[c] === 0 && marks.candCount(c) === 0,
      );
      if (stuck.length === 0) return DEAD_END;
      if (!fallBack(stuck)) return "past";
    }
    return null;
  };
  const tooMany = (): null =>
    drawRejected("fill: the build fell back on too many cells");
  const settled = (): typeof DEAD_END | null | "on" => {
    const after = settle();
    if (after === "past") return tooMany();
    return after ?? "on";
  };
  return { fallback, fallBack, tooMany, settled };
}

/**
 * A random value of its domain, or the build's one value, on a random
 * undecided cell, then every cell the ladder up to `tier` decides from
 * those, until none is left; {@link DEAD_END} where a placement left no
 * answer or a cell undecided, and `null` where the board offers none at
 * all. The board is built on the clues a blank board derives, which are
 * none where the clues are the placed cells (Unruly's givens). Upstream's
 * unruly.c `unruly_fill_game`. With `first`, its value is dealt first on a
 * share of the cells, as symmetric as the options ask, and the build is on
 * the clues those cells derive with every clue of the hidden kind hidden
 * (Light Up's walls, upstream's lightup.c `set_blacks`). With `fallback`, a
 * cell left no value takes the fallback and the build goes on, the draw
 * refused past its most (Rome's goals). A partition the deal merges on the
 * answer is a cell a part throughout, and one divided apart from it is
 * `divided`'s.
 */
export function buildAnswer(
  on: BuildBoard,
  sample: BuiltSample,
  draw: number,
  tier: number,
  divided: Grown,
): Int16Array | typeof DEAD_END | null {
  const { module, sp, p, rs } = on;
  const { start, blank } = blankOf(on, sample, draw, divided);
  if (module.firstKeeps?.(sp, { ...blank, ...sizesOf(p) }, p.diff) === false)
    return drawRejected("fill: the first cells' keep refuses them");
  const board = newBoard(module, sp.w, sp.h, blank, variationsOf(p));
  // One set of marks the whole build, the ladder run again after each
  // placement: a fresh solve each time cost a 12x16 Light Up deal seconds.
  const { marks, ok, entries } = marksOf(module, board);
  if (!ok) return null;
  const ladder = ladderTechniques(marks, entries, capsOf(module, tier), {});
  if (runLadder(marks, ladder)) return null;
  if (sample.sightlines !== undefined) {
    placeLaid(marks, sp, start, sightlinesLaid(on, sample.sightlines, start, blank));
    if (runLadder(marks, ladder)) return DEAD_END;
  }
  const { fallback, fallBack, tooMany, settled } = settlerOf(on, sample, marks, ladder);
  const build = sample.build === true ? null : sample.build;
  const order = buildOrder(build?.order === "upward", sp, rs);
  const open = order.filter((c) => board.fixed[c] === 0);
  // With a share, each cell in turn takes the build's value at that chance
  // where it may, and another value otherwise; with a count, the first
  // cells the value and the rest any; without either, the value alone.
  const only =
    build === null || build.share !== undefined || build.count === true
      ? null
      : build.value;
  const valuesAt = (c: number): number[] =>
    takeable(module.domainOf(sp, blank, c), (v) => marks.has(c, v), only);
  let seeded = build?.count === true ? buildCount(module, sp, p) : 0;
  // Undecided cell `c` given a value, and how the build ends, or "on".
  const place = (c: number): typeof DEAD_END | null | "on" => {
    if (seeded > 0 && build !== null) {
      seeded--;
      if (!marks.has(c, build.value)) return null;
      marks.place(c, build.value);
      return settled();
    }
    const values = valuesAt(c);
    const preferred = build?.prefer?.find((v) => values.includes(v));
    if (preferred !== undefined) marks.place(c, preferred);
    else if (values.length > 0) marks.place(c, pickValue(values, build, rs));
    else if (fallback === null) return only === null ? DEAD_END : "on";
    else if (!fallBack([c])) return tooMany();
    return settled();
  };
  for (const c of order) {
    if (marks.grid[c] !== 0) continue;
    const end = place(c);
    if (end !== "on") return end;
  }
  if (marks.grid.includes(0)) return DEAD_END;
  if (!holdsLeast(build, open, marks.grid)) return null;
  return Int16Array.from(marks.grid);
}

/** The values of `domain` a cell that `has` them may take: the value `only`
 * alone where the build has one. */
function takeable(
  domain: number,
  has: (v: number) => boolean,
  only: number | null,
): number[] {
  const values: number[] = [];
  for (let m = domain; m !== 0; m &= m - 1) {
    const v = 31 - Math.clz32(m & -m);
    if (has(v) && (only === null || v === only)) values.push(v);
  }
  return values;
}

/** Whether the build's value is on at least its least share of the `open`
 * cells, where it asks for one. */
function holdsLeast(
  build: Exclude<BuiltSample["build"], true> | null,
  open: readonly number[],
  grid: ArrayLike<number>,
): boolean {
  const least = build?.least;
  if (least === undefined) return true;
  return open.filter((c) => grid[c] === build?.value).length >= least * open.length;
}

/** The most cells a build on these params gives its fallback value. */
function fallbackMost(module: DealtFillModule, sp: GridSpace, p: FillParams): number {
  if (module.fallbackMost === undefined)
    throw new Error("deal: a build's fallback with no fallbackMost");
  return module.fallbackMost(sp, sizesOf(p));
}

/** How many cells, the first in a build's order, take its value. */
function buildCount(module: DealtFillModule, sp: GridSpace, p: FillParams): number {
  if (module.buildCount === undefined)
    throw new Error("deal: a build's count with no buildCount");
  return module.buildCount(sp, sizesOf(p));
}

/** The value a build lays on a cell that may hold `values`: with a share,
 * the build's own at that chance and another otherwise; else one at random. */
function pickValue(
  values: readonly number[],
  build: Exclude<BuiltSample["build"], true> | null,
  rs: RandomState,
): number {
  const share = build?.share;
  if (build === null || share === undefined)
    return values[randomUpto(rs, values.length)];
  const others = values.filter((v) => v !== build.value);
  if (others.length === 0) return build.value;
  if (values.includes(build.value) && randomUpto(rs, CHANCE) < share * CHANCE)
    return build.value;
  return others[randomUpto(rs, others.length)];
}
