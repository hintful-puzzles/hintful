/**
 * A throwaway script run against the engine: `npm run scratch -- <file.ts>
 * [args]`, a measurement, a census or a drawing no test should hold.
 *
 * The file may lie anywhere, a scratch directory included, and imports this
 * tree's modules as `@/engine/…`. It is bundled as the app is, since node's own
 * type stripping refuses some of the engine's syntax, and run in a node of its
 * own, in the directory it is called from, with what it prints shown as it
 * prints it. Nothing is written to this tree.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";

const ROOT = path.resolve(import.meta.dirname, "..");
const [file, ...args] = process.argv.slice(2);
if (file === undefined) {
  console.error("usage: npm run scratch -- <file.ts> [args]");
  process.exit(2);
}

// npm runs a script at the root, and says where it was called from.
const cwd = process.env["INIT_CWD"] ?? process.cwd();
const outDir = mkdtempSync(path.join(tmpdir(), "scratch-"));
try {
  await build({
    root: ROOT,
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": path.join(ROOT, "src") } },
    ssr: { noExternal: true },
    build: {
      ssr: path.resolve(cwd, file),
      outDir,
      minify: false,
      rollupOptions: { output: { entryFileNames: "scratch.mjs" } },
    },
  });
  const run = spawnSync(process.execPath, [path.join(outDir, "scratch.mjs"), ...args], {
    cwd,
    stdio: "inherit",
  });
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
