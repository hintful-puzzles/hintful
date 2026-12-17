/**
 * The hint of a probed board (`probe.ts`), where the ladder has nothing to
 * say: probe a slot whose answer the squares settled do not give; where no
 * slot is left to tell more, search for the values the revealed clues allow
 * and offer them; and on a checked board, ask for the check.
 *
 * It reads the revealed clues and the player's marks, never the held answer.
 * Every board has one answer with every probe made (`probe-answer.ts`), and
 * once no unrevealed clue waits on an open square, the revealed ones say all
 * that every probe would, so what the search finds is that answer.
 *
 * The words are the description's (`probed.says`), about its own board.
 */

import {
  type HintStep,
  type HintTrackVerdict,
  narratedStep,
} from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED, SEARCH_OUT_OF_REACH } from "../contract/hint-refusal.ts";
import { CELL, type Relation, type Sentence } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { type Clauses, statedSentence } from "../hint/stated.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { ladderTechniques, runLadder } from "../solve/ladder-runtime.ts";
import { type Clues, type FillBoard, spaceOf } from "./board.ts";
import { offersCheck } from "./check.ts";
import type { FillHintHooks, FiringFillHint } from "./hint.ts";
import { applyMove, type FillMove } from "./notes.ts";
import { probedList } from "./probe.ts";
import { type SearchedFillModule, searchedPositions } from "./search.ts";
import { slotPoint } from "./slots.ts";
import { capsOf, marksOf } from "./solving.ts";

/** What a probed kind's description says in the steps beyond its ladder's. */
export interface ProbedSays {
  /** Probe a slot; `any` where a clue is revealed already. */
  readonly probe: Clauses;
  /** The rules alone settle what is left: `more` squares take the value. */
  readonly rules: Clauses;
  /** The squares found by trying, a run of moves: the first leg's look and
   * the last's effect, `outline` the run's other squares. */
  readonly search: Clauses;
  /** Press the check's button. */
  readonly check?: Clauses;
}

/** What a probed kind at cells says beyond its ladder's steps (`dig-hint.ts`). */
export interface DugSays {
  /** Open a first square, on a board with no answer yet. */
  readonly first: Clauses;
  /** Why a dead board is to be undone, as `hint.lost` words it. */
  readonly dead: string;
}

/** The rungs of the steps this adds to the ladder's. */
const PROBED_RUNGS = ["probe", "rules", "search", "check"] as const;

/** The positions the hint's search may try, as many as the count that found
 * the board's one answer (`probe-answer.ts`). */
const BUDGET = 20_000;

/** The check's button, as a step names it: the rim's top left corner. */
const BUTTON: Point = { x: -1, y: -1 };

type Step = HintStep<FillMove, FiringFillHint, string>;

function said(
  clauses: Clauses,
  ring: Point,
  more: {
    readonly outline?: readonly Point[];
    readonly terms?: Readonly<Record<string, unknown>>;
    readonly relation?: Relation;
  } = {},
): Sentence {
  return statedSentence(
    clauses,
    {
      kind: CELL,
      // No clause names a term's squares: the squares are passed marked.
      at: (c) => ({ x: c, y: 0 }),
      ring: [ring],
      marks: { outline: more.outline ?? [] },
      terms: more.terms ?? {},
      value: String,
    },
    null,
    more.relation ?? null,
  );
}

function step(
  move: FillMove,
  rung: (typeof PROBED_RUNGS)[number],
  words: Sentence,
  targets: { x: number; y: number; value: number }[] = [],
): Step {
  return narratedStep({ move, rung, words, highlights: { targets, strand: [] } });
}

/** A square the search gives a value. */
type Found = { x: number; y: number; value: number };

/** The steps that enter `add`, the squares a search of the revealed clues
 * settles, one after another. */
function searchSteps(
  says: { readonly search: Clauses },
  add: readonly Found[],
  move: (at: Found) => FillMove,
): Step[] {
  const bare = (at: Point): Point => ({ x: at.x, y: at.y });
  return add.map((at, i) => {
    const first = i === 0;
    const last = i === add.length - 1;
    const { look, effect, ...rest } = says.search;
    const clauses: Clauses = {
      ...rest,
      ...(first && look !== undefined ? { look } : {}),
      ...(last && effect !== undefined ? { effect } : {}),
    };
    const words = said(clauses, bare(at), {
      ...(first
        ? { outline: add.slice(1).map(bare), terms: { others: add.length > 1 } }
        : {}),
      ...(add.length === 1
        ? {}
        : {
            relation: {
              kind: "sequence",
              at: first ? "first" : last ? "last" : "next",
            },
          }),
    });
    return {
      ...step(move(at), "search", words, [at]),
      ...(first ? {} : { continuesPrevious: true }),
    };
  });
}

/** The squares open on `board` that `values` gives a value to move to. An
 * open square that reads as its value already (`play.blank`) takes no move. */
