/**
 * The games born from their descriptions: each description that carries
 * `catalog:`, with the game it registers and its cases file. A guard over
 * born games takes its population here, so a game joins by being born and
 * no list is kept.
 *
 * Dev/test-only; never imported by production code.
 */

import { parse } from "yaml";
import type { PlannerName } from "../position/planners.ts";
import { type AnyGame, REGISTERED_GAMES } from "./enrollment.ts";
import { casesPath } from "./game-cases.ts";

const descriptions = import.meta.glob<string>("../../games/*/*.description.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});
const compiledModules = import.meta.glob<Readonly<Record<string, unknown>>>(
  "../../generated/games/*/*.compiled.ts",
  { eager: true },
);
const casesFiles = import.meta.glob<string>("../../games/*/*.cases.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** A glob key as a path from the repository's root. */
const fromRoot = (key: string): string => key.replace(/^(\.\.\/)+/, "src/");

export interface BornGame {
  readonly id: string;
  readonly game: AnyGame;
  /** Its description, from the root. */
  readonly source: string;
  /** Whether it is a planning game, played on the position board; else its
   * board is the fill board's. */
  readonly planning: boolean;
  /** Its description, as read. */
  readonly description: Readonly<Record<string, unknown>>;
  /** The module its description compiles to. */
  readonly compiled: Readonly<Record<string, unknown>>;
  /** Its cases file, from the root, and the text there; null where it has
   * none. */
  readonly cases: { readonly path: string; readonly text: string } | null;
}

/** Every cases file, from the root, whether or not a born game's. */
export const CASES_FILES: readonly string[] = Object.keys(casesFiles).map(fromRoot);

export const BORN_GAMES: readonly BornGame[] = Object.entries(descriptions).flatMap(
  ([key, text]) => {
    const data = parse(text, { version: "1.2", schema: "core" }) as Record<
      string,
      unknown
    > | null;
    if (data?.["catalog"] === undefined) return [];
    const id = String(data["game"]);
    const game = REGISTERED_GAMES.find(([g]) => g === id)?.[1];
    if (game === undefined)
      throw new Error(`${fromRoot(key)}: ${id} is not registered`);
    const compiled = Object.entries(compiledModules).find(([p]) =>
      p.endsWith(`/${id}/${id}.compiled.ts`),
    )?.[1];
    if (compiled === undefined)
      throw new Error(`${fromRoot(key)}: ${id} has no compiled module`);
    const casesKey = casesPath(key);
    const casesText = casesFiles[casesKey];
    return [
      {
        id,
        game,
        source: fromRoot(key),
        planning: "position" in data,
        description: data,
        compiled,
        cases:
          casesText === undefined
            ? null
            : { path: fromRoot(casesKey), text: casesText },
      },
    ];
  },
);

/**
 * Whether game `id` is a born planning game whose planner (its compiled
 * `planner`) is none of `kinds`. Its code is the position board's, which holds
 * every planner, so a guard asking which games' code runs one leaves such a
 * game out: it never runs it.
 */
export function bornWithoutPlanner(id: string, kinds: readonly PlannerName[]): boolean {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (born === undefined || !born.planning) return false;
  const planner = born.compiled["planner"] as object | undefined;
  return planner === undefined || !kinds.some((kind) => kind in planner);
}

/**
 * Whether game `id` is born and its board keeps no notes (its compiled
 * `play.notes`). A born game's code is the fill board's, which walks the
 * candidate plan and speaks the Latin words for a board that keeps notes
 * alone, so a guard asking what a game's code calls leaves such a game out:
 * the code says the walk is there, and the game never takes it.
 */
export function bornWithoutNotes(id: string): boolean {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (born === undefined) return false;
  return (
    (born.compiled["play"] as { readonly notes?: true } | undefined)?.notes !== true
  );
}

/**
 * Whether game `id` is born on the fill board and probes no clue kind at slots
 * (its compiled `probed`). Only such a board's hint searches (`probe-hint.ts`),
 * so a guard asking which games' code can leaves such a game out, as
 * {@link bornWithoutPlanner} does.
 */
export function bornUnprobed(id: string): boolean {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (born === undefined || born.planning) return false;
  const probed = born.compiled["probed"] as { readonly opens?: number } | undefined;
  return probed === undefined || probed.opens !== undefined;
}

/** Whether game `id` is born on a board probed by written rows
 * (`probed.row`), whose entries in the grid are all notes. */
export function bornProbedByRows(id: string): boolean {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (born === undefined || born.planning) return false;
  return (born.compiled["probed"] as { row?: string } | undefined)?.row !== undefined;
}

/** Whether game `id` is born on a board of cards (`play.cards`), whose player
 * makes a guess as a move, marked as what it is, and claims nothing by it. */
export function bornWithTries(id: string): boolean {
  const play = BORN_GAMES.find((b) => b.id === id)?.compiled["play"];
  return typeof play === "object" && play !== null && "cards" in play;
}

/**
 * The moves that probe `state`, where game `id`'s board is a probed one (its
 * compiled `probed`); else none. Such a board is dealt no clues, so a guard
 * asking what the deductions reach from a board plays these first: at slots,
 * every clue a probe could reveal; at cells, the hint's first probe, which
 * deals the answer of a board dealt at it; by rows, the hint's rows until a
 * score proves something.
 */
export function openingMoves(id: string, game: AnyGame, state: unknown): unknown[] {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (born === undefined || born.compiled["probed"] === undefined) return [];
  const probed = born.compiled["probed"] as {
    readonly opens?: number;
    readonly row?: string;
  };
  // Beside rows with no notes nothing is deduced, so no row opens the ladder.
  if (probed.row !== undefined)
    return bornWithoutNotes(id) ? [] : openingRows(id, game, state);
  if (probed.opens !== undefined) {
    const plan = game.hint?.plan(state, undefined, game.newUi(state));
    if (!plan?.ok) throw new Error(`${id}: no first probe to open the board`);
    return [plan.steps[0].move];
  }
  const { w, h } = state as { readonly w: number; readonly h: number };
  return [{ probe: Array.from({ length: 2 * (w + h) }, (_, s) => s) }];
}

/** The rows the hint of board `state` suggests before it first says anything
 * else. */
function openingRows(id: string, game: AnyGame, state: unknown): unknown[] {
  const moves: unknown[] = [];
  let at = state;
  while (game.status(at) === "ongoing") {
    const plan = game.hint?.plan(at, undefined, game.newUi(at));
    if (!plan?.ok) throw new Error(`${id}: no row to open the board by`);
    const move = plan.steps[0].move as { readonly row?: unknown };
    if (move.row === undefined) return moves;
    moves.push(move);
    at = game.executeMove(at, move);
  }
  throw new Error(`${id}: no score proves anything before the board is over`);
}

/** `state` with its {@link openingMoves} played. */
export const opened = (id: string, game: AnyGame, state: unknown): unknown =>
  openingMoves(id, game, state).reduce((s, m) => game.executeMove(s, m), state);
