/** The walk of a board of linked chains (`play.follow`). */

import { CELL, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import type { FillBoard } from "../board.ts";
import type { FillHintModule, ModeHint, Walked } from "../hint.ts";
import { ASKED_ARROW } from "../marks.ts";
import { chainsOf, settleFollow } from "./follow.ts";

/** The walk of a board whose chains the player follows. */
function walk(
  module: FillHintModule,
  board: FillBoard,
  { marks, entries }: NonNullable<Walked>,
): Walked {
  const chains = chainsOf(module, board);
  /** Both ends of each link a firing makes. */
  const ends = ({ facts }: { readonly facts: readonly number[] }): number[] => {
    const out: number[] = [];
    for (let i = 0; i < facts.length; i += 3) {
      const at = facts[i + 1];
      const to = chains.target(at, facts[i + 2]);
      out.push(at, ...(to < 0 ? [] : [to]));
    }
    return out;
  };
  return {
    marks,
    entries,
    // The walk carries on along a chain from either end of its latest links. A
    // firing's formula reads far more, whole chains for their numbers, which
    // would call almost any link a continuation.
    reads: ends,
    writes: ends,
    // The board links consecutive numbers itself after every move, so the
    // walk's marks do, and no step asks for such a link.
    settle: (m) => {
      const held = { ...board, values: Int16Array.from(m.grid) };
      const settled = settleFollow(module, board, held).values;
      for (let c = 0; c < settled.length; c++)
        if (m.grid[c] === 0 && settled[c] !== 0) m.place(c, settled[c]);
      return true;
    },
  };
}

/** A link is rung at both its ends: the arrow it leaves by and the square it
 * reaches. */
function ringSorts(
  module: FillHintModule,
): ReturnType<NonNullable<ModeHint["ringSorts"]>> {
  return {
    kinds: { arrow: ASKED_ARROW, square: CELL as MarkKind<Point> },
    of: (targets, b) => {
      const chains = chainsOf(module, b);
      return {
        arrow: targets.map((t) => ({ x: t.x, y: t.y })),
        square: targets.map((t) => {
          const to = chains.target(t.y * b.w + t.x, t.value);
          return { x: to % b.w, y: Math.floor(to / b.w) };
        }),
      };
    },
  };
}

/** A link the player makes is the values its move gives; the board makes the
 * rest of what changes. */
export const followHint: ModeHint = {
  walk,
  ringSorts,
  byBoard: (m, e) =>
    !("set" in m) ||
    !(m.set ?? []).some((v, i, set) => i % 2 === 0 && v === e && set[i + 1] !== 0),
};
