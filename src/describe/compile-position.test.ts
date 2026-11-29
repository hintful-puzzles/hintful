import { describe, expect, it } from "vitest";
import { compilePlanning } from "./compile-position.ts";
import { CompileError } from "./compile-sorts.ts";
import type { MoveJson, PlanningJson } from "./description.ts";
import { bornFiles } from "./sources.ts";

/** A one-layer game on any grid, its one move `move`. */
const game = (
  move: MoveJson,
  finish = "forall c in cells: value(c) = 0",
): PlanningJson => ({
  game: "toy",
  produces: "test",
  sizes: { w: { min: 2, max: 4 }, h: { min: 2, max: 4 } },
  space: { grid: { w: "w", h: "h" }, units: [] },
  position: { value: { domain: "range(0, 1)" } },
  freedom: { kind: "transition" },
  moves: { flip: move },
  finish: [finish],
});

const compile = (d: PlanningJson): string =>
  compilePlanning(d, "toy", "./runtime.ts", "./position.ts", "./step-voice.ts");

describe("the position compiler refuses an ill-formed move", () => {
  it.each([
    [
      "a binding that is a set",
      { for: "L in lines, S = cells(L)", set: [{ for: "c in S", value: "0" }] },
    ],
    [
      "a layer it does not have",
      { for: "c in cells", set: [{ for: "d = c", shade: "0" }] },
    ],
    [
      "an assignment to no cell",
      { for: "L in lines", set: [{ for: "M = L", value: "0" }] },
    ],
    [
      "a mark read in place of a layer",
      { for: "c in cells where known(c)", set: [{ for: "d = c", value: "1" }] },
    ],
  ])("%s", (_, move) => {
    expect(() => compile(game(move as MoveJson))).toThrow(CompileError);
  });

  it("and a finish that is no truth", () => {
    expect(() =>
      compile(
        game({ for: "c in cells", set: [{ for: "d = c", value: "1" }] }, "|cells|"),
      ),
    ).toThrow(CompileError);
  });

  it.each([
    ["under a negation", "value(c) = 1 or not r(c)"],
    ["on the left of implies", "r(c) implies value(c) = 1"],
    ["inside an aggregate", "value(c) = 1 or count(d in adj4(c) where r(d)) > 1"],
    [
      "in a forall's where",
      "value(c) = 1 or forall d in adj4(c) where r(d): value(d) = 1",
    ],
    ["compared with =", "value(c) = 1 or r(c) = false"],
  ])("and a definition that reads itself %s", (_, body) => {
    const d = game({ for: "c in cells", set: [{ for: "d = c", value: "1" }] });
    expect(() =>
      compile({ ...d, define: { "r(c)": body }, finish: ["forall c in cells: r(c)"] }),
    ).toThrow(/r reads itself/);
  });

  it("and a carried layer read by a rule", () => {
    const d = game({
      for: "c in cells where tag(c) = 0",
      set: [{ for: "d = c", tag: "tag(c)" }],
    });
    const carried = {
      ...d,
      position: {
        ...d.position,
        tag: { domain: "range(0, 3)", carried: true as const },
      },
    };
    expect(() => compile(carried)).toThrow(/tag is carried/);
    // Read only in its own assignment, it compiles.
    expect(
      compile({
        ...carried,
        moves: { flip: { for: "c in cells", set: [{ for: "d = c", tag: "tag(c)" }] } },
      }),
    ).toContain("q.tag[v_d] = p.tag[v_c];");
  });

  it("and the geometry on a board of cells alone", () => {
    const d = game({ for: "c in cells", set: [{ for: "d in adj4(c)", value: "1" }] });
    expect(() => compile({ ...d, space: { cells: "w", units: [] } })).toThrow(
      /adj4: the board is cells alone/,
    );
  });

  it("and a face layer assigned at a cell, or read at one", () => {
    const d = game({ for: "c in cells", set: [{ for: "d = c", paint: "1" }] });
    const faced: PlanningJson = {
      ...d,
      sizes: { ...d.sizes, n: { min: 4, max: 4 } },
      space: { ...d.space, faces: "n" },
      position: { ...d.position, paint: { domain: "{0, 1}", over: "faces" } },
    };
    expect(() => compile(faced)).toThrow(/not a face/);
    const fine: PlanningJson = {
      ...faced,
      moves: { flip: { for: "f in faces", set: [{ for: "g = f", paint: "1" }] } },
    };
    expect(() =>
      compile({ ...fine, finish: ["forall c in cells: paint(c) = 0"] }),
    ).toThrow(/expected a face/);
    expect(compile(fine)).toContain("facesOf(cl.n)");
  });

  describe("and, of a game the engine plays,", () => {
    /** A game whose move takes the piece at `a` to `b`, by `gestures`. */
    const played = (
      layer: Partial<PlanningJson["position"][string]>,
      gestures: Record<string, { tap: string; does: string }>,
      where = "value(a) = 1",
    ): PlanningJson => ({
      ...game({
        for: `a in cells where ${where}, b in adj4(a)`,
        set: [{ for: "c = b", value: "1" }],
      }),
      position: { value: { domain: "range(0, 1)", ...layer } },
      id: [{ bits: "value" }],
      play: { gestures, boards: ["3x3"], noMistakes: "None can be." },
    });
    const tap = (b: string) => ({ flip: { tap: b, does: "move there" } });

    it("a gesture that leaves a binder unbound, naming the move and it", () => {
      expect(() => compile(played({}, tap("b")))).toThrow(
        "play gestures flip: neither the gesture nor the position gives a",
      );
    });

    it.each<[string, PlanningJson]>([
      ["a token", played({ once: "1" }, tap("b"))],
      [
        "a token beside another condition",
        played({ once: "1" }, tap("b"), "value(a) = 1 and |adj4(a)| > 2"),
      ],
      ["an arrangement's value", played({ arranged: "1" }, tap("b"))],
    ])("not a binder the position gives: %s", (_, d) => {
      expect(compile(d)).toContain("export const play = ");
    });

    it.each<[string, PlanningJson, string]>([
      ["a token's other value", played({ once: "0" }, tap("b")), "gives a"],
      ["a layer on two cells each", played({ arranged: "2" }, tap("b")), "gives a"],
      [
        "either of two conditions",
        played({ once: "1" }, tap("b"), "value(a) = 1 or a = a"),
        "gives a",
      ],
      [
        "a value read off the cell itself",
        played({ arranged: "1" }, tap("b"), "value(a) = value(a)"),
        "gives a",
      ],
      [
        "a tap on a binder the position gives",
        played({ once: "1" }, tap("a")),
        "the tap gives a, no free binder of it",
      ],
      [
        "a move with no gesture",
        played({ once: "1" }, {}),
        "flip: the move has no gesture",
      ],
      [
        "a gesture for no move",
        played({ once: "1" }, { ...tap("b"), jump: { tap: "b", does: "jump" } }),
        "no move jump",
      ],
      [
        "a layer its ID does not write",
        { ...played({ once: "1" }, tap("b")), id: [] },
        "id: no segment writes value",
      ],
      [
        "a bitmap of more than two values",
        played({ once: "1", domain: "range(0, 2)" }, tap("b")),
        "id: bits of value, not a 0 or 1 a cell",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });
  });

  it("registers a born one as the engine's planning game", () => {
    const born: PlanningJson = {
      ...game({ for: "c in cells", set: [{ for: "d = c", value: "1" }] }),
      catalog: {
        name: "Toy",
        description: "A toy",
        objective: "Play.",
        collection: "toy",
        family: "toy",
      },
      play: {
        gestures: { flip: { tap: "c", does: "flip it" } },
        boards: ["3x3"],
        noMistakes: "None can be.",
        hintMarks: { ring: "the square to press." },
      },
    };
    const files = bornFiles("src/games/toy/toy.description.yaml", born);
    const module = files.get("src/generated/games/toy/toy.game.ts");
    expect(module).toContain(
      'import { positionGame } from "../../../engine/position/game.ts";',
    );
    expect(module).toContain('export const game = positionGame("toy", compiled);');
    expect(files.has("src/generated/games/toy/toy.catalog.ts")).toBe(true);
  });

  it("compiles a well-formed one", () => {
    expect(
      compile(
        game({
          for: "c in cells where value(c) = 0",
          set: [{ for: "d in adj4(c)", value: "1 - value(d)" }],
        }),
      ),
    ).toContain("export function rules(");
  });
});
