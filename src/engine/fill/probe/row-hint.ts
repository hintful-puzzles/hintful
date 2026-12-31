/**
 * The hint of a board of rows (`row-probe.ts`), in two halves. What the
 * scored rows prove is deduction, and is the walk of the notes: each step
 * strikes notes the player could strike. Which row to write next is not, so
 * every plan ends by suggesting one (`row-choose.ts`, or `word-choose.ts`
 * where the rows are words), in the words of `probed.suggests`, claiming only
 * what was counted. A board with no notes has no walk, and its plan is the
 * suggestion alone.
 */

import type { HintStep } from "../../contract/game.ts";
import { narratedStep } from "../../contract/game.ts";
import {
  DEDUCTION_EXHAUSTED,
  GAME_OVER,
  SEARCH_OUT_OF_REACH,
} from "../../contract/hint-refusal.ts";
import { NOTE, type Relation, type Sentence } from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import { claimRelation, judgeRivals } from "../../hint/rival-judging.ts";
import { type Clauses, statedSentence } from "../../hint/stated.ts";
import { type FillBoard, type LadderedFillModule, spaceOf } from "../board.ts";
import type { CandidateFillHint, CandidateFillHooks } from "../candidates.ts";
import { elementsOf } from "../domain.ts";
import { boardGlyphs, spokenOf } from "../glyphs.ts";
import type { FillMove } from "../notes.ts";
import type { FillUi } from "../play.ts";
import { type ChosenRow, chooseRow } from "./row-choose.ts";
import { rowOutcome, rowsOf, writtenRows } from "./row-probe.ts";
import { letterValues } from "./row-words.ts";
import { type ChosenWord, chooseWord } from "./word-choose.ts";
import { rowUi } from "./working-row.ts";

/** What a kind probed by rows says in suggesting the next one. */
export interface RowSays {
  /** Before any row is scored. */
  readonly opening: Clauses;
  /** The row that leaves the fewest. */
  readonly best: Clauses;
  /** Where one row fits. */
  readonly only: Clauses;
  /** Where the rows that fit are too many to count. */
  readonly fits?: Clauses;
  /** Of rows of words: a word that cannot be the answer. */
  readonly split?: Clauses;
}

/** The rungs of the step this adds to the walk's: of rows counted over their
 * values, and of rows of words. */
const ROW_RUNGS = ["opening", "best", "only", "fits"] as const;
const WORD_RUNGS = ["opening", "best", "only", "split"] as const;
type Rung = (typeof ROW_RUNGS)[number] | (typeof WORD_RUNGS)[number];

/** A suggestion, however it was chosen. */
interface Suggested {
  readonly row: readonly number[];
  readonly rung: Rung;
  readonly terms: Readonly<Record<string, string | number | boolean>>;
}

type Step = HintStep<FillMove, CandidateFillHint, string>;

/** Whether `move` writes a row. */
const rowOf = (move: FillMove): readonly number[] | null =>
  "row" in move && move.row !== undefined ? move.row : null;

function counted(chosen: ChosenRow): Suggested {
  return {
    row: chosen.row,
    rung:
      chosen.fitting === null
        ? "fits"
        : chosen.fitting === 1
          ? "only"
          : chosen.opening
            ? "opening"
            : "best",
    terms:
      chosen.fitting === null
        ? {}
        : {
            fitting: chosen.fitting,
            worst: need(chosen.worst, "how many rows the worst answer leaves"),
          },
  };
}

function spelled(chosen: ChosenWord): Suggested {
  return {
    row: letterValues(chosen.word),
    rung:
      chosen.fitting === 1
        ? "only"
        : chosen.opening
          ? "opening"
          : chosen.fits
            ? "best"
            : "split",
    terms: {
      word: chosen.word.toUpperCase(),
      common: chosen.common,
      fitting: chosen.fitting,
      worst: chosen.worst,
    },
  };
}

/** How a suggestion stands to the rows it was not: one row fitting, every
 * other was counted out by a score; past counting, the row is one of those
 * that fit. */
function suggestionRelation(rung: Rung, words: boolean): Relation | null {
  if (rung === "only")
    return claimRelation(
      judgeRivals([`every other ${words ? "word" : "row"}`], 0, () => "lost").claim,
    );
  return rung === "fits" ? { kind: "oneOf" } : null;
}

