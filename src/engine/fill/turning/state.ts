/** What a board of turned pieces (`play.turns`) keeps: each square's wires as
 * turned, and its lock (`turning.ts`). */

import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, layerPlayed, type MarkRecord } from "../state.ts";
import {
  LOCKED,
  recordedValues,
  startTurned,
  type Turned,
  turn,
  turnedValues,
  turnToward,
  wrongLocks,
} from "./turning.ts";

export interface TurningEdit {
  /** Square, quarters, ...: a piece turned, 1 anticlockwise, -1 clockwise, 2
   * half round. */
  readonly turn?: readonly number[];
  /** Square, 1 or 0, ...: a piece locked or unlocked. Unlocking is made
   * before the turns and locking after them. */
  readonly lock?: readonly number[];
}

/** The pieces after `turns` and `locks`. */
function turnPieces(
  was: Turned,
  turns: readonly number[],
  locks: readonly number[],
): Turned {
  const tiles = was.tiles.slice();
  const squareOf = (c: number): number => {
    if (!Number.isInteger(c) || c < 0 || c >= tiles.length)
      throw new Error(`edit: no cell ${c}`);
    return c;
  };
  const lockWhere = (on: number): void => {
    for (let i = 0; i < locks.length; i += 2) {
      if (locks[i + 1] !== 0 && locks[i + 1] !== 1)
        throw new Error(`edit: no lock ${locks[i + 1]}`);
      const c = squareOf(locks[i]);
      if (locks[i + 1] === on) tiles[c] = on ? tiles[c] | LOCKED : tiles[c] & ~LOCKED;
    }
  };
  lockWhere(0);
  for (let i = 0; i < turns.length; i += 2) {
    const c = squareOf(turns[i]);
    if (tiles[c] & LOCKED) throw new Error(`edit: cell ${c} is locked`);
    tiles[c] = turn(tiles[c], turns[i + 1]);
  }
  lockWhere(1);
  const spun = turns.length === 2 ? ([turns[0], turns[1]] as const) : null;
  return { tiles, spun };
}

const tilesPlayed = layerPlayed<Uint8Array>("tiles");

/** A locked square turned against the answer. */
const lock: MarkRecord<"lock"> = {
  kind: "lock",
  judge: wrongLocks,
  clear: (_module, _board, at) => ({ lock: [at, 0] }),
};

export const turningState = {
  name: "turning",
  claims: (module) => hasModeKey("turning", module),
  fresh: (_module, _sp, board) => startTurned(board.dealt),
  played: {
    write: (dealt, now) => tilesPlayed.write(dealt.tiles, now.tiles),
    read: (dealt, layer) => ({
      tiles: tilesPlayed.read(dealt.tiles, layer),
      spun: null,
    }),
  },
  fields: ["turn", "lock"],
  apply: (_module, was, edit: TurningEdit) =>
    edit.turn === undefined && edit.lock === undefined
      ? // Any other edit ends a turn's animation.
        { ...was, spun: null }
      : turnPieces(was, edit.turn ?? [], edit.lock ?? []),
  // Turned pieces are judged as they stand, whatever the player recorded.
  judged: turnedValues,
  ruled: recordedValues,
  // The pieces turned and locked as the answer has them, the notes left.
  fill: (module, board, answer) => turnToward(module, board, answer),
  marks: [lock],
  // A turned piece's sides, so the search fills the squares nearest settled.
  clueCells: (sp) => sp.cells.map((c) => sp.cellEdges[c]),
  noUnits: true,
  noSquares: true,
} satisfies BoardState<Turned>;
