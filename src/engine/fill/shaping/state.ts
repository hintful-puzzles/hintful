/** What a board of shapes (`play.shapes`) keeps: the letter the player
 * penciled on each square. No technique, rule or hint reads one. */

import { pentominoOf } from "../../board/pentominoes.ts";
import { wallGroups } from "../../solve/described-rules.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { edited } from "../edit-writes.ts";
import { hasModeKey } from "../mode-keys.ts";
import { spaceOf } from "../space.ts";
import { type BoardState, boardSlot, layerPlayed, type MarkRecord } from "../state.ts";

export interface ShapingEdit {
  /** Square, letter, ...: one more than the number of the shape penciled
   * there, 0 to rub it out. */
  readonly letter?: readonly number[];
}

/** One more than the shape penciled on each square, 0 for none. */
export const letterSlot = boardSlot<Uint8Array>("shaping");

/** The value of an edge that is a wall. */
export function wallOf(module: FillModule): number {
  const wall = module.play?.primary;
  if (wall === undefined) throw new Error("play shapes: no wall to draw");
  return wall;
}

/** Each letter on a square whose region in the answer is of another shape. */
const letter: MarkRecord<"letter"> = {
  kind: "letter",
  onSquares: true,
  judge(module: FillModule, board: FillBoard, answer: Int16Array) {
    const letters = letterSlot.of(board);
    if (!letters.some((v) => v !== 0)) return [];
    const { of, cells } = wallGroups(answer, spaceOf(module, board), wallOf(module));
    return [...letters.keys()].filter(
      (c) =>
        letters[c] !== 0 &&
        letters[c] !== pentominoOf(board.w, cells.get(of[c]) ?? []) + 1,
    );
  },
  clear: (_module, _board, at) => ({ letter: [at, 0] }),
};

export const shapingState = {
  name: "shaping",
  claims: (module) => hasModeKey("shaping", module),
  fresh: (_module, sp) => new Uint8Array(sp.cells.length),
  asDealt: (letters) => new Uint8Array(letters.length),
  played: layerPlayed("letters"),
  fields: ["letter"],
  apply: (_module, was, edit: ShapingEdit) =>
    edited(was, edit.letter ?? [], "keeps no letters"),
  unfill: (_module, board) => ({
    letter: [...letterSlot.of(board)].flatMap((v, c) => (v === 0 ? [] : [c, 0])),
  }),
  marks: [letter],
} satisfies BoardState<Uint8Array>;