function openFound<C extends Clues<C>>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
  values: Int16Array,
): Found[] {
  const blank = module.play?.blank ?? 0;
  const add: Found[] = [];
  values.forEach((value, c) => {
    if (board.values[c] === 0 && value !== blank)
      add.push({ x: c % board.w, y: Math.floor(c / board.w), value });
  });
  return add;
}

/** The steps that give each open square the value the revealed clues allow
 * it, none where the board shows them already, or `null` past the search's
 * budget. */
function foundSteps<C extends Clues<C>>(
  module: SearchedFillModule<C>,
  says: ProbedSays,
  board: FillBoard<C>,
  grid: ArrayLike<number>,
): Step[] | null {
  const answers = searchedPositions(
    module,
    board,
    { start: Int16Array.from(grid), cap: module.tiers.length - 1, budget: BUDGET },
    1,
  );
  if (answers === null) return null;
  if (answers.length === 0)
    throw new Error("probed hint: the revealed clues admit no answer");
  const add = openFound(module, board, answers[0]);
  const move = (at: Found): FillMove => ({ set: [at.y * board.w + at.x, at.value] });
  // Where every revealed clue is settled already, only the rules are left to
  // read, each square on its own.
  const { waitsAt } = module;
  if (waitsAt !== undefined && waitsAt(grid, spaceOf(module, board), board.dealt) < 0)
    return add.slice(0, 1).map((at) => {
      const terms = { more: add.length };
      return step(
        move(at),
        "rules",
        said(says.rules, { x: at.x, y: at.y }, { terms }),
        [at],
      );
    });
  return searchSteps(says, add, move);
}

export function probedHint<C extends Clues<C>>(
  module: SearchedFillModule<C>,
  ladder: FillHintHooks<C>,
): FillHintHooks<C> {
  const { probed, waitsAt } = module;
  if (probed === undefined || waitsAt === undefined)
    throw new Error("probed hint: the module probes nothing");
  const { says } = probed;
  if (says === undefined) throw new Error("probed hint: the module says nothing");
  const top = module.tiers.length - 1;

  /** The squares settled, by the marks and the whole ladder. */
  const settled = (board: FillBoard<C>): ArrayLike<number> => {
    const { marks, ok, entries } = marksOf(module, board);
    if (ok) runLadder(marks, ladderTechniques(marks, entries, capsOf(module, top), {}));
    return marks.grid;
  };

  /** The first slot with nothing revealed whose clue the squares settled do
   * not give, or -1. */
  const telling = (board: FillBoard<C>, grid: ArrayLike<number>): number => {
    const sp = spaceOf(module, board);
    const shown = probedList(probed, board);
    return sp.slots.findIndex(
      (_, s) =>
        shown.valueAt[s] < 0 &&
        waitsAt(grid, sp, {
          ...board.dealt,
          [probed.kind]: clueList([s], [0], sp.slots.length),
        }) >= 0,
    );
  };

  const found = (board: FillBoard<C>, grid: ArrayLike<number>): Step[] | null =>
    foundSteps(module, says, board, grid);

  /** The slot a probe move asks for. */
  const slotOf = (m: FillMove): number | null =>
    "probe" in m && m.probe !== undefined ? m.probe[0] : null;
  const checks = (m: FillMove): boolean => "check" in m && m.check !== undefined;

  return {
    ...ladder,
    rungs: [...ladder.rungs, ...PROBED_RUNGS],
    plan(board) {
      const plan = ladder.plan(board);
      if (plan.ok || plan.error !== DEDUCTION_EXHAUSTED) return plan;
      const grid = settled(board);
      const s = telling(board, grid);
      if (s >= 0) {
        const words = said(says.probe, slotPoint(board.w, board.h, s), {
          terms: { any: probedList(probed, board).at.length > 0 },
        });
        return { ok: true, steps: [step({ probe: [s] }, "probe", words)] };
      }
      const steps = found(board, grid);
      if (steps === null) return { ok: false, error: SEARCH_OUT_OF_REACH };
      if (steps.length > 0) return { ok: true, steps };
      if (says.check === undefined || !offersCheck(module, board)) return plan;
      return {
        ok: true,
        steps: [step({ check: [] }, "check", said(says.check, BUTTON))],
      };
    },
    keepTrack(m, shown, board): HintTrackVerdict {
      const asked = slotOf(shown.move);
      if (asked !== null) {
        if (slotOf(m) === null) return "off";
        const after = applyMove(module, board, m);
        return probedList(probed, after).valueAt[asked] >= 0 ? "completed" : "off";
      }
      if (checks(shown.move)) return checks(m) ? "completed" : "off";
      return ladder.keepTrack(m, shown, board);
    },
    refreshStep(shown, board) {
      const asked = slotOf(shown.move);
      if (asked !== null)
        return probedList(probed, board).valueAt[asked] >= 0 ? null : shown;
      if (checks(shown.move)) return offersCheck(module, board) ? shown : null;
      return ladder.refreshStep(shown, board);
    },
  };
}