/** What `says` says in suggesting `chosen`, its values ringed where they go. */
function suggestionSentence(
  module: LadderedFillModule,
  says: NonNullable<NonNullable<LadderedFillModule["probed"]>["suggests"]>,
  board: FillBoard,
  chosen: Suggested,
  words: boolean,
): Sentence {
  const sp = spaceOf(module, board);
  const value = spokenOf(module, boardGlyphs(module, sp, board.dealt));
  const clauses = says[chosen.rung];
  if (clauses === undefined) throw new Error(`row hint: nothing says ${chosen.rung}`);
  return statedSentence(
    clauses,
    {
      kind: NOTE,
      at: (c) => ({ x: c, y: 0, n: 0 }),
      ring: elementsOf(module, sp).map((c) => ({
        x: c % board.w,
        y: Math.floor(c / board.w),
        n: chosen.row[c],
      })),
      marks: {},
      terms: chosen.terms,
      value,
    },
    null,
    suggestionRelation(chosen.rung, words),
  );
}

/** The step that writes `chosen`, saying `sentence`. */
function suggestionStep<Ui extends FillUi>(
  chosen: Suggested,
  sentence: Sentence,
  ui?: Ui,
): Step {
  const held = ui === undefined ? [] : rowUi.of(ui).holds;
  return narratedStep({
    move: {
      row: Array.from(chosen.row),
      kept: held.flatMap((kept, c) => (kept ? [c] : [])),
    },
    rung: chosen.rung,
    words: sentence,
    highlights: { area: [], targets: [], marks: [] },
  });
}

export function rowHint<Ui extends FillUi>(
  module: LadderedFillModule,
  walk: CandidateFillHooks<Ui> | null,
): CandidateFillHooks<Ui> {
  const rows = rowsOf(module);
  const says = module.probed?.suggests;
  if (rows === null || says === undefined)
    throw new Error("row hint: the board takes no rows, or says nothing of them");

  const words = rows.places !== undefined;

  const choose = (board: FillBoard): Suggested | null => {
    if (words) {
      const chosen = chooseWord(module, rows, board);
      return chosen === null ? null : spelled(chosen);
    }
    const chosen = chooseRow(module, rows, board);
    return chosen === null ? null : counted(chosen);
  };

  const suggest = (board: FillBoard, chosen: Suggested, ui?: Ui): Step =>
    suggestionStep(chosen, suggestionSentence(module, says, board, chosen, words), ui);

  return {
    ...walk,
    rungs: [...(walk?.rungs ?? []), ...(words ? WORD_RUNGS : ROW_RUNGS)],
    plan(board, aux, ui) {
      if (rowOutcome(rows, board) !== "ongoing") return { ok: false, error: GAME_OVER };
      const walked = walk?.plan(board, aux, ui) ?? null;
      if (walked?.ok === false && walked.error !== DEDUCTION_EXHAUSTED) return walked;
      const steps = walked?.ok === true ? walked.steps : [];
      const chosen = choose(board);
      if (chosen !== null)
        return { ok: true, steps: [...steps, suggest(board, chosen, ui)] };
      // The rows fit the held answer always, so only the listing's budget
      // leaves none.
      return steps.length > 0
        ? { ok: true, steps }
        : { ok: false, error: SEARCH_OUT_OF_REACH };
    },
    // A row is suggested, not forced, so writing another is no deduction.
    ...(walk?.judgeMove === undefined
      ? {}
      : {
          judgeMove: (before: FillBoard, after: FillBoard, ui?: Ui) =>
            writtenRows(rows, before).length === writtenRows(rows, after).length
              ? (walk.judgeMove?.(before, after, ui) ?? null)
              : null,
        }),
    keepTrack(m, shown, board) {
      const asked = rowOf(shown.move);
      if (asked === null) {
        // Every step of a board with no walk writes a row.
        if (walk === null) throw new Error("row hint: a step that writes no row");
        return walk.keepTrack(m, shown, board);
      }
      return rowOf(m)?.every((v, c) => v === asked[c]) === true ? "completed" : "off";
    },
    refreshStep(shown, board) {
      if (rowOf(shown.move) === null) return walk?.refreshStep?.(shown, board) ?? null;
      return rowOutcome(rows, board) === "ongoing" ? shown : null;
    },
  };
}
