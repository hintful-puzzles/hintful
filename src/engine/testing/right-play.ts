/**
 * A player's own moves with nothing wrong in them: blind gestures, with the
 * board's keys among them, each that leaves a mistake or ends the game undone.
 * They make marks of every kind the input has, penciled ones included, which a
 * walk of a hint's own moves does not.
 *
 * Dev/test-only; never imported by production code.
 */
import type { Size } from "../contract/types.ts";
import { Midend } from "../midend/midend.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { AnyGame } from "./enrollment.ts";
import { type AnyMidend, GESTURE_KINDS, randomGesture } from "./input-probe.ts";

/** More than the moves one gesture makes. */
const MOVES_OF_ONE = 20;

/** Play `gestures` of them on the board `m` holds of `game`. */
export function playRightly(
  m: AnyMidend,
  game: AnyGame,
  size: Size,
  rs: RandomState,
  gestures: number,
): void {
  const keys = game.input.requestKeys?.(m["boardParams"]) ?? [];
  for (let i = 0; i < gestures; i++) {
    const was = m["state"];
    // A board's own keys too, which pick what a press then marks.
    if (keys.length > 0 && randomUpto(rs, 3) === 0)
      m.processInput(0, 0, keys[randomUpto(rs, keys.length)].button);
    randomGesture(m, size, rs, GESTURE_KINDS[i % GESTURE_KINDS.length]);
    const now = m["state"];
    if (now === was) continue;
    if (game.status(now) === "ongoing" && !game.mistakes?.find?.(now).length) continue;
    for (let back = 0; back < MOVES_OF_ONE && m["state"] !== was; back++) m.undo();
  }
}

/** `moves` on the board `id`, and the moves of `gestures` such gestures after
 * them. */
export function rightMovesAfter(
  game: AnyGame,
  id: string,
  moves: readonly unknown[],
  rs: RandomState,
  gestures: number,
): unknown[] {
  /** The position each was made from, and the move that made it. */
  const from = new Map<unknown, { readonly was: unknown; readonly move: unknown }>();
  const m: AnyMidend = new Midend({
    ...game,
    executeMove: (was: unknown, move: unknown) => {
      const now = game.executeMove(was, move);
      if (now !== was) from.set(now, { was, move });
      return now;
    },
  });
  const refused = m.newGameFromId(id);
  if (refused !== null) throw new Error(`${id}: ${refused}`);
  m.playMoves([...moves]);
  playRightly(m, game, m.size({ w: 600, h: 600 }), rs, gestures);
  const out: unknown[] = [];
  for (let at = from.get(m["state"]); at !== undefined; at = from.get(at.was))
    out.unshift(at.move);
  return out;
}
