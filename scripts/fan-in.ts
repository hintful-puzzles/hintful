/**
 * How many games use each of the engine's capabilities: `npm run fan-in`.
 *
 * A capability one game uses has never been shown to be adoptable, and the
 * next games are chosen to give those a second user (docs/doctrine.md § "Where
 * the engine is heading: a game is its description"). It reads the descriptions
 * alone, and prints:
 *
 * - **Capabilities** (`src/describe/capabilities.ts`) that one game names, by
 *   the game.
 * - **Description keys** at any depth that one game's description has once
 *   loaded, less those capabilities: finer, and it reaches a planning game's
 *   planner, moves and drawing, which the capabilities leave out.
 *
 * **A report and not a gate.** The single-user count is meant to fall as games
 * are added, and a threshold on it would be met by faking a second user.
 *
 * How much code hangs on one game is `npm run fan-in:modules`, over an hour.
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { capabilities } from "../src/describe/capabilities.ts";
import schema from "../src/describe/description.schema.json" with { type: "json" };
import { loadDescriptionFile } from "../src/describe/load.ts";

const GAMES = path.resolve(import.meta.dirname, "../src/games");

/** The names the description language gives its fields. A description's own
 * names (a definition's, a technique's terms) are keys too, and are no
 * capability, so only these are counted. */
function vocabulary(): Set<string> {
  const names = new Set<string>();
  const walk = (node: unknown): void => {
    if (typeof node !== "object" || node === null) return;
    for (const [k, v] of Object.entries(node)) {
      if (k === "properties" && typeof v === "object" && v !== null)
        for (const name of Object.keys(v)) names.add(name);
      walk(v);
    }
  };
  walk(schema);
  return names;
}

function keysOf(description: unknown, words: ReadonlySet<string>): Set<string> {
  const found = new Set<string>();
  const walk = (node: unknown): void => {
    if (typeof node !== "object" || node === null) return;
    for (const [k, v] of Object.entries(node)) {
      if (!Array.isArray(node) && words.has(k)) found.add(k);
      walk(v);
    }
  };
  walk(description);
  return found;
}

/** What only one of the games has, by the game, the game with most first; and
 * how many there are of all. */
function singles(of: ReadonlyMap<string, ReadonlySet<string>>) {
  const users = new Map<string, string[]>();
  for (const [id, has] of of)
    for (const x of has) users.set(x, [...(users.get(x) ?? []), id]);
  const byGame = new Map<string, string[]>();
  for (const [x, ids] of users)
    if (ids.length === 1) byGame.set(ids[0], [...(byGame.get(ids[0]) ?? []), x]);
  return {
    all: users.size,
    single: [...byGame.values()].flat().length,
    games: [...byGame].sort((a, b) => b[1].length - a[1].length),
  };
}

const descriptions = readdirSync(GAMES, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map(({ name: id }) => {
    const file = path.join(GAMES, id, `${id}.description.yaml`);
    return {
      id,
      loaded: loadDescriptionFile(
        readFileSync(file, "utf8"),
        file,
      ) as unknown as Record<string, unknown>,
    };
  });
const words = vocabulary();
const named = new Map(descriptions.map((d) => [d.id, capabilities(d.loaded)]));
const nameOf = (capability: string): string => capability.replace(/^.*[.](.*: )?/, "");
const keys = new Map(
  descriptions.map((d) => {
    const counted = new Set([...(named.get(d.id) ?? [])].map(nameOf));
    return [
      d.id,
      new Set([...keysOf(d.loaded, words)].filter((k) => !counted.has(k))),
    ] as const;
  }),
);

for (const [title, counts] of [
  ["Capabilities", singles(named)],
  ["Other description keys", singles(keys)],
] as const) {
  console.log(
    `\n${title}: ${counts.all}, of which ${counts.single} are one game's alone.\n`,
  );
  for (const [id, xs] of counts.games) console.log(`  ${id}: ${xs.sort().join(", ")}`);
}
