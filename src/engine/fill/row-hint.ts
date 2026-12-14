/**
 * The hint of a board of rows (`row-probe.ts`), in two halves. What the
 * scored rows prove is deduction, and is the walk of the notes: each step
 * strikes notes the player could strike. Which row to write next is not, so
 * every plan ends by suggesting one (`row-choose.ts`), in the words of
 * `probed.suggests`, claiming only what was counted.
 */

import type { HintStep } from "../contract/game.ts";
import { narratedStep } from "../contract/game.ts";
import {
  DEDUCTION_EXHAUSTED,
  GAME_OVER,
  SEARCH_OUT_OF_REACH,
} from "../contract/hint-refusal.ts";
import { NOTE, type Relation, type Sentence } from "../contract/hint-words.ts";
import { claimRelation, judgeRivals } from "../hint/rival-judging.ts";
import { type Clauses, statedSentence } from "../hint/stated.ts";
import {
  type Clues,
  type FillBoard,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import type { CandidateFillHint, CandidateFillHooks } from "./candidates.ts";
import { elementsOf } from "./domain.ts";
import { boardGlyphs, spokenOf } from "./glyphs.ts";
import type { FillMove } from "./notes.ts";
import type { FillUi } from "./play.ts";
import { type ChosenRow, chooseRow } from "./row-choose.ts";
import { rowOutcome, rowsOf, writtenRows } from "./row-probe.ts";

/** What a kind probed by rows says in suggesting the next one. */
export interface RowSays {
  /** Before any row is scored. */
  readonly opening: Clauses;
  /** The row that leaves the fewest. */
  readonly best: Clauses;
  /** Where one row fits. */
  readonly only: Clauses;
  /** Where the rows that fit are too many to count. */
  readonly fits: Clauses;
}

/** The rungs of the step this adds to the walk's. */
const ROW_RUNGS = ["opening", "best", "only", "fits"] as const;

type Step = HintStep<FillMove, CandidateFillHint, string>;

/** Whether `move` writes a row. */
const rowOf = (move: FillMove): readonly number[] | null =>
  "row" in move && move.row !== undefined ? move.row : null;

export function rowHint<C extends Clues<C>, Ui extends FillUi>(
  module: LadderedFillModule<C>,
  walk: CandidateFillHooks<C, Ui>,
): CandidateFillHooks<C, Ui> {
  const rows = rowsOf(module);
  const says = module.probed?.suggests;
  if (rows === null || says === undefined)
    throw new Error("row hint: the board takes no rows, or says nothing of them");

  const rungOf = (chosen: ChosenRow): (typeof ROW_RUNGS)[number] =>
    chosen.fitting === null
      ? "fits"
      : chosen.fitting === 1
        ? "only"
        : chosen.opening
          ? "opening"
          : "best";

  /** The step that writes `chosen`, its values ringed in the squares' notes. */
  const suggest = (board: FillBoard<C>, chosen: ChosenRow, ui?: Ui): Step => {
    const sp = spaceOf(module, board);
    const cells = elementsOf(module, sp);
    const rung = rungOf(chosen);
    const value = spokenOf(module, boardGlyphs(module, sp, board.dealt));
    // One row fitting, every other was counted out by a score; past counting,
    // the row is one of those that fit.
    const relation: Relation | null =
      rung === "only"
        ? claimRelation(judgeRivals(["every other row"], 0, () => "lost").claim)
        : rung === "fits"
          ? { kind: "oneOf" }
          : null;
    const words: Sentence = statedSentence(
      says[rung],
      {
        kind: NOTE,
        at: (c) => ({ x: c, y: 0, n: 0 }),
        ring: cells.map((c) => ({
          x: c % board.w,
          y: Math.floor(c / board.w),
          n: chosen.row[c],
        })),
        marks: {},
        terms:
          chosen.fitting === null
            ? {}
            : { fitting: chosen.fitting, worst: chosen.worst },
        value,
      },
      null,
      relation,
    );
    const row = Array.from(chosen.row);
    return narratedStep({
      move: {
        row,
        kept: ((ui as { holds?: boolean[] } | undefined)?.holds ?? []).flatMap(
          (held, c) => (held ? [c] : []),
        ),
      },
      rung,
      words,
      highlights: { area: [], targets: [], marks: [] },
    });
  };

  return {
    ...walk,
    rungs: [...(walk.rungs ?? []), ...ROW_RUNGS],
    plan(board, aux, ui) {
      if (rowOutcome(rows, board) !== "ongoing") return { ok: false, error: GAME_OVER };
      const walked = walk.plan(board, aux, ui);
      if (!walked.ok && walked.error !== DEDUCTION_EXHAUSTED) return walked;
      const steps = walked.ok ? walked.steps : [];
      const chosen = chooseRow(module, rows, board);
      if (chosen !== null)
        return { ok: true, steps: [...steps, suggest(board, chosen, ui)] };
      // The rows fit the held answer always, so only the listing's budget
      // leaves none.
      return steps.length > 0
        ? { ok: true, steps }
        : { ok: false, error: SEARCH_OUT_OF_REACH };
    },
    // A row is suggested, not forced, so writing another is no deduction.
    ...(walk.judgeMove === undefined
      ? {}
      : {
          judgeMove: (before: FillBoard<C>, after: FillBoard<C>, ui?: Ui) =>
            writtenRows(rows, before).length === writtenRows(rows, after).length
              ? (walk.judgeMove?.(before, after, ui) ?? null)
              : null,
        }),
    keepTrack(m, shown, board) {
      const asked = rowOf(shown.move);
      if (asked === null) return walk.keepTrack(m, shown, board);
      return rowOf(m)?.every((v, c) => v === asked[c]) === true ? "completed" : "off";
    },
    refreshStep(shown, board) {
      if (rowOf(shown.move) === null) return walk.refreshStep?.(shown, board) ?? null;
      return rowOutcome(rows, board) === "ongoing" ? shown : null;
    },
  };
}
