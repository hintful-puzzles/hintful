/**
 * The engine core of a registered game, as the worker builds one, for a test
 * that drives the worker's adapter without a worker. The worker itself loads
 * its game on demand (`src/puzzle/worker/worker.ts`); a test has them all.
 */

import { type EngineCore, Midend } from "../midend/midend.ts";
import { getTsGame } from "../midend/registry.ts";

export function engineOf(puzzleId: string): EngineCore {
  const game = getTsGame(puzzleId);
  if (game === null)
    throw new Error(`No game is registered for puzzleId "${puzzleId}"`);
  return new Midend(game);
}
