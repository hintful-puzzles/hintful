/** A planning game's params: each side's own range, the most squares, a
 * limit that may be none, a number left out at its default, a size no more
 * than the shorter side, a decimal, a retired letter, a list, and a list of
 * a tiling's tiles. */

import { describe, expect, it } from "vitest";
import { describeParams } from "../game-id/param-label.ts";
import { paramsError } from "../game-id/params.ts";
import { NONE } from "../game-id/settings/number.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { type PositionParams, positionParams } from "./params.ts";

const limit = {
  kind: "number",
  id: "limit",
  letter: "m",
  kw: "limit",
  name: "Limit",
  doc: "The most moves.",
  min: 1,
  default: 40,
  words: "max {n} moves",
  none: { letter: "u", words: "no move limit" },
  brief: true,
} as const;

const play: PositionParams = {
  size: { w: { min: 5, max: 251 }, h: { min: 4 } },
  bounds: { all: { area: { max: 48 }, sum: { min: 10 } }, tiers: [] },
  settings: [limit],
  default: { w: 6, h: 7, settings: { limit: 25 } },
};

const game = positionParams(play);
const refusal = (id: string, full = true) =>
  paramsError(game, game.decodeParams(id), full);

describe("a planning game's size", () => {
  it.each([
    ["4x6u", "Width must be at least 5."],
    ["300x6u", "Width must be at most 251."],
    ["7x3u", "Height must be at least 4."],
    ["9x6u", "Width times height must be at most 48."],
    ["8x6u", null],
    ["5x5u", null],
    ["5x4u", "Width plus height must be at least 10."],
  ])("holds each side to its own range, and both to their bounds: %s", (id, said) => {
    expect(refusal(id)).toBe(said);
    expect(refusal(id, false)).toBe(said);
  });
});

describe("a number left out at its default", () => {
  const { none: _none, words: _words, ...plain } = limit;
  const shuffles = { ...plain, min: 0, default: 0, omitted: true } as const;
  const on = positionParams({
    ...play,
    settings: [shuffles],
    default: { w: 6, h: 7 },
  });

  it("is written in both IDs at any other number, and in neither there", () => {
    for (const [id, written] of [
      ["6x7", "6x7"],
      ["6x7m0", "6x7"],
      ["6x7m12", "6x7m12"],
      ["6x7m1234567", "6x7m1234567"],
    ])
      for (const full of [true, false]) {
        const p = on.decodeParams(id);
        expect(paramsError(on, p, full)).toBeNull();
        expect(on.encodeParams(p, full)).toBe(written);
        expect(on.decodeParams(written)).toEqual(p);
      }
  });
});

describe("a size no more than the shorter side, whose 0 is its default", () => {
  const { none: _none, brief: _brief, ...plain } = limit;
  const block = { ...plain, gives: "size", min: 2, default: 3 } as const;
  const on = positionParams({
    ...play,
    settings: [{ ...block, atMost: "side", zero: "default" }],
    default: { w: 6, h: 7 },
  });

  it("is held to it, whichever side that is", () => {
    for (const id of ["5x8m5", "8x5m5"])
      expect(paramsError(on, on.decodeParams(id), false)).toBeNull();
    for (const id of ["5x8m6", "8x5m6"])
      expect(paramsError(on, on.decodeParams(id), false)).toBe(
        "Limit must be at most the shorter side, 5.",
      );
  });

  it("is read as its default at 0, with no number and where it is absent", () => {
    for (const id of ["6x7m0", "6x7m", "6x7"])
      expect(on.decodeParams(id).sizes).toEqual({ limit: 3 });
  });
});

