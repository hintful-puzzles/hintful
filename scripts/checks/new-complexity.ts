#!/usr/bin/env node
/**
 * A function a change writes scores at most 25 in cognitive complexity and
 * runs at most 40 lines, and one it edits is no worse than it was on either
 * count: the tree-wide caps in `biome.json` hold the rest (`build-pipeline`
 * "A change's own functions are held under the ceiling" and "A change's own
 * functions are held to 40 lines").
 *
 * A function is known across the two versions by the line Biome reports it
 * at: by its name where that line declares one, so a changed signature is the
 * same function, and by the whole line otherwise. It is read over every
 * changed file, so a function moved between files keeps its measures and a
 * renamed one is a new one.
 *
 * Biome lints a file on disk only (`--stdin-file-path` echoes the text), and a
 * config's globs resolve from the config's directory, so both versions are
 * copied under a scratch root beside a copy of the config at the new-code
 * caps. That config also says which files a rule is off in: Biome reports
 * those as notices, and only errors are read. A run lints a fixture of a known
 * measure for each rule with them, so a changed reporter cannot read as a
 * clean change.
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
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

interface Measure {
  /** The rule's name under `complexity` in `biome.json`. */
  readonly rule: string;
  /** The rule's option that holds its cap. */
  readonly option: string;
  readonly cap: number;
  /** The measured value, in the rule's message. */
  readonly message: RegExp;
  readonly unit: string;
  /** A file whose one function measures `fixtureValue`. */
  readonly fixture: string;
  readonly fixtureValue: number;
}

const functionOf = (lines: number, line: (i: number) => string): string =>
  `export function fixture(a: number): number {\n  let n = 0;\n${Array.from(
    { length: lines },
    (_, i) => `  ${line(i)}\n`,
  ).join("")}  return n;\n}\n`;

const MEASURES: readonly Measure[] = [
  {
    rule: "noExcessiveCognitiveComplexity",
    option: "maxAllowedComplexity",
    cap: 25,
    message: /complexity of (\d+) detected/,
    unit: "complexity",
    // Twenty-six conditions in a row, each costing one.
    fixture: functionOf(26, (i) => `if (a > ${i}) n++;`),
    fixtureValue: 26,
  },
  {
    rule: "noExcessiveLinesPerFunction",
    option: "maxLines",
    cap: 40,
    message: /too many lines \((\d+)\)/,
    unit: "lines",
    // Biome counts the body: these, the `let` and the `return`.
    fixture: functionOf(48, (i) => `n += a + ${i};`),
    fixtureValue: 50,
  },
];
const fixturePath = (m: Measure): string => `new-code-fixture-${m.rule}.ts`;
const CODE = /\.(?:ts|mts|cts|tsx|js|mjs|cjs|jsx)$/;
/** Where the shape rules do not apply, or code is written by a tool. */
const OUTSIDE = /^(?:openspec|src\/generated)\//;

const BIOME = join(process.cwd(), "node_modules", ".bin", "biome");
const base = process.env["GATE_SINCE"] || "HEAD";
const files = process.argv.slice(2).filter((f) => CODE.test(f) && !OUTSIDE.test(f));

interface Reading {
  readonly measure: Measure;
  readonly side: "work" | "base";
  readonly path: string;
  readonly line: number;
  readonly value: number;
}

