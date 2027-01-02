/**
 * Which module each description compiles to, and with which libraries: what
 * `npm run describe` writes, in one place. Paths are relative to the
 * repository's root.
 */

import type { CatalogRuleset } from "../engine/contract/catalog.ts";
import { capabilities } from "./capabilities.ts";
import { familyOf } from "./catalog/family.ts";
import { layMap, type MappedCard } from "./catalog/map.ts";
import { traits } from "./catalog/traits.ts";
import { compileGame, compileLibrary } from "./compile.ts";
import { compilePlanning } from "./compile-position.ts";
import {
  type DescriptionFile,
  isFormal,
  isLibrary,
  isPlanning,
} from "./description.ts";
import { CompileError } from "./errors.ts";
import { statedRulesets } from "./fill/settings.ts";
import { withNotes } from "./notes.ts";

const RUNTIME = "src/engine/solve/describe-runtime.ts";
const POSITION_RUNTIME = "src/engine/position/position-runtime.ts";
const STEP_VOICE = "src/engine/hint/step-voice.ts";

/** Where every compiled module is written: generated, and ignored by git. */
export const GENERATED = "src/generated";

/** `src/<dir>/x.description.yaml` compiles to `src/generated/<dir>/x.compiled.ts`: the
 * same place under the generated directory, so a module's imports of the
 * runtime are as deep as its description's directory. */
export function compiledPath(source: string): string {
  if (!source.startsWith("src/")) throw new Error(`${source} is not under src/`);
  return `${GENERATED}/${source.slice("src/".length)}`.replace(
    /\.description\.yaml$/,
    ".compiled.ts",
  );
}

/** A library compiles, a description that states techniques, and a planning
 * game's; one that is a help page, or rules nothing runs yet, does not. */
export function compiles(file: DescriptionFile): boolean {
  return (
    isLibrary(file) ||
    isPlanning(file) ||
    ("techniques" in file && file.techniques !== undefined)
  );
}

/** The import path from `from`'s directory to `to`, both from the root. */
function importPath(from: string, to: string): string {
  const a = from.split("/").slice(0, -1);
  const b = to.split("/");
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  const up = a.slice(i).map(() => "..");
  const path = [...up, ...b.slice(i)].join("/");
  return up.length === 0 ? `./${path}` : path;
}

/** The module beside its compiled one that registers the engine's game built
 * from a game's description (`catalog:`), by path; `null` for any other
 * description. */
export function gameModule(
  source: string,
  file: DescriptionFile,
): readonly [string, string] | null {
  if (!("catalog" in file) || file.catalog === undefined) return null;
  const { game, play } = file;
  // A game's id is its directory's name, which the help page, the icons and
  // the cases are found by.
  const at = `src/games/${game}/${game}.description.yaml`;
  if (source.startsWith("src/games/") && source !== at)
    throw new CompileError(`the game "${game}" is described in ${at}`);
  if (play?.boards === undefined || play.hintMarks === undefined)
    throw new CompileError(
      `a game born from its description states play's boards and hintMarks`,
    );
  const compiled = compiledPath(source);
  const module = `${compiled.slice(0, compiled.lastIndexOf("/") + 1)}${game}.game.ts`;
  const [build, from] = isPlanning(file)
    ? ["positionGame", "src/engine/position/game.ts"]
    : ["fillGame", "src/engine/fill/game.ts"];
  return [
    module,
    [
      `// Written by \`npm run describe\` from ${source}: edit that, not this.`,
      "",
      `import { ${build} } from "${importPath(module, from)}";`,
      `import { registerGame } from "${importPath(module, "src/engine/midend/registry.ts")}";`,
      `import * as compiled from "./${game}.compiled.ts";`,
      "",
      `export const game = ${build}(${JSON.stringify(game)}, compiled);`,
      "",
      "registerGame(game);",
      "",
    ].join("\n"),
  ];
}

