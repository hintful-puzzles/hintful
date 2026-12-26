import { describe, expect, it } from "vitest";
import { SourceError, SourceErrors } from "./errors.ts";
import { loadDescriptionFile } from "./load.ts";
import { compileSource } from "./sources.ts";

const texts = import.meta.glob<string>("../**/*.description.yaml", {
  eager: true,
  query: "?raw",
  import: "default",
});
const fromRoot = (p: string): string => `src/${p.slice("../".length)}`;
const sources = new Map(
  Object.entries(texts).map(([p, t]) => [
    fromRoot(p),
    loadDescriptionFile(t, fromRoot(p)),
  ]),
);

const ABCD = "src/games/abcd/abcd.description.yaml";

/** ABCD's file with each `[from, to]` made, once. */
function planted(...edits: [from: string, to: string][]): string {
  let text = texts["../games/abcd/abcd.description.yaml"];
  for (const [from, to] of edits) {
    expect(text.split(from).length, from).toBe(2);
    text = text.replace(from, to);
  }
  return text;
}

/** The line of `text` holding `of`, counted from 1. */
const lineOf = (text: string, of: string): number =>
  text.slice(0, text.indexOf(of)).split("\n").length;

/** The faults of loading and compiling `text` as ABCD's file. */
function faultsOf(text: string): string[] {
  try {
    const file = loadDescriptionFile(text, ABCD);
    compileSource(ABCD, new Map([...sources, [ABCD, file]]));
  } catch (e) {
    if (e instanceof SourceErrors) return e.errors.map((x) => x.message);
    if (e instanceof SourceError) return [e.message];
    throw e;
  }
  return [];
}

const PLACED: [string, string] = ["as: single\n", "as: planted\n"];
const DIRECT: [string, string] = [
  "where most(L, O) = v - holds(L, d)",
  "where most(L, O) = v - holdz(L, d)",
];

describe("a value the answer never holds", () => {
  it.each([
    ["value(c) = 0", true],
    ["0 != value(c)", true],
    ["value(c) = 1", false],
    ["not known(c)", false],
  ])("is refused where a square's is compared to it: %s", (test, refused) => {
    const found = faultsOf(
      planted([
        'holds(L, d): "count(c in cells(L) where value(c) = d)"',
        `holds(L, d): "count(c in cells(L) where value(c) = d or (${test}))"`,
      ]),
    );
    expect(found.some((f) => /value is never 0/.test(f))).toBe(refused);
    if (!refused) expect(found).toEqual([]);
  });
});

describe("a description's error names where it was written", () => {
  it("of a technique placed as a kind of rule, the placement's line", () => {
    const text = planted(PLACED);
    const line = lineOf(text, "kind: one.cell\n    as: planted");
    expect(faultsOf(text)).toEqual([
      expect.stringMatching(`^${ABCD}:${line}:\\d+: /techniques/\\d+: .*no name`),
    ]);
  });

  it("of a formula that does not parse, the line and column inside it", () => {
    const from = "where most(L, O) = v - holds(L, d)";
    const text = planted([from, "where most(L, O) = v - holds(L, )"]);
    const at = text.indexOf("holds(L, )") + "holds(L, ".length;
    const before = text.slice(0, at).split("\n");
    const [line, col] = [before.length, (before.at(-1) as string).length + 1];
    expect(faultsOf(text)).toEqual([
      expect.stringMatching(`^${ABCD}:${line}:${col}: /techniques/\\d+/for: `),
    ]);
  });

  const SECOND: [string, string] = [
    "v = v(q) where holds(L, d) >= v",
    "v = v(q) where holdz(L, d) >= v",
  ];

  it("of every technique that fails to compile, not the first", () => {
    expect(faultsOf(planted(DIRECT, SECOND))).toHaveLength(2);
  });

  it("of every formula that does not parse, not the first", () => {
    const faults = faultsOf(
      planted([DIRECT[0], "where ("], [SECOND[0], "v = v(q) where holds(L, d) >="]),
    );
    expect(faults).toHaveLength(2);
  });
});

describe("a compiled module says where each block was written", () => {
  it("over a technique, its line and formula", () => {
    const text = texts["../games/abcd/abcd.description.yaml"];
    const module = compileSource(ABCD, sources);
    // A folded formula starts on the line under its `>-`, where its node does.
    const line = lineOf(text, "v = v(q) where v > holds(L, d),") - 1;
    expect(module).toContain(`// ${ABCD}:${line} techniques.runs.for: q in clues`);
  });

  it("in a line comment, which no text of the description ends", () => {
    const text = planted([
      "      where most(L, O) = v - holds(L, d)\n",
      '      where most(L, O) = v - holds(L, d) and "*/" = "*/"\n',
    ]);
    // The language has no strings, so the text is refused before it could be
    // written: a comment holds only what parsed.
    expect(faultsOf(text)[0]).toContain('unexpected """');
    for (const line of compileSource(ABCD, sources).split("\n"))
      if (line.includes(".description.yaml:")) expect(line.trim()).toMatch(/^\/\/ /);
  });
});