describe("a decimal", () => {
  const { none: _none, brief: _brief, ...plain } = limit;
  const share = {
    ...plain,
    letter: "b",
    name: "Share",
    min: 0,
    max: 1,
    default: 0,
    words: "{percent}% walls",
    decimal: true,
    omitted: true,
  } as const;
  const on = positionParams({
    ...play,
    settings: [share],
    default: { w: 6, h: 7, settings: { limit: 1 } },
  });

  it.each([
    ["6x7b0.5", 0.5, "6x7b0.5"],
    ["6x7b.25", 0.25, "6x7b0.25"],
    ["6x7b1e-05", 0.00001, "6x7b1e-05"],
    ["6x7b0.33333333", 0.33333333, "6x7b0.333333"],
    ["6x7b0", 0, "6x7"],
    // What an ID leaves out is none, and not the default board's.
    ["6x7", 0, "6x7"],
  ])("is written in a full ID alone, as %%g has it: %s", (id, value, full) => {
    const p = on.decodeParams(id);
    expect(p.settings?.["limit"]).toBe(value);
    expect(on.encodeParams(p, true)).toBe(full);
    expect(on.encodeParams(p, false)).toBe("6x7");
  });

  it("is typed as one, held to its range, and named by its percentage", () => {
    const field = on.paramConfig.find((i) => i.kw === "limit");
    if (field?.type !== "string") throw new Error("no field");
    const p = on.defaultParams();
    expect(on.encodeParams(p, true)).toBe("6x7b1");
    field.set(p, "0.256");
    expect(field.get(p)).toBe("0.256");
    expect(describeParams(on, p)).toBe("6x7, 26% walls");
    expect(describeParams(on, on.decodeParams("6x7"))).toBe("6x7");
    expect(paramsError(on, on.decodeParams("6x7b1.5"), true)).toBe(
      "Share must be at most 1.",
    );
  });
});

describe("a limit that may be none", () => {
  const limitOf = (id: string) => game.decodeParams(id).settings?.["limit"];

  it("is written by its own letter, in a brief ID too", () => {
    for (const id of ["6x7m25", "6x7u", "6x7m40"])
      for (const full of [true, false])
        expect(game.encodeParams(game.decodeParams(id), full)).toBe(id);
    expect(limitOf("6x7u")).toBe(NONE);
  });

  it("is its setting's default where the ID leaves it out, not the board's", () => {
    expect(game.encodeParams(game.defaultParams(), true)).toBe("6x7m25");
    expect(limitOf("6x7")).toBe(40);
  });

  it("is refused below its least, with no most, and never as none", () => {
    expect(refusal("6x7m0")).toBe("Limit must be at least 1.");
    expect(refusal("6x7m0", false)).toBe("Limit must be at least 1.");
    expect(refusal("6x7m1")).toBeNull();
    expect(refusal("6x7m123456789")).toBeNull();
    expect(refusal("6x7u")).toBeNull();
  });

  it("is typed as any negative number, and a blank is refused", () => {
    const item = game.paramConfig.find((i) => i.kw === "limit");
    if (item?.type !== "string") throw new Error("no limit field");
    const typed = (v: string) => {
      const p = game.defaultParams();
      item.set(p, v);
      return p;
    };
    for (const v of ["-1", " -7"]) {
      expect(typed(v).settings).toEqual({ limit: NONE });
      expect(paramsError(game, typed(v), true)).toBeNull();
    }
    expect(item.get(typed("-7"))).toBe("-1");
    expect(paramsError(game, typed(""), true)).toBe("Limit must be at least 1.");
  });

  it("is named by its own words", () => {
    const named = (id: string) => describeParams(game, game.decodeParams(id));
    expect(named("7x6m25")).toBe("7x6, max 25 moves");
    expect(named("6x8u")).toBe("6x8, no move limit");
  });

  it("is written in a full ID alone, and read there as none, where it is not brief", () => {
    const { brief: _brief, ...full } = limit;
    const on = positionParams({ ...play, settings: [full] });
    const p = on.decodeParams("6x7u");
    expect([on.encodeParams(p, true), on.encodeParams(p, false)]).toEqual([
      "6x7u",
      "6x7",
    ]);
    const none = on.decodeParams("6x7m0");
    expect(paramsError(on, none, false)).toBeNull();
    expect(paramsError(on, none, true)).toBe("Limit must be at least 1.");
  });
});

describe("a retired letter", () => {
  const { decodeParams, encodeParams } = positionParams({ ...play, unused: ["r"] });

  it("is read anywhere among the settings, and sets and writes nothing", () => {
    for (const params of ["6x7rm30", "6x7m30r"]) {
      const p = decodeParams(params);
      expect(p.settings?.["limit"]).toBe(30);
      expect(encodeParams(p, true)).toBe("6x7m30");
    }
    expect(() => positionParams(play).decodeParams("6x7r")).toThrow('a "r"');
  });
});