type CatalogJson = NonNullable<
  Extract<DescriptionFile, { catalog?: unknown }>["catalog"]
>;

const catalogOf = (file: DescriptionFile): CatalogJson | null =>
  "catalog" in file && file.catalog !== undefined ? file.catalog : null;

/** The game `file` is listed as a ruleset of, or `null` for one with a card
 * of its own. */
function listedUnder(file: DescriptionFile): string | null {
  const ruleset = catalogOf(file)?.ruleset;
  return ruleset !== undefined && "of" in ruleset ? ruleset.of : null;
}

/** The rulesets `file` states among its settings. */
const ownRulesets = (file: DescriptionFile): readonly CatalogRuleset[] =>
  "settings" in file && file.settings !== undefined
    ? statedRulesets(file.settings)
    : [];

/** Refuses a `catalog:` whose `ruleset` does not agree with the other games'
 * of `all`: a game is listed under one with a card, and a card's own puzzle
 * is named where, and only where, others are listed beside it. */
export function checkListing(
  file: DescriptionFile,
  all: ReadonlyMap<string, DescriptionFile>,
): void {
  const entry = catalogOf(file);
  if (entry === null || !("game" in file)) return;
  const { game } = file;
  const own = ownRulesets(file);
  const of = listedUnder(file);
  if (of !== null) {
    const under = [...all.values()].find((f) => "game" in f && f.game === of);
    if (under === undefined || catalogOf(under) === null)
      throw new CompileError(`catalog: a ruleset of ${of}, which is no game`);
    if (listedUnder(under) !== null)
      throw new CompileError(`catalog: a ruleset of ${of}, which is itself a ruleset`);
    if (own.length > 0)
      throw new CompileError("catalog: a ruleset, and has rulesets of its own");
    return;
  }
  // Refused here, where the fault is the file's, if it has no family.
  familyOf(file);
  const listed = [...all.values()].some((f) => listedUnder(f) === game);
  if (entry.ruleset !== undefined && own.length > 0)
    throw new CompileError("catalog: names its ruleset, and its settings name theirs");
  if (entry.ruleset !== undefined && !listed)
    throw new CompileError(
      "catalog: names its ruleset, and no game is listed beside it",
    );
  if (entry.ruleset === undefined && own.length === 0 && listed)
    throw new CompileError(
      "catalog: other games are its rulesets, so it names its own (`ruleset`)",
    );
}

/** The collection's catalog, which the home screen and the Vite config read:
 * every game's entry by id, in id order. It imports nothing but a type, so
 * the config may load it, and none of a game's engine. */
export const CATALOG = `${GENERATED}/catalog.ts`;
/** The home screen's map of the cards (`catalog/map.ts`). */
export const CATALOG_MAP = `${GENERATED}/catalog-map.ts`;
/** The module that registers every game as it loads. */
export const GAMES = `${GENERATED}/games.ts`;
/** Each game's module by id, loaded on demand: the game worker parses only
 * the game it runs. */
export const GAME_LOADERS = `${GENERATED}/game-loaders.ts`;

/** Every game of `games` under `src/games/`, with its catalog entry, in id
 * order. One listed under a game left out for an error is left out with it. */