/** The text of `path` at the base, or `null` where the base has no such file. */
function atBase(path: string): string | null {
  const shown = spawnSync("git", ["show", `${base}:${path}`], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return shown.status === 0 ? shown.stdout : null;
}

/**
 * Lay the base out as the working tree is: a formatter upgrade moves a
 * function's header line and its length, and neither is a change to it. A file
 * the formatter refuses stays as it was.
 */
function formatBase(root: string, texts: Map<string, string>): void {
  if (![...texts.keys()].some((k) => k.startsWith("base/"))) return;
  spawnSync(BIOME, ["format", "--write", `--config-path=${root}`, "base"], {
    cwd: root,
  });
  for (const key of texts.keys())
    if (key.startsWith("base/")) texts.set(key, readFileSync(join(root, key), "utf8"));
}

/** Every function above a new-code cap in the files under `root`. */
function readings(root: string): Reading[] {
  const run = spawnSync(
    BIOME,
    [
      "lint",
      `--config-path=${root}`,
      ...MEASURES.map((m) => `--only=complexity/${m.rule}`),
      "--reporter=github",
      "--max-diagnostics=none",
      "work",
      "base",
    ],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const out: Reading[] = [];
  const real = realpathSync(root);
  for (const m of `${run.stdout}${run.stderr}`.matchAll(
    /^::error title=lint\/complexity\/(\w+),file=([^,]+),line=(\d+),.*?::(.*)$/gm,
  )) {
    const measure = MEASURES.find((x) => x.rule === m[1]);
    const value = measure?.message.exec(m[4])?.[1];
    if (measure === undefined || value === undefined) continue;
    // Absolute or relative to the root, as the reporter pleases.
    const [side, ...path] = relative(real, resolve(real, m[2])).split("/");
    out.push({
      measure,
      side: side === "work" ? "work" : "base",
      path: path.join("/"),
      line: Number(m[3]),
      value: Number(value),
    });
  }
  return out;
}

/** Which function a reading is of. An export is no part of it. */
function key(r: Reading, texts: ReadonlyMap<string, string>): string {
  const header = (
    (texts.get(`${r.side}/${r.path}`) ?? "").split("\n")[r.line - 1]?.trim() ?? ""
  ).replace(/^export (?:default )?/, "");
  const named =
    /^(?:async )?function\*? *(\w+)/.exec(header) ?? /^const (\w+)\b.*=/.exec(header);
  return `${r.measure.rule} ${named?.[1] ?? header}`;
}

const root = mkdtempSync(join(tmpdir(), "new-complexity-"));
try {
  const config = JSON.parse(readFileSync("biome.json", "utf8"));
  for (const m of MEASURES)
    config.linter.rules.complexity[m.rule].options[m.option] = m.cap;
  config.vcs = { enabled: false };
  // Plugins are no part of a measure, and their paths do not resolve here.
  delete config.plugins;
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
  for (const m of MEASURES) put("work", fixturePath(m), m.fixture);
  formatBase(root, texts);

  const found = readings(root);
  for (const m of MEASURES) {
    const read =
      found.find(
        (r) => r.measure === m && r.side === "work" && r.path === fixturePath(m),
      )?.value ?? null;
    if (read !== m.fixtureValue) {
      console.error(
        `new-complexity: the ${m.unit} fixture read ${read ?? "nothing"}, not ${m.fixtureValue}: Biome's report has changed shape`,
      );
      process.exit(1);
    }
  }

  const was = new Map<string, number>();
  for (const r of found)
    if (r.side === "base")
      was.set(key(r, texts), Math.max(was.get(key(r, texts)) ?? 0, r.value));

  const fixtures = new Set(MEASURES.map(fixturePath));
  const reports: string[] = [];
  for (const r of found) {
    if (r.side !== "work" || fixtures.has(r.path)) continue;
    const before = was.get(key(r, texts)) ?? null;
    if (r.value <= Math.max(r.measure.cap, before ?? 0)) continue;
    const { unit, cap } = r.measure;
    reports.push(
      before === null
        ? `  ${r.path}:${r.line}: ${unit} ${r.value}, over ${cap} for a function this change writes`
        : `  ${r.path}:${r.line}: ${unit} ${r.value}, above the ${before} it had at ${base}`,
    );
  }
  if (reports.length > 0) {
    console.error(
      `new-complexity: ${reports.length} function(s) a change writes over its caps or grows:\n${reports.join("\n")}\n  Split it along a part it names (docs/testing.md § "Metrics and instruments").`,
    );
    process.exit(1);
  }
  console.log(
    `✓ new-complexity: ${files.length} changed code file(s) against ${base}, no function written over ${MEASURES.map((m) => `${m.unit} ${m.cap}`).join(" or ")}, and none grown past it.`,
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
