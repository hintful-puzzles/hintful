/**
 * Twiddle's hint: the staged planner's segments (`solver.ts`), one step a turn.
 *
 * A stage's tile travels by free turns, which move no finished tile, each its
 * own step, until the plan needs a sequence. From there to the tile's arrival
 * is one run, its later turns flagged `continuesPrevious` so auto-play plays
 * it as one hint. Each turn of a run says what it does: which finished tiles
 * it lifts out of place, which it puts back, and where it takes the tile. A
 * run always ends with the tile in place and every finished tile back, so a
 * lifted tile's "for now" is a promise the run keeps.
 */

import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
} from "../../engine/contract/game.ts";
import { SEARCH_OUT_OF_REACH } from "../../engine/contract/hint-refusal.ts";
import type { Sentence } from "../../engine/contract/hint-words.ts";
import { NARRATION_LIMIT } from "../../engine/contract/wording-rules.ts";
import {
  linedUp,
  type Part,
  type PartOf,
  partsOf,
} from "../../engine/solve/permutation-parts.ts";
import type { Segment } from "../../engine/solve/permutation-planner.ts";
import { voice } from "../../generated/games/twiddle/twiddle.compiled.ts";
import { BLOCK, LIFTED, TILE } from "./kinds.ts";
import { planTwiddle, playTurn, type Turn, turnMove } from "./solver.ts";
import { positionOf, type TwiddleMove, type TwiddleState } from "./state.ts";

/** What a step's turn does for the tile it serves. */
export const TWIDDLE_RUNGS = [
  /** A free turn puts the tile in place. */
  "home",
  /** A free turn carries it nearer. */
  "carry",
  /** A run puts it in place and leaves the finished tiles as they were. */
  "run",
  /** A run that also puts tiles before its goal's place in place: the rest
   * of a run the player broke off, or a run that fills several on its way. */
  "fill",
] as const;
export type TwiddleRung = (typeof TWIDDLE_RUNGS)[number];

type Step = HintStep<TwiddleMove, unknown, TwiddleRung>;

/** The goal a step serves. */
interface Goal {
  /** The cell the tile stands on now. */
  readonly at: number;
  /** The tile's number. */
  readonly number: number;
  /** Rows-only: every tile of a row carries its number, so the tile is named
   * by its outline, and it goes toward its row. */
  readonly rowsOnly: boolean;
}

/** The turn a step makes: its block by the cell of its top-left square. */
interface Turned {
  readonly block: number;
  readonly clockwise: boolean;
}

/** What the turn does that the board will show, by the cells the tiles stand
 * on before it. */
interface Effects {
  /** Finished tiles the turn first takes out of place. */
  readonly lifts: readonly number[];
  /** Finished tiles it puts back for the rest of the run. */
  readonly returns: readonly number[];
  /** The goal tile lands in place, for the rest of the run. */
  readonly lands: boolean;
  /** The goal tile moves without landing. */
  readonly carries: boolean;
}

const speak = voice<number>({
  kind: BLOCK,
  kinds: { tile: TILE, lifted: LIFTED, returned: LIFTED },
  value: String,
});

/** A free turn: it lands the tile, or carries it nearer. */
function freeWords(g: Goal, t: Turned, lands: boolean): Sentence {
  return speak.sentence(lands ? "home" : "carry", {
    ring: [t.block],
    terms: { n: g.number, rowsOnly: g.rowsOnly, clockwise: t.clockwise },
    marks: { outline: { tile: [g.at] } },
  });
}

/** A turn of a run, by its part in the run's technique and what it does.
 * Where the part, the tiles coming back and the landing do not fit in a
 * glance, the landing is the one kept: the returning tiles are on the board
 * to see, and are not striped unless the words name them. */
function runWords(g: Goal, t: Turned, p: Part, fx: Effects): Sentence {
  const said = (e: Effects): Sentence => {
    const ring = [t.block];
    const marks = {
      outline: { tile: [g.at] },
      stripes: { lifted: e.lifts, returned: e.returns },
    };
    const terms = {
      n: g.number,
      rowsOnly: g.rowsOnly,
      clockwise: t.clockwise,
      lifting: e.lifts.length > 0,
      lifts: e.lifts.length,
      returning: e.returns.length > 0,
      returns: e.returns.length,
      lands: e.lands,
    };
    switch (p.kind) {
      case "lineUp":
        return speak.sentence(p.kind, {
          ring,
          marks,
          terms: { ...terms, inner: p.inner, undone: p.undone },
        });
      case "tuckMiddle":
        return speak.sentence(p.kind, {
          ring,
          marks,
          terms: { ...terms, bringsIn: p.bringsIn },
        });
      case "small":
        return speak.sentence(p.kind, {
          ring,
          marks,
          terms: { ...terms, which: p.second ? "second" : "first", back: p.back },
        });
      case "twist":
        return speak.sentence(p.kind, {
          ring,
          marks,
          terms: { ...terms, back: p.back },
        });
      case "plain":
        return speak.sentence(p.kind, {
          ring,
          marks,
          terms: { ...terms, carries: e.carries, searched: p.searched },
        });
      default:
        return speak.sentence(p.kind, { ring, marks, terms });
    }
  };
  const full = said(fx);
  return full.text.length <= NARRATION_LIMIT || fx.returns.length === 0
    ? full
    : said({ ...fx, returns: [] });
}

