/**
 * The game catalog, for the Vite config, which reads it as it loads: the
 * puzzle and help pages it serves, and the count the pages state.
 *
 * Read from the module `npm run describe` writes (`src/describe/sources.ts`'s
 * `CATALOG`), which the app's own reader (`src/puzzle/main/catalog.ts`)
 * imports too. Node imports it, since its only import is a type, so the
 * config's bundle holds none of it.
 *
 * That import is not part of the config's bundle, so Vite does not restart on
 * an edit to it: `catalogRestart` does. The fragment keeps Node's module
 * cache, which outlives a restart and keys on it, from serving the module as
 * it was. It ends in `.ts` because Vite, which loads this module in a test,
 * takes the language from the end of the whole URL.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import type { Catalog } from "../src/engine/contract/catalog.ts";
import { CatalogLookups } from "../src/puzzle/catalog-lookups.ts";
import { describeNow } from "./describe.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
// `CATALOG` itself is not imported: the config would bundle the compiler.
const CATALOG = path.join(ROOT, "src/generated/catalog.ts");

/** Every game's catalog entry, by id, in id order, as the module is now. This
 * config may read it before any plugin has generated it. */
async function readCatalog(): Promise<Catalog> {
  if (!fs.existsSync(CATALOG)) describeNow();
  const url = `${pathToFileURL(CATALOG).href}#${fs.statSync(CATALOG).mtimeMs}.ts`;
  const module: { catalog: Catalog } = await import(url);
  return module.catalog;
}

/** The lookups over it, as `src/puzzle/main/catalog.ts` has the app's. */
export const puzzleCatalog = new CatalogLookups(await readCatalog());

/** Restarts the dev server when the catalog is written or removed, so the
 * pages built from it follow it. */
export function catalogRestart(): Plugin {
  return {
    name: "catalog-restart",
    configureServer(server) {
      const restart = (file: string) => {
        if (path.resolve(file) === CATALOG) void server.restart();
      };
      server.watcher.on("add", restart);
      server.watcher.on("change", restart);
      server.watcher.on("unlink", restart);
    },
  };
}
