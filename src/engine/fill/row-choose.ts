/**
 * Which row to try next on a board of rows (`row-probe.ts`): of the rows that
 * fit every score so far, the one that leaves the fewest standing whatever it
 * scores. It reads the scored rows and never the held answer or the player's
 * notes.
 *
 * Every number it returns was counted: `fitting` rows fit, and `worst` is the
 * most that can be left after this one.
 */

import { ladderTechniques, runLadder } from "../solve/ladder-runtime.ts";
import { rulesOf } from "./answer.ts";
import {
  asDealt,
  type Clues,
  type FillBoard,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import { elementsOf } from "./domain.ts";
import { type RowProbe, writtenRows } from "./row-probe.ts";
import { capsOf, marksOf } from "./solving.ts";

/** Past this many rows still fitting, they are not listed. */
const LIST_CAP = 40_000;
/** Scores the listing may work out before giving up on completeness. */
const SCORE_BUDGET = 4_000_000;
/**
 * Past this many rows still fitting, the row is the first of them rather than
 * the one leaving the fewest behind: choosing costs the square of the count.
 * Guess's boards, over every Standard answer and 2,048 Super ones
 * (2026-09-21): the first that fits needs up to 9 rows on Standard and 11 on
 * Super, choosing among at most 1,500 needs 6 and 8, against limits of 10 and
 * 12.
 */
const CHOOSE_AMONG = 1_500;

export interface ChosenRow {
  readonly row: readonly number[];
  /** Rows that fit every score, or `null` when too many to count. */
  readonly fitting: number | null;
  /** The most `row` can leave standing, or `null` when not counted. */
  readonly worst: number | null;
  /** Whether nothing has been scored yet. */
  readonly opening: boolean;
}

/** What the choosing reads of a board's rows. */
interface Scores {
  /** The score of `row` were `answer` the hidden one, a number a field. */
  of(answer: ArrayLike<number>, row: readonly number[]): readonly number[];
  /** What each row written scored. */
  readonly written: readonly {
    readonly row: readonly number[];
    readonly scored: readonly number[];
  }[];
}

function scoresOf<C>(
  module: LadderedFillModule<C>,
  rows: RowProbe,
  board: FillBoard<C>,
): Scores {
  const { scoreRow } = module;
  if (scoreRow === undefined) throw new Error("row hint: the board scores no rows");
  const sp = spaceOf(module, board);
  const records = (board.dealt as Readonly<Record<string, unknown>>)[
    rows.kind
  ] as Readonly<Record<string, readonly number[]>>;
  const of = (answer: ArrayLike<number>, row: readonly number[]) => {
    const scored = scoreRow(answer, sp, board.dealt, row);
    return rows.fields.map((f) => scored[f]);
  };
  return {
    of,
    written: writtenRows(rows, board).map((row, k) => ({
      row,
      scored: rows.fields.map((f) => records[f][k]),
    })),
  };
}

/** What each square can still hold by the scores alone, as a bit a value. */
function provenOf<C extends Clues<C>>(
  module: LadderedFillModule<C>,
  board: FillBoard<C>,
): (c: number) => number {
  const { marks, ok, entries } = marksOf(module, asDealt(board));
  const top = module.tiers.length - 1;
  if (ok) runLadder(marks, ladderTechniques(marks, entries, capsOf(module, top), {}));
  return (c) => marks.cand(c);
}

/** Whether a row, squares still blank in it, breaks no rule of the board's. */
function lawful<C>(
  module: LadderedFillModule<C>,
  board: FillBoard<C>,
): (row: Int16Array) => boolean {
  const rules = rulesOf(module);
  return (row) => rules.violations(board, row).every((v) => v.rule.startsWith("clue."));
}

/**
 * Every row that fits every score, in order, each square drawn from the values
 * `allowed` leaves it. Where the score's fields are counts over the squares
 * (`tallies`), a row part written that can no longer reach a score is left.
 */
function fittingRows(
  scores: Scores,
  cells: readonly number[],
  size: number,
  allowed: (c: number) => number,
  lawfulRow: (row: Int16Array) => boolean,
  tallies: boolean,
): { rows: number[][]; complete: boolean } {
  const found: number[][] = [];
  const row = new Int16Array(size);
  let work = 0;
  let complete = true;

  const reaches = (placed: number): boolean => {
    const left = cells.length - placed;
    if (left > 0 && !tallies) return true;
    return scores.written.every(({ row: written, scored }) => {
      work++;
      return scores
        .of(row, written)
        .every((n, f) => n <= scored[f] && n + left >= scored[f]);
    });
  };

  const visit = (i: number): void => {
    if (i === cells.length) {
      if (found.length >= LIST_CAP) complete = false;
      else found.push(cells.map((c) => row[c]));
      return;
    }
    const c = cells[i];
    for (let bits = allowed(c); bits !== 0 && complete; bits &= bits - 1) {
      if (++work > SCORE_BUDGET) {
        complete = false;
        break;
      }
      row[c] = 31 - Math.clz32(bits & -bits);
      if (lawfulRow(row) && reaches(i + 1)) visit(i + 1);
    }
    row[c] = 0;
  };
  visit(0);
  return { rows: found, complete };
}

/** The most rows of `fitting` that `row` can leave standing, over every score
 * it might get other than by being the answer. */
function worstLeft(
  scores: Scores,
  asAnswer: readonly Int16Array[],
  row: readonly number[],
  self: number,
  base: number,
): number {
  const parts = new Map<number, number>();
  let worst = 0;
  for (let a = 0; a < asAnswer.length; a++) {
    if (a === self) continue;
    let key = 0;
    for (const n of scores.of(asAnswer[a], row)) key = key * base + n;
    const n = (parts.get(key) ?? 0) + 1;
    parts.set(key, n);
    if (n > worst) worst = n;
  }
  return worst;
}

/**
 * The first row of a board whose squares may repeat, when every row fits: two
 * of each value in turn from four squares up, else one each. `null` where that
 * row is not one the board takes.
 */
function spreadRow(
  cells: readonly number[],
  size: number,
  allowed: (c: number) => number,
  lawfulRow: (row: Int16Array) => boolean,
): number[] | null {
  const each = cells.length >= 4 ? 2 : 1;
  const values = cells.map((c, i) => {
    const most = 31 - Math.clz32(allowed(c));
    return Math.min(Math.floor(i / each) + 1, most);
  });
  const row = new Int16Array(size);
  cells.forEach((c, i) => {
    row[c] = values[i];
  });
  return cells.every((c, i) => (allowed(c) & (1 << values[i])) !== 0) && lawfulRow(row)
    ? values
    : null;
}

/** The row to try on `board`, or `null` where none that fits was found. */
export function chooseRow<C extends Clues<C>>(
  module: LadderedFillModule<C>,
  rows: RowProbe,
  board: FillBoard<C>,
): ChosenRow | null {
  const sp = spaceOf(module, board);
  const cells = elementsOf(module, sp);
  const size = board.values.length;
  const scores = scoresOf(module, rows, board);
  const allowed = provenOf(module, board);
  const lawfulRow = lawful(module, board);
  const opening = scores.written.length === 0;
  const fitting = fittingRows(
    scores,
    cells,
    size,
    allowed,
    lawfulRow,
    module.probed?.tallies === true,
  );
  const [first] = fitting.rows;
  if (first === undefined) return null;
  if (!fitting.complete) return { row: first, fitting: null, worst: null, opening };

  const asAnswer = fitting.rows.map((values) => {
    const answer = new Int16Array(size);
    cells.forEach((c, i) => {
      answer[c] = values[i];
    });
    return answer;
  });
  // A field of a score is at most the squares a row has.
  const base = cells.length + 1;
  const spread = opening ? spreadRow(cells, size, allowed, lawfulRow) : null;
  const spreadAt =
    spread === null
      ? -1
      : fitting.rows.findIndex((r) => r.every((v, i) => v === spread[i]));
  let best = spreadAt < 0 ? 0 : spreadAt;
  let worst = Number.POSITIVE_INFINITY;
  if (spreadAt >= 0 || fitting.rows.length > CHOOSE_AMONG)
    worst = worstLeft(scores, asAnswer, fitting.rows[best], best, base);
  else
    for (let g = 0; g < fitting.rows.length; g++) {
      const w = worstLeft(scores, asAnswer, fitting.rows[g], g, base);
      if (w < worst) {
        worst = w;
        best = g;
      }
    }
  return { row: fitting.rows[best], fitting: fitting.rows.length, worst, opening };
}