export function hint(
  state: TwiddleState,
): HintResult<TwiddleMove, unknown, TwiddleRung> {
  const plan = planTwiddle(state);
  if (plan.segments.length === 0) return { ok: false, error: SEARCH_OUT_OF_REACH };

  const { w, n, orientable } = state;
  const size = state.numbers.length;
  const goal = Int32Array.from(state.numbers).sort();
  const rowsOnly = goal.some((v, i) => i > 0 && v === goal[i - 1]);
  // The board as the steps leave it.
  let board = positionOf(state);
  const right = (c: number) =>
    board.value[c] === goal[c] && (!orientable || board.turn[c] === 0);
  /** The first cell before `stage` that is wrong now, or -1. */
  const firstWrong = (stage: number) => {
    for (let c = 0; c < stage; c++) if (!right(c)) return c;
    return -1;
  };
  /** Whether a turn's block lies clear of the cells before `stage`. */
  const clear = (t: Turn, stage: number) => {
    const m = turnMove(w, n, t);
    const row = Math.floor(stage / w);
    return m.y > row || (m.y === row && m.x >= stage % w);
  };
  /** Each cell's label carried by the turn, in place. */
  const unturned = new Int32Array(size);
  const play = (cells: Int32Array, t: Turn) => {
    cells.set(playTurn(state, { value: cells, turn: unturned }, t).value);
  };

  const steps: Step[] = [];
  const segs = plan.segments;
  for (let i = 0; i < segs.length; ) {
    const stage = segs[i].stage;
    const fixedFrom = firstWrong(stage);
    // A free turn is its own step; anything else runs to the stage's end.
    const free =
      segs[i].moves.length === 1 && fixedFrom < 0 && clear(segs[i].moves[0], stage);
    const turns: Turn[] = [];
    /** Each turn's part, read off the segment it came from. */
    const parts: PartOf[] = [];
    const take = (seg: Segment) => {
      const first = turns.length;
      turns.push(...seg.moves);
      for (const p of partsOf(seg, first)) parts.push(p);
    };
    // The tile served: the one the stage's turns end on its cell. A free
    // turn is one of several, so the rest are traced too.
    const track = Int32Array.from({ length: size }, (_, c) => c);
    for (let j = i; j < segs.length && segs[j].stage === stage; j++)
      for (const t of segs[j].moves) play(track, t);
    if (free) take(segs[i++]);
    else for (; i < segs.length && segs[i].stage === stage; i++) take(segs[i]);
    let at = track[stage];

    // Which of the cells up to the stage's are right after each turn of the
    // run (row 0 before it), for what a turn says about them: a finished
    // tile when the run first lifts it, and any tile when it goes in for
    // good. What happens to them in between is the run's working, unsaid.
    const settled: boolean[][] = [];
    {
      let run = board;
      const rightIn = (c: number) =>
        run.value[c] === goal[c] && (!orientable || run.turn[c] === 0);
      settled.push(Array.from({ length: stage + 1 }, (_, c) => rightIn(c)));
      for (const t of turns) {
        run = playTurn(state, run, t);
        settled.push(Array.from({ length: stage + 1 }, (_, c) => rightIn(c)));
      }
    }
    /** The turn (from 1) after which `c` is right to the run's end, or none
     * where it is wrong at the end: a remainder may put back the finished
     * tiles and leave its stage's cell wrong. */
    const goesIn = (c: number) => {
      if (!settled[turns.length][c]) return -1;
      let k = turns.length;
      while (k > 0 && settled[k - 1][c]) k--;
      return k;
    };
    /** The turn (from 1) that first takes `c`'s finished tile out, or 0. */
    const firstLift = (c: number) =>
      settled[0][c] ? settled.findIndex((row) => !row[c]) : -1;

    const landsOn = turns.map((_, k) => goesIn(stage) === k + 1);
    // Where the served tile stands before each turn, and after the last.
    const ats = [at];
    for (const t of turns) {
      const where = Int32Array.from({ length: size }, (_, c) => c);
      play(where, t);
      ats.push(where.indexOf(ats[ats.length - 1]));
    }
    const told = linedUp(
      parts.map((p) => p(landsOn)),
      ats,
    );
    turns.forEach((t, k) => {
      const g: Goal = { at, number: goal[stage], rowsOnly };
      const m = turnMove(w, n, t);
      board = playTurn(state, board, t);
      const where = Int32Array.from({ length: size }, (_, c) => c);
      play(where, t);
      const from = at;
      at = where.indexOf(at);
      const turned: Turned = { block: m.y * w + m.x, clockwise: m.dir === -1 };
      let rung: TwiddleRung;
      let words: Sentence;
      if (free) {
        const lands = at === stage && right(stage);
        rung = lands ? "home" : "carry";
        words = freeWords(g, turned, lands);
      } else {
        rung = fixedFrom >= 0 ? "fill" : "run";
        const before = Array.from({ length: stage }, (_, c) => c);
        const lands = landsOn[k];
        // Striped where the tiles stand as the step is shown: a lifted tile on
        // its own cell, a returning one on the cell it comes back from.
        words = runWords(g, turned, told[k], {
          lands,
          carries: !lands && at !== from,
          lifts: before.filter((c) => firstLift(c) === k + 1),
          returns: before
            .filter((c) => settled[0][c] && firstLift(c) > 0 && goesIn(c) === k + 1)
            .map((c) => where[c]),
        });
      }
      steps.push({
        move: m,
        rung,
        explanation: words.text,
        words,
        ...(k > 0 ? { continuesPrevious: true } : {}),
      });
    });
  }
  return { ok: true, steps };
}

/** A turn is named by its block and direction, so only the hinted one keeps
 * the plan. */
export function hintKeepTrack(
  m: TwiddleMove,
  step: HintStep<TwiddleMove>,
): HintTrackVerdict {
  const s = step.move;
  if (m.type !== "rotate" || s.type !== "rotate") return "off";
  return m.x === s.x && m.y === s.y && m.dir === s.dir ? "completed" : "off";
}
