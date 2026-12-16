#!/usr/bin/env node
/**
 * A function a change writes scores at most `NEW_CAP` in cognitive
 * complexity, and one it edits scores no more than it did: the tree-wide cap
 * in `biome.json` holds the rest (`build-pipeline` "A complexity ceiling is
 * set from the tree's own distribution").
 *
 * A function is known across the two versions by its header, the line Biome
 * reports it at, read over every changed file, so a function moved between
 * files keeps its score and a renamed one is a new one. Each scores at most
 * the larger of `NEW_CAP` and the highest its header scored at the base.
 *
 * Biome lints a file on disk only (`--stdin-file-path` echoes the text), and a
 * config's globs resolve from the config's directory, so both versions are
 * copied under a scratch root beside a copy of the config at `NEW_CAP`. A run
 * lints a fixture of a known score with them, so a changed reporter cannot
 * read as a clean change.
 *
 * Usage: `node scripts/checks/new-complexity.ts <changed paths…>`, against
 * `GATE_SINCE` when set, else `HEAD`. Exit 1 on any report.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const NEW_CAP = 25;
const RULE = "complexity/noExcessiveCognitiveComplexity";
const CODE = /\.(?:ts|mts|cts|tsx|js|mjs|cjs|jsx)$/;
/** Where the shape rules do not apply, or code is written by a tool. */
const OUTSIDE = /^(?:openspec|src\/generated)\//;

/** Twenty-six conditions in a row, each costing one. */
const FIXTURE_SCORE = 26;
const FIXTURE = `export function fixture(a: number): number {\n  let n = 0;\n${Array.from(
  { length: FIXTURE_SCORE },
  (_, i) => `  if (a > ${i}) n++;\n`,
).join("")}  return n;\n}\n`;
const FIXTURE_PATH = "work/new-complexity-fixture.ts";

const base = process.env["GATE_SINCE"] || "HEAD";
const files = process.argv.slice(2).filter((f) => CODE.test(f) && !OUTSIDE.test(f));

interface Reading {
  readonly side: "work" | "base";
  readonly path: string;
  readonly line: number;
  readonly score: number;
}

/** The text of `path` at the base, or `null` where the base has no such file. */
function atBase(path: string): string | null {
  const shown = spawnSync("git", ["show", `${base}:${path}`], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return shown.status === 0 ? shown.stdout : null;
}

/** Every function above `NEW_CAP` in the files under `root`. */
function readings(root: string): Reading[] {
  const biome = join(process.cwd(), "node_modules", ".bin", "biome");
  const run = spawnSync(
    biome,
    [
      "lint",
      `--config-path=${root}`,
      `--only=${RULE}`,
      "--reporter=github",
      "--max-diagnostics=none",
      "work",
      "base",
    ],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const out: Reading[] = [];
  for (const m of `${run.stdout}${run.stderr}`.matchAll(
    /^::error title=lint\/complexity\/noExcessiveCognitiveComplexity,file=(work|base)\/([^,]+),line=(\d+),.*complexity of (\d+) detected/gm,
  ))
    out.push({
      side: m[1] === "work" ? "work" : "base",
      path: m[2],
      line: Number(m[3]),
      score: Number(m[4]),
    });
  return out;
}

const root = mkdtempSync(join(tmpdir(), "new-complexity-"));
try {
  const config = JSON.parse(readFileSync("biome.json", "utf8"));
  config.linter.rules.complexity.noExcessiveCognitiveComplexity.options.maxAllowedComplexity =
    NEW_CAP;
  config.vcs = { enabled: false };
  writeFileSync(join(root, "biome.json"), JSON.stringify(config));

  const texts = new Map<string, string>();
  const put = (side: "work" | "base", path: string, text: string): void => {
    const to = join(root, side, path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, text);
    texts.set(`${side}/${path}`, text);
  };
  for (const path of files) {
    if (existsSync(path)) put("work", path, readFileSync(path, "utf8"));
    const was = atBase(path);
    if (was !== null) put("base", path, was);
  }
  put("work", FIXTURE_PATH.slice("work/".length), FIXTURE);

  const found = readings(root);
  const fixture = found.find((r) => `${r.side}/${r.path}` === FIXTURE_PATH);
  if (fixture?.score !== FIXTURE_SCORE) {
    console.error(
      `new-complexity: the fixture read ${fixture?.score ?? "nothing"}, not ${FIXTURE_SCORE}: Biome's report has changed shape`,
    );
    process.exit(1);
  }

  // A function moved to a module of its own is exported there: the export
  // is no part of which function it is.
  const header = (r: Reading): string =>
    (
      (texts.get(`${r.side}/${r.path}`) ?? "").split("\n")[r.line - 1]?.trim() ?? ""
    ).replace(/^export (?:default )?/, "");
  const was = new Map<string, number>();
  for (const r of found)
    if (r.side === "base")
      was.set(header(r), Math.max(was.get(header(r)) ?? 0, r.score));

  const reports: string[] = [];
  for (const r of found) {
    if (r.side !== "work" || `work/${r.path}` === FIXTURE_PATH) continue;
    const before = was.get(header(r)) ?? null;
    if (r.score <= Math.max(NEW_CAP, before ?? 0)) continue;
    reports.push(
      before === null
        ? `  ${r.path}:${r.line}: ${r.score}, over ${NEW_CAP} for a function this change writes`
        : `  ${r.path}:${r.line}: ${r.score}, above the ${before} it scored at ${base}`,
    );
  }
  if (reports.length > 0) {
    console.error(
      `new-complexity: ${reports.length} function(s) a change writes above ${NEW_CAP} or grown:\n${reports.join("\n")}\n  Split it along a part it names (docs/testing.md § "Metrics and instruments").`,
    );
    process.exit(1);
  }
  console.log(
    `✓ new-complexity: ${files.length} changed code file(s) against ${base}, no function written above ${NEW_CAP} or grown.`,
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
