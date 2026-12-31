import { describe, expect, it } from "vitest";
import { compilePlanning } from "./compile-position.ts";
import { CompileError } from "./compile-sorts.ts";
import type { CalloutJson, PlanningJson } from "./description.ts";
import { treesOf, type Written } from "./load.ts";

const FINE: Written<CalloutJson> = {
  for: "c in cells where value(c) = 1",
  marks: { outline: { lamp: "{c}" }, stripes: { near: "adj4(c)" } },
  says: "{outline lamp: a lamp} lights {stripes near: the squares} beside it",
};

const compile = (
  callout: Partial<Written<CalloutJson>>,
  over: Partial<Written<PlanningJson>> = {},
): string => {
  const d: Written<PlanningJson> = {
    game: "toy",
    help: { rules: "r", controls: "c", callouts: [{ ...FINE, ...callout }] },
    produces: "test",
    sizes: { w: { min: 2, max: 4 }, h: { min: 2, max: 4 } },
    space: { grid: { w: "w", h: "h" }, units: [] },
    position: { value: { domain: "range(0, 1)" } },
    freedom: { kind: "transition" },
    moves: { flip: { for: "c in cells", set: [{ for: "d = c", value: "1" }] } },
    finish: ["forall c in cells: value(c) = 0"],
    ...over,
  };
  return compilePlanning(
    treesOf<PlanningJson>(d),
    "toy",
    "./runtime.ts",
    "./position/position-runtime.ts",
    "./step-voice.ts",
  );
};

describe("the callout compiler", () => {
  it("writes a finder of each mark, and its sort", () => {
    const module = compile({});
    expect(module).toContain(
      '"sorts":{"outline":{"lamp":"cell"},"stripes":{"near":"cell"}}',
    );
    // Every parameter, read or not, as the module's own `rules` passes them.
    expect(module).toContain(
      "export function callouts(p: Position, sp: GridSpace, _cl: Dealt, _variations: readonly string[])",
    );
    expect(module).toContain("found: callouts(p, sp, cl, variations)");
  });

  it("draws one on a ruleset's boards alone", () => {
    const module = compile(
      { on: "Dim" },
      {
        sizes: {
          w: { min: 2, max: 4 },
          h: { min: 2, max: 4 },
          mode: { min: 1, max: 2 },
        },
        settings: {
          mode: {
            kind: "choice",
            gives: "size",
            choices: [
              { name: "Lit", code: "", rule: "r" },
              { name: "Dim", code: "D", rule: "r" },
            ],
          },
        },
      },
    );
    expect(module).toContain("if (!(cl.mode === 2)) return null;");
  });

  it.each<[string, Partial<Written<CalloutJson>>, RegExp]>([
    [
      "a variation it does not have",
      { on: "Dim" },
      /on Dim, which is no variation or ruleset/,
    ],
    ["a layer it does not have", { for: "c in cells where shade(c) = 1" }, /shade/],
    [
      "a mark that is no set of elements",
      { marks: { ...FINE.marks, outline: { lamp: "|cells|" } } },
      /lamp is not a set of elements/,
    ],
    [
      "words for a mark it does not state",
      {
        says: "{outline lamp: a lamp} by {stripes wall: a wall} and {stripes near: it}",
      },
      /\{stripes wall\}, which it marks nothing as/,
    ],
    [
      "a mark no words name",
      { says: "{outline lamp: a lamp} is lit" },
      /marks stripes near, which no words name/,
    ],
    [
      "words that read only beside their mark",
      { says: "{outline lamp: this lamp} lights {stripes near: the squares}" },
      /reads only beside its mark/,
    ],
    [
      "another role's adjective",
      { says: "{outline lamp: a lamp} lights {stripes near: the outlined squares}" },
      /stripes reference says "outlined"/,
    ],
    [
      "a number, which the help page has no board to read from",
      { says: "{n} by {outline lamp: a lamp} and {stripes near: the squares}" },
      /a callout says literal words and/,
    ],
    [
      "a reference of two forms",
      { says: "{outline lamp: a lamp | lamps} by {stripes near: the squares}" },
      /a callout says literal words and/,
    ],
  ])("refuses %s", (_, callout, why) => {
    expect(() => compile(callout)).toThrow(CompileError);
    expect(() => compile(callout)).toThrow(why);
  });
});
