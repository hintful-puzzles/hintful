/**
 * The game worker's output options, chosen so that an update can rebuild a
 * chunk from its cached copy (`src/services/precache-rebuild.ts`): a chunk
 * whose own code did not change differs from its previous copy only in the
 * hashed names it cites.
 */
import path from "node:path";
import type { Rolldown } from "vite";

const ROOT = path.resolve(import.meta.dirname, "..");

/**
 * A chunk's name. An entry, the worker or a game, is named after its module,
 * as by default. A shared chunk is named after the first of its modules by
 * path, which stays put across builds while the chunk's content changes:
 * Rolldown names one after a module of its choosing, and named two of them
 * `game`. A rebuild finds a file's predecessor by its name less the hash, so
 * the name must be the same in the next build and unique in this one
 * (`vite-plugins/precache-integrity.ts` fails the build otherwise).
 */
function workerChunkName(chunk: Rolldown.PreRenderedChunk): string {
  if (chunk.facadeModuleId !== null) return chunk.name;
  const first = [...chunk.moduleIds].sort()[0];
  if (first === undefined) return chunk.name;
  // A virtual module, Rolldown's runtime say, has an id that is no path.
  const id = first.replace(/^\0/, "");
  return (path.isAbsolute(id) ? path.relative(ROOT, id) : id)
    .replace(/^src\//, "")
    .replace(/\.[^./]+$/, "")
    .replaceAll(/[^\w.-]+/g, ".")
    .replace(/^\.+/, "");
}

export const WORKER_OUTPUT: Rolldown.OutputOptions = {
  chunkFileNames: (chunk) => `assets/${workerChunkName(chunk)}-[hash].js`,
  // Rolldown hands out minified export names in order, so an export added to
  // a shared chunk renames the ones after it, and changes the text of every
  // chunk that imports them (rolldown.rs, `OutputOptions.minifyInternalExports`).
  minifyInternalExports: false,
};
