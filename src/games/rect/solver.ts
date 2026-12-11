/**
 * Rectangles' solver: the ladder `rect.description.yaml` states, compiled, on
 * the engine's marks and runner (`engine/solve/cell-marks.ts` and
 * `ladder-runtime.ts`), the answer check its rules compile to, and the search
 * beneath the ladder.
 *
 * The answer is on the edges between squares side by side, each a line or
 * none. A clue's fits are the rectangles it allows round its square that the
 * marks leave open, which the description defines once (`fits`) and this
 * file reads where it needs them. Easy is `fit`, `reach` and `overlap`;
 * Normal adds `starve` and `line`. Beneath the ladder, a search by trial and
 * error ({@link searchAnswers}) counts a board's answers to two: it serves
 * the Solve command and `findMistakes`, and deals the Unreasonable tier.
 *
 * A hint walks the same ladder, one firing at a time (`hint.ts`), each in the
 * words its technique states.
 */

import type { Rect } from "../../engine/contract/types.ts";
import {
  type Answer,
  type AnswerSearch,
  answerCache,
  type Deduced,
  searchAnswers as searchBoard,
  solvedPositions,
} from "../../engine/solve/answer-search.ts";
import { CellMarks } from "../../engine/solve/cell-marks.ts";
import type { FiringTally } from "../../engine/solve/deduction-fixpoint.ts";
import {
  cluesWhere,
  describedSpace,
  type GridSpace,
  rangeMask,
  rectInner,
  rectRim,
  through,
} from "../../engine/solve/describe-runtime.ts";
import { describedRules } from "../../engine/solve/described-rules.ts";
import {
  describedLadder,
  type Ladder,
  ladderTechniques,
  runLadder,
  TIERS,
} from "../../engine/solve/ladder-runtime.ts";
import * as rect from "../../generated/games/rect/rect.compiled.ts";
import type { RectEdge } from "./hint-marks.ts";
import { HIDDEN, type RectClues, type RectState } from "./state.ts";

/** What the description reads an edge as holding. */
export const WALL = 1;
const OPEN = 2;

/** The tier the whole ladder runs at. */
const TOP = rect.ladder.reduce((top, e) => Math.max(top, e.tier), 0);

// --- the board as the description reads it -----------------------------------

/** The board as the description deals it: each clue's size, 0 where it shows
 * none, and the shape of each that names one. Made afresh on each call: the
 * generator strips and moves clues in place, so nothing keyed on the arrays
 * can be trusted to match what they hold. */
function dealtOf({ grid, shapes }: RectClues): rect.Dealt {
  return {
    number: cluesWhere(
      grid,
      (n) => n !== 0,
      (n) => (n === HIDDEN ? 0 : n),
    ),
    shape: cluesWhere(shapes, (s, c) => s !== 0 && grid[c] !== 0),
  };
}

/** Where edge `e` is in the game's own layout: a line on top of square `i`
 * (`hedge`), or on its left (`vedge`). */
export function lineOf(sp: GridSpace, e: number): RectEdge {
  const p = sp.edgeEnds[2 * e];
  const q = sp.edgeEnds[2 * e + 1];
  // A grid one square wide has its squares below one another `p + 1` apart.
  const down = q === p + sp.w;
  return { edge: down ? "h" : "v", x: q % sp.w, y: (q / sp.w) | 0 };
}

/** The board as the description's rules read it, every edge with no line
 * read as none. */
export const finished = describedRules<RectState, [rect.Dealt, string[]]>(rect, {
  grid({ w, h, hedge, vedge }) {
    const sp = describedSpace(rect.units, w, h);
    return Uint8Array.from(sp.edges, (e) => {
      const { edge, x, y } = lineOf(sp, e);
      return (edge === "h" ? hedge : vedge)[y * w + x] ? WALL : OPEN;
    });
  },
  size: (s) => [s.w, s.h],
  deals: (s) => [dealtOf(s), s.shapes.some((shape) => shape !== 0) ? ["Patches"] : []],
});

/** The rectangle the description numbers `r`. */
export function rectOf(sp: GridSpace, r: number): Rect {
  const n = sp.cells.length;
  const a = Math.floor(r / n);
  const b = r % n;
  const x = a % sp.w;
  const y = (a / sp.w) | 0;
  return { x, y, w: (b % sp.w) - x + 1, h: ((b / sp.w) | 0) - y + 1 };
}

/** The rungs a step can be, cheapest first: the ladder's techniques. */
export const RECT_RUNGS = rect.ladder.map((e) => e.id);
export type RectRung = rect.LadderId;

// --- deduction ---------------------------------------------------------------

/** The working state of a deduction: the marks on the edges, and the ladder
 * over the board's clues. */
export interface Deduction {
  m: CellMarks;
  ladder: Ladder;
  dl: rect.Dealt;
}

/** The marks over `grid`, a value an edge and 0 where none is known: every
 * edge undecided where none is given. */
export function deduction(
  w: number,
  h: number,
  clues: RectClues,
  grid: Uint8Array | null = null,
): Deduction {
  const sp = describedSpace(rect.units, w, h);
  const dl = dealtOf(clues);
  const g = grid ?? new Uint8Array(sp.edges.length);
  const m = new CellMarks(sp, rangeMask(WALL, OPEN), g, null, "edge");
  m.seed(g);
  return { m, ladder: describedLadder(rect, dl), dl };
}

/** Where the ladder left the marks, it having found nothing inconsistent:
 * solved where every edge is decided and the rules hold, inconsistent where
 * every edge is decided and they do not. */
