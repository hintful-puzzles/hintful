/**
 * A fill board as the ladder and the answer check read it: its marks, the
 * ladder run over them to a verdict, and the answer check.
 */

import type { DifficultyVerdict } from "../contract/difficulty.ts";
import { CellMarks, WideCellMarks } from "../solve/cell-marks.ts";
import type { FiringTally } from "../solve/deduction-fixpoint.ts";
import type { ClueList } from "../solve/describe-runtime.ts";
import {
  type Caps,
  type CompiledLadder,
  describedLadder,
  type Ladder,
  ladderTechniques,
  overFired,
  runLadder,
  TIERS,
} from "../solve/ladder-runtime.ts";
import { LATIN_LIBRARY } from "../solve/latin.ts";
import {
  decidedValues,
  type FillBoard,
  type FillModule,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import { claimedValues } from "./claims.ts";
import { domainMask, wideMost, wideOf } from "./domain.ts";
import { aimedKind } from "./game-id.ts";
import { holdSpans, spanFinish } from "./spans/spans.ts";
import { pairEnds } from "./tiling/notes.ts";

/** The ladder's marks on the board's values and marks, copied, whether they
 * hold of the board's clues, and the ladder's rungs. A value on the board
 * runs the techniques that run on placing, unrecorded, as one the ladder
 * places does: a bulb the player placed shines. */
export function marksOf<C>(
  module: LadderedFillModule<C>,
  board: FillBoard<C>,
): { marks: CellMarks; ok: boolean; entries: Ladder["entries"] } {
  const sp = spaceOf(module, board);
  // A claim's walls are its squares' clue's, not the region's end, until it
  // is settled: the ladder reads them as the player means them.
  const values = claimedValues(module, board, () => sp).slice();
  const narrow =
    module.play?.spans === undefined ? null : holdSpans(module, board, values);
  const marks =
    module.wideDomain === true
      ? new WideCellMarks(sp, wideMost(module, sp, board.dealt), values, (c, d) =>
          wideOf(module).holds(sp, board.dealt, c, d),
        )
      : new CellMarks(
          sp,
          domainMask(module, sp, board.dealt),
          values,
          module.repeatOf?.(sp, board.dealt) ?? null,
          module.answerSort,
          module.edgeMarkOn === "cell" ? "cell" : undefined,
        );
  const { entries, placing, striking } = ladderOf(module, board);
  marks.placing = placing;
  marks.striking = striking;
  // Before the values are seeded, which may strike.
  if (module.edgeMarkValues !== undefined) marks.edgeCands.fill(module.edgeMarkValues);
  board.squares?.forEach((v, c) => {
    if (v !== 0) marks.edgeCands[c] &= 1 << v;
  });
  // A corner note leaves its angle's mark the counts it names, and a pair
  // note relates its edges.
  board.corners?.forEach((mask, a) => {
    if (mask !== 0) marks.edgeCands[a] &= mask;
  });
  board.pairs?.forEach((relation, key) => {
    marks.relateAt(...pairEnds(board.values.length, key), relation);
  });
  // A side the player tied has the one meaning a tie states.
  const tie = module.play?.tie;
  if (tie !== undefined)
    board.tie?.forEach((tied, e) => {
      if (tied === 1) marks.edgeCands[e] &= 1 << tie.value;
    });
  // A wide domain's marks are seeded by what they were made with.
  const ok = marks.seed(
    values,
    module.wideDomain === true ? undefined : (c) => module.domainOf(sp, board.dealt, c),
  );
  marks.marked.set(board.mark);
  narrow?.(marks.cands);
  // A square an arrow's clue sits in the middle of has nothing to aim at, so
  // the player draws none there, and it is the clue's.
  const aimed = aimedKind(module);
  if (aimed !== null)
    (board.dealt[aimed as keyof C] as ClueList).at.forEach((p, q) => {
      const under = sp.centerCells[p];
      if (under.length === 1) marks.marked[under[0]] = q;
    });
  return { marks, ok, entries };
}

/** What the ladder made of a board: its verdict, and the values and marks
 * it reached. */
export interface Solved {
  readonly verdict: DifficultyVerdict;
  readonly values: Int16Array;
  readonly mark: Int32Array;
}

/**
 * Run the ladder up to tier `cap` on the board's own values and marks:
 * `solved` where every cell is decided and the values are an answer,
 * `impossible` where a technique proved the marks inconsistent or the
 * finished values are no answer, and `unsolved` where the ladder ran dry.
 */
export function solveBoard<C>(
  module: LadderedFillModule<C>,
  board: FillBoard<C>,
  cap: number | Caps,
): Solved {
  const { marks, ok, entries } = marksOf(module, board);
  const out = (verdict: DifficultyVerdict, values = marks.grid): Solved => ({
    verdict,
    values: Int16Array.from(values),
    mark: marks.marked.slice(),
  });
  if (!ok) return out("impossible");
  const caps = typeof cap === "number" ? capsOf(module, cap) : cap;
  const firings: FiringTally = new Map();
  if (runLadder(marks, ladderTechniques(marks, entries, caps, {}), { firings }))
    return out("impossible");
  const decided =
    module.play?.spans === undefined
      ? decidedValues(module, board, marks.grid)
      : spanFinish(module, board, marks.cands);
  if (decided === null || overFired(entries, caps, firings)) return out("unsolved");
  return out(isAnswerOf(module, board, decided) ? "solved" : "impossible", decided);
}

/**
 * The caps the ladder runs at on a board of tier `tier`: the description's
 * own tiers at `tier`, and each of its other scales at its top. No player
 * asks a tier on another scale, so every board is asked the top of it, as
 * upstream's solo.c asks every Killer board `DIFF_KINTERSECT`.
 */
export function capsOf<C>(module: LadderedFillModule<C>, tier: number): Caps {
  const caps: Record<string, number> = { [TIERS]: tier };
  for (const [scale, tiers] of Object.entries(module.scales ?? {}))
    caps[scale] = tiers.length - 1;
  return caps;
}

/** The ladder on the board's clues with its variations on, each library
 * technique the description places (`use: latin.*`) the engine's. */
export const ladderOf = <C>(module: LadderedFillModule<C>, board: FillBoard<C>) =>
  describedLadder(
    module as unknown as CompiledLadder<string, string, string>,
    board.dealt as never,
    {},
    LATIN_LIBRARY,
    board.variations,
  );

/** Whether `g` is an answer to the board: its clues, its variations on. */
export function isAnswerOf<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  g: ArrayLike<number>,
): boolean {
  return module.isAnswer(g, spaceOf(module, board), board.dealt, board.variations);
}

/** Whether a step or a callout of `module` marks an element of `sort`, which
 * the board then draws: it reads none of a sort no step can mark. */
export function marksSort<C>(module: FillModule<C>, sort: string): boolean {
  return (
    (module.MARKED_SORTS?.includes(sort) ?? false) ||
    (module.CALLOUTS?.some((c) =>
      Object.values(c.sorts).some((names) => Object.values(names).includes(sort)),
    ) ??
      false)
  );
}