function bornOf(games: ReadonlyMap<string, DescriptionFile>) {
  const ids = new Set([...games.values()].map((f) => ("game" in f ? f.game : null)));
  return [...games]
    .flatMap(([source, file]) => {
      const entry = catalogOf(file);
      if (!source.startsWith("src/games/") || entry === null || !("game" in file))
        return [];
      const of = listedUnder(file);
      if (of !== null && !ids.has(of)) return [];
      const rulesets = ownRulesets(file);
      const stated = {
        ...entry,
        ...(of === null ? { family: familyOf(file) } : {}),
        ...(rulesets.length === 0 ? {} : { rulesets }),
      };
      return [{ source, id: file.game, entry: stated }];
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Every card of `games`, with what the games under it name for the engine to
 * run. */
export function mappedCards(
  games: ReadonlyMap<string, DescriptionFile>,
): readonly MappedCard[] {
  const born = bornOf(games).map(({ source, id }) => {
    const file = games.get(source);
    if (file === undefined) throw new Error(`${source} is not among the games`);
    return { id, file, card: listedUnder(file) ?? id };
  });
  return born
    .filter(({ id, card }) => id === card)
    .map(({ id, file }) => ({
      id,
      family: familyOf(file),
      capabilities: new Set(
        born
          .filter(({ card }) => card === id)
          .flatMap((g) => [...capabilities({ ...g.file }), ...traits(g.file)]),
      ),
    }));
}

/** The indexes of the collection, by path, from every description under
 * `src/games/` that is a game's (`gameModule`): its catalog and its map, the
 * module that loads every game's, and the loader of each. All are written from one list,
 * so a game is in all or none. */
export function indexFiles(
  games: ReadonlyMap<string, DescriptionFile>,
): ReadonlyMap<string, string> {
  const born = bornOf(games);
  const header =
    "// Written by `npm run describe` from every game's description: edit those, not this.\n\n";
  const entries = Object.fromEntries(born.map(({ id, entry }) => [id, entry]));
  const gamePath = (to: string, source: string, id: string): string => {
    const compiled = compiledPath(source);
    return importPath(
      to,
      `${compiled.slice(0, compiled.lastIndexOf("/") + 1)}${id}.game.ts`,
    );
  };
  return new Map([
    [
      CATALOG,
      `${header}import type { Catalog } from "${importPath(CATALOG, "src/engine/contract/catalog.ts")}";\n\nexport const catalog: Catalog = ${JSON.stringify(entries, null, 2)};\n`,
    ],
    [
      CATALOG_MAP,
      `${header}import type { CatalogMap } from "${importPath(CATALOG_MAP, "src/engine/contract/catalog-map.ts")}";\n\nexport const catalogMap: CatalogMap = ${JSON.stringify(layMap(mappedCards(games)), null, 1)};\n`,
    ],
    [
      GAMES,
      `${header}${born
        .map(({ source, id }) => `import "${gamePath(GAMES, source, id)}";\n`)
        .join("")}`,
    ],
    [
      GAME_LOADERS,
      `${header}import type { Game } from "${importPath(GAME_LOADERS, "src/engine/contract/game.ts")}";\n\nexport const gameLoaders: Readonly<\n  Record<string, () => Promise<{ readonly game: Game<unknown, unknown, unknown, unknown, unknown> }>>\n> = {\n${born
        .map(
          ({ source, id }) =>
            `  ${JSON.stringify(id)}: () => import("${gamePath(GAME_LOADERS, source, id)}"),\n`,
        )
        .join("")}};\n`,
    ],
  ]);
}

/** The module `source` compiles to, given every description by path. */
export function compileSource(
  source: string,
  all: ReadonlyMap<string, DescriptionFile>,
): string {
  return withNotes(moduleOf(source, all));
}

/** `compileSource`'s module, its comments still markers (`notes.ts`). */
function moduleOf(source: string, all: ReadonlyMap<string, DescriptionFile>): string {
  const file = all.get(source);
  if (file === undefined || !compiles(file))
    throw new Error(`${source} does not compile`);
  const runtime = importPath(compiledPath(source), RUNTIME);
  const stepVoice = importPath(compiledPath(source), STEP_VOICE);
  if (isLibrary(file)) return compileLibrary(file, source, runtime, stepVoice);
  if (isPlanning(file))
    return compilePlanning(
      file,
      source,
      runtime,
      importPath(compiledPath(source), POSITION_RUNTIME),
      stepVoice,
    );
  const libraries = [...all.values()].filter(isLibrary);
  if (!isFormal(file)) throw new CompileError("states no rules");
  return compileGame(file, libraries, source, runtime, stepVoice);
}
