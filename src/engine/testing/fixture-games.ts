/**
 * The fixtures that are games: each description under `fixtures/` that states
 * `deal:`, built as a born game is (`born-games.ts`), for the guards that run
 * over born games. A fixture tests a capability before any game has it, and
 * its own tests ask only what their author thought of.
 *
 * None is registered: the registry is the app's collection, and every other
 * sweep reads it.
 *
 * Dev/test-only; never imported by production code.
 */

import { parse } from "yaml";
import { fillGame } from "../fill/game.ts";
import { positionGame } from "../position/game.ts";
import type { AnyGame } from "./enrollment.ts";

const descriptions = import.meta.glob<string>("./fixtures/*/*.description.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});
const compiledModules = import.meta.glob<Readonly<Record<string, unknown>>>(
  "../../generated/engine/testing/fixtures/*/*.compiled.ts",
  { eager: true },
);

type Build = (id: string, compiled: Readonly<Record<string, unknown>>) => AnyGame;

function build(path: string, text: string): [string, AnyGame] | null {
  const data = parse(text, { version: "1.2", schema: "core" }) as Record<
    string,
    unknown
  >;
  if (data["deal"] === undefined) return null;
  const id = String(data["game"]);
  const compiled = Object.entries(compiledModules).find(([p]) =>
    p.endsWith(`/${id}/${id}.compiled.ts`),
  )?.[1];
  if (compiled === undefined) throw new Error(`${path}: ${id} has no compiled module`);
  const game = ("position" in data ? positionGame : fillGame) as unknown as Build;
  return [id, game(id, compiled)];
}

/**
 * Fixtures whose `deal` no board comes from, with why: what it tests is the
 * sampler, which its own test calls. `fixture-games.test.ts` fails an entry
 * that deals.
 */
export const UNDEALABLE: Readonly<Record<string, string>> = {
  painting:
    "its answer takes a value for every painter, and its clues count one of " +
    "them, so no board has one answer",
  picturing:
    "no line of its picture is all one value, and line counts alone never fix " +
    "one answer of such a picture",
};

/** The module fixture `id`'s description compiles to. */
export function fixtureModule(id: string): Readonly<Record<string, unknown>> {
  const found = Object.entries(compiledModules).find(([p]) =>
    p.endsWith(`/${id}/${id}.compiled.ts`),
  )?.[1];
  if (found === undefined) throw new Error(`fixture ${id} has no compiled module`);
  return found;
}

const stating: readonly [string, AnyGame][] = Object.entries(descriptions)
  .flatMap(([path, text]) => {
    const built = build(path, text);
    return built === null ? [] : [built];
  })
  .sort(([a], [b]) => a.localeCompare(b));

/** Every fixture that states a deal a board comes from, by id, sorted. */
export const FIXTURE_GAMES = stating.filter(([id]) => !(id in UNDEALABLE));

/** The fixture `id`, whether or not a board comes from its deal. */
export function fixtureGame(id: string): AnyGame {
  const found = stating.find(([g]) => g === id)?.[1];
  if (found === undefined) throw new Error(`no fixture ${id} states a deal`);
  return found;
}
