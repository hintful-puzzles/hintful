/**
 * Which module each description compiles to, and with which libraries: what
 * `npm run describe` writes, in one place. Paths are relative to the
 * repository's root.
 */

import { compileGame, compileLibrary } from "./compile.ts";
import { compilePlanning } from "./compile-position.ts";
import {
  type DescriptionFile,
  isFormal,
  isLibrary,
  isPlanning,
} from "./description.ts";
import { CompileError } from "./errors.ts";
import { withNotes } from "./notes.ts";

const RUNTIME = "src/engine/solve/describe-runtime.ts";
const POSITION_RUNTIME = "src/engine/solve/position-runtime.ts";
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

/** The collection's catalog, which the home screen and the Vite config read:
 * every game's entry by id, in id order. It imports nothing but a type, so
 * the config may load it, and none of a game's engine. */
export const CATALOG = `${GENERATED}/catalog.ts`;
/** The module that registers every game as it loads. */
export const GAMES = `${GENERATED}/games.ts`;
/** Each game's module by id, loaded on demand: the game worker parses only
 * the game it runs. */
export const GAME_LOADERS = `${GENERATED}/game-loaders.ts`;

/** The indexes of the collection, by path, from every description under
 * `src/games/` that is a game's (`gameModule`): its catalog, the module that
 * loads every game's, and the loader of each. All are written from one list,
 * so a game is in all or none. */
export function indexFiles(
  games: ReadonlyMap<string, DescriptionFile>,
): ReadonlyMap<string, string> {
  const born = [...games]
    .flatMap(([source, file]) =>
      source.startsWith("src/games/") && "catalog" in file && file.catalog !== undefined
        ? [{ source, id: file.game, entry: file.catalog }]
        : [],
    )
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
      `${header}import type { PuzzleData } from "${importPath(CATALOG, "src/engine/contract/catalog.ts")}";\n\nexport const catalog: Readonly<Record<string, PuzzleData>> = ${JSON.stringify(entries, null, 2)};\n`,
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
