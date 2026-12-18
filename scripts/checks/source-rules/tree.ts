/**
 * The sources a rule reads, by repo-relative path, and what a rule reports.
 *
 * The compiled modules under `src/generated/` are the games' own code and are
 * never committed, so they are read off the disk beside git's list.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import type ts from "typescript";
import { ENGINE_DIRECTORIES } from "../../../src/engine/testing/engine-directories.ts";
import { importedModules, parsed } from "../../../src/engine/testing/syntax.ts";
import { listedFiles } from "../listed-files.mjs";

export const ROOT = path.resolve(import.meta.dirname, "../../..");

export interface Reading {
  /** How many files the rule read. */
  files: number;
  /** How many of the things it asks about it found, offending or not. */
  matches: number;
  problems: string[];
}

export const read = (file: string): string =>
  readFileSync(path.join(ROOT, file), "utf8");

let listed: readonly string[] | null = null;

/** Every `.ts` file under `src/`, the generated ones included. */
export function srcFiles(): readonly string[] {
  listed ??= [
    ...new Set([
      ...listedFiles(["src/*.ts"]),
      ...globSync("src/generated/**/*.ts", { cwd: ROOT }),
    ]),
  ].sort();
  return listed;
}

export const isTest = (file: string): boolean => file.endsWith(".test.ts");

export const tree = (file: string): ts.SourceFile => parsed(file, read(file));

/** `src/games/<id>/…` and its compiled module belong to `<id>`. */
export const gameOf = (file: string): string | null =>
  /^src\/(?:generated\/)?games\/([^/]+)\//.exec(file)?.[1] ?? null;

/** Every game's own code: its sources, its compiled module, and each **game
 * family** it imports, an engine directory that builds part of a `Game`
 * (`engine-directories.ts`). */
export function gameCode(): { files: string[]; games: number } {
  const own = srcFiles().filter((f) => gameOf(f) !== null && !isTest(f));
  const families = new Set<string>(
    ENGINE_DIRECTORIES.filter((d) => d.kind === "family").map((d) => d.dir),
  );
  const imported = new Set<string>();
  for (const f of own)
    for (const module of importedModules(tree(f))) {
      const dir = /^src\/engine\/([^/]+)\//.exec(module)?.[1];
      if (dir !== undefined && families.has(dir)) imported.add(dir);
    }
  const shared = srcFiles().filter(
    (f) => !isTest(f) && [...imported].some((d) => f.startsWith(`src/engine/${d}/`)),
  );
  return { files: [...own, ...shared], games: new Set(own.map(gameOf)).size };
}