function verdictOf({ m, dl }: Deduction): Deduced {
  // An edge with no value fails the answer check's domain, so the check, a
  // walk from every edge, is asked only of a whole board.
  if (m.grid.includes(0)) return "stuck";
  return rect.isAnswer(m.grid, m.sp, dl) ? "solved" : "contradiction";
}

/**
 * Run the ladder on `d` to a fixpoint, the techniques of `cap` and below, and
 * say what it reached. `firings` is the ladder census's channel.
 */
function deduce(d: Deduction, cap = TOP, firings?: FiringTally): Deduced {
  const { m, ladder } = d;
  const impossible = runLadder(
    m,
    ladderTechniques(m, ladder.entries, { [TIERS]: cap }, {}),
    { firings },
  );
  return impossible ? "contradiction" : verdictOf(d);
}

/** Whether the techniques of `tier` and below finish the board `clues` from
 * no edge decided, by default all of them. */
export function ladderFinishes(
  w: number,
  h: number,
  clues: RectClues,
  tier = TOP,
): boolean {
  return deduce(deduction(w, h, clues), tier) === "solved";
}

// --- the search for a board's answers ---------------------------------------

/** A board's one answer: the lines of its rectangles. */
export interface RectSolution {
  readonly hedge: Uint8Array;
  readonly vedge: Uint8Array;
}
export type RectAnswer = Answer<RectSolution>;

/**
 * The positions the search may try before it gives up, which decides which
 * Unreasonable boards exist ({@link AnswerSearch.budget}): lowering it
 * refuses boards in saved games.
 */
const SEARCH_BUDGET = 2_000;

/** The lines the marks hold, every edge without one read as none. */
function linesOf(m: CellMarks): RectSolution {
  const { sp } = m;
  const hedge = new Uint8Array(sp.cells.length);
  const vedge = new Uint8Array(sp.cells.length);
  for (const e of sp.edges) {
    if (m.grid[e] !== WALL) continue;
    const { edge, x, y } = lineOf(sp, e);
    (edge === "h" ? hedge : vedge)[y * sp.w + x] = 1;
  }
  return { hedge, vedge };
}

/** Draw the rectangle `r` into the marks: a line round it, none inside. */
function drawn(d: Deduction, r: number): Deduction {
  const next = { ...d, m: d.m.fork() };
  const { m } = next;
  for (const e of rectInner(m.sp, r)) if (m.grid[e] === 0) m.place(e, OPEN);
  for (const e of rectRim(m.sp, r)) if (m.grid[e] === 0) m.place(e, WALL);
  return next;
}

/**
 * The positions a stuck one divides into: the clue with the fewest fits, more
 * than one, takes each in turn. Its fits hold every rectangle its answer may
 * have, so between them they hold every answer. Where no clue has more than
 * one, the ladder has drawn every clue's, and a board left unfinished then has
 * a square no clue can reach: none.
 */
function assumeFit(d: Deduction): Deduction[] {
  const { m, dl } = d;
  let fewest: readonly number[] | null = null;
  for (let q = 0; q < dl.number.at.length; q++) {
    const F = rect.fits(m, m.sp, dl, q);
    if (F.length > 1 && (fewest === null || F.length < fewest.length)) fewest = F;
  }
  return fewest === null ? [] : fewest.map((r) => drawn(d, r));
}

/** The search of a board's clues: the ladder whole, then a clue's fits. */
function boardSearch(
  w: number,
  h: number,
  clues: RectClues,
  budget: number,
): AnswerSearch<Deduction, RectSolution> {
  return {
    start: deduction(w, h, clues),
    deduce: (d) => deduce(d),
    assume: assumeFit,
    solution: (d) => linesOf(d.m),
    budget,
  };
}

/** Count a board's answers up to two, by trial and error over the ladder. */
export function searchAnswers(
  w: number,
  h: number,
  clues: RectClues,
  budget: number = SEARCH_BUDGET,
): RectAnswer {
  return searchBoard(boardSearch(w, h, clues, budget));
}

/**
 * The first two answers that search comes to, or the one or none there are,
 * each as the rectangle of every clue in reading order. Null where the
 * budget ran out first.
 */
export function firstTwoAnswers(
  w: number,
  h: number,
  clues: RectClues,
  budget: number,
): Rect[][] | null {
  const found = solvedPositions(boardSearch(w, h, clues, budget), 2);
  return (
    found?.map(({ m, dl }) => {
      const open = m.sp.edges.filter((e) => m.grid[e] === OPEN);
      return [...dl.number.at].map((c) => boundsOf(m.sp, through(m.sp, c, open)));
    }) ?? null
  );
}

/** The rectangle the squares `cells` fill. */
function boundsOf(sp: GridSpace, cells: readonly number[]): Rect {
  const xs = cells.map((c) => c % sp.w);
  const ys = cells.map((c) => (c / sp.w) | 0);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/** Keyed on a state's sizes, which every state of one game shares, and
 * which are made with its shapes. */
const answers = answerCache<Int32Array, RectSolution>();

/** What a search of a state's clues established about their answers. The
 * player's lines are not read. */
export function answerOf(state: RectClues & { w: number; h: number }): RectAnswer {
  return answers(state.grid, () => searchAnswers(state.w, state.h, state));
}

// --- the hint's walk ---------------------------------------------------------

/** The tier the hint's walk runs at: every technique. */
export const HINT_TIER = TOP;
