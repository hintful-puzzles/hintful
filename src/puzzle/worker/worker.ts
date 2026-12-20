// The reference is for `tsconfig.json`, which compiles this file under a DOM lib.
/// <reference lib="webworker" />
declare var self: DedicatedWorkerGlobalScope;

import * as Sentry from "@sentry/browser";

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.registerWebWorker({ self });
}

import { expose, proxy, type Remote } from "comlink";
import type { Game } from "../../engine/contract/game.ts";
import type { DealtBoard, EncodedParams } from "../../engine/contract/types.ts";
import { dealBoard } from "../../engine/midend/deal.ts";
import { Midend } from "../../engine/midend/midend.ts";
import { gameLoaders } from "../../generated/game-loaders.ts";
import { StaleBuildError } from "../../services/errors-shared.ts";
import type { PuzzleEngineSurface } from "./engine-surface.ts";
import { installErrorHandlersInWorker } from "./errors-worker.ts";
import { TsWorkerPuzzle } from "./worker-adapter.ts";

installErrorHandlersInWorker();

interface WorkerPuzzleFactory {
  create(puzzleId: string): Promise<PuzzleEngineSurface>;
  /** Deal one board at `params` and play nothing: what a second instance of
   * this worker is started for (`deal-ahead.ts`), since a generator owns its
   * thread until it returns. See `dealBoard`. */
  deal(puzzleId: string, params: EncodedParams): Promise<TimedDeal>;
}

/** What a deal found, and how long the generator took over it. */
export interface TimedDeal {
  /** `null` where the generator found no board. */
  board: DealtBoard | null;
  /** Timed in the worker, so that starting the worker is no part of it: on a
   * slow device that would make every type's deal look slow. */
  ms: number;
}
/** The game `puzzleId` names, its code loaded now: a worker runs one game, so
 * it parses that game's code and the engine's, never the other games'. */
async function gameOf(
  puzzleId: string,
): Promise<Game<unknown, unknown, unknown, unknown, unknown>> {
  const load = gameLoaders[puzzleId];
  if (load === undefined) {
    throw new Error(`No game is registered for puzzleId "${puzzleId}"`);
  }
  try {
    return (await load()).game;
  } catch (error) {
    // After a deploy the host serves only the new build's chunks, so a page
    // from before it names a game chunk that is gone. A game module that throws
    // as it loads is a bug the tests' eager import of every game would meet
    // first; if one reached a player, the page's one reload would not help, and
    // the second failure is reported (`errors.ts`).
    throw new StaleBuildError(
      `The code of "${puzzleId}" could not be loaded: ${String(error)}`,
    );
  }
}

const workerPuzzleFactory: WorkerPuzzleFactory = {
  async create(puzzleId: string): Promise<PuzzleEngineSurface> {
    return proxy(new TsWorkerPuzzle(puzzleId, new Midend(await gameOf(puzzleId))));
  },
  async deal(puzzleId: string, params: EncodedParams): Promise<TimedDeal> {
    const game = await gameOf(puzzleId);
    const started = performance.now();
    const board = dealBoard(game, params);
    return { board, ms: performance.now() - started };
  },
};

expose(workerPuzzleFactory);

export type RemoteWorkerPuzzle = Remote<PuzzleEngineSurface>;
/** The factory as the main thread holds it: a puzzle comes back as a proxy,
 * and a dealt board as a copy. */
export interface RemoteWorkerPuzzleFactory {
  create(puzzleId: string): Promise<RemoteWorkerPuzzle>;
  deal: WorkerPuzzleFactory["deal"];
}
