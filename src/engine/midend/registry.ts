/**
 * The game registry: `puzzleId` → the game's implementation. Each game
 * registers itself as its module loads, and `src/games/index.ts` loads them
 * all and holds the registry to the catalog.
 */

import type { Game } from "../contract/game.ts";
import { type EngineCore, Midend } from "./midend.ts";

const factories = new Map<string, () => EngineCore>();
const games = new Map<string, Game<unknown, unknown, unknown, unknown, unknown>>();

/**
 * Register a game. Generics are inferred from the passed `Game`, so no `any`
 * escapes: the stored factory is `() => EngineCore`.
 *
 * A second game under a claimed id is an error: the copy-paste bug of a game
 * copied without renaming.
 */
export function registerGame<P, S, M, U, D>(game: Game<P, S, M, U, D>): void {
  if (games.has(game.id)) {
    throw new Error(`A game is already registered for "${game.id}"`);
  }
  factories.set(game.id, () => new Midend(game));
  games.set(game.id, game);
}

/** True iff a game is registered for `puzzleId`. */
export function hasTsGame(puzzleId: string): boolean {
  return factories.has(puzzleId);
}

/** Get the registered Game instance for the given puzzle ID. */
export function getTsGame(
  puzzleId: string,
): Game<unknown, unknown, unknown, unknown, unknown> | null {
  return games.get(puzzleId) ?? null;
}

/** All registered puzzle ids. */
export function registeredGameIds(): string[] {
  return [...factories.keys()];
}

/** Construct the engine core for `puzzleId`, or `null` if no game is
 * registered under that id. */
export function createTsEngine(puzzleId: string): EngineCore | null {
  return factories.get(puzzleId)?.() ?? null;
}