describe("a grid that is the sum of sizes", () => {
  const size = (id: string, letter: string, min: number, max: number, by: number) =>
    ({
      kind: "number",
      gives: "size",
      id,
      letter,
      kw: id,
      name: id,
      doc: id,
      min,
      max,
      default: by,
    }) as const;
  const sums = positionParams({
    size: { sum: { w: ["colors", "spare"], h: ["capacity"] } },
    settings: [
      size("colors", "", 1, 10, 7),
      size("capacity", "h", 1, 9, 4),
      size("spare", "e", 1, 3, 2),
    ],
    default: { w: 0, h: 0 },
  });

  it("is the sizes' sums on the default board and on a read ID", () => {
    expect(sums.defaultParams()).toMatchObject({ w: 9, h: 4 });
    expect(sums.decodeParams("5h6e3")).toMatchObject({ w: 8, h: 6 });
  });

  it("writes the sizes, the first bare, and no width or height", () => {
    expect(sums.encodeParams(sums.decodeParams("5h6e3"), true)).toBe("5h6e3");
    expect(sums.paramConfig.map((i) => i.kw)).toEqual(["colors", "capacity", "spare"]);
  });

  it("follows a Custom field that sets a size", () => {
    const p = sums.defaultParams();
    for (const [kw, v] of [
      ["spare", "3"],
      ["capacity", "5"],
    ]) {
      const field = sums.paramConfig.find((i) => i.kw === kw);
      if (field?.type !== "string") throw new Error(`no field ${kw}`);
      field.set(p, v);
    }
    expect([p.w, p.h]).toEqual([10, 5]);
  });
});

describe("a list of cells", () => {
  const large = {
    kind: "number",
    id: "large",
    letter: "l",
    kw: "large",
    name: "Large",
    doc: "How many are large.",
    min: 0,
    max: 4,
    default: 1,
  } as const;

  it("of a fixed length is a strip of it, the length a size, and writes settings alone", () => {
    const fixed = positionParams({
      size: { list: "places", length: 6 },
      settings: [large],
      default: { w: 6, h: 1 },
    });
    expect(fixed.defaultParams()).toMatchObject({ w: 6, h: 1, sizes: { places: 6 } });
    const p = fixed.decodeParams("l3");
    expect(p).toMatchObject({
      w: 6,
      h: 1,
      sizes: { places: 6 },
      settings: { large: 3 },
    });
    expect(fixed.encodeParams(p, true)).toBe("l3");
    expect(fixed.paramConfig.map((i) => i.kw)).toEqual(["large"]);
  });

  it("of a length a setting gives writes it bare first, and a Custom field sets the strip", () => {
    const given = positionParams({
      size: { list: "n" },
      settings: [
        {
          ...large,
          id: "n",
          gives: "size",
          letter: "",
          kw: "n",
          min: 4,
          max: 20,
          default: 10,
        },
      ],
      default: { w: 10, h: 1 },
    });
    expect(given.decodeParams("15")).toMatchObject({ w: 15, h: 1 });
    expect(given.encodeParams(given.decodeParams("15"), true)).toBe("15");
    const p = given.defaultParams();
    const field = given.paramConfig.find((i) => i.kw === "n");
    if (field?.type !== "string") throw new Error("no field n");
    field.set(p, "7");
    expect([p.w, p.h]).toEqual([7, 1]);
  });
});

