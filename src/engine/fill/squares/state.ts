/** The marks a player puts on the squares beside an answer on the edges
 * (`play.squares`), each saying whether a line runs to its square: what the
 * board keeps of them, how the answer judges one, and how the rules, the
 * ladder and the hint read it. */

import type { FillModule } from "../board.ts";
import { masksHold } from "../cell-masks.ts";
import { pointOfSquare, squareAtPoint } from "../edge-target.ts";
import { edited } from "../edit-writes.ts";
import { holdsArrow, lineAt } from "../line-at.ts";
import { twoValued } from "../play.ts";
import { spaceOf } from "../space.ts";
import { boardSlot, type ExtraPart, layerPlayed, type MarkRecord } from "../state.ts";

/** What an edit says of the squares. */
export interface SquareEdit {
  /** Square, value, ...: the player's mark on a square, 0 to clear it. */
  readonly square?: readonly number[];
}

/** The mark on each square, a line's value or none's, 0 where it has none. */
export const squareSlot = boardSlot<Uint8Array>("squares");

/** The values a square marked `v` may still have, a mask of them: every one
 * where it is unmarked. */
const maskOf = (module: FillModule, v: number): number =>
  v === 0 ? (module.edgeMarkValues ?? 0) : 1 << v;

/** Each square's mark the answer does not bear out, judged alone: no two
 * squares' marks exclude each other. */
const square: MarkRecord<"square"> = {
  kind: "square",
  onSquares: true,
  judge(module, board, answer) {
    const marks = squareSlot.of(board);
    return [...marks.keys()].filter((c) => {
      if (marks[c] === 0) return false;
      const alone = Uint8Array.from(marks, (v, d) => maskOf(module, d === c ? v : 0));
      return !masksHold(module, board, answer, alone);
    });
  },
  clear: (_module, _board, at) => ({ square: [at, 0] }),
};

export const squaresPart = {
  name: "squares",
  claims: (module) => module.play?.squares !== undefined,
  fresh: (_module, sp) => new Uint8Array(sp.cells.length),
  played: layerPlayed("squares"),
  asDealt: (marks) => new Uint8Array(marks.length),
  fields: ["square"],
  apply: (_module, marks, edit) => edited(marks, edit.square ?? [], "marks no squares"),
  marks: [square],
  allows: (module, marks) => (c) => maskOf(module, marks[c]),
  // A solve shades each square its lines leave out that holds no arrow, on a
  // board that draws it so. On any other the lines say what a square holds,
  // and a solve keeps no mark on one.
  unfill(module, board, answer) {
    const play = twoValued(module.play);
    const sp = spaceOf(module, board);
    const shaded = (c: number): boolean =>
      play.squares?.paint === "shade" &&
      !holdsArrow(module, board, c) &&
      !lineAt(play, sp, answer, c);
    const marks = [...squareSlot.of(board)].flatMap((v, c) => {
      const want = shaded(c) ? play.secondary : 0;
      return v === want ? [] : [c, want];
    });
    return marks.length > 0 ? { square: marks } : {};
  },
  ladder: (_module, board) => ({
    bound(marks) {
      squareSlot.of(board).forEach((v, c) => {
        if (v !== 0) marks.edgeCands[c] &= 1 << v;
      });
    },
  }),
  beside: () => ({
    held: (b) => squareSlot.of(b),
    point: (b, c) => pointOfSquare(b.w, c),
    index: (b, p) => squareAtPoint(b.w, p),
    noun: "square",
    field: "square",
    shows: (module, b, grid, c) =>
      lineAt(module.play ?? {}, spaceOf(module, b), grid, c),
  }),
} as const satisfies ExtraPart<Uint8Array>;
