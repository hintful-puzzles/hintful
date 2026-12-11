/**
 * A search tier's board of kinds dealt one in a group (`deal.oneIn`), mended
 * toward one answer: where the search meets another, a clue whose group
 * there is not its group in the dealt answer moves to a square of its own
 * group outside the other's, which takes that answer away (upstream
 * rect.c's Unreasonable, and Rectangles' hand-written deal).
 *
 * Throwing such boards away instead took 1,000 to 4,000 draws a board at
 * 15x15 to 30x30 on Rectangles (2026-12-11).
 */

import { randomUpto } from "../../random/index.ts";
import { DEALING_BUDGET } from "../../solve/answer-search.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
} from "../../solve/describe-runtime.ts";
import type { Clues } from "../board.ts";
import { searchedPositions } from "../search.ts";
import type { DealContext } from "./context.ts";

/** A kind dealt one in a group, as the compiled module states it. */
export interface OneInKind<C> {
  /** The cells a clue at `at` is the one of on the whole board `g`. */
  group(g: ArrayLike<number>, sp: GridSpace, at: number): readonly number[];
  /** The value of a clue at `at`, the only one of its kind beside `cl`,
   * on the whole board `g`; `null` where none holds. */
  value(g: ArrayLike<number>, sp: GridSpace, cl: C, at: number): number | null;
}

/** A kind dealt beside one dealt one in a group, on its clues' squares. */
export interface BesideKind<C> {
  /** The kind dealt one in a group whose squares it is on. */
  readonly of: string;
  /** The value of a clue at `at` beside the clues `cl` on the whole board
   * `g`; `null` where none holds. */
  value(g: ArrayLike<number>, sp: GridSpace, cl: C, at: number): number | null;
}

/**
 * The clues one draw may move before it is thrown away. Nothing says the
 * moves end: one takes an answer away and may make another. Measured on
 * Rectangles' hand-written deal 2026-10-10 over two million searches: a
 * draw took 59 moves at most on 2x12, 43 on every other shape that is dealt,
 * and 124 on 2x11, which is not.
 */
const MOST_MOVED = 200;

/** `clues` with kind `kind`'s clue at `from` moved to `to`, valued `value`
 * there; as they are where it has none at `from`. */
function movedClue<C extends Clues<C>>(
  clues: C,
  kind: string,
  from: number,
  to: number,
  value: (without: C) => number | null,
  n: number,
): C | null {
  const list = clues[kind as keyof C] as ClueList;
  const i = list.byAt[from];
  if (i < 0) return clues;
  const v = value({ ...clues, [kind]: clueList([], [], n) });
  if (v === null) return null;
  const moves = [...list.at.keys()].map((j) =>
    j === i ? { at: to, v } : { at: list.at[j], v: list.v[j] },
  );
  // A list holds its clues in cell order.
  moves.sort((a, b) => a.at - b.at);
  return {
    ...clues,
    [kind]: clueList(
      moves.map((m) => m.at),
      moves.map((m) => m.v),
      n,
    ),
  };
}

/**
 * `clues`, dealt on answer `g`, with clues of the `oneIn` kinds moved until
 * the search, within {@link DEALING_BUDGET}, meets no answer but `g`;
 * `null` where it runs out, or no clue can move or {@link MOST_MOVED} have.
 * The search tries `g`'s value last at each cell, so the first answer it
 * meets is another where there is one. A clue of a kind dealt `beside` one
 * moves with it.
 */
export function oneInMended<C extends Clues<C>>(
  cx: DealContext<C>,
  oneIn: Readonly<Record<string, OneInKind<C>>>,
  beside: Readonly<Record<string, BesideKind<C>>>,
  g: Uint8Array,
  dealt: C,
): C | null {
  const { module, sp, rs } = cx;
  const n = sp.cells.length;
  let clues = dealt;
  for (let moved = 0; moved <= MOST_MOVED; moved++) {
    const found = searchedPositions(
      module,
      cx.board(clues),
      { budget: DEALING_BUDGET, last: (c) => g[c] },
      1,
    );
    if (found === null || found.length === 0) return null;
    const [other] = found;
    if (other.every((v, c) => v === g[c])) return clues;
    // Each clue whose group differs in the other answer, and the squares of
    // its own group a move may take it to.
    const strayed: { kind: string; i: number; to: number[] }[] = [];
    for (const [kind, { group }] of Object.entries(oneIn)) {
      const list = clues[kind as keyof C] as ClueList;
      for (const [i, at] of list.at.entries()) {
        const theirs = new Set(group(other, sp, at));
        const to = group(g, sp, at).filter((c) => !theirs.has(c));
        if (to.length > 0) strayed.push({ kind, i, to });
      }
    }
    if (strayed.length === 0) return null;
    const { kind, i, to } = strayed[randomUpto(rs, strayed.length)];
    const from = (clues[kind as keyof C] as ClueList).at[i];
    const at = to[randomUpto(rs, to.length)];
    let next = movedClue(
      clues,
      kind,
      from,
      at,
      (c) => oneIn[kind].value(g, sp, c, at),
      n,
    );
    for (const [b, { of, value }] of Object.entries(beside))
      if (of === kind && next !== null)
        next = movedClue(next, b, from, at, (c) => value(g, sp, c, at), n);
    if (next === null) return null;
    clues = next;
  }
  return null;
}
