/** What a board of shapes (`play.shapes`) keeps: the letter the player
 * penciled on each square. A hint reads one as it reads a given letter; no rule
 * does, and no deal. */

import { pentominoOf } from "../../board/pentominoes.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { wallGroups } from "../../solve/described-rules.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { listOf } from "../clues.ts";
import { edited } from "../edit-writes.ts";
import { hasModeKey } from "../mode-keys.ts";
import { twoValued } from "../play.ts";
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
  return twoValued(module.play).primary;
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

/** One more than the letter each square of `board` is known to be of, 0 for
 * none, where its edges hold `values`: given or penciled there, or on a square
 * that edges marked as no wall join it to. */
export function lettersRead(
  module: FillModule,
  board: FillBoard,
  values: ArrayLike<number>,
): Uint8Array {
  const { valueAt } = listOf(board.dealt, module.play?.shapes ?? "");
  const read = letterSlot
    .of(board)
    .map((v, c) => (valueAt[c] < 0 ? v : valueAt[c] + 1));
  const { secondary } = twoValued(module.play);
  const sp = spaceOf(module, board);
  const from = [...read.keys()].filter((c) => read[c] !== 0);
  for (const c of from)
    for (const next of sp.adj4[c])
      if (
        read[next] === 0 &&
        values[sp.edgeOf(Math.min(c, next), Math.max(c, next))] === secondary
      ) {
        read[next] = read[c];
        from.push(next);
      }
  return read;
}

/** `board` with the letter each square is known to be of among its given ones. */
function lettered(module: FillModule, board: FillBoard): FillBoard {
  const kind = module.play?.shapes;
  if (kind === undefined) return board;
  const read = lettersRead(module, board, board.values);
  const at = [...read.keys()].filter((c) => read[c] !== 0);
  if (at.length === listOf(board.dealt, kind).at.length) return board;
  const list = clueList(
    at,
    at.map((c) => read[c] - 1),
    read.length,
  );
  return { ...board, dealt: { ...board.dealt, [kind]: list } };
}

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
  hinted: lettered,
  marks: [letter],
} satisfies BoardState<Uint8Array>;
