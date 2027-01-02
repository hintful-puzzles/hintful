/**
 * A fill board as the ladder and the answer check read it: its marks, the
 * ladder run over them to a verdict, and the answer check.
 */

import type { DifficultyVerdict } from "../contract/difficulty.ts";
import { CellMarks, WideCellMarks } from "../solve/cell-marks.ts";
import type { FiringTally } from "../solve/deduction-fixpoint.ts";
import { opensRegions } from "../solve/described-rules.ts";
import {
  type Caps,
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
import { listOf } from "./clues.ts";
import { domainMask, wideMost, wideOf } from "./domain.ts";
import { aimedKind } from "./game-id.ts";
import { meantValues, partsOf, stateOf } from "./states.ts";

/** What runs as the ladder places a value on `board`: its techniques `placing`,
 * and on regions walls part, the inside of one. No wall stands there, so what
 * joins squares into one region, or closes one off, gives the edges inside,
 * which no technique then has to conclude. */
function placingOn(
  { oneRegion, play }: LadderedFillModule,
  board: FillBoard,
  placing: CellMarks["placing"],
): CellMarks["placing"] {
  const { primary: wall, secondary: none } = play ?? {};
  if (oneRegion === undefined || wall === undefined || none === undefined)
    return placing;
  return [
    ...placing,
    opensRegions(
      (G, on) => oneRegion(G, on, board.dealt),
      wall,
      none,
      (e) => board.values[e] !== 0,
    ),
  ];
}

/** Aim each square under an arrow's clue at it, as the board shows: no step
 * asks for its arrow, and every technique reads it as aimed there. */
function aimUnder(
  module: LadderedFillModule,
  board: FillBoard,
  { sp, marked }: CellMarks,
): void {
  const aimed = aimedKind(module);
  if (aimed === null) return;
  listOf(board.dealt, aimed).at.forEach((p, q) => {
    for (const c of sp.centerCells[p]) marked[c] = q;
  });
}

/** The ladder's marks on the board's values and marks, copied, whether they
 * hold of the board's clues, and the ladder's rungs. A value on the board
 * runs the techniques that run on placing, unrecorded, as one the ladder
 * places does: a bulb the player placed shines. */
export function marksOf(
  module: LadderedFillModule,
  board: FillBoard,
): { marks: CellMarks; ok: boolean; entries: Ladder["entries"] } {
  const sp = spaceOf(module, board);
  const values = meantValues(module, board).slice();
  const kept = partsOf(module).flatMap(
    ({ ladder }) => ladder?.(module, board, values) ?? [],
  );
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
          module.edgeMarkOn,
        );
  const { entries, placing, striking } = ladderOf(module, board);
  marks.placing = placingOn(module, board, placing);
  marks.striking = striking;
  // Before the values are seeded, which may strike.
  if (module.edgeMarkValues !== undefined) marks.edgeCands.fill(module.edgeMarkValues);
  for (const { bound } of kept) bound?.(marks);
  // A wide domain's marks are seeded by what they were made with.
  const ok = marks.seed(
    values,
    module.wideDomain === true ? undefined : (c) => module.domainOf(sp, board.dealt, c),
  );
  marks.marked.set(board.mark);
  for (const { narrow } of kept) narrow?.(marks.cands);
  aimUnder(module, board, marks);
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
export function solveBoard(
  module: LadderedFillModule,
  board: FillBoard,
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
  const state = stateOf(module);
  const decided =
    state?.decided === undefined
      ? decidedValues(module, board, marks.grid)
      : state.decided(module, board, marks.cands);
  if (decided === null || overFired(entries, caps, firings)) return out("unsolved");
  return out(isAnswerOf(module, board, decided) ? "solved" : "impossible", decided);
}

/**
 * The caps the ladder runs at on a board of tier `tier`: the description's
 * own tiers at `tier`, and each of its other scales at its top. No player
 * asks a tier on another scale, so every board is asked the top of it, as
 * upstream's solo.c asks every Killer board `DIFF_KINTERSECT`.
 */
export function capsOf(module: LadderedFillModule, tier: number): Caps {
  const caps: Record<string, number> = { [TIERS]: tier };
  for (const [scale, tiers] of Object.entries(module.scales ?? {}))
    caps[scale] = tiers.length - 1;
  return caps;
}

/** The ladder on the board's clues with its variations on, each library
 * technique the description places (`use: latin.*`) the engine's. */
export const ladderOf = (module: LadderedFillModule, board: FillBoard) =>
  describedLadder(module, board.dealt, LATIN_LIBRARY, board.variations);

/** Whether `g` is an answer to the board: its clues, its variations on. */
export function isAnswerOf(
  module: FillModule,
  board: FillBoard,
  g: ArrayLike<number>,
): boolean {
  return module.isAnswer(g, spaceOf(module, board), board.dealt, board.variations);
}

/** Whether a step or a callout of `module` marks an element of `sort`, which
 * the board then draws: it reads none of a sort no step can mark. */
export function marksSort(module: FillModule, sort: string): boolean {
  return (
    (module.MARKED_SORTS?.includes(sort) ?? false) ||
    (module.CALLOUTS?.some((c) =>
      Object.values(c.sorts).some((names) => Object.values(names).includes(sort)),
    ) ??
      false)
  );
}
