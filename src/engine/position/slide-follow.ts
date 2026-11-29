/**
 * The piece each slide of a plan is told by. A slide moves a whole line, so
 * which of its pieces a step follows is read off the plan.
 */

import type { PlannerFacts } from "./planners.ts";

/** A planned slide: its line, that line's cells, and how far on it goes,
 * which may be back or round. */
export interface LinePlan {
  readonly slide: number;
  readonly cells: readonly number[];
  readonly on: number;
}

type Told = PlannerFacts<"slides">;

/** Where `line`'s slide takes the piece on `c`, which may be off it. */
function landing({ cells, on }: LinePlan, c: number): number {
  const n = cells.length;
  const i = cells.indexOf(c);
  return i < 0 ? c : cells[(((i + on) % n) + n) % n];
}

/** `board` after `line`'s slide. */
function slid(board: Int32Array, line: LinePlan): Int32Array {
  const after = board.slice();
  for (const c of line.cells) after[landing(line, c)] = board[c];
  return after;
}

/** Follows pieces that each have one place, the cell `homes` gives for it, on
 * the way to `goal`: the piece whose place is first, of those out of place
 * where there are any. Where the next slide takes it on across this one, that
 * slide follows it too. */
export function followHomes(
  plan: readonly LinePlan[],
  start: Int32Array,
  goal: ArrayLike<number>,
  homes: Int32Array,
): Told[] {
  const told: Told[] = [];
  let board: Int32Array = start;
  plan.forEach((line, i) => {
    const { slide, cells } = line;
    const before = told[i - 1];
    // The slide before this one looked ahead to it, and said where it ends.
    const continues = before !== undefined && before.ends !== before.lands;
    const first = (from: readonly number[]): number =>
      from.reduce((a, b) => (homes[board[b]] < homes[board[a]] ? b : a));
    const astray = cells.filter((c) => homes[board[c]] !== c);
    const moved = continues ? before.lands : first(astray.length > 0 ? astray : cells);
    const lands = landing(line, moved);

    const next = plan[i + 1];
    const crosses =
      next !== undefined && next.slide !== slide && next.cells.includes(lands);
    const ends = crosses ? landing(next, lands) : lands;
    const belongs = goal[ends] === board[moved];
    told.push({ moved, lands, ends, continues, belongs });
    board = slid(board, line);
  });
  return told;
}

/**
 * Follows pieces that may be alike, whose place is where the whole plan
 * leaves them: one chosen before it, such as the nearest that wants the
 * piece, is one the plan may not take it to. `far` is how far two cells are
 * apart.
 *
 * A slide goes on with the piece it was following where that gets nearer its
 * place. Otherwise it follows the piece it leaves nearest, of those it brings
 * nearer, or, where there is none, the one with the furthest to go, which it
 * makes room for.
 */
export function followPlan(
  plan: readonly LinePlan[],
  start: Int32Array,
  goal: ArrayLike<number>,
  far: (a: number, b: number) => number,
): Told[] {
  // A piece is told from those like it by the cell it starts on.
  let board: Int32Array = start.map((_, c) => c);
  const places = board.map((c) => plan.reduce((at, line) => landing(line, at), c));
  let journey: number | null = null;
  return plan.map((line) => {
    const all = line.cells.map((moved) => {
      const piece = board[moved];
      const [lands, ends] = [landing(line, moved), places[piece]];
      return {
        piece,
        left: far(lands, ends),
        had: far(moved, ends),
        facts: { moved, lands, ends, belongs: goal[ends] === start[piece] },
      };
    });
    const nearer = all
      .filter(({ left, had }) => left < had)
      .sort((a, b) => a.left - b.left || a.facts.ends - b.facts.ends);
    const { piece, left, facts } =
      nearer.find((t) => t.piece === journey) ??
      nearer[0] ??
      all.reduce((a, b) => (b.had > a.had ? b : a));
    const continues = piece === journey;
    journey = left === 0 ? null : piece;
    board = slid(board, line);
    return { ...facts, continues };
  });
}
