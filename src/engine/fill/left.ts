/**
 * How much of a board is left, as its status line says it: the pieces still
 * to place, where the player places a known set of them (`play.toPlace`), or the
 * clues whose number is not yet met. Both are of what the player placed, and
 * neither says whether it is right.
 */

import { type AnswerReading, checked, status } from "./answer.ts";
import { type FillBoard, type FillModule, ruledValues, spaceOf } from "./board.ts";
import { clueCount } from "./clues.ts";
import { stateOf } from "./states.ts";

/** How many clues are not yet met. One is met where its meaning holds of the
 * values the answer check reads, and no undecided one was read to say so. */
function cluesLeft(
  module: FillModule,
  reading: AnswerReading,
  board: FillBoard,
): number {
  const sp = spaceOf(module, board);
  let undecided = false;
  const g = new Proxy(
    stateOf(module)?.judged?.(module, board) ?? checked(reading, board),
    {
      get(values, i) {
        const v = Reflect.get(values, i, values);
        if (v === 0 && i !== "length") undecided = true;
        return v;
      },
    },
  );
  let left = 0;
  for (const [kind, met] of Object.entries(module.clueMet ?? {})) {
    const length = clueCount(board.dealt, kind);
    for (let k = 0; k < length; k++) {
      undecided = false;
      if (!met(g, sp, board.dealt, k) || undecided) left++;
    }
  }
  return left;
}

/** What the status line of `module`'s board counts down, or `null` where it
 * counts nothing: `drawnLeft`, the numbers its renderer has yet to draw done,
 * where it draws them so. */
export function countOf(
  module: FillModule,
  reading: AnswerReading,
  drawnLeft: ((board: FillBoard) => number) | null,
): ((board: FillBoard) => number) | null {
  const { piecesLeft, clueMet } = module;
  if (piecesLeft !== undefined)
    return (b) => piecesLeft(ruledValues(module, b), spaceOf(module, b), b.dealt);
  if (clueMet !== undefined) return (b) => cluesLeft(module, reading, b);
  return drawnLeft;
}

/** The status line's words for `count`, none where nothing is left. A solved
 * board has nothing left, though the player may leave squares open on it that
 * a boat wants for its water or a number for its last square. */
export function leftSaid(
  module: FillModule,
  reading: AnswerReading,
  count: (board: FillBoard) => number,
  board: FillBoard,
): string[] {
  const left = count(board);
  if (left <= 0 || status(module, reading, board) === "solved") return [];
  return [`${module.play?.toPlace ?? "Clues"} left: ${left}`];
}
