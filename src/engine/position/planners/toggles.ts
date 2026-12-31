/**
 * The fewest presses that put every wrong cell right, where each press
 * changes a fixed set of cells from one of two values to the other: the
 * planner `toggles`.
 *
 * A press is its own undo and presses commute, so an answer is a set of
 * presses, and the sets that work are the solutions of a linear system over
 * GF(2): one equation a cell, saying the presses that change it are odd in
 * number exactly when it is wrong. Upstream's `flip.c` solves Flip so.
 */
import { binderOf } from "../named-move.ts";
import { membersOf } from "../render.ts";
import { type Builder, whollyShown } from "./planner.ts";

/** A position to put right. */
interface Toggling {
  /** The cells each press changes, the presses in the order they are made. */
  readonly presses: readonly (readonly number[])[];
  /** For each cell, whether it is wrong. */
  readonly wrong: readonly boolean[];
}

interface TogglingAnswer {
  /** The presses to make, by index, in order. */
  readonly presses: readonly number[];
  /** Whether no other set of presses puts every cell right. */
  readonly only: boolean;
}

/**
 * The answer with the fewest presses, or `null` where there is none.
 *
 * Among answers of that size it takes the first the counter reaches, and a
 * hint leans on that staying put. Making a press of the chosen answer leaves
 * the shortest answers that held it, each without it. The elimination reads
 * only the sets, so the free presses are the same ones, and the press either
 * leaves every answer's free bits alone or clears the same bit in all of
 * them. Their order is unchanged either way, so the rest of the chosen answer
 * is chosen again.
 */
function fewestToggles(t: Toggling): TogglingAnswer | null {
  const reduced = eliminate(t);
  if (reduced === null) return null;
  const { rows, leads, free } = reduced;
  const n = t.presses.length;

  // Every answer, the free presses as a binary counter.
  const answer = new Uint8Array(n);
  let best = new Uint8Array(n);
  let fewest = n + 1;
  for (;;) {
    for (let r = leads.length - 1; r >= 0; r--) {
      const row = rows[r];
      const lead = leads[r];
      let v = row[n];
      for (let k = lead + 1; k < n; k++) if (row[k] === 1) v ^= answer[k];
      answer[lead] = v;
    }
    const count = answer.reduce((sum, v) => sum + v, 0);
    // Strictly fewer: the first answer of a size is the one kept.
    if (count < fewest) {
      fewest = count;
      best = answer.slice();
    }
    let i = 0;
    for (; i < free.length; i++) {
      answer[free[i]] ^= 1;
      if (answer[free[i]] === 1) break;
    }
    if (i === free.length) break;
  }
  return {
    presses: [...best.keys()].filter((i) => best[i] === 1),
    only: free.length === 0,
  };
}

/** Whether some set of presses puts every cell right: the elimination alone,
 * where choosing the fewest doubles with every free press. */
const canToggle = (t: Toggling): boolean => eliminate(t) !== null;

/** The most free presses a board's target is worked out with, unasked: each
 * one more doubles the answers looked through. */
const MOST_FREE = 12;

/** The system in echelon form. */
interface Reduced {
  /** One row an equation: a coefficient a press, then the value. */
  readonly rows: readonly Uint8Array[];
  /** The press that leads each of the first rows, in order. */
  readonly leads: readonly number[];
  /** The presses that lead no row, which an answer may make or not. */
  readonly free: readonly number[];
}

/** Gaussian elimination over GF(2); `null` where the system has no
 * solution. */
function eliminate({ presses, wrong }: Toggling): Reduced | null {
  const n = presses.length;
  const rows = wrong.map((w) => {
    const row = new Uint8Array(n + 1);
    row[n] = w ? 1 : 0;
    return row;
  });
  presses.forEach((cells, i) => {
    for (const c of cells) rows[c][i] = 1;
  });
  const leads: number[] = [];
  const free: number[] = [];
  for (let i = 0; i < n; i++) {
    const at = leads.length;
    const found = rows.findIndex((row, r) => r >= at && row[i] === 1);
    if (found < 0) {
      free.push(i);
      continue;
    }
    [rows[at], rows[found]] = [rows[found], rows[at]];
    for (let r = at + 1; r < rows.length; r++)
      if (rows[r][i] === 1) for (let k = i; k <= n; k++) rows[r][k] ^= rows[at][k];
    leads.push(i);
  }
  // What is left says nothing of the presses, so it must say 0 = 0.
  return rows.slice(leads.length).some((row) => row[n] === 1)
    ? null
    : { rows, leads, free };
}

/** The move `toggles`, whose binder `cell` is the pressed cell, flips `layer`
 * on the cells `relation` gives it. */
export interface TogglesMove {
  readonly toggles: string;
  readonly cell: string;
  readonly layer: string;
  readonly relation: string;
}

export const togglesPlanner: Builder<TogglesMove> = (cx, { cell, layer, relation }) => {
  type State = Parameters<typeof cx.rulesOf>[0];
  /** The presses `s` allows, and what they must put right. The compiler holds
   * the move to be the game's one, legal whatever the position. */
  const togglingOf = (s: State) => {
    const moves = cx.rulesOf(s).moves(s.position);
    const goal = cx.finishedOf(s, layer);
    const toggling: Toggling = {
      presses: moves.map((m) => membersOf(s.board, relation, binderOf(m, cell))),
      wrong: Array.from(s.position[layer], (v, c) => v !== goal[c]),
    };
    return { moves, toggling };
  };
  return {
    ...whollyShown((s: State) => {
      const { moves, toggling } = togglingOf(s);
      const answer = fewestToggles(toggling);
      if (answer === null) return null;
      const { presses, only } = answer;
      return presses.map((i, made) => ({
        move: moves[i],
        facts: { left: presses.length - made, only },
      }));
    }),
    aims(s) {
      const { toggling } = togglingOf(s);
      if ((eliminate(toggling)?.free.length ?? 0) > MOST_FREE) return null;
      const answer = fewestToggles(toggling);
      return answer?.presses.length ?? null;
    },
    canFinish: (s) => canToggle(togglingOf(s).toggling),
  };
};