describe("a list of a tiling's tiles", () => {
  const solid = {
    kind: "choice",
    id: "solid",
    gives: "size",
    kw: "type-of-solid",
    name: "Type of solid",
    doc: "Which solid.",
    from: 0,
    default: 1,
    choices: [
      { name: "Tetrahedron", code: "t" },
      { name: "Cube", code: "c" },
      { name: "Octahedron", code: "o" },
      { name: "Icosahedron", code: "i" },
    ],
  } as const;
  const board = (s: number, d1: number, d2: number) => ({
    w: 0,
    h: 1,
    sizes: { solid: s, d1, d2 },
  });
  const tiles = {
    by: "solid",
    solids: ["tetrahedron", "cube", "octahedron", "icosahedron"],
    w: "d1",
    h: "d2",
    area: { min: 1, max: 100 },
  };
  const tiled = positionParams({
    size: { list: "tiles", tiles },
    settings: [solid],
    default: board(1, 4, 4),
    boards: [board(1, 4, 4), board(0, 1, 2)],
  });

  it("writes its choice's code first, then its sides, and is a strip of its tiles", () => {
    const p = tiled.decodeParams("t1x2");
    expect(p).toMatchObject({
      w: 13,
      h: 1,
      sizes: { solid: 0, d1: 1, d2: 2, tiles: 13 },
    });
    expect(tiled.encodeParams(p, false)).toBe("t1x2");
    // The default's choice where none is written, a square where one side is.
    expect(tiled.encodeParams(tiled.decodeParams("3"), true)).toBe("c3x3");
    expect(tiled.decodeParams("c3x5")).toMatchObject({
      w: 15,
      sizes: { d1: 3, d2: 5 },
    });
    expect(tiled.defaultParams()).toMatchObject({ w: 16, h: 1, sizes: { tiles: 16 } });
  });

  it("puts its choice's field first, then its sides, and a field settles the strip", () => {
    expect(tiled.paramConfig.map((i) => i.kw)).toEqual([
      "type-of-solid",
      "width-top",
      "height-bottom",
    ]);
    const p = tiled.defaultParams();
    const [kind, top] = tiled.paramConfig;
    if (kind.type !== "choices" || top.type !== "string") throw new Error("fields");
    top.set(p, "2");
    expect([p.w, p.h]).toEqual([8, 1]);
    kind.set(p, 2);
    expect(p.w).toBe(2 * 2 + 4 * 4 + 4 * 2 * 4);
  });

  it("names its choice always, and its sides where they are not its menu board's", () => {
    expect(describeParams(tiled, tiled.decodeParams("c4x4"))).toBe("Cube");
    expect(describeParams(tiled, tiled.decodeParams("t1x2"))).toBe("Tetrahedron");
    expect(describeParams(tiled, tiled.decodeParams("c4x5"))).toBe("4x5 Cube");
    expect(describeParams(tiled, tiled.decodeParams("o1x2"))).toBe("1x2 Octahedron");
  });

  it.each([
    ["c1x5", "Both grid dimensions must be greater than one."],
    ["t0x0", "At least one grid dimension must be greater than zero."],
    ["c10x11", "The grid must hold at most 100 squares."],
    ["c2x2", null],
    ["t1x0", null],
  ])("refuses %s as its tiling does", (text, refusal) => {
    expect(tiled.validateParams(tiled.decodeParams(text), true)).toBe(refusal);
  });

  it("gives its faces their count, the solid's, and refuses a board short of the deal's room", () => {
    const room = {
      refusal: (p: BoardParams) => ((p.sizes?.["tiles"] ?? 0) < 13 ? "the deal" : null),
      doc: "Room for the deal.",
    };
    const faced = positionParams(
      {
        size: {
          list: "tiles",
          tiles: { ...tiles, faces: "nfaces" },
        },
        settings: [solid],
        default: board(1, 4, 4),
      },
      room,
    );
    expect(faced.decodeParams("i1x1").sizes?.["nfaces"]).toBe(20);
    expect(faced.decodeParams("t1x1").sizes?.["nfaces"]).toBe(4);
    expect(faced.validateParams(faced.decodeParams("c3x4"), true)).toBe(
      "The grid is too small to place the deal.",
    );
    expect(faced.validateParams(faced.decodeParams("c1x9"), true)).toBe(
      "Both grid dimensions must be greater than one.",
    );
    expect(faced.validateParams(faced.decodeParams("c4x4"), true)).toBeNull();
    expect(faced.paramConfig.find((i) => i.kw === "height-bottom")?.doc).toContain(
      "is not. Room for the deal. The grid holds",
    );
    expect(tiled.decodeParams("i1x1").sizes).not.toHaveProperty("nfaces");
  });

  it("turns a grid of squares on its side, and never a patch of triangles", () => {
    const turned = tiled.transposeParams?.(tiled.decodeParams("c3x5")) ?? null;
    expect(turned === null ? null : tiled.encodeParams(turned, true)).toBe("c5x3");
    expect(turned?.sizes?.["tiles"]).toBe(15);
    expect(tiled.transposeParams?.(tiled.decodeParams("t1x2"))).toBeNull();
  });
});
