/**
 * Which modules stay out of vitest's module cache (`fsModuleCache`, on by
 * default): those that call `import.meta.glob`. The cache keys a module on its
 * own text. A glob is expanded in the transform, so a cached guard keeps the
 * file list it matched when it was cached, and a file added since is not among
 * them.
 *
 * Vitest already skips such a module, but by matching `import.meta.glob(`,
 * which the typed call `import.meta.glob<string>(` does not contain. The
 * pattern here also matches a mention in a comment: that costs one module a
 * transform, where too narrow a pattern lets a guard pass on a stale list.
 */

const GLOB = /import\.meta\.glob\b/;

/** Whether vitest may cache a module with this source: `false` bails it out. */
export function globCacheKey(sourceCode: string): false | null {
  return GLOB.test(sourceCode) ? false : null;
}
