/**
 * **Test support stays with the tests.** A module in a `testing/` directory is
 * what tests are written with, so only a test or another such module imports
 * it. What production needs of one is production code, and moves out.
 */
import { importedModules, parsed } from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, srcFiles, tree } from "./tree.ts";

const isSupport = (module: string): boolean => module.includes("/testing/");

/** The test support a file at `path` imports without being a test or one. */
const borrowed = (path: string, modules: readonly string[]): string[] =>
  isTest(path) || isSupport(path) ? [] : modules.filter(isSupport);

/** The shape, on files written here: a resolver that stopped naming the
 * directory would find nothing and every file would pass. */
function proveShapes(): string[] {
  const path = "src/describe/plant.ts";
  const planted = parsed(
    path,
    'import { a } from "../engine/testing/a.ts";\nimport { b } from "../engine/hint/b.ts";',
  );
  const found = borrowed(path, importedModules(planted));
  return found.length === 1
    ? []
    : [`found ${found.length} of the 1 planted import of test support`];
}

export function testSupport(): Reading {
  const files = srcFiles();
  const problems = proveShapes();
  let matches = 0;
  for (const file of files) {
    const modules = importedModules(tree(file));
    matches += modules.filter(isSupport).length;
    for (const module of borrowed(file, modules))
      problems.push(`${file} imports ${module}, which is test support`);
  }
  return { files: files.length, matches, problems };
}
