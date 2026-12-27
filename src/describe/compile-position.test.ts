import { describe, expect, it } from "vitest";
import combiningYaml from "../engine/testing/fixtures/combining/combining.description.yaml?raw";
import doublingYaml from "../engine/testing/fixtures/doubling/doubling.description.yaml?raw";
import fallingYaml from "../engine/testing/fixtures/falling/falling.description.yaml?raw";
import glidingYaml from "../engine/testing/fixtures/gliding/gliding.description.yaml?raw";
import hookingYaml from "../engine/testing/fixtures/hooking/hooking.description.yaml?raw";
import pavingYaml from "../engine/testing/fixtures/paving/paving.description.yaml?raw";
import pouringYaml from "../engine/testing/fixtures/pouring/pouring.description.yaml?raw";
import pushingYaml from "../engine/testing/fixtures/pushing/pushing.description.yaml?raw";
import ropingYaml from "../engine/testing/fixtures/roping/roping.description.yaml?raw";
import seatingYaml from "../engine/testing/fixtures/seating/seating.description.yaml?raw";
import stoppingYaml from "../engine/testing/fixtures/stopping/stopping.description.yaml?raw";
import summingYaml from "../engine/testing/fixtures/summing/summing.description.yaml?raw";
import tubingYaml from "../engine/testing/fixtures/tubing/tubing.description.yaml?raw";
import tumblingYaml from "../engine/testing/fixtures/tumbling/tumbling.description.yaml?raw";
import walkingYaml from "../engine/testing/fixtures/walking/walking.description.yaml?raw";
import webbingYaml from "../engine/testing/fixtures/webbing/webbing.description.yaml?raw";
import { compilePlanning } from "./compile-position.ts";
import { markedOn, rollsOf } from "./compile-position-play.ts";
import { CompileError } from "./compile-sorts.ts";
import type { PlanningJson } from "./description.ts";
import { loadDescriptionFile, treesOf, type Written } from "./load.ts";
import {
  CATALOG,
  checkListing,
  compileSource,
  GAME_LOADERS,
  GAMES,
  gameModule,
  indexFiles,
} from "./sources.ts";

/** A planning game as a test writes it, a formula a string or a tree. */
type Planning = Written<PlanningJson>;

type MoveJson = NonNullable<Planning["moves"]>[string];

/** A one-layer game on any grid, its one move `move`. */
const game = (
  move: MoveJson,
  finish = "forall c in cells: value(c) = 0",
): Planning => ({
  game: "toy",
  produces: "test",
  sizes: { w: { min: 2, max: 4 }, h: { min: 2, max: 4 } },
  space: { grid: { w: "w", h: "h" }, units: [] },
  position: { value: { domain: "range(0, 1)" } },
  freedom: { kind: "transition" },
  moves: { flip: move },
  finish: [finish],
});

const compile = (d: Planning): string =>
  compilePlanning(
    treesOf<PlanningJson>(d),
    "toy",
    "./runtime.ts",
    "./solve/position-runtime.ts",
    "./step-voice.ts",
  );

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
    const faced: Planning = {
      ...d,
      sizes: { ...d.sizes, n: { min: 4, max: 4 } },
      space: { ...d.space, faces: "n" },
      position: { ...d.position, paint: { domain: "{0, 1}", over: "faces" } },
    };
    expect(() => compile(faced)).toThrow(/not a face/);
    const fine: Planning = {
      ...faced,
      moves: { flip: { for: "f in faces", set: [{ for: "g = f", paint: "1" }] } },
    };
    expect(() =>
      compile({ ...fine, finish: ["forall c in cells: paint(c) = 0"] }),
    ).toThrow(/expected a face/);
    expect(compile(fine)).toContain("facesOf(cl.n)");
  });

  describe("and, of a game played by blocks,", () => {
    const fits = "b in cells where x(b) <= w - n and y(b) <= h - n";
    const block = { block: "b", side: "n", does: "turn it" };
    const back = { move: "back", does: "turn it back" };
    /** A game whose moves of a block are over `binders`, and `over` those of
     * the one back. */
    const blocks = (
      over: Partial<Planning> = {},
      gesture: object = { ...block, back },
      binders = fits,
      backward = fits,
    ): Planning => {
      const set = [{ for: "c in cells", value: "value(c)" }];
      const d = game({ for: binders, set });
      return {
        ...d,
        sizes: { ...d.sizes, n: { min: 2 } },
        position: { value: { domain: "range(1, w * h)", arranged: "1" } },
        freedom: { kind: "permute" },
        moves: { flip: { for: binders, set }, back: { for: backward, set } },
        finish: ["forall c in cells: value(c) = index(c, cells) + 1"],
        settings: {
          n: {
            kind: "number",
            gives: "size",
            letter: "n",
            kw: "block",
            name: "Block",
            doc: "How wide it is.",
            min: 2,
            default: 2,
          },
        } as Planning["settings"],
        id: [{ list: "value" }],
        play: {
          gestures: { flip: gesture },
          draw: [{ tiles: "value", sort: "tile" }],
          boards: ["3x3n2"],
          noMistakes: "None can be.",
        } as Planning["play"],
        ...over,
      } as Planning;
    };

    it("its gesture has a move for each button, whichever bound is first", () => {
      const turned = "b in cells where y(b) <= h - n and x(b) <= w - n";
      for (const d of [blocks(), blocks({}, undefined, turned)])
        expect(compile(d)).toContain(
          '"gesture":{"move":"flip","block":"b","side":"n","does":"turn it","back":{"move":"back","does":"turn it back"}}',
        );
    });

    const { play } = blocks();
    it.each<[string, Planning, string]>([
      [
        "a move back that is none",
        blocks({}, { ...block, back: { ...back, move: "undo" } }),
        "play gestures flip: back undo, no other move",
      ],
      [
        "a move back that is the move",
        blocks({}, { ...block, back: { ...back, move: "flip" } }),
        "play gestures flip: back flip, no other move",
      ],
      [
        "a side that is the board's",
        blocks({}, { ...block, side: "w", back }),
        "play gestures flip: the block's side is w, no size of its own",
      ],
      [
        "a side that is no size",
        blocks({}, { ...block, side: "k", back }),
        "play gestures flip: the block's side is k, no size of its own",
      ],
      [
        "another binder",
        blocks({}, { ...block, block: "c", back }),
        "play gestures flip: its one binder is not c in cells",
      ],
      [
        "a second binder",
        blocks({}, undefined, `${fits}, c in cells`),
        "play gestures flip: its one binder is not b in cells",
      ],
      [
        "a block wherever its first cell is",
        blocks({}, undefined, "b in cells"),
        "play gestures flip: its one binder is not b in cells",
      ],
      [
        "fewer blocks than fit",
        blocks({}, undefined, `${fits} and x(b) > 0`),
        "play gestures flip: its one binder is not b in cells",
      ],
      [
        "other blocks for the move back",
        blocks({}, undefined, fits, "b in cells where x(b) <= w - n"),
        "play gestures back: its one binder is not b in cells",
      ],
      [
        "a move that may do more than permute",
        blocks({ freedom: { kind: "transition" } } as Partial<Planning>),
        "play gestures flip: a block moves, and freedom is not permute",
      ],
      [
        "no tiles to show it",
        blocks({
          position: { value: { domain: "{0, 1}" } },
          finish: ["forall c in cells: value(c) = 0"],
          id: [{ bits: "value" }],
          play: {
            ...play,
            draw: [{ pair: "value", first: 1, glyphs: { 0: ".", 1: "#" } }],
          } as Planning["play"],
        }),
        "play draw: a block moves, and only tiles show it",
      ],
    ])("refuses %s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });
  });

  describe("and, of a game the engine plays,", () => {
    /** A game whose move takes the piece at `a` to `b`, by `gestures`. */
    const played = (
      layer: Partial<Planning["position"][string]>,
      gestures: Record<string, { tap: string; does: string }>,
      where = "value(a) = 1",
    ): Planning => ({
      ...game({
        for: `a in cells where ${where}, b in adj4(a)`,
        set: [{ for: "c = b", value: "1" }],
      }),
      position: { value: { domain: "range(0, 1)", ...layer } },
      id: [{ bits: "value" }],
      play: { gestures, draw: [pair], boards: ["3x3"], noMistakes: "None can be." },
    });
    const pair = { pair: "value", first: 1, glyphs: { 0: ".", 1: "#" } } as const;
    /** A well-formed game that draws `draw`. */
    const drawing = (
      ...draw: NonNullable<NonNullable<Planning["play"]>["draw"]>
    ): Planning => {
      const d = played({ once: "1" }, tap("b"));
      return {
        ...d,
        play: { gestures: tap("b"), ...d.play, draw },
      };
    };
    const tap = (b: string) => ({ flip: { tap: b, does: "move there" } });

    it("a board of discs whose hole is its off value", () => {
      expect(() =>
        compile({
          ...drawing({ discs: "value", sort: "peg", hole: 1, off: 1 }),
          id: [{ values: "value" }],
        }),
      ).toThrow("play draw: discs have a hole that is also off the board");
    });

    it("a gesture that leaves a binder unbound, naming the move and it", () => {
      expect(() => compile(played({}, tap("b")))).toThrow(
        "play gestures flip: neither the gesture nor the position gives a",
      );
    });

    it.each<[string, Planning]>([
      ["a token", played({ once: "1" }, tap("b"))],
      [
        "a token beside another condition",
        played({ once: "1" }, tap("b"), "value(a) = 1 and |adj4(a)| > 2"),
      ],
      ["an arrangement's value", played({ arranged: "1" }, tap("b"))],
    ])("not a binder the position gives: %s", (_, d) => {
      expect(compile(d)).toContain("export const play = ");
    });

    it.each<[string, Planning, string]>([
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
      [
        "a bitmap of nothing it has",
        {
          ...played({ once: "1" }, tap("b")),
          id: [{ bits: "value" }, { bits: "shade" }],
        },
        "id: no layer or relation shade",
      ],
      [
        "a second move one tap makes",
        {
          ...played({ once: "1" }, { ...tap("b"), jump: { tap: "c", does: "jump" } }),
          moves: {
            ...played({ once: "1" }, tap("b")).moves,
            jump: { for: "c in cells", set: [{ for: "d = c", value: "1" }] },
          },
        },
        "a press makes both flip and jump",
      ],
      ["two pairs", drawing(pair, pair), "one pair, and at most one diagram"],
      ["no pair", drawing({ diagram: "near" }), "one pair, and at most one diagram"],
      [
        "a pair of a layer it lacks",
        drawing({ ...pair, pair: "shade" }),
        "shade is no layer of 0 or 1 a cell",
      ],
      [
        "a diagram of no relation",
        drawing(pair, { diagram: "near" }),
        "play draw: no relation near",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    /** A game of paths whose press makes `go`, or else `stop`, with `over` in
     * place of its own. */
    const onPaths = (over: Partial<Planning> = {}): Planning => ({
      ...played({}, {}),
      position: {
        value: { domain: "range(0, w * h)" },
        way: { domain: "{0, 1, 2, 3, 4}" },
        head: { domain: "{0, 1}" },
      },
      moves: {
        go: {
          for: "a in cells where head(a) = 1",
          set: [{ for: "c = a", value: "0" }],
        },
        stop: {
          for: "a in cells where head(a) = 1",
          set: [{ for: "c = a", value: "1" }],
        },
      },
      id: [{ paths: "value", way: "way", head: "head" }],
      play: {
        gestures: { go: { tap: "a", does: "send it", otherwise: "stop" } },
        draw: [{ ...pair, pair: "head" }],
        boards: ["3x3"],
        noMistakes: "None can be.",
      },
      ...over,
    });
    const goes = onPaths().moves;

    it("not a press on a path, which gives its head to either move", () => {
      expect(compile(onPaths())).toContain(
        '"gesture":{"move":"go","tap":"a","does":"send it","otherwise":"stop","along":"value"}',
      );
    });

    it("nor one that gives the pressed cell, where a move's is no head", () => {
      const stop = { ...goes["stop"], for: "a in cells where way(a) = 1" };
      expect(compile(onPaths({ moves: { ...goes, stop } }))).toContain(
        '"otherwise":"stop"},',
      );
    });

    /** The game of paths, drawing `draw`. */
    const pathsDrawn = (
      draw: NonNullable<Planning["play"]>["draw"],
    ): Partial<Planning> => {
      const { play } = onPaths();
      if (play === undefined || draw === undefined) throw new Error("no play");
      return { play: { ...play, draw } };
    };

    it("nor drawn paths, whose way and head are the ID's", () => {
      expect(compile(onPaths(pathsDrawn([{ paths: "value" }])))).toContain(
        '"draw":{"paths":{"paths":"value","way":"way","head":"head"}}',
      );
    });

    it("nor how drawn paths look, and the layer of the one that lost", () => {
      const drawn = pathsDrawn([{ paths: "value", stitched: true, lost: "head" }]);
      expect(compile(onPaths(drawn))).toContain('"stitched":true,"lost":"head"}');
    });

    it("nor the paths left, counted where the ID writes them", () => {
      const { play } = onPaths();
      const { play: none } = played({ once: "1" }, tap("b"));
      if (play === undefined || none === undefined) throw new Error("no play");
      expect(compile(onPaths({ play: { ...play, left: "Trains" } }))).toContain(
        '"left":"Trains"',
      );
      expect(() =>
        compile({
          ...played({ once: "1" }, tap("b")),
          play: { ...none, left: "Trains" },
        }),
      ).toThrow(
        "play left: a count of paths, of gems or of places marked as waiting, and the id writes no paths, the board draws no cells and marks no places",
      );
    });

    it("nor a lost position, with what its losses are called", () => {
      const { play } = onPaths();
      const lose = ["exists c in cells: value(c) = 2"];
      if (play === undefined) throw new Error("no play");
      expect(compile(onPaths({ lose, play: { ...play, losses: "Falls" } }))).toContain(
        '"losses":"Falls"',
      );
      for (const d of [
        onPaths({ lose }),
        onPaths({ play: { ...play, losses: "Falls" } }),
      ])
        expect(() => compile(d)).toThrow("play losses: ");
    });

    it.each<[string, Partial<Planning>, string]>([
      [
        "a move made otherwise that binds another cell",
        {
          moves: {
            ...goes,
            stop: { for: "b in cells", set: [{ for: "c = b", value: "1" }] },
          },
        },
        "stop: the tap gives a, no free binder of it",
      ],
      [
        "a move made otherwise that is none",
        { moves: { go: goes["go"] } },
        "go: otherwise stop, no other move",
      ],
      [
        "paths whose ways are not 0 to 4",
        {
          position: { ...onPaths().position, way: { domain: "{0, 1}" } },
        },
        "id: the paths' way way, no layer of 0 to 4",
      ],
      [
        "paths not numbered up to a number a cell",
        {
          position: { ...onPaths().position, value: { domain: "{0, 1}" } },
        },
        "id: paths of value, no layer of range(0, W * H), W and H the grid's sides",
      ],
      [
        "paths whose heads are not a bit",
        {
          position: { ...onPaths().position, head: { domain: "range(0, 2)" } },
        },
        "id: the paths' head head, not a 0 or 1 a cell",
      ],
      [
        "two segments of paths",
        {
          position: {
            ...onPaths().position,
            other: { domain: "range(0, w * h)" },
            turn: { domain: "range(0, 4)" },
            last: { domain: "{0, 1}" },
          },
          id: [
            { paths: "value", way: "way", head: "head" },
            { paths: "other", way: "turn", head: "last", before: "," },
          ],
        },
        "id: a board has one segment of paths",
      ],
      [
        "drawn paths the ID does not write",
        pathsDrawn([{ paths: "way" }]),
        "play draw: way, no paths the id writes",
      ],
      [
        "a lost path marked by a layer that is not a bit",
        pathsDrawn([{ paths: "value", lost: "way" }]),
        "play draw: way is no layer of 0 or 1 a cell",
      ],
      [
        "paths beside a pair",
        pathsDrawn([{ paths: "value" }, { ...pair, pair: "head" }]),
        "play draw: paths are drawn alone",
      ],
      [
        "a blank layer that is 1 once",
        {
          position: { ...onPaths().position, mark: { domain: "{0, 1}", once: "1" } },
          id: [...(onPaths().id ?? []), { blank: "mark" }],
        },
        "id: blank mark, no layer that can be all 0",
      ],
      [
        "a layer both blank and written",
        { id: [...(onPaths().id ?? []), { blank: "head" }] },
        "id: head is written twice",
      ],
    ])("%s", (_, over, message) => {
      expect(() => compile(onPaths(over))).toThrow(message);
    });

    /** The game of paths, which its deal lays, whose player marks what blocks
     * each, with `over` in place of its own. */
    const laid = (over: Partial<Planning> = {}): Planning => {
      const { noMistakes: _, ...play } = onPaths().play ?? { gestures: {} };
      return onPaths({
        define: { "out(a, c)": "way(a) = 1 and y(c) < y(a)" },
        deal: { lay: { longest: 4 } },
        play: { ...play, waits: { noun: "thread", blocks: "out" } },
        ...over,
      });
    };

    it("nor paths laid, with what blocks them compiled and the rest blank", () => {
      const text = compile(
        laid({
          position: { ...onPaths().position, mark: { domain: "{0, 1}" } },
          id: [...(onPaths().id ?? []), { blank: "mark" }],
        }),
      );
      expect(text).toContain('"longest":4,"leaves":"go","blank":["mark"]');
      expect(text).toContain("out: blockers };");
      expect(text).toContain("views(sp, cl, []).out(p, key)");
      expect(text).toContain("readonly out: (p: Position, a0: number) => number[];");
    });

    it("nor the player's marks between paths, in place of noMistakes", () => {
      const { play: marked } = laid();
      if (marked === undefined) throw new Error("no play");
      const { noMistakes } = onPaths().play ?? {};
      const { waits: _, ...rest } = marked;
      const unlaid = { ...laid(), deal: undefined };
      expect(compile(laid())).toContain('"waits":{"noun":"thread"}');
      expect(compile(unlaid)).toContain("export function blockers(");
      const refused: [Planning, string][] = [
        [laid({ play: { ...marked, noMistakes } }), "and not both"],
        [{ ...unlaid, play: rest }, "and not both"],
        [laid({ play: { ...rest, noMistakes } }), "the player marks no paths"],
        [
          laid({
            play: { ...marked, waits: { noun: "thread", blocks: "far" } },
            define: { "far(c)": "x(c) = 0" },
          }),
          "blocks far, no definition of a piece's cell and a cell",
        ],
        [
          laid({
            play: {
              ...marked,
              waits: { noun: "thread", blocks: "out", present: "head" },
            },
          }),
          "present head, and paths",
        ],
        [
          laid({
            moves: { go: goes["go"] },
            play: { ...marked, gestures: { go: { tap: "a", does: "send it" } } },
          }),
          "a press with no move otherwise",
        ],
        [
          laid({
            play: marked,
            deadEnds: { stuck: "forall c in cells: value(c) = 0" },
          }),
          "and a dead-end claim",
        ],
      ];
      for (const [d, message] of refused) expect(() => compile(d)).toThrow(message);
    });

    it("nor follows, with the press's binder, and a step's mark between paths", () => {
      const following = (over: Partial<Planning> = {}, role = "outline") => {
        const { play: rest } = laid();
        if (rest === undefined) throw new Error("no play");
        return laid({
          steps: {
            go: {
              ring: "value",
              marks: { [role]: ["wait"] },
              move: `mark that {ring: this path} {${role} wait: waits}`,
            },
          },
          hint: {
            planner: { follows: "go" },
            say: [{ step: "go", ring: "{head}", marks: { [role]: { wait: "{on}" } } }],
          },
          play: { ...rest, draw: [{ paths: "value" }] },
          ...over,
        });
      };
      const code = compile(following());
      expect(code).toContain('export const planner = {"follows":"go","head":"a"}');
      expect(code).toContain("{ outline: { wait: ");
      // Nothing reads the finished board off such a game's finish.
      expect(code).not.toContain("finishedLayers");

      const { play } = following();
      if (play === undefined) throw new Error("no play");
      const { waits: _, ...unmarked } = play;
      const { say } = following().hint ?? { say: [] };
      const refused: [Planning, string][] = [
        [
          following({
            play: { ...unmarked, noMistakes: "None can be." },
            deal: undefined,
          }),
          "the player marks no pieces",
        ],
        [
          following({ hint: { planner: { follows: "stop" }, say } }),
          "no press makes stop",
        ],
        [following({}, "stripes"), "the board marks values, and no wait"],
      ];
      for (const [d, message] of refused) expect(() => compile(d)).toThrow(message);
    });

    it.each<[string, Partial<Planning>, string]>([
      [
        "paths laid that the ID does not write",
        {
          id: [{ bits: "head" }],
          position: { head: { domain: "{0, 1}" } },
          moves: {
            go: {
              for: "a in cells where head(a) = 1",
              set: [{ for: "c = a", head: "0" }],
            },
            stop: {
              for: "a in cells where head(a) = 1",
              set: [{ for: "c = a", head: "1" }],
            },
          },
          define: { "out(a, c)": "y(c) < y(a)" },
          finish: ["forall c in cells: head(c) = 0"],
        },
        "deal lay: the id has no paths",
      ],
      [
        "paths laid that no press takes off by their heads",
        {
          moves: {
            ...goes,
            go: { for: "a in cells", set: [{ for: "c = a", value: "0" }] },
          },
        },
        "deal lay: no press gives a move its path's head",
      ],
      [
        "a layer beside the paths laid that is not blank",
        {
          position: { ...onPaths().position, mark: { domain: "{0, 1}" } },
          id: [...(onPaths().id ?? []), { bits: "mark", before: "," }],
        },
        "deal lay: mark, which nothing makes",
      ],
    ])("%s", (_, over, message) => {
      expect(() => compile(laid(over))).toThrow(message);
    });

    const slide = {
      flip: { line: "L", to: "t", by: "k", squares: true as const },
    };
    /** A game whose lines slide, its move bound by `binders`. */
    const slid = (
      binders = "L in lines, t in cells(L), k = index(t, cells(L))",
      over: Partial<Planning> = {},
    ): Planning => ({
      ...played({ arranged: "1", domain: "range(0, w * h - 1)" }, {}),
      freedom: { kind: "permute" },
      id: [{ list: "value" }],
      moves: {
        flip: { for: binders, set: [{ for: "c in cells", value: "value(c)" }] },
      },
      play: {
        gestures: slide,
        draw: [{ tiles: "value", sort: "tile" }],
        boards: ["3x3"],
        noMistakes: "None can be.",
      },
      ...over,
    });

    it("not a line's slide, whose binders are the whole move", () => {
      expect(compile(slid())).toContain(
        '"gesture":{"slides":"flip","line":"L","to":"t","by":"k","squares":true}',
      );
    });

    it.each<[string, Planning, string]>([
      [
        "a slide of a move that is not always legal",
        slid(undefined, { freedom: { kind: "transition" } }),
        "flip: a line slides, and freedom is not permute",
      ],
      [
        "a slide of no line of the grid",
        slid("L in rows, t in cells(L), k = index(t, cells(L))"),
        "flip: the slide's line is L, not in lines",
      ],
      [
        "a slide to a cell off its line",
        slid("L in lines, t in cells, k = index(t, cells(L))"),
        "flip: the slide goes to t, not in cells(L)",
      ],
      [
        "a slide by another distance",
        slid("L in lines, t in cells(L), k = index(t, cells)"),
        "flip: the slide goes by k, not index(t, cells(L))",
      ],
      [
        "a slide of a move with a fourth binder",
        slid("L in lines, t in cells(L), k = index(t, cells(L)), d in cells"),
        "flip: the slide does not give d",
      ],
      [
        "a slide of what is no board of tiles",
        slid(undefined, {
          ...played({}, {}),
          freedom: { kind: "permute" },
          moves: slid().moves,
          play: {
            gestures: slide,
            draw: [pair],
            boards: ["3x3"],
            noMistakes: "None can be.",
          },
        }),
        "play draw: a line slides, and only tiles and a network show it",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    /** A game whose pieces are held, with `over` in place of its own. */
    const held = (
      over: Partial<Planning> = {},
      hold = { hold: "a", toward: "b" },
    ): Planning => ({
      ...played({}, {}),
      position: {
        value: { domain: "range(0, w * h)" },
        shade: { domain: "{0, 1}" },
      },
      moves: {
        flip: { for: "a in cells, b in adj4(a)", set: [{ for: "c = b", value: "1" }] },
      },
      id: [{ pieces: "value", main: 1, wall: "shade" }],
      play: {
        gestures: { flip: hold },
        draw: [{ ...pair, pair: "shade" }],
        boards: ["3x3"],
        noMistakes: "None can be.",
      },
      ...over,
    });
    const flips = (binders: string, ...set: Planning["moves"][string]["set"]) => ({
      moves: {
        flip: { for: binders, set: [{ for: "c = b", value: "1" }, ...set] },
      },
    });

    /** A game whose token is aimed, its move `go` bound by `binders`. */
    const aimed = (
      binders = "a in cells where ball(a) = 1, b in adj8(a)",
      aim = { aim: "a", toward: "b" },
    ): Planning => ({
      ...played({}, {}),
      position: {
        value: { domain: "range(0, 1)" },
        ball: { domain: "range(0, 1)", once: "1" },
      },
      moves: {
        go: {
          for: binders,
          set: [
            { for: "c = a", ball: "0" },
            { for: "c = b", ball: "1" },
          ],
        },
      },
      id: [{ bits: "value" }, { bits: "ball", before: "," }],
      play: {
        gestures: { go: aim },
        draw: [pair],
        boards: ["3x3"],
        noMistakes: "None can be.",
      },
    });

    it("an aim, whose token the position gives and whose neighbor is of eight", () => {
      expect(compile(aimed())).toContain(
        '"gesture":{"aims":"go","aim":"a","toward":"b"}',
      );
    });

    describe("cells drawn in layers", () => {
      const walking = loadDescriptionFile(
        walkingYaml,
        "walking.description.yaml",
      ) as Planning;
      type Draw = NonNullable<Planning["play"]>["draw"];
      const drawing = (draw: Draw): Planning =>
        ({ ...walking, play: { ...walking.play, draw } }) as Planning;
      const [kind, goal, crate, mover] = walking.play?.draw ?? [];

      it("are told each layer bottom first, its painters and its letters", () => {
        expect(compile(walking)).toContain(
          '"cells":{"layers":[{"layer":"kind","painters":["floor","wall","pit"],"letters":null},{"layer":"goal","painters":["floor","target"],"letters":null},{"layer":"crate","painters":["floor","barrel"],"letters":"tag"}],"mover":"man","travel":"step"}',
        );
      });

      it.each<[string, Draw, string]>([
        ["a layer drawn twice", [kind, goal, goal, mover], "goal is drawn twice"],
        [
          "letters on a layer that paints no barrel",
          [
            kind,
            { cells: "goal", painters: ["floor", "target"], letters: "tag" },
            mover,
          ],
          "it paints no barrel to write them on",
        ],
        [
          "letters of no layer",
          [
            kind,
            goal,
            { cells: "crate", painters: ["floor", "barrel"], letters: "nothing" },
          ],
          "no layer of a value a cell",
        ],
        [
          "something beside cells and their mover",
          [kind, crate, { pair: "goal", first: 0, glyphs: ".+" }] as Draw,
          "cells are drawn alone",
        ],
      ])("refuse %s", (_, draw, message) => {
        expect(() => compile(drawing(draw))).toThrow(message);
      });
    });

    describe("the keys and a drag beside a tap", () => {
      const walking = loadDescriptionFile(
        walkingYaml,
        "walking.description.yaml",
      ) as Planning;
      type Gestures = NonNullable<Planning["play"]>["gestures"];
      const gesturing = (gestures: Gestures): Planning =>
        ({ ...walking, play: { ...walking.play, gestures } }) as Planning;
      const walk = { tap: "t", does: "walk there" };
      const step = {
        keys: "b",
        toward: "t",
        otherwise: { move: "push", keys: "s", toward: "o" },
      };
      const push = { drag: "o", behind: "s" };

      it("are the tap's, each with its move", () => {
        expect(compile(walking)).toContain(
          '"gesture":{"move":"walk","tap":"t","does":"walk there","keys":{"aims":"step","aim":"b","toward":"t","otherwise":{"aims":"push","aim":"s","toward":"o"}},"run":{"runs":"push","drag":"o","behind":"s"}}',
        );
      });

      it("let the keys alone make the move they make otherwise", () => {
        expect(compile(gesturing({ walk, step }))).toContain(
          '"keys":{"aims":"step","aim":"b","toward":"t","otherwise":{"aims":"push","aim":"s","toward":"o"}}}',
        );
      });

      // With no walk, so that the gestures' only fault is the one named.
      const { walk: _, ...walkless } = walking.moves;
      it.each<[string, Gestures, string]>([
        ["the keys and a drag with no tap", { step, push }, "beside no tap"],
        [
          "a drag beside a tap that has arrows",
          {
            step: { tap: "t", arrows: { beside: "b", does: "step" }, does: "step" },
            push,
          },
          "beside a tap with no arrows and no selection",
        ],
      ])("refuse %s", (_, gestures, message) => {
        expect(() => compile({ ...gesturing(gestures), moves: walkless })).toThrow(
          message,
        );
      });

      it.each<[string, Gestures, string]>([
        [
          "an otherwise of a binder the other move lacks",
          {
            walk,
            step: { ...step, otherwise: { ...step.otherwise, toward: "z" } },
            push,
          },
          "step otherwise: the keys give z, no cell of its move",
        ],
        [
          "a drag along two cells not side by side",
          { walk, step, push: { drag: "t", behind: "s" } },
          "push: the drag goes along s and t, not one in adj4 of the other",
        ],
        [
          "a drag of no cell of its move",
          { walk, step, push: { drag: "z", behind: "s" } },
          "push: the drag gives z, no cell of its move",
        ],
        [
          "a move no gesture makes",
          { walk, step: { keys: "b", toward: "t" } },
          "push: the move has no gesture",
        ],
      ])("refuse %s", (_, gestures, message) => {
        expect(() => compile(gesturing(gestures))).toThrow(message);
      });
    });

    describe("the planner that tours a token", () => {
      const gliding = loadDescriptionFile(
        glidingYaml,
        "gliding.description.yaml",
      ) as Planning;
      const touring = (over: Record<string, unknown>): Planning =>
        ({
          ...gliding,
          ...over,
          hint: {
            ...gliding.hint,
            planner: {
              ...(gliding.hint?.planner as object),
              ...(over["planner"] as object),
            },
          },
        }) as Planning;

      it("is told the aim's binders and the layers of the token and the cells", () => {
        const code = compile(gliding);
        expect(code).toContain(
          '"tours":"slide","collects":1,"strands":"stranded","budget":200000,"from":"b","to":"n","token":"ball","layer":"kind"',
        );
      });

      it.each<[string, Record<string, unknown>, string]>([
        [
          "a claim that is not one of the game's",
          { planner: { strands: "nothing" } },
          "nothing is no dead-end claim",
        ],
        ["a move no aim makes", { planner: { tours: "other" } }, "other"],
        [
          "a board that draws no token",
          {
            play: {
              ...gliding.play,
              draw: (gliding.play?.draw ?? []).filter((d) => !("mover" in d)),
            },
          },
          "the board draws no token over cells",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(touring(over))).toThrow(message);
      });
    });

    describe("movers, picked and brought to a goal", () => {
      const stopping = loadDescriptionFile(
        stoppingYaml,
        "stopping.description.yaml",
      ) as Planning;
      const { play, position, id = [] } = stopping;
      const moved = (over: object): Planning => ({ ...stopping, ...over }) as Planning;
      const played = (over: object): Planning => moved({ play: { ...play, ...over } });
      const aim = (over: object): Planning =>
        played({ gestures: { slide: { ...play?.gestures["slide"], ...over } } });

      it("are told to the engine by the layers the board draws", () => {
        const code = compile(stopping);
        expect(code).toContain(
          '"brings":"slide","budget":400000,"from":"b","to":"n","movers":"puck","walls":"wall","goal":"goal"',
        );
        expect(code).toContain('"among":"puck","four":true');
        expect(code).toContain("puck: [0, cl.pucks]");
      });

      it.each<[string, Planning, string]>([
        [
          "an aim that picks by no layer of the movers",
          aim({ among: "goal" }),
          "the aim picks b, not one of the cells where goal is not 0",
        ],
        [
          "an aim that picks none, though the movers are several",
          aim({ among: undefined }),
          "the aim gives b, no cell the position gives",
        ],
        [
          "movers the id does not write as spots",
          moved({ id: [{ values: "puck", before: "" }, ...id.slice(1)] }),
          "movers puck, no layer the id writes one of each value of",
        ],
        [
          "walls of other than four values",
          moved({
            position: { ...position, wall: { domain: "range(0, 4)" } },
          }),
          "wall is no layer of walls, 0 to 3 a cell",
        ],
        [
          "a goal that is not one cell",
          moved({ position: { ...position, goal: { domain: "range(0, 1)" } } }),
          "goal",
        ],
        [
          "spots of a layer whose domain is not from 0",
          moved({
            position: { ...position, puck: { domain: "range(1, pucks)" } },
          }),
          "spots of puck, no layer of range(0, n) a cell",
        ],
        [
          "a deal by a number that is a size",
          moved({
            deal: { movers: { slides: "pucks", corner: 14, walk: 3 } },
            settings: { pucks: stopping.settings?.["pucks"] },
            play: { ...play, boards: ["6x6p2"] },
          }),
          "pucks is no number only the deal reads",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("the words of a dead end", () => {
      const gliding = loadDescriptionFile(
        glidingYaml,
        "gliding.description.yaml",
      ) as Planning;
      const undoing = (
        undo: Record<string, string>,
        deadEnds: Record<string, string> = {},
      ): Planning =>
        ({
          ...gliding,
          deadEnds: { ...gliding.deadEnds, ...deadEnds },
          hint: { ...gliding.hint, undo },
        }) as Planning;
      const gem =
        "the ball can no longer reach {outline gem: the outlined gem | the outlined gems}";

      it("are written by the claim's id", () => {
        expect(compile(undoing({ stranded: gem }))).toContain(
          `export const undo: Readonly<Partial<Record<DeadEndId, string>>> = ${JSON.stringify({ stranded: gem })};`,
        );
      });

      it.each<[string, Record<string, string>, Record<string, string>, string]>([
        ["a claim the game has not", { nothing: gem }, {}, "no dead-end claim nothing"],
        [
          "a mark in another role",
          { stranded: "{stripes gem: the striped gem} is lost" },
          {},
          "a dead end outlines, and says {stripes}",
        ],
        [
          "two marks",
          {
            stranded:
              "{outline gem: the outlined gem} and {outline ball: the outlined ball}",
          },
          {},
          "names gem and ball, not one mark",
        ],
        [
          "a mark on a claim that names no cell",
          { bare: gem },
          { bare: "forall c in cells: kind(c) != 1" },
          "it names no cell",
        ],
        [
          "three forms",
          { stranded: "{outline gem: one | two | three}" },
          {},
          "more than two forms",
        ],
      ])("refuse %s", (_, undo, deadEnds, message) => {
        expect(() => compile(undoing(undo, deadEnds))).toThrow(message);
      });
    });

    describe("the planner of pushes", () => {
      const pushing = loadDescriptionFile(
        pushingYaml,
        "pushing.description.yaml",
      ) as Planning;
      const planner = pushing.hint?.planner as object;
      const pushed = (over: Record<string, unknown>, play = pushing.play): Planning =>
        ({
          ...pushing,
          play,
          hint: { ...pushing.hint, planner: { ...planner, ...over } },
        }) as Planning;

      it("is told the drag's binders, the square beyond and the token", () => {
        expect(compile(pushing)).toContain(
          '"budget":20000,"rivals":{"allowance":40000,"proof":4000},"from":"s","piece":"o","to":"t","token":"man"',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a layer the position has not",
          pushed({ goals: "goalz" }),
          "goalz is no layer",
        ],
        ["a move no drag makes", pushed({ pushes: "walk" }), "no drag makes walk"],
        [
          "a board that draws no token",
          pushed({}, {
            ...pushing.play,
            draw: (pushing.play?.draw ?? []).filter((d) => !("mover" in d)),
          } as Planning["play"]),
          "the board draws no token",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });

      it("deals by unplaying its pushes, the layers it reads made", () => {
        expect(compile(pushing)).toContain(
          'export const start = {"unplay":"push","budget":20000,"zero":[]} as const;',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a move the planner does not push by",
          {
            ...pushing,
            deal: { unplay: { move: "walk", budget: 10 } },
          } as Planning,
          "walk, which the hint's planner pushes by none",
        ],
        [
          "a ground whose 0 is a wall",
          pushed({ ground: { layer: "kind", walls: [0], fills: [2], sinks: [3] } }),
          "kind 0 is no floor",
        ],
        [
          "a layer it does not read that a rule does",
          {
            ...pushing,
            position: { ...pushing.position, glow: { domain: "{0, 1}" } },
          } as Planning,
          "glow, which nothing makes",
        ],
      ])("refuses to unplay %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a start sprinkled", () => {
      const gliding = loadDescriptionFile(
        glidingYaml,
        "gliding.description.yaml",
      ) as Planning;
      const sprinkle = gliding.deal?.sprinkle as NonNullable<
        NonNullable<Planning["deal"]>["sprinkle"]
      >;
      const sprinkling = (over: object): Planning => ({
        ...gliding,
        deal: { sprinkle: { ...sprinkle, ...over } },
      });

      it("is told the layers, the views and how far a board may be spread", () => {
        const code = compile(gliding);
        expect(code).toContain('sprinkle: "kind"');
        expect(code).toContain("views(sp, cl, []).round(p)");
        expect(code).toContain("near: 2,");
      });

      it.each<[string, object, string]>([
        ["a layer that is none", { layer: "nothing" }, "no layer nothing"],
        [
          "a token on the layer it counts",
          { once: { layer: "kind", on: "stopSquare" } },
          "one layer twice",
        ],
        [
          "a token that is not held once",
          { layer: "ball", once: { layer: "kind", on: "stopSquare" } },
          "kind is not 1 once",
        ],
        [
          "a fill by a definition that is no view",
          { fill: { ...sprinkle.fill, where: "halts" } },
          "halts is no view",
        ],
        [
          "a count that is no number",
          { counts: { 4: "cells" } },
          "deal sprinkle counts 4",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(sprinkling(over))).toThrow(message);
      });
    });

    describe("a layer held once, marked in a stream of letters", () => {
      const marked = (mark: object, letters = "ab"): Planning => ({
        ...aimed(),
        id: [{ values: "value", letters, mark } as never],
      });
      const mark = { layer: "ball", letter: "B", of: 1 };

      it("gives the reader the value the layer's 1 is held by", () => {
        expect(compile(marked(mark))).toContain(
          '"mark":{"layer":"ball","letter":"B","of":1,"once":1}',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a layer that is no bit held once",
          {
            ...marked({ ...mark, layer: "loose" }),
            position: { ...aimed().position, loose: { domain: "range(0, 1)" } },
          },
          "id: values of value, marked by loose, no layer of 0 and 1 that is 1 once",
        ],
        [
          "a place the letters lack",
          marked({ ...mark, of: 2 }),
          "id: values of value, marked by ball, which has no letter at place 2",
        ],
        [
          "a letter that is not the other case of the place's",
          marked({ ...mark, letter: "C" }),
          "id: values of value, marked by ball, whose letter is not the other case of b",
        ],
        [
          "the place's own letter",
          marked({ ...mark, letter: "b" }),
          "id: values of value, marked by ball, whose letter is not the other case of b",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });

      it("refuses a layer another segment writes too", () => {
        expect(() =>
          compile({
            ...marked(mark),
            id: [...(marked(mark).id ?? []), { bits: "ball" }],
          }),
        ).toThrow("id: ball is written twice");
      });
    });

    describe("layers written together as a letter a cell", () => {
      const tabled = (table: object): Planning => ({
        ...aimed(),
        position: {
          value: { domain: "range(0, 1)" },
          ball: { domain: "range(0, 1)", once: "1" },
        },
        id: [{ table: ["value", "ball"], ...table } as never],
      });
      const rows = { s: [0, 0], w: [1, 0], u: [0, 1] };

      it("gives the reader the value each layer held once holds", () => {
        const text = compile(tabled({ rows }));
        expect(text).toContain('"table":["value","ball"]');
        expect(text).toContain('"once":{"ball":1}');
      });

      it.each<[string, Planning, string]>([
        [
          "a letter whose tuple lacks a layer",
          tabled({ rows: { ...rows, x: [0] } }),
          "whose x is not a value for each layer",
        ],
        [
          "a value outside a layer's domain",
          tabled({ rows: { ...rows, x: [2, 0] } }),
          "whose x is a value outside a domain",
        ],
        [
          "two letters for one tuple",
          tabled({ rows: { ...rows, x: [1, 0] } }),
          "whose x stands for a tuple another does",
        ],
        [
          "a series' letter a row has",
          tabled({ rows, series: { letters: "sw", layer: "value", row: [1, 0] } }),
          "whose letter s is twice",
        ],
        [
          "a series of a layer the table lacks",
          tabled({ rows, series: { letters: "ab", layer: "other", row: [1, 0] } }),
          "whose series is of other",
        ],
        [
          "a layer that is no value a cell",
          {
            ...tabled({ rows }),
            id: [{ table: ["value", "nothing"], rows } as never],
          },
          "nothing no layer of a value a cell",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });

      it("refuses a layer another segment writes too", () => {
        expect(() =>
          compile({
            ...tabled({ rows }),
            id: [...(tabled({ rows }).id ?? []), { bits: "ball" }],
          }),
        ).toThrow("id: ball is written twice");
      });
    });

    it.each<[string, Planning, string]>([
      [
        "an aim of a binder the move lacks",
        aimed(undefined, { aim: "z", toward: "b" }),
        "go: the aim gives z, no cell the position gives",
      ],
      [
        "an aim of a cell the position does not give",
        aimed("a in cells, b in adj8(a)"),
        "go: the aim gives a, no cell the position gives",
      ],
      [
        "an aim toward a square that is no neighbor",
        aimed("a in cells where ball(a) = 1, b in cells"),
        "go: the aim goes toward b, not a neighbor of a among the eight",
      ],
      [
        "an aim of a move with a third binder",
        aimed("a in cells where ball(a) = 1, b in adj8(a), d in cells"),
        "go: the aim does not give d",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    it("not a held piece, whose layer is the one its move assigns", () => {
      expect(compile(held())).toContain(
        '"gesture":{"carries":"flip","pieces":"value","hold":"a","toward":"b"}',
      );
    });

    it.each<[string, Planning, string]>([
      [
        "a hold of a binder the move lacks",
        held({}, { hold: "z", toward: "b" }),
        "flip: the hold gives z, no cell of it",
      ],
      [
        "a hold toward a cell not beside it",
        held(flips("a in cells, b in cells")),
        "flip: the hold goes toward b, not a neighbor of a",
      ],
      [
        "a hold toward a neighbor of another cell",
        held(flips("a in cells, d in cells, b in adj4(d)")),
        "flip: the hold goes toward b, not a neighbor of a",
      ],
      [
        "a hold of a move with a third binder",
        held(flips("a in cells, b in adj4(a), d in cells")),
        "flip: the hold does not give d",
      ],
      [
        "a hold of a move that assigns two layers",
        held(flips("a in cells, b in adj4(a)", { for: "c = a", shade: "1" })),
        "flip: a held piece's move assigns one layer",
      ],
      [
        "a weight for a held piece's move",
        held({
          play: {
            ...held().play,
            gestures: { flip: { hold: "a", toward: "b" } },
            weighs: { flip: "2" },
          },
        }),
        "weighs flip: a held piece's journey counts 1",
      ],
      [
        "pieces of a layer with no number for each cell",
        held({ id: [{ pieces: "shade" }, { bits: "value" }] }),
        "id: pieces of shade, no layer of range(0, W * H), W and H the grid's sides",
      ],
      [
        "a wall that is no bit",
        held({ id: [{ pieces: "value", wall: "none" }] }),
        "id: none beside pieces, not a 0 or 1 a cell",
      ],
      [
        "a wall another segment writes",
        held({ id: [{ pieces: "value", wall: "shade" }, { bits: "shade" }] }),
        "id: shade is written twice",
      ],
      [
        "a layer beside pieces that none writes",
        held({ id: [{ pieces: "value" }] }),
        "id: no segment writes shade",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    /** A game whose held pieces `journeys` plans and a deal carves. */
    const carving = (over: Partial<Planning> = {}, carve: object = {}): Planning => {
      const d = held();
      return {
        ...d,
        steps: { go: { ring: "value", move: "take {ring: this piece} on" } },
        hint: {
          planner: { journeys: "flip", budget: 100 },
          say: [{ step: "go", ring: "lands + {a, waits}" }],
        },
        play: {
          ...d.play,
          gestures: { flip: { hold: "a", toward: "b" } },
          draw: [{ pieces: "value", main: 1, wall: "shade" }],
        },
        deal: {
          carve: { main: "{cell(0, 0)}", singles: "cells", layers: {}, ...carve },
        },
        ...over,
      };
    };
    const walled = { layers: { shade: "{cell(w - 1, h - 1)}" } };
    const limit = (gives?: "size") => ({
      settings: {
        most: {
          kind: "number" as const,
          letter: "m",
          kw: "most",
          name: "Most",
          doc: "Most.",
          min: 1,
          max: 9,
          default: 5,
          ...(gives === undefined ? {} : { gives }),
        },
      },
    });

    it("not journeys and what is carved for them, with the hold's move", () => {
      const code = compile(carving(limit(), { ...walled, limit: "most" }));
      const how =
        '{"journeys":{"carries":"flip","pieces":"value","hold":"a","toward":"b"},"main":1,"budget":100}';
      expect(code).toContain(`export const planner = ${how}`);
      expect(code).toContain(`carve: ${how}`);
      expect(code).toContain('limit: "most"');
      expect(code).toContain("const v_hold = m.hold;");
      // Nothing reads the finished board off such a game's finish.
      expect(code).not.toContain("finishedLayers");
    });

    const carved = {
      carve: { main: "{cell(0, 0)}", singles: "cells", ...walled, limit: "most" },
    };
    const scattered = (over: object = {}) => ({
      scatter: {
        main: "{cell(0, 0)}",
        open: "cells",
        crossed: "{cell(0, 0)}",
        shapes: ["##"],
        fill: 0.5,
        least: 2,
        harder: "Free",
        ...walled,
        ...over,
      },
    });
    /** A game with a start a ruleset, `starts` over the two it has. */
    const scattering = (starts: object = {}): Planning => {
      const d = carving({
        ...limit(),
        deal: {
          starts: {
            by: "way",
            from: { Free: carved, Ruled: scattered() },
            ...starts,
          },
        },
      });
      return {
        ...d,
        sizes: { ...d.sizes, way: { min: 0, max: 1 } },
        settings: {
          ...d.settings,
          way: {
            kind: "choice",
            gives: "size",
            choices: [
              { name: "Free", code: "", rule: "Free." },
              { name: "Ruled", code: "R", rule: "Ruled." },
            ],
          },
        },
      } as Planning;
    };

    it("not a start a ruleset, in their order, with the one it is harder than", () => {
      const code = compile(scattering());
      expect(code).toContain('by: "way"');
      expect(code.indexOf("singles: ")).toBeLessThan(code.indexOf("crossed: "));
      expect(code).toContain('shapes: ["##"]');
      expect(code).toContain("harder: 0");
    });

    /** `carving` with its limit as `over` has it, on `boards`. */
    const limited = (over: object, play: object = {}): Planning => {
      const d = carving({}, { ...walled, limit: "most" });
      const { most } = limit().settings;
      return {
        ...d,
        settings: { most: { ...most, ...over } },
        play: { ...d.play, ...play },
      } as Planning;
    };
    const none = { letter: "u", words: "no limit" };

    it("not a limit that may be none, a side's own range, or the sides' bounds", () => {
      const d = limited(
        { none, brief: true, max: undefined },
        { boards: ["3x4m7", "3x3u"], bounds: { area: { min: 2, max: 48 } } },
      );
      const code = compile({ ...d, sizes: { w: { min: 2, max: 9 }, h: { min: 3 } } });
      expect(code).toContain('"size":{"w":{"min":2,"max":9},"h":{"min":3}}');
      expect(code).toContain('"bounds":{"area":{"min":2,"max":48}}');
      expect(code).toContain('"none":{"letter":"u","words":"no limit"},"brief":true');
      expect(code).toContain('{"w":3,"h":3,"settings":{"most":-1}}');
      expect(code).not.toContain('"max":null');
    });

    it.each<[string, Planning, string]>([
      ["a number with no least", limited({ min: undefined }), "settings most: no min"],
      [
        "a number omitted at its default, and read as another",
        limited({ omitted: true, onePer: 2 }),
        "omitted at its default, and read as one per 2",
      ],
      [
        "none by a letter taken",
        limited({ none: { ...none, letter: "m" } }),
        "the letter m is taken",
      ],
      [
        "a size that may be none",
        { ...limited({ none, gives: "size" }) },
        "none, of a number something bounds",
      ],
      [
        "a size that is brief",
        { ...limited({ brief: true, gives: "size" }) },
        "brief, as every size is",
      ],
      [
        "a number unsaid that is no size",
        limited({ unsaid: "default" }),
        "unsaid at its default, as all but a size are",
      ],
      [
        "a 0 read as the default where it may be 0",
        limited({ min: 0, zero: "default" }),
        "zero is its default, and it may be 0",
      ],
      [
        "a bound on a tier the game has not",
        limited({}, { bounds: { tiers: { Easy: { shorter: { max: 4 } } } } }),
        "play bounds: Easy is no tier",
      ],
      [
        "journeys of a move no hold makes",
        carving({
          hint: {
            planner: { journeys: "jump", budget: 1 },
            say: [{ step: "go", ring: "{a}" }],
          },
        }),
        "no move jump",
      ],
      [
        "journeys where no piece is main",
        carving({ id: [{ pieces: "value", wall: "shade" }] }, walled),
        "no main piece of value in id",
      ],
      [
        "journeys of a game that can be lost",
        carving({ lose: ["exists c in cells: value(c) = 2"] }, walled),
        "a lost position has no moves",
      ],
      [
        "a journey's say that reads where the hold goes toward",
        carving(
          {
            hint: {
              planner: { journeys: "flip", budget: 1 },
              say: [{ step: "go", ring: "{b}" }],
            },
          },
          walled,
        ),
        "b",
      ],
      [
        "a carve that leaves a layer unmade",
        carving(),
        "deal carve: shade, which nothing makes",
      ],
      [
        "a carve that makes the pieces as a layer",
        carving({}, { layers: { value: "cells", shade: "cells" } }),
        "value is no layer of 0 or 1 a cell beside the pieces",
      ],
      [
        "a carve to a limit that is no setting",
        carving({}, { ...walled, limit: "most" }),
        "the limit most is no number only the deal reads",
      ],
      [
        "a carve that reads a layer",
        carving({}, { layers: { shade: "set(c over c in cells where value(c) = 0)" } }),
        "value",
      ],
      [
        "a deal both carved and scrambled",
        carving({
          deal: {
            scramble: { flip: 0.5 },
            carve: { main: "{cell(0, 0)}", singles: "cells", ...walled },
          },
        }),
        "one of them",
      ],
      [
        "starts by a setting that gives no size",
        scattering({ by: "most" }),
        "most is no choice that gives a size",
      ],
      [
        "a start for no ruleset",
        scattering({ from: { Free: carved, Ruled: scattered(), Other: carved } }),
        "way has no choice Other",
      ],
      [
        "a ruleset with no start",
        scattering({ from: { Free: carved } }),
        "deal starts: none for Ruled",
      ],
      [
        "a scatter harder than its own ruleset",
        scattering({ from: { Free: carved, Ruled: scattered({ harder: "Ruled" }) } }),
        "Ruled is no other choice of way",
      ],
      [
        "a scatter's shape with rows of two lengths",
        scattering({ from: { Free: carved, Ruled: scattered({ shapes: ["##/#"] }) } }),
        "the rows of ##/# differ in length",
      ],
      [
        "a scatter that leaves a layer unmade",
        scattering({ from: { Free: carved, Ruled: scattered({ layers: {} }) } }),
        "deal scatter: shade, which nothing makes",
      ],
      [
        "a number nothing reads",
        carving(limit(), walled),
        "settings most: gives no size, ruleset or variation",
      ],
      [
        "a number segment, optional, before another",
        held({
          id: [
            { number: "par", before: ",", optional: true },
            { pieces: "value", wall: "shade" },
          ],
        }),
        "an optional par is the last segment",
      ],
      [
        "a number segment, optional, with nothing before it",
        held({
          id: [
            { pieces: "value", wall: "shade" },
            { number: "par", optional: true },
          ],
        }),
        "an optional par is the last segment",
      ],
      [
        "the cell of a layer that is not 1 once",
        held({ id: [{ pieces: "value" }, { at: "shade", before: "," }] }),
        "at shade, no layer of 0 and 1 that is 1 once",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    /** A game whose pieces are held and drawn, `goal` a third layer. */
    const pieced = (
      over: object = {},
      goal: Planning["position"][string] = { domain: "{0, 1}", once: "1" },
    ): Planning => {
      const d = held();
      return {
        ...d,
        position: { ...d.position, goal },
        id: [{ pieces: "value", main: 1, wall: "shade" }, { bits: "goal" }],
        play: {
          gestures: { flip: { hold: "a", toward: "b" } },
          ...d.play,
          draw: [{ pieces: "value", main: 1, wall: "shade", goal: "goal", ...over }],
        },
      };
    };

    it("not drawn pieces, with what stands beside them", () => {
      expect(compile(pieced())).toContain(
        '"draw":{"pieces":{"layer":"value","main":1,"wall":"shade","goal":"goal"}}',
      );
    });

    it.each<[string, Planning, string]>([
      [
        "drawn pieces of a layer with no number for each cell",
        pieced({ pieces: "shade" }),
        "play draw: pieces of shade, no layer of range(0, W * H), W and H the grid's sides",
      ],
      [
        "a drawn gate that is no bit",
        pieced({ gate: "value" }),
        "play draw: value beside pieces, not a 0 or 1 a cell",
      ],
      [
        "a goal no piece is to reach",
        pieced({ main: undefined }),
        "goal is a goal, and no piece is main",
      ],
      [
        "a goal on several cells",
        pieced({}, { domain: "{0, 1}" }),
        "goal is a goal, and not 1 once",
      ],
      [
        "pieces beside a pair",
        held({
          play: {
            gestures: { flip: { hold: "a", toward: "b" } },
            ...held().play,
            draw: [{ pieces: "value" }, { ...pair, pair: "shade" }],
          },
        }),
        "pieces are drawn alone",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    /** A game of tiles, its `value` an arrangement, with `play` over its own. */
    const tiled = (
      play: Partial<NonNullable<Planning["play"]>> = {},
      over: Partial<Planning> = {},
    ): Planning => {
      const d = played({ arranged: "1", domain: "range(0, w * h - 1)" }, tap("b"));
      return {
        ...d,
        id: [{ list: "value" }],
        play: {
          gestures: tap("b"),
          ...d.play,
          draw: [{ tiles: "value", hole: 0, sort: "tile" }],
          ...play,
        },
        ...over,
      };
    };
    const arrows = (beside: string) => ({
      gestures: { flip: { ...tap("b").flip, arrows: { beside, does: "move it" } } },
    });

    it("not a game of tiles, with arrows and a weighed move", () => {
      const code = compile(tiled({ ...arrows("a"), weighs: { flip: "|adj4(b)|" } }));
      expect(code).toContain('"arrows":{"beside":"a","does":"move it"}');
      expect(code).toContain("export function weighs(");
      expect(compile(tiled())).not.toContain("export function weighs(");
    });

    it.each<[string, Planning, string]>([
      [
        "arrows beside a binder the tap gives",
        tiled(arrows("b")),
        "flip: the arrows act beside b, no binder the position gives",
      ],
      [
        "a wrap of a cursor the arrows move",
        tiled({ ...arrows("a"), wrap: true }),
        "play wrap: the cursor of a tap, and the arrows move none",
      ],
      [
        "a weight for no move",
        tiled({ weighs: { jump: "1" } }),
        "weighs: no move jump",
      ],
      [
        "a weight that is no number",
        tiled({ weighs: { flip: "a = b" } }),
        "expected num",
      ],
      [
        "tiles beside a pair",
        tiled({ draw: [{ tiles: "value", sort: "tile" }, pair] }),
        "tiles are drawn alone",
      ],
      [
        "tiles of a layer not arranged",
        tiled(
          {},
          {
            position: { value: { domain: "range(0, 1)", once: "1" } },
            id: [{ bits: "value" }],
          },
        ),
        "value is no arranged layer",
      ],
      [
        "tiles marked as cells",
        tiled({ draw: [{ tiles: "value", sort: "cell" }] }),
        "a tile's sort is its own, not cell",
      ],
      [
        "tiles a callout stripes",
        tiled(
          {},
          {
            help: {
              rules: "",
              controls: "",
              callouts: [
                {
                  for: "c in cells",
                  marks: { stripes: { one: "{c}" } },
                  says: "{stripes one: it}",
                },
              ],
            },
          },
        ),
        "a callout's stripes, which no tile carries",
      ],
      [
        "a list of a layer not arranged over the cells",
        tiled({}, { position: { value: { domain: "range(0, 3)", arranged: "1" } } }),
        "id: list of value, no arrangement of range(0, W * H - 1) or range(1, W * H)",
      ],
      [
        "a list written twice",
        tiled({}, { id: [{ list: "value" }, { list: "value" }] }),
        "id: value is written twice",
      ],
    ])("%s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });
  });

  describe("and, of a game an engine planner hints,", () => {
    type Say = NonNullable<Planning["hint"]>["say"];
    const due = {
      step: "due",
      ring: "{c}",
      marks: { outline: { cell: "r(c)" } },
      terms: { left: "left" },
    };
    /** A toggling game, its hint said by `say`. */
    const hinted = (
      say: Say,
      over: Partial<Planning> = {},
      move: MoveJson = {
        for: "c in cells",
        set: [{ for: "d in r(c)", value: "1 - value(d)" }],
      },
    ): Planning => ({
      ...game(move),
      space: { grid: { w: "w", h: "h" }, units: [], relations: { r: "dealt" } },
      steps: {
        due: {
          ring: "cell",
          marks: { outline: ["cell"] },
          terms: { left: "number" },
          look: "{outline cell: the outlined squares} need {left} presses",
          move: "press {ring: this square}",
        },
        plain: { ring: "cell", move: "press {ring: this square}" },
      },
      hint: { planner: { toggles: "flip", layer: "value", relation: "r" }, say },
      ...over,
    });
    const plain = { step: "plain", ring: "{c}" };

    it("compiles a well-formed one", () => {
      const code = compile(hinted([{ ...due, when: "only and value(c) = 1" }, plain]));
      expect(code).toContain("export function say(");
      expect(code).toContain("export function finishedLayers(");
    });

    describe("a term of several words", () => {
      /** The hint's one step, `several` told by `terms`. */
      const worded = (terms: Say[number]["terms"]): Planning => {
        const d = hinted([{ step: "several", ring: "{c}", terms }]);
        const several = {
          ring: "cell",
          terms: { much: ["none", "some", "all"] },
          move: "press {ring: this square}, with {much}",
        };
        return { ...d, steps: { several } } as Planning;
      };
      const full = { none: "left = 0", some: "left < 3", all: "true" };

      it("is the first whose formula holds, in the order given", () => {
        const code = compile(worded({ much: full }));
        const said = [...code.matchAll(/(_w\d+) = "(\w+)";/g)];
        expect(said.map((m) => m[2])).toEqual(["none", "some", "all"]);
        expect(new Set(said.map((m) => m[1])).size).toBe(1);
        const { all, some, none } = full;
        const turned = compile(worded({ much: { some, none, all } }));
        expect([...turned.matchAll(/_w\d+ = "(\w+)";/g)].map((m) => m[1])).toEqual([
          "some",
          "none",
          "all",
        ]);
      });

      it.each<[string, Say[number]["terms"], string]>([
        ["one formula", { much: "left" }, "its step says one of several words"],
        ["a word it lacks", { much: { ...full, most: "left = 1" } }, "most"],
        ["a word left out", { much: { none: "left = 0", all: "true" } }, "some"],
        [
          "no word that is said of the rest",
          { much: { ...full, all: "left = 4" } },
          "its last word's formula is true, and only its",
        ],
        [
          "words after one always said",
          { much: { none: "true", some: "left < 3", all: "true" } },
          "its last word's formula is true, and only its",
        ],
        [
          "a formula that says nothing true or false",
          { much: { ...full, some: "left" } },
          "terms much some: expected bool",
        ],
      ])("is refused with %s", (_, terms, message) => {
        expect(() => compile(worded(terms))).toThrow(message);
      });

      it("is given for no number", () => {
        const say = [{ ...due, terms: { left: { none: "left = 0", some: "true" } } }];
        expect(() => compile(hinted(say))).toThrow(
          "no formula gives its step's term left",
        );
      });
    });

    it.each<[string, string[]]>([
      ["is no forall", ["exists c in cells: value(c) = 0"]],
      ["narrows its cells", ["forall c in cells where x(c) = 0: value(c) = 0"]],
      ["compares otherwise", ["forall c in cells: value(c) < 1"]],
      ["reads another cell", ["forall c in cells: value(the(d in {c})) = 0"]],
      ["reads a layer in its term", ["forall c in cells: value(c) = value(c)"]],
      ["reads one through a definition", ["forall c in cells: value(c) = same(c)"]],
      [
        "sets a layer twice",
        ["forall c in cells: value(c) = 0", "forall d in cells: value(d) = 0"],
      ],
      [
        "sets a layer no move assigns",
        ["forall c in cells: value(c) = 0", "forall c in cells: wall(c) = 0"],
      ],
    ])("a finish that %s", (_, finish) => {
      const d = hinted([plain], {
        finish,
        define: { "same(c)": "value(c)" },
        position: {
          value: { domain: "range(0, 1)" },
          wall: { domain: "range(0, 1)" },
        },
      });
      expect(() => compile(d)).toThrow(/^finish: .*the finished board is read off/);
      // Where nothing reads the finished board, it compiles.
      expect(compile({ ...d, hint: undefined })).not.toContain("finishedLayers");
    });

    it("a finish that leaves a layer a move assigns unset", () => {
      const position = {
        value: { domain: "range(0, 1)" },
        turn: { domain: "range(0, 1)" },
      };
      const d = hinted([plain], { position }, {
        for: "c in cells",
        set: [{ for: "d in r(c)", value: "1 - value(d)", turn: "1" }],
      } as MoveJson);
      expect(() => compile(d)).toThrow(/^finish: no formula sets turn/);
    });

    it("a finish a variation adds, of a layer it does not add", () => {
      const variations = {
        edged: { add: { finish: ["forall c in cells: value(c) = 0"] } },
      } as Planning["variations"];
      expect(() => compile(hinted([plain], { variations }))).toThrow(
        /^finish: edged adds/,
      );
    });

    it.each<[string, Say, string]>([
      [
        "a name that is no fact",
        [{ ...plain, when: "right = 1" }, plain],
        'unknown name "right"',
      ],
      ["a binder of no move", [{ ...plain, ring: "{d}" }], 'unknown name "d"'],
      [
        "a ring that is no set",
        [{ ...plain, ring: "c" }],
        "say 0 (plain) ring: its step marks a set of cells",
      ],
      [
        "a ring of another sort",
        [{ ...plain, ring: "lines" }],
        "say 0 (plain) ring: its step marks a set of cells",
      ],
      [
        "a mark its step lacks",
        [{ ...plain, marks: { stripes: { cell: "r(c)" } } }],
        "its step has no mark stripes cell",
      ],
      [
        "a mark of another sort",
        [{ ...due, marks: { outline: { cell: "lines" } } }],
        "marks outline cell: its step marks a set of cells",
      ],
      [
        "no mark where its step has one",
        [{ ...due, marks: undefined }],
        "its step's mark outline cell is not given",
      ],
      [
        "a term its step lacks",
        [{ ...plain, terms: { left: "left" } }],
        "its step has no term left",
      ],
      [
        "a term of another sort",
        [{ ...due, terms: { left: "only" } }],
        "terms left: expected num",
      ],
      [
        "no term where its step has one",
        [{ ...due, terms: undefined }],
        "its step's term left is not given",
      ],
      ["a step it lacks", [{ ...plain, step: "other" }], "no such step"],
      [
        "a last entry with a when",
        [{ ...plain, when: "only" }],
        "the last entry has no when",
      ],
      ["an earlier one without", [plain, plain], "only the last entry has no when"],
    ])("%s", (_, say, message) => {
      expect(() => compile(hinted(say))).toThrow(message);
    });

    it("a binder named as a fact", () => {
      const move: MoveJson = {
        for: "left in cells",
        set: [{ for: "d in r(left)", value: "1 - value(d)" }],
      };
      expect(() => compile(hinted([{ ...plain, ring: "{left}" }], {}, move))).toThrow(
        "left is both a binder of flip and a fact",
      );
    });

    it.each([
      ["move", { toggles: "jump", layer: "value", relation: "r" }, "no move jump"],
      [
        "layer",
        { toggles: "flip", layer: "shade", relation: "r" },
        "shade is no layer",
      ],
      ["relation", { toggles: "flip", layer: "value", relation: "s" }, "no relation s"],
    ])("a planner's %s it lacks", (_, planner, message) => {
      expect(() => compile(hinted([], { hint: { planner, say: [plain] } }))).toThrow(
        message,
      );
    });

    const flips = { for: "d in r(c)", value: "1 - value(d)" };
    it.each<[string, MoveJson, string]>([
      [
        "a second binder",
        { for: "c in cells, b in adj4(c)", set: [flips] },
        "flip binds otherwise",
      ],
      [
        "a binder that reads a layer",
        { for: "c in cells where value(c) = 0", set: [flips] },
        "flip's legality reads a layer",
      ],
      [
        "a guard that reads one",
        { for: "c in cells", when: "value(c) = 0", set: [flips] },
        "flip's legality reads a layer",
      ],
      [
        "a second assignment",
        { for: "c in cells", set: [flips, { for: "d = c", value: "0" }] },
        "flip sets something else",
      ],
      [
        "another set of cells",
        { for: "c in cells", set: [{ ...flips, for: "d in adj4(c)" }] },
        "flip sets value otherwise",
      ],
      [
        "part of the relation",
        { for: "c in cells", set: [{ ...flips, for: "d in r(c) where d != c" }] },
        "flip sets value otherwise",
      ],
      [
        "a value not flipped",
        { for: "c in cells", set: [{ ...flips, value: "1" }] },
        "flip sets value otherwise",
      ],
      [
        "another cell's value",
        { for: "c in cells", set: [{ ...flips, value: "1 - value(c)" }] },
        "flip sets value otherwise",
      ],
    ])("a toggles planner's move with %s", (_, move, message) => {
      expect(() => compile(hinted([plain], {}, move))).toThrow(message);
    });

    it("a toggles planner beside another move, or a lost position", () => {
      const d = hinted([plain]);
      const jump: MoveJson = { for: "c in cells", set: [{ for: "d = c", value: "1" }] };
      expect(() => compile({ ...d, moves: { ...d.moves, jump } })).toThrow(
        "jump is another move",
      );
      expect(() =>
        compile({ ...d, lose: ["exists c in cells: value(c) = 1"] }),
      ).toThrow("a lost position has no moves");
    });

    it("a step that marks what the board does not", () => {
      const steps = { plain: { ring: "line", move: "press {ring: this row}" } };
      expect(() =>
        compile(hinted([{ ...plain, ring: "lines" }], { steps } as never)),
      ).toThrow("the board marks cells, and no line");
    });

    it("a step that marks cells on a board of pieces, and not one that marks a piece", () => {
      /** A toggling game that draws the pieces of `block`, its step's marks
       * on `sort`. */
      const marking = (sort: string): Planning =>
        hinted([{ step: "to", ring: "{c}", marks: { stripes: { [sort]: "r(c)" } } }], {
          position: {
            value: { domain: "range(0, 1)" },
            block: { domain: "range(0, w * h)" },
          },
          id: [{ pieces: "block" }, { bits: "value" }, { bits: "r" }],
          play: {
            gestures: { flip: { tap: "c", does: "press it" } },
            draw: [{ pieces: "block" }],
            boards: ["3x3"],
            noMistakes: "None can be.",
          },
          steps: {
            to: {
              ring: sort,
              marks: { stripes: [sort] },
              move: `press {ring: this one} for {stripes ${sort}: the striped space}`,
            },
          } as Planning["steps"],
        });
      expect(compile(marking("block"))).toContain("stripes: { block: ");
      expect(() => compile(marking("cell"))).toThrow(
        "the board marks blocks, and no cell",
      );
    });

    describe("by homing,", () => {
      const move: MoveJson = {
        for: "g in cells where value(g) = 0, t in adj4(g)",
        set: [
          { for: "c = t", value: "0" },
          { for: "c = g", value: "value(t)" },
        ],
      };
      const value = { domain: "range(0, w * h - 1)", arranged: "1" };
      const planner = { homing: "flip", layer: "value", hole: "g", to: "t" };
      const said = { step: "to", ring: "{t}", terms: { goal: "goal" } };
      const step = {
        ring: "tile",
        terms: { goal: "number" },
        move: "slide {ring: tile {goal}}",
      };
      const homing = (
        over: Partial<Planning> = {},
        by: MoveJson = move,
        how: Partial<typeof planner> = {},
      ): Planning =>
        ({
          ...game(by, "forall c in cells: value(c) = index(c, cells)"),
          position: { value },
          steps: { to: step },
          id: [{ list: "value" }],
          play: {
            gestures: { flip: { tap: "t", does: "slide it" } },
            draw: [{ tiles: "value", hole: 0, sort: "tile" }],
            boards: ["3x3"],
            noMistakes: "None can be.",
          },
          hint: { planner: { ...planner, ...how }, say: [said] },
          ...over,
        }) as Planning;
      /** A step whose tiles carry `marks`. */
      const marked = (role: "outline" | "stripes") =>
        homing({
          steps: {
            to: {
              ...step,
              marks: { [role]: ["tile"] },
              look: `{${role} tile: the other tile} is beside it`,
            },
          } as Planning["steps"],
          hint: {
            planner,
            say: [{ ...said, marks: { [role]: { tile: "{g}" } } }],
          },
        });

      it("compiles a well-formed one, whose facts may be cells and marks tiles", () => {
        const facts = { when: "dist(t, home) > 0 and stays" };
        const d = homing({
          define: { "dist(a, b)": "abs(x(a) - x(b)) + abs(y(a) - y(b))" },
          hint: { planner, say: [{ ...said, ...facts }, said] },
        });
        expect(compile(d)).toContain("readonly home: number;");
        expect(compile(marked("outline"))).toContain("outline: { tile: ");
      });

      it.each<[string, Planning, string]>([
        ["a tile's stripes", marked("stripes"), "stripes, which no tile carries"],
        [
          "a step that marks cells on a board of tiles",
          homing({ steps: { to: { ...step, ring: "cell" } } as Planning["steps"] }),
          "the board marks tiles, and no cell",
        ],
        ["no such move", homing({}, move, { homing: "jump" }), "no move jump"],
        [
          "a layer not arranged",
          homing({}, move, { layer: "wall" }),
          "wall is no layer arranged one a cell",
        ],
        [
          "a second layer a move assigns",
          homing(
            {
              position: { value, turn: { domain: "range(0, 1)" } },
              finish: [
                "forall c in cells: value(c) = index(c, cells)",
                "forall c in cells: turn(c) = 0",
              ],
            },
            { ...move, set: [...move.set, { for: "c = t", turn: "1" }] } as MoveJson,
          ),
          "the moves assign other than value",
        ],
        [
          "a hole the layer does not give",
          homing({}, move, { hole: "t" }),
          "value does not give t",
        ],
        [
          "a move to no binder of it",
          homing({}, move, { to: "s" }),
          "flip binds otherwise",
        ],
        [
          "another free binder",
          homing({}, { ...move, for: `${move.for}, s in cells` }),
          "flip binds otherwise",
        ],
        [
          "a lost position",
          homing({ lose: ["exists c in cells: value(c) = 1"] }),
          "a lost position has no moves",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });
    });
  });

  describe("and, of a game whose lines are slid by a planner,", () => {
    const planner = {
      slides: "roll",
      layer: "value",
      distance: "travel",
      budget: { states: 10, exact: { depth: 2, states: 10 } },
    };
    const ring = { tile: "{moved}", target: "{lands}" };
    const sliding = (over: Partial<Planning> = {}): Planning =>
      ({
        ...game({ for: "c in cells", set: [{ for: "d = c", value: "1" }] }),
        finish: ["forall c in cells: value(c) = index(c, cells) + 1"],
        position: { value: { domain: "range(1, w * h)", arranged: "1" } },
        freedom: { kind: "permute" },
        moves: {
          roll: {
            for: "L in lines, t in cells(L) where index(t, cells(L)) > 0, k = index(t, cells(L))",
            set: [
              {
                for: "c in cells(L)",
                value:
                  "value(nth(cells(L), (index(c, cells(L)) - k + |cells(L)|) mod |cells(L)|))",
              },
            ],
          },
        },
        steps: {
          to: {
            ring: ["tile", "target"],
            move: "slide {ring tile: this tile} to {ring target: the ringed square}",
          },
        },
        id: [{ list: "value" }],
        play: {
          gestures: { roll: { line: "L", to: "t", by: "k" } },
          draw: [{ tiles: "value", sort: "tile" }],
          boards: ["3x3"],
          noMistakes: "None can be.",
        },
        hint: { planner, say: [{ step: "to", ring }] },
        ...over,
      }) as Planning;
    const said = (entry: object, steps?: object) =>
      sliding({
        hint: { planner, say: [{ step: "to", ring, ...entry }] },
        ...(steps === undefined ? {} : { steps }),
      } as Partial<Planning>);

    it("compiles its planner, its squares, its finish and what Solve places", () => {
      const code = compile(sliding());
      expect(code).toContain('export const squareSorts = ["target"] as const;');
      expect(code).toContain("export function finishedLayers(");
      expect(code).toContain('"places":"value"');
      expect(code).toContain("m: { readonly slide: number; readonly by: number }");
      expect(compile(sliding({ hint: undefined }))).not.toContain('"places"');
    });

    it("binds its move's line, and no distance", () => {
      expect(compile(said({ ring: { ...ring, target: "cells(L)" } }))).toContain(
        "const v_slide = m.slide;",
      );
      expect(() => compile(said({ ring: { ...ring, target: "{t}" } }))).toThrow(
        'unknown name "t"',
      );
    });

    it.each<[string, Planning, string]>([
      [
        "a lost position",
        sliding({ lose: ["exists c in cells: value(c) = 1"] }),
        "slides, and a lost position has no moves",
      ],
      [
        "a second layer",
        sliding({
          position: {
            value: { domain: "range(1, w * h)", arranged: "1" },
            wall: { domain: "{0, 1}" },
          },
          id: [{ list: "value" }, { bits: "wall" }],
        }),
        "slides, and value is not the one layer",
      ],
      [
        "another layer than the pieces",
        sliding({
          hint: {
            planner: { ...planner, layer: "other" },
            say: [{ step: "to", ring }],
          },
        } as Partial<Planning>),
        "slides, and other is not the one layer",
      ],
      ["no set for a sort", said({ ring: { tile: "{moved}" } }), "ring target is not"],
      [
        "a set for a sort its step lacks",
        said({ ring: { ...ring, more: "{ends}" } }),
        "its step has no ring more",
      ],
      [
        "one set for several sorts",
        said({ ring: "{moved}" }),
        "its step decides several sorts",
      ],
      [
        "sets by sort for one sort",
        said(
          { ring: { tile: "{moved}" } },
          { to: { ring: "tile", move: "slide {ring: this tile}" } },
        ),
        "its step decides one sort",
      ],
      [
        "a tile called a square",
        sliding({
          play: {
            ...(sliding().play as NonNullable<Planning["play"]>),
            draw: [{ tiles: "value", sort: "square" }],
          },
        }),
        "a tile's sort is its own, not square",
      ],
    ])("refuses %s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });

    it("refuses a part, which slides does not give", () => {
      const say = [
        { step: "to", ring, part: "tuckLift" },
        { step: "to", ring },
      ];
      expect(() =>
        compile(sliding({ hint: { planner, say } } as Partial<Planning>)),
      ).toThrow("tuckLift is no part slides gives (none)");
    });
  });

  describe("and, of a game whose blocks are staged by a planner,", () => {
    const fits = "b in cells where x(b) <= w - n and y(b) <= h - n";
    const set = [{ for: "c in cells where c = b", value: "value(c)" }];
    const planner = { stages: "flip", layer: "value" };
    const marks = { outline: { tile: "{at}" }, stripes: { lifted: "lifts" } };
    const step = (
      inner: string[] = ["tuck", "cycle", "small cycles", "twist", "swap"],
    ) => ({
      ring: "block",
      terms: { inner },
      marks: { outline: ["tile"], stripes: ["lifted"] },
      move: "{ring:turn it}, for the {inner}{stripes lifted: }",
    });
    const entry = { step: "go", ring: "{b}", marks, terms: { inner: "inner" } };
    const staging = (over: Partial<Planning> = {}, say: object[] = [entry]): Planning =>
      ({
        ...game({ for: fits, set }),
        sizes: { w: { min: 2 }, h: { min: 2 }, n: { min: 2 } },
        position: { value: { domain: "range(1, w * h)", arranged: "1" } },
        freedom: { kind: "permute" },
        moves: { flip: { for: fits, set }, back: { for: fits, set } },
        finish: ["forall c in cells: value(c) = index(c, cells) + 1"],
        settings: {
          n: {
            kind: "number",
            gives: "size",
            letter: "n",
            kw: "block",
            name: "Block",
            doc: "How wide it is.",
            min: 2,
            default: 2,
          },
        },
        steps: { go: step() },
        id: [{ list: "value" }],
        play: {
          gestures: {
            flip: {
              block: "b",
              side: "n",
              does: "turn it",
              back: { move: "back", does: "turn it back" },
            },
          },
          draw: [{ tiles: "value", sort: "tile" }],
          boards: ["3x3n2"],
          noMistakes: "None can be.",
        },
        hint: { planner, say },
        ...over,
      }) as Planning;

    it("compiles its planner, its parts, its words and what Solve places", () => {
      const parted = { ...entry, part: "tuckLift" };
      const code = compile(staging({}, [parted, { ...entry, when: "lands" }, entry]));
      expect(code).toContain(
        'export const planner = {"stages":"flip","layer":"value"}',
      );
      expect(code).toContain('"places":"value"');
      expect(code).toContain('m: Extract<Move, { move: "flip" | "back" }>');
      expect(code).toContain('if (f_part === "tuckLift") {');
      expect(code).toContain("inner: f_inner");
      // A block's marks stand on cells, whatever a step calls them.
      expect(code).toContain("stripes: { lifted: f_lifts }");
    });

    it.each<[string, Planning, string]>([
      [
        "a part it does not give",
        staging({}, [{ ...entry, part: "tuck" }, entry]),
        "tuck is no part stages gives",
      ],
      [
        "a part on the last entry",
        staging({}, [{ ...entry, part: "tuckLift" }]),
        "the last entry has no when or part",
      ],
      [
        "an entry before the last with neither",
        staging({}, [entry, entry]),
        "only the last entry has no when or part",
      ],
      [
        "a term of words by a fact of none",
        staging({}, [{ ...entry, terms: { inner: "lifts" } }]),
        "lifts is no fact of them",
      ],
      [
        "a term of words by a fact of more",
        staging({ steps: { go: step(["tuck", "cycle", "twist", "swap"]) } }),
        "inner may be small cycles, no word of its",
      ],
      [
        "a move no block gesture makes",
        staging({ hint: { planner: { ...planner, stages: "back" }, say: [entry] } }),
        "stages, and no gesture moves a block by back",
      ],
      [
        "another layer than the pieces",
        staging({
          position: {
            value: { domain: "range(1, w * h)", arranged: "1" },
            wall: { domain: "range(0, 1)" },
          },
          moves: {
            flip: {
              for: fits,
              set: [...set, { for: "c in cells where c = b", wall: "1" }],
            },
            back: { for: fits, set },
          },
          id: [{ list: "value" }, { bits: "wall" }],
          finish: [
            "forall c in cells: value(c) = index(c, cells) + 1",
            "forall c in cells: wall(c) = 0",
          ],
        }),
        "stages, and value is not the layer of pieces",
      ],
      [
        "a lost position",
        staging({ lose: ["exists c in cells: value(c) = 1"] }),
        "stages, and a lost position has no moves",
      ],
    ])("refuses %s", (_, d, message) => {
      expect(() => compile(d)).toThrow(message);
    });
  });

  describe("and, of a game the engine deals,", () => {
    const way = (over: object = {}): Planning["settings"] =>
      ({
        way: {
          kind: "choice",
          gives: "ruleset",
          choices: [
            { name: "Near", code: "n", rule: "Near." },
            { name: "Far", code: "f", rule: "Far." },
          ],
          ...over,
        },
      }) as Planning["settings"];
    /** A toggling game dealt by `deal`. */
    const dealing = (
      deal: Planning["deal"],
      over: Partial<Planning> = {},
    ): Planning => ({
      ...game({
        for: "c in cells",
        set: [{ for: "d in r(c)", value: "1 - value(d)" }],
      }),
      space: { grid: { w: "w", h: "h" }, units: [], relations: { r: "dealt" } },
      settings: way(),
      deal,
      ...over,
    });
    const scramble = { flip: 0.5 };
    const grow = { grow: "{c}", beside: "adj4(d)", within: "adj8(c)", add: "|cells|" };

    it.each<[string, Planning["deal"]]>([
      ["a formula", { scramble, relations: { r: "{c} + adj4(c)" } }],
      [
        "a source by ruleset",
        { scramble, relations: { r: { by: "way", from: { Far: grow, Near: "{c}" } } } },
      ],
    ])("not a relation from %s", (_, deal) => {
      const code = compile(dealing(deal));
      expect(code).toContain("export function relations(");
      expect(code).toContain("export const start = ");
      expect(code).toContain("export function finishedLayers(");
    });

    it("the sources in the order of the choices", () => {
      const from = { Far: grow, Near: "{c}" };
      const code = compile(
        dealing({ scramble, relations: { r: { by: "way", from } } }),
      );
      expect(code.indexOf("{ each: ")).toBeLessThan(code.indexOf("grow: "));
    });

    it.each<[string, Planning["deal"], string]>([
      [
        "a relation and no start",
        { relations: { r: "{c}" } },
        "nothing deals the start",
      ],
      [
        "a start both scrambled and arranged",
        { scramble, arrange: { layer: "value", mend: "odd", swap: "true" } },
        "scrambled, shuffled, arranged, sprinkled, unplayed, carved, laid, random, built backward, split, shaped, dealt as cards, as a graph, as a pile, as ropes or as movers, one of them",
      ],
      [
        "a scramble by no move",
        { scramble: { jump: 0.5 }, relations: { r: "{c}" } },
        "deal scramble: no move jump",
      ],
      ["no source", { scramble }, "deal relations: nothing makes r"],
      [
        "a source for no relation",
        { scramble, relations: { r: "{c}", s: "{c}" } },
        "deal relations: no relation s",
      ],
      [
        "a setting that gives no ruleset",
        {
          scramble,
          relations: { r: { by: "how", from: { Near: "{c}", Far: "{c}" } } },
        },
        "how gives no ruleset",
      ],
      [
        "a ruleset with no source",
        { scramble, relations: { r: { by: "way", from: { Near: "{c}" } } } },
        "no source for Far",
      ],
      [
        "a source for no ruleset",
        {
          scramble,
          relations: { r: { by: "way", from: { Near: "{c}", Far: "{c}", Up: "{c}" } } },
        },
        "way has no choice Up",
      ],
      [
        "a source that is no set of cells",
        { scramble, relations: { r: "lines" } },
        "deal relations r: a set of cells",
      ],
      [
        "a source that reads a layer",
        { scramble, relations: { r: "{d in cells where value(d) = 0}" } },
        "value",
      ],
    ])("%s", (_, deal, message) => {
      expect(() => compile(dealing(deal))).toThrow(message);
    });

    it("a layer the scramble leaves unmade", () => {
      const position = {
        value: { domain: "range(0, 1)" },
        wall: { domain: "range(0, 1)" },
      };
      expect(() =>
        compile(dealing({ scramble, relations: { r: "{c}" } }, { position })),
      ).toThrow("deal scramble: wall, which no move assigns");
    });

    describe("an arranged one,", () => {
      const value = { domain: "range(0, w * h - 1)", arranged: "1" };
      const arrange = { layer: "value", mend: "odd", swap: "value(c) != 0" };
      const arranging = (
        over: Partial<typeof arrange> = {},
        more: Partial<Planning> = {},
      ): Planning => ({
        ...game({ for: "c in cells", set: [{ for: "d = c", value: "value(d)" }] }),
        position: { value },
        deadEnds: { odd: "exists c in cells: value(c) = 1" },
        deal: { arrange: { ...arrange, ...over } },
        ...more,
      });

      it("compiles a well-formed one, with no finished board to read", () => {
        const code = compile(arranging());
        expect(code).toContain("export const start = {");
        expect(code).not.toContain("finishedLayers");
      });

      it.each<[string, Planning, string]>([
        [
          "a layer of other values",
          arranging({}, { position: { value: { ...value, domain: "range(0, 3)" } } }),
          "deal arrange: value, no arrangement of range(0, W * H - 1) or range(1, W * H), W and H the grid's sides",
        ],
        [
          "a layer left unmade",
          arranging({}, { position: { value, wall: { domain: "range(0, 1)" } } }),
          "deal arrange: wall, which nothing makes",
        ],
        ["no such claim", arranging({ mend: "even" }), "no claim even of every board"],
        [
          "a claim only a variation adds",
          arranging(
            { mend: "late" },
            {
              variations: {
                edged: {
                  add: { deadEnds: { late: "exists c in cells: value(c) = 1" } },
                },
              } as Planning["variations"],
            },
          ),
          "no claim late of every board",
        ],
        [
          "a swap that is no truth",
          arranging({ swap: "value(c)" }),
          "deal arrange swap",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });
    });

    describe("a shuffled one,", () => {
      const value = { domain: "range(1, w * h)", arranged: "1" };
      const arrange = { layer: "value", mend: "odd", swap: "true" };
      const times = {
        kind: "number",
        letter: "m",
        kw: "mixes",
        name: "Mixes",
        doc: "How many moves mix the board.",
        min: 0,
        default: 0,
        omitted: true,
      };
      const shuffling = (
        deal: object = {},
        setting: object = {},
        more: Partial<Planning> = {},
      ): Planning =>
        ({
          ...game(
            { for: "c in cells", set: [{ for: "d = c", value: "value(d)" }] },
            "forall c in cells: value(c) = index(c, cells) + 1",
          ),
          freedom: { kind: "permute" },
          position: { value },
          deadEnds: { odd: "exists c in cells: value(c) = 1" },
          settings: { mixes: { ...times, ...setting } },
          deal: { shuffle: { times: "mixes" }, arrange, ...deal },
          ...more,
        }) as Planning;

      it("compiles one that may be arranged, and reads the finished board", () => {
        const code = compile(
          shuffling({ shuffle: { times: "mixes", only: { flip: "x(c) = 0" } } }),
        );
        expect(code).toContain("const arranged = {");
        expect(code).not.toContain("export const arranged");
        expect(code).toContain("from: 1,");
        expect(code).toContain("unshuffled: arranged,");
        expect(code).toContain('if (m.move === "flip")');
        expect(code).toContain("export function finishedLayers(");
      });

      it("compiles one that is always shuffled, with no arrangement", () => {
        const code = compile(shuffling({ arrange: undefined }, { min: 1, default: 1 }));
        expect(code).toContain("unshuffled: null,");
        expect(code).not.toContain("const arranged");
      });

      it.each<[string, Planning, string]>([
        [
          "moves that do not permute",
          shuffling({}, {}, { freedom: { kind: "transition" } }),
          "freedom is not permute",
        ],
        [
          "a second layer",
          shuffling({}, {}, { position: { value, wall: { domain: "range(0, 1)" } } }),
          "the moves move no one layer of pieces",
        ],
        [
          "a number no setting gives",
          shuffling({ shuffle: { times: "rolls" } }, { gives: "size" }),
          "mixes",
        ],
        [
          "a number that may be none",
          shuffling({}, { none: { letter: "u", words: "none" } }),
          "mixes is no number only the deal reads",
        ],
        [
          "no arrangement where the number may be 0",
          shuffling({ arrange: undefined }),
          "mixes may be 0, and no start is arranged",
        ],
        [
          "an arrangement where it is never 0",
          shuffling({}, { min: 1, default: 1 }),
          "mixes is never 0, and a start is arranged",
        ],
        [
          "only some of no move",
          shuffling({ shuffle: { times: "mixes", only: { jump: "true" } } }),
          "deal shuffle only: no move jump",
        ],
        [
          "some that are no truth",
          shuffling({ shuffle: { times: "mixes", only: { flip: "x(c)" } } }),
          "deal shuffle only flip",
        ],
        [
          "some by the position",
          shuffling({ shuffle: { times: "mixes", only: { flip: "value(c) = 1" } } }),
          "value",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });
    });

    describe("one whose pieces turn and may be alike,", () => {
      const tile = {
        domain: "range(1, (1 - alike) * w * h + alike * h)",
        arranged: "1 + alike * (w - 1)",
      };
      const lean = { domain: "range(0, 3)", turns: "tile" };
      const upright = {
        position: { lean },
        moves: {
          flip: { set: [{ for: "d = c", lean: "(lean(d) + 1) mod 4" }] },
        },
        finish: ["forall c in cells: lean(c) = 0"],
      };
      const list = { list: "tile", turned: "uldr" };
      const settings = {
        alike: {
          kind: "choice",
          gives: "size",
          choices: [
            { name: "Apart", code: "", rule: "Each its own." },
            { name: "Alike", code: "r", rule: "Alike by row." },
          ],
        },
        upright: {
          kind: "flag",
          gives: "variation",
          letter: "o",
          kw: "upright",
          name: "Upright",
          words: "upright",
          rule: "each ends upright.",
        },
        mixes: {
          kind: "number",
          letter: "m",
          kw: "mixes",
          name: "Mixes",
          doc: "How many moves mix the board.",
          min: 1,
          omitted: true,
        },
      };
      const whirl = (
        more: object = {},
        add: object = upright,
        id: object = list,
      ): Planning => {
        const sizes = { w: { min: 2 }, h: { min: 2 }, alike: { min: 0, max: 1 } };
        return {
          ...game(
            { for: "c in cells", set: [{ for: "d = c", tile: "tile(d)" }] },
            "forall c in cells: tile(c) = (1 - alike) * (index(c, cells) + 1) + alike * (y(c) + 1)",
          ),
          sizes,
          freedom: { kind: "permute" },
          position: { tile },
          variations: { upright: { add } },
          settings,
          play: {
            gestures: { flip: { tap: "c", does: "turn it" } },
            draw: [{ tiles: "tile", sort: "tile" }],
            boards: ["3x3", "3x3ro"],
            noMistakes: "Every move can be taken back.",
          },
          id: [id],
          deal: { start: "some moves", shuffle: { times: "mixes" } },
          ...more,
        } as unknown as Planning;
      };
      /** Both layers always there, and each move assigning `set`. */
      const always = (set: object, layers: object = { lean }): Planning =>
        whirl({
          variations: undefined,
          settings: { alike: settings.alike, mixes: settings.mixes },
          play: { ...whirl().play, boards: ["3x3"] },
          position: { tile, ...layers },
          moves: { flip: { for: "c in cells", set: [{ for: "d = c", ...set }] } },
        });

      it("reads which layer turns them, and the variation that adds it", () => {
        const code = compile(whirl());
        expect(code).toContain(
          '"id":[{"list":"tile","turned":{"layer":"lean","letters":"uldr","on":"upright"}}]',
        );
        expect(code).toContain('turned: {"layer":"lean","ways":4},');
        expect(code).toContain('if (variations.includes("upright")) {');
        expect(code).toContain(
          '{"w":3,"h":3,"sizes":{"alike":1},"variations":["upright"]}',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a move that moves a piece and not its turn",
          always({ tile: "tile(d)" }),
          "position lean: turns tile, and move flip assigns one of them alone",
        ],
        [
          "a move that turns a piece it does not move",
          always({ lean: "lean(d)" }),
          "move flip assigns one of them alone",
        ],
        [
          "two layers that turn pieces",
          always({ tile: "tile(d)", lean: "lean(d)" }, { lean, tilt: lean }),
          "tilt turns pieces too",
        ],
        [
          "turns of a layer not arranged",
          whirl({}, { ...upright, position: { lean: { ...lean, turns: "lean" } } }),
          "that is no arrangement",
        ],
        [
          "turns that are no ways to face",
          whirl(
            {},
            { ...upright, position: { lean: { ...lean, domain: "range(1, 4)" } } },
          ),
          "it is no range of ways to face, from 0",
        ],
        [
          "turns in a game whose moves do not permute",
          whirl({ freedom: { kind: "transition" } }),
          "freedom is not permute",
        ],
        [
          "letters for pieces no layer turns",
          always({ tile: "tile(d)" }, {}),
          "id: list of tile, turned, and no layer turns it",
        ],
        [
          "too few letters",
          whirl({}, upright, { list: "tile", turned: "ul" }),
          "turned by ul, not a letter for each of 4 ways",
        ],
        [
          "a letter twice",
          whirl({}, upright, { list: "tile", turned: "ulur" }),
          "turned by ulur, not a letter for each of 4 ways",
        ],
        [
          "no letters for pieces that turn",
          whirl({}, upright, { list: "tile" }),
          "lean",
        ],
        [
          "a finish of the variation's layer it does not add",
          whirl({}, { ...upright, finish: ["forall c in cells: tile(c) = 1"] }),
          "of a layer it does not add",
        ],
        [
          "a list that may repeat on a board that deals a relation",
          whirl({
            space: {
              grid: { w: "w", h: "h" },
              units: [],
              relations: { r: "cell -> set(cell)" },
            },
            id: [list, { bits: "r", before: "," }],
            deal: { ...whirl().deal, relations: { r: "adj4(c)" } },
          }),
          "which may repeat, and the board deals more",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });
    });

    describe("free values, a size the ID writes and a count it leaves blank,", () => {
      const position = {
        tint: { domain: "range(0, shades - 1)" },
        value: { domain: "range(0, 1)" },
        presses: { domain: "integers", over: "board", checked: "range(0, limit + 1)" },
      };
      const shades = {
        kind: "number",
        gives: "size",
        letter: "c",
        kw: "k",
        name: "N",
        doc: "D.",
        min: 2,
        max: 10,
        default: 3,
      };
      const id = [
        { values: "tint", digits: true },
        { number: "limit", before: "," },
        { blank: "value" },
        { blank: "presses" },
      ];
      const tinted = (over: object = {}): Planning =>
        ({
          ...game({
            for: "c in cells",
            set: [{ for: "d = c", value: "1 - value(d)" }, { presses: "presses + 1" }],
          }),
          sizes: {
            w: { min: 2 },
            h: { min: 2 },
            shades: { min: 2, max: 10 },
            limit: { min: 0, max: 99 },
          },
          position,
          settings: { shades },
          play: {
            gestures: { flip: { tap: "c", does: "flip it" } },
            draw: [{ pair: "value", first: 1, glyphs: { 0: ".", 1: "#" } }],
            noMistakes: "None can be.",
            boards: ["2x2c3"],
          },
          id,
          ...over,
        }) as Planning;

      it("says the size the ID writes as the limit, and no other size", () => {
        const limited = (limit: string) =>
          tinted({ play: { ...tinted().play, limit } });
        expect(compile(limited("limit"))).toContain('"limit":"limit"');
        expect(() => compile(limited("shades"))).toThrow(
          "play limit: shades is no size the id writes",
        );
      });

      it("says a count of the board as the score, and nothing else", () => {
        const scored = (score: string) => tinted({ play: { ...tinted().play, score } });
        expect(compile(scored("presses"))).toContain('"score":"presses"');
        for (const score of ["tint", "limit", "none"])
          expect(() => compile(scored(score))).toThrow(
            `play score: ${score} is no count over the board`,
          );
      });

      describe("a press that selects", () => {
        const selecting = (selects: string, over: object = {}) =>
          tinted({
            define: { "same(s, c)": "tint(c) = tint(s)", "lone(c)": "tint(c) = 0" },
            play: {
              ...tinted().play,
              gestures: { flip: { tap: "c", selects, does: "flip it", ...over } },
              wrap: true,
            },
          });

        it("reads a view of two cells, and the cursor wraps", () => {
          const code = compile(selecting("same"));
          expect(code).toContain(
            "variations: readonly string[], s: number): readonly number[] => views(sp, cl, variations).same(p, s);",
          );
          expect(code).toContain(
            '"gesture":{"move":"flip","tap":"c","does":"flip it","selects":"same"},"wrap":true',
          );
        });

        it.each<[string, string, object, string]>([
          [
            "of a view of one cell",
            "lone",
            {},
            "a press selects lone, no view of two cells",
          ],
          ["of no view", "none", {}, "a press selects none, no view of two cells"],
          [
            "of a value",
            "same",
            { of: "tint" },
            "play gestures flip: a press selects same for one move, and has no of, otherwise or arrows",
          ],
        ])("is refused %s", (_, selects, over, error) => {
          expect(() => compile(selecting(selects, over))).toThrow(error);
        });
      });

      it("bounds the values from a least above the domain's, and writes it nowhere else", () => {
        const least = [{ values: "tint", digits: true, least: 1 }, ...id.slice(1)];
        const code = compile(tinted({ id: least }));
        expect(code).toContain("return { tint: [1, (cl.shades - 1)] };");
        expect(code).toContain('{"values":"tint","digits":true}');
      });

      describe("a choice of a size", () => {
        const sub = {
          kind: "choice",
          gives: "size",
          letter: "s",
          kw: "scoring",
          name: "Scoring",
          doc: "D.",
          choices: [{ name: "One", words: "alt." }, { name: "Two" }],
          default: 1,
        };
        const subbed = (over: object = {}, also: object = {}) =>
          tinted({
            sizes: { ...tinted().sizes, sub: { min: 1, max: 2 } },
            settings: { shades, sub: { ...sub, ...over }, ...also },
          });

        it("with a field of its own is that field, beside a ruleset", () => {
          const code = compile(subbed());
          expect(code).toContain('"gives":"size","kw":"scoring","name":"Scoring"');
          const ruleset = {
            kind: "choice",
            gives: "ruleset",
            choices: [
              { name: "Near", code: "n", rule: "Near." },
              { name: "Far", code: "f", rule: "Far." },
            ],
          };
          expect(() => compile(subbed({}, { way: ruleset }))).not.toThrow();
        });

        it.each<[string, object, string]>([
          [
            "whose field is its own and its choices a ruleset's",
            { choices: [{ name: "One", rule: "R." }, { name: "Two" }] },
            "settings sub: a field of its own, and a ruleset's choices",
          ],
          [
            "of rulesets with a field of its own",
            {
              gives: "ruleset",
              letter: undefined,
              choices: [
                { name: "One", code: "o" },
                { name: "Two", code: "t" },
              ],
            },
            "settings sub: a ruleset, whose field is the engine's",
          ],
        ])("refuses one %s", (_, over, message) => {
          expect(() => compile(subbed(over))).toThrow(message);
        });
      });

      it("reads an old ID's retired letter, unless a setting takes it", () => {
        expect(compile(tinted({ unusedLetters: { r: "size" } }))).toContain(
          '"unused":["r"]',
        );
        expect(() => compile(tinted({ unusedLetters: { c: "size" } }))).toThrow(
          "unusedLetters: the letter c is taken",
        );
        expect(() => compile(tinted({ unusedLetters: { r: "tier" } }))).toThrow(
          "unusedLetters: r after a tier",
        );
      });

      it("bounds the values by their domain, and the size and the count by theirs", () => {
        const code = compile(tinted());
        expect(code).toContain("return { tint: [0, (cl.shades - 1)] };");
        expect(code).toContain('{"number":"limit","before":",","least":0,"most":99}');
        expect(code).toContain('{"blank":"presses","board":true}');
        // The bounds read it, though the rules do not.
        expect(code).toContain("readonly shades: number;");
      });

      /** `tinted`, its tints drawn as colors, with `over` in the position. */
      const colored = (draw: object[], over: object = {}) =>
        tinted({
          position: { ...position, ...over },
          play: { ...tinted().play, draw },
        });
      const colors = { colors: "tint", bounds: "unlike" };

      it("draws the free values as colors", () => {
        const code = compile(colored([colors]));
        expect(code).toContain('"draw":{"colors":{"layer":"tint","bounds":"unlike"}}');
        expect(code).not.toContain("waveSource");
      });

      it("draws joined tiles, the first value left bare", () => {
        expect(compile(colored([{ ...colors, bounds: "joined", empty: 0 }]))).toContain(
          '"draw":{"colors":{"layer":"tint","bounds":"joined","empty":0}}',
        );
      });

      it.each<[string, object, string]>([
        [
          "joined tiles with no empty value",
          { bounds: "joined" },
          "play draw: joined colors leave bare the domain's least, 0",
        ],
        [
          "joined tiles whose empty value is not the least",
          { bounds: "joined", empty: 1 },
          "play draw: joined colors leave bare the domain's least, 0",
        ],
        [
          "an empty value of lines between colors",
          { empty: 0 },
          "play draw: only joined colors have an empty value",
        ],
      ])("refuses %s", (_, draw, message) => {
        expect(() => compile(colored([{ ...colors, ...draw }]))).toThrow(message);
      });

      it("spreads the win flash from a cell of the grid alone", () => {
        expect(compile(colored([{ ...colors, from: "cell(w - 1, 0)" }]))).toContain(
          "export const waveSource = ",
        );
        expect(() =>
          compile(colored([{ ...colors, from: "cell(tint(cell(0, 0)), 0)" }])),
        ).toThrow("tint");
      });

      it.each<[string, Planning, string]>([
        [
          "colors beside a pair",
          colored([colors, { pair: "value", first: 1, glyphs: { 0: ".", 1: "#" } }]),
          "play draw: colors are drawn alone",
        ],
        [
          "colors of a layer the ID does not write as free values",
          colored([{ ...colors, colors: "value" }]),
          "play draw: value, no free values the id writes",
        ],
        [
          "colors whose least value is not 0",
          colored([colors], { tint: { domain: "range(1, shades)" } }),
          "play draw: tint's domain is not from 0",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });

      it.each<[string, object, string]>([
        [
          "values of a count of the board",
          {
            id: [{ values: "presses" }, id[1], id[2], { values: "tint", before: "," }],
          },
          "id: values of presses, no layer of a value a cell",
        ],
        [
          "values of an arrangement",
          { position: { ...position, tint: { domain: "range(0, 3)", arranged: "1" } } },
          "id: values of tint, no layer of a value a cell",
        ],
        [
          "values whose domain is no range",
          { position: { ...position, tint: { domain: "{0, 1, 2}" } } },
          "id: values of tint, whose domain is no range(a, b)",
        ],
        [
          "values whose domain reads the size the ID writes",
          { position: { ...position, tint: { domain: "range(0, limit)" } } },
          "id: values of tint, whose domain reads limit, which the id writes",
        ],
        [
          "a number of the grid's",
          { id: [...id, { number: "w", before: "," }] },
          "id: w, no par and no size of its own",
        ],
        [
          "a number of no size",
          { id: [...id, { number: "none", before: "," }] },
          "id: none, no par and no size of its own",
        ],
        [
          "a size the ID writes that a setting gives",
          { settings: { shades, limit: { ...shades, letter: "l", kw: "l" } } },
          "settings limit: gives a size the id writes",
        ],
        [
          "a size neither a setting gives nor the ID writes",
          { id: [id[0], id[2], id[3]] },
          "play: no setting gives the size limit",
        ],
        [
          "letters whose domain is not theirs",
          { id: [{ values: "tint", letters: "abc" }, ...id.slice(1)] },
          "id: values of tint, whose domain is not range(0, 2) for its letters",
        ],
        [
          "letters that repeat one",
          {
            id: [{ values: "tint", letters: "aA" }, ...id.slice(1)],
            position: { ...position, tint: { domain: "range(0, 1)" } },
          },
          "id: values of tint, whose letters repeat a letter",
        ],
        [
          "letters and digits",
          {
            id: [{ values: "tint", letters: "ab", digits: true }, ...id.slice(1)],
            position: { ...position, tint: { domain: "range(0, 1)" } },
          },
          "id: values of tint, whose letters stand for digits or a least",
        ],
        [
          "a least not above the domain's",
          { id: [{ values: "tint", digits: true, least: 0 }, ...id.slice(1)] },
          "id: values of tint, whose least is not above its domain's number",
        ],
        [
          "a least above a domain's least that is no number",
          {
            id: [{ values: "tint", digits: true, least: 1 }, ...id.slice(1)],
            position: { ...position, tint: { domain: "range(shades - 2, shades)" } },
          },
          "id: values of tint, whose least is not above its domain's number",
        ],
        [
          "a blank count that is not of integers",
          {
            position: {
              ...position,
              presses: { domain: "range(0, 9)", over: "board" },
            },
          },
          "id: blank presses, no layer that can be all 0",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(tinted(over))).toThrow(message);
      });
    });

    describe("a grid that is the sum of sizes, and tubes of balls,", () => {
      const tubing = loadDescriptionFile(
        tubingYaml,
        "tubing.description.yaml",
      ) as Planning;
      const tubed = (over: Partial<Planning>): Planning =>
        ({ ...tubing, ...over }) as Planning;

      it("compiles the fixture's sides as the sums their settings give", () => {
        const code = compile(tubing);
        expect(code).toContain(
          '"size":{"sum":{"w":["colors","spare"],"h":["capacity"]}}',
        );
        expect(code).toContain(
          '"id":[{"tubes":"ball","letters":"abcdefghij","break":","}]',
        );
        expect(code).toContain("return { ball: [1, cl.colors] };");
      });

      it.each<[string, Partial<Planning>, string]>([
        [
          "a side that is no sum",
          { space: { ...tubing.space, grid: { w: "colors * spare", h: "capacity" } } },
          "play: a grid whose sides are sizes or sums of sizes",
        ],
        [
          "a side with a term no setting gives",
          {
            space: {
              ...tubing.space,
              grid: { w: "colors + spare", h: "capacity + 1" },
            },
          },
          "play: a grid whose sides are sizes or sums of sizes",
        ],
        [
          "two bare letters",
          {
            settings: {
              ...tubing.settings,
              capacity: { ...tubing.settings?.["capacity"], letter: "" },
            } as Planning["settings"],
          },
          "settings capacity: the letter  is taken",
        ],
        [
          "a bare letter on a grid of sizes of its own",
          {
            space: { ...tubing.space, grid: { w: "w", h: "h" } },
            sizes: { ...tubing.sizes, w: { min: 1 }, h: { min: 1 } },
          },
          "settings: a bare letter, where the grid is no sum of sizes",
        ],
        [
          "tubes whose domain does not begin at 0",
          { position: { ball: { domain: "range(1, colors)" } } },
          "id: tubes of ball, whose domain is not from 0",
        ],
        [
          "tubes whose letters repeat one",
          { id: [{ tubes: "ball", letters: "abca", break: "," }] },
          "id: tubes of ball, whose letters repeat a letter",
        ],
        [
          "tubes split by a letter",
          { id: [{ tubes: "ball", letters: "abcdefghij", break: "a" }] },
          "id: tubes of ball, whose break is a letter or nothing",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(tubed(over))).toThrow(message);
      });
    });

    describe("a board of hooked ropes,", () => {
      const hooking = loadDescriptionFile(
        hookingYaml,
        "hooking.description.yaml",
      ) as Planning;
      const hooked = (over: Partial<Planning>): Planning =>
        ({ ...hooking, ...over }) as Planning;
      const carry = (hooking.moves as Record<string, MoveJson>)["carry"];

      it("lays the rope after each move, and reads the pegs from 1", () => {
        const code = compile(hooking);
        expect(code).toContain(
          'return ropesLaid<Position, Move, DeadEndId>(sp.w, "peg", "tangle", {',
        );
        expect(code).toContain("readonly tangle: Float64Array;");
        expect(code).toContain(
          'import { ropesLaid } from "./position/hooked-ropes/layers.ts";',
        );
        // Its end may land in any empty hole: the arrows walk the cursor; a
        // tap on a free rope takes it out.
        expect(code).toContain(
          '"does":"carry the end there","takes":{"move":"takeOut","does":"take out its rope"},"walks":true}',
        );
        expect(code).toContain(
          "return { peg: [1, (2 * cl.ropes)], home: [0, (cl.mode * cl.ropes)] };",
        );
      });

      it.each<[string, Partial<Planning>, string]>([
        [
          "a formula that reads the tangle",
          {
            moves: {
              carry: {
                ...carry,
                for: "f in cells where peg(f) != 0 and tangle(f) = 0, t in cells where peg(t) = 0",
              },
            } as Planning["moves"],
          },
          'unknown function "tangle"',
        ],
        [
          "a move that sets the tangle",
          {
            moves: {
              carry: { ...carry, set: [...carry.set, { for: "c = t", tangle: "0" }] },
            } as Planning["moves"],
          },
          "no layer tangle",
        ],
        [
          "a tangle that is no layer over tangle",
          {
            position: {
              ...hooking.position,
              tangle: { domain: "integers", over: "board" },
            },
          } as Partial<Planning>,
          "id: ropes of peg, whose tangle tangle is no layer over tangle",
        ],
        [
          "a layer over tangle that no ropes segment names",
          {
            position: {
              ...hooking.position,
              knots: { domain: "integers", over: "tangle" },
            },
            id: [...(hooking.id ?? []), { blank: "knots" }],
            // The ropes deal refuses a layer more before the id is read, and
            // only it reads how many ends are fixed.
            deal: undefined,
            settings: Object.fromEntries(
              Object.entries(hooking.settings ?? {}).filter(([id]) => id !== "ends"),
            ),
          } as Partial<Planning>,
          "position: knots is over tangle, and no ropes in the id",
        ],
        [
          "pegs whose domain does not begin at 0",
          {
            position: { ...hooking.position, peg: { domain: "range(1, 2 * ropes)" } },
          } as Partial<Planning>,
          "id: ropes of peg, whose domain is not from 0",
        ],
        [
          "ropes drawn that the id does not write",
          {
            play: {
              ...hooking.play,
              draw: [{ ropes: "peg", tangle: "knots" }],
            } as Planning["play"],
          },
          "play draw: ropes peg and knots, no ropes the id writes",
        ],
        [
          "a fixed layer of more than 0 and 1",
          {
            position: { ...hooking.position, fixed: { domain: "range(0, 2)" } },
          } as Partial<Planning>,
          "id: ropes of peg, whose fixed fixed is no layer of 0 and 1",
        ],
        [
          "sockets whose domain does not begin at 0",
          {
            position: { ...hooking.position, home: { domain: "range(1, ropes)" } },
          } as Partial<Planning>,
          "id: ropes of home, whose domain is not from 0",
        ],
        [
          "a fixed layer no setting of the deal's fills",
          {
            deal: { ropes: { layer: "peg" } },
            settings: Object.fromEntries(
              Object.entries(hooking.settings ?? {}).filter(([id]) => id !== "ends"),
            ),
          } as Partial<Planning>,
          "deal ropes: fixes says how many ropes",
        ],
        [
          "ends fixed by a choice the rules read",
          {
            deal: { ropes: { layer: "peg", fixes: { by: "mode", shares: [0, 1] } } },
            settings: Object.fromEntries(
              Object.entries(hooking.settings ?? {}).filter(([id]) => id !== "ends"),
            ),
          } as Partial<Planning>,
          "deal ropes: fixes by mode, no choice of the deal's",
        ],
        [
          "a share short of the choices",
          {
            deal: { ropes: { layer: "peg", fixes: { by: "ends", shares: [0, 1] } } },
          } as Partial<Planning>,
          "deal ropes: fixes is not one share a choice",
        ],
        [
          "a modifier with a doc of its own",
          {
            settings: {
              ...hooking.settings,
              ends: { ...hooking.settings?.["ends"], doc: "How many." },
            },
          } as Partial<Planning>,
          "settings ends: a modifier has its rule and words, and no doc",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(hooked(over))).toThrow(message);
      });
    });

    describe("a board whose cells are a list,", () => {
      const seating = loadDescriptionFile(
        seatingYaml,
        "seating.description.yaml",
      ) as Planning;
      const seated = (over: Partial<Planning>): Planning =>
        ({ ...seating, ...over }) as Planning;
      const play = seating.play as NonNullable<Planning["play"]>;
      /** Six seats always, and a setting that is no size, as Numgame's. */
      const fixed = seated({
        sizes: { seats: { min: 6, max: 6 }, large: { min: 0, max: 4 } },
        settings: {
          large: {
            kind: "number",
            gives: "size",
            letter: "l",
            kw: "large",
            name: "Large",
            doc: "How many are large.",
            min: 0,
            max: 4,
            default: 1,
          },
        } as Planning["settings"],
        play: { ...play, boards: ["l1", "l3"], default: "l3" },
      });

      it("compiles the fixture's length as the size a setting gives, and its boards as strips", () => {
        const code = compile(seating);
        expect(code).toContain('"size":{"list":"seats"}');
        expect(code).toContain(
          '"boards":[{"w":3,"h":1,"sizes":{"seats":3}},{"w":5,"h":1,"sizes":{"seats":5}},{"w":9,"h":1,"sizes":{"seats":9}}]',
        );
      });

      it("compiles a fixed length, its boards named by their settings alone", () => {
        const code = compile(fixed);
        expect(code).toContain('"size":{"list":"seats","length":6}');
        expect(code).toContain('"default":{"w":6,"h":1,"sizes":{"large":3,"seats":6}}');
      });

      it.each<[string, Planning, string]>([
        [
          "cells that are no size",
          seated({ space: { ...seating.space, cells: "seats + 1" } }),
          "play: a list board's cells are a size, not seats + 1",
        ],
        [
          "a length neither fixed nor given",
          seated({ settings: {} }),
          "play: no setting gives the size seats",
        ],
        [
          "a reason it is not turned",
          seated({ play: { ...play, noTranspose: "It is a row." } }),
          "play noTranspose: a list board is never turned",
        ],
        [
          "a board that does not begin with its length",
          seated({ play: { ...play, boards: ["x5"], default: "x5" } }),
          "play boards: x5 does not begin with the list's seats",
        ],
        [
          "a board of a fixed length that writes one",
          seated({ ...fixed, play: { ...play, boards: ["6l1"], default: "6l1" } }),
          "play boards: 6l1 writes the list's seats, which is fixed",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a list board drawn as cards,", () => {
      const summing = loadDescriptionFile(
        summingYaml,
        "summing.description.yaml",
      ) as Planning;
      const play = summing.play as NonNullable<Planning["play"]>;
      type Cards = Extract<NonNullable<typeof play.draw>[number], { cards: string }>;
      const [cards] = (play.draw ?? []) as readonly Cards[];
      const drawn = (over: Partial<Cards>, json: Partial<Planning> = {}) =>
        ({
          ...summing,
          ...json,
          play: { ...play, draw: [{ ...cards, ...over }] },
        }) as Planning;
      const position = summing.position;

      it("compiles its terms beneath, a glyph term's and a number's, and its carried blanks", () => {
        const code = compile(summing);
        expect(code).toContain(
          '"draw":{"cards":{"layer":"value","row":3,"target":"target","beneath":[{"layer":"hi","glyphs":null},{"layer":"sign","glyphs":["","+"]},{"layer":"lo","glyphs":null}]}}',
        );
        expect(code).toContain('{"blank":"hi"}');
        expect(
          compile({
            ...summing,
            position: {
              ...position,
              hi: { domain: "integers", carried: true },
            },
          }),
        ).toContain('{"blank":"hi","open":true}');
      });

      it.each<[string, Planning, string]>([
        [
          "cards on a grid",
          (() => {
            const pouring = loadDescriptionFile(
              pouringYaml,
              "pouring.description.yaml",
            ) as Planning;
            const poured = pouring.play as NonNullable<Planning["play"]>;
            return {
              ...pouring,
              play: {
                ...poured,
                draw: [{ ...cards, cards: "tint", target: undefined }],
              },
            } as Planning;
          })(),
          "play draw: cards are a list board's, and cells are a grid",
        ],
        [
          "a target that is no size",
          drawn({ target: "aim" }),
          "play draw: the target aim is no size",
        ],
        [
          "a term beneath that is not carried",
          drawn({ beneath: ["value"] }),
          "play draw: value is beneath a card, and no carried layer a cell",
        ],
        [
          "glyphs that do not name each value",
          drawn({ beneath: [{ layer: "sign", glyphs: ["", "+", "-"] }] }),
          "play draw: sign has 3 glyphs, and they name no range(0, n) of its values",
        ],
        [
          "a blank layer that is not carried",
          drawn({}, { position: { ...position, hi: { domain: "range(0, 999)" } } }),
          "id: blank hi, no layer that can be all 0",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a pick of two cells and a button,", () => {
      // The hint plans the pick's moves, and is refused before its play is;
      // the deal it measures goes with it, and the tiers and setting it reads.
      const {
        hint: _planned,
        deal: _dealt,
        tiers: _tiers,
        ...loaded
      } = loadDescriptionFile(combiningYaml, "combining.description.yaml") as Planning;
      const { large: _large, ...settings } = loaded.settings ?? {};
      // With no deck, the ID's values are bounded by their domain.
      const combining = {
        ...loaded,
        settings,
        position: { value: { domain: "range(0, 999999)" } },
        play: { ...loaded.play, boards: ["6"], default: "6" },
      } as Planning;
      const play = combining.play as NonNullable<Planning["play"]>;
      type Pick = Extract<(typeof play.gestures)[string], { pick: readonly string[] }>;
      const pick = play.gestures["combine"] as Pick;
      const picked = (
        over: Partial<Pick>,
        name = "combine",
        rest: (typeof play)["gestures"] = {},
      ) =>
        ({
          ...combining,
          play: { ...play, gestures: { [name]: { ...pick, ...over }, ...rest } },
        }) as Planning;

      it("compiles its buttons in the order written, each a move", () => {
        expect(compile(combining)).toContain(
          '"gesture":{"picks":["a","b"],"noun":"operator","does":"pick it: a number, then an operator, then another number combines the two numbers","buttons":[{"move":"add","sign":"+","keys":"+"},{"move":"subtract","sign":"−","keys":"-"},{"move":"multiply","sign":"×","keys":"*xX"},{"move":"divide","sign":"÷","keys":"/"}]}',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a pick named for a move",
          picked({}, "add"),
          "play gestures add: a pick names itself, and add is a move",
        ],
        [
          "a button for no move",
          picked({ buttons: { ...pick.buttons, modulo: { sign: "%", keys: "%" } } }),
          "play gestures combine: a button for no move modulo",
        ],
        [
          "a button whose move has a gesture of its own",
          picked({}, "combine", { add: { tap: "a", does: "adds" } }),
          "play gestures combine: add has a gesture of its own",
        ],
        [
          "a move no button makes",
          picked({
            buttons: {
              add: { sign: "+", keys: "+" },
              subtract: { sign: "−", keys: "-" },
              multiply: { sign: "×", keys: "*" },
            },
          }),
          "play gestures divide: the move has no gesture",
        ],
        [
          "a pick of one binder twice",
          picked({ pick: ["a", "a"] }),
          "play gestures add: the pick gives a twice",
        ],
        [
          "a pick of no binder of the move",
          picked({ pick: ["a", "c"] }),
          "play gestures add: the pick gives c, no free cell of the move",
        ],
        [
          "a key two buttons share",
          picked({
            buttons: { ...pick.buttons, divide: { sign: "÷", keys: "/x" } },
          }),
          "play gestures add: the key x chooses two buttons",
        ],
        [
          "a pick on a board of no cards",
          {
            ...picked({}),
            play: {
              ...play,
              draw: [{ cells: "value", painters: ["floor"] }],
            },
          } as Planning,
          "play draw: a pick's buttons are laid under cards, and none are drawn",
        ],
        [
          "values of every integer that no deck deals",
          { ...combining, position: loaded.position } as Planning,
          "id: values of value, of every integer, and no deck deals it",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("numbers split by the deal and merged by a planner,", () => {
      const doubling = loadDescriptionFile(
        doublingYaml,
        "doubling.description.yaml",
      ) as Planning;
      const hint = doubling.hint as NonNullable<Planning["hint"]>;
      const play = doubling.play as NonNullable<Planning["play"]>;
      const [disc] = play.draw as NonNullable<typeof play.draw>;
      const merge = doubling.moves["merge"];
      const over = (changed: object) => ({ ...doubling, ...changed }) as Planning;
      const split = (changed: object) =>
        over({ deal: { split: { ...doubling.deal?.split, ...changed } } });

      it("reads the layer off the discs, the claims as words and the bounds off the deal", () => {
        const out = compile(doubling);
        expect(out).toContain(
          '{"merges":"merge","from":"f","to":"t","budget":20000,"layer":"number"}',
        );
        expect(out).toContain('readonly springs: "none" | "alone" | "cut";');
        expect(out).toContain('{"split":"number","most":512,"ahead":[1],"deep":[9]}');
        expect(out).toMatch(/number: \[0, 512\]/);
        expect(out).toContain(
          "The tier is how many times you have to look ahead, and by how many merges: at <em>Easy</em>, at most 1, by up to 9; at <em>Normal</em>, more or further.",
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a planner of discs with no numbers",
          over({ play: { ...play, draw: [{ ...disc, numbered: undefined }] } }),
          "hint planner: the board is not drawn as numbered discs",
        ],
        [
          "a planner whose two binders are one",
          over({ hint: { ...hint, planner: { ...hint.planner, to: "f" } } }),
          "hint planner: merge binds other than f and f",
        ],
        [
          "a planner of one move of two",
          over({ moves: { merge, other: merge } }),
          "hint planner: the game has moves beside merge",
        ],
        [
          "numbered discs with a value off the board",
          over({ play: { ...play, draw: [{ ...disc, off: 3 }] } }),
          "play draw: numbered discs, and a value off the board",
        ],
        [
          "a most for the last tier",
          split({ ahead: [1, 2] }),
          "deal split: ahead, a most for each tier but the last",
        ],
        [
          "a tier no harder than the one below",
          over({
            tiers: ["Easy", "Normal", "Hard"],
            deal: { split: { ...doubling.deal?.split, ahead: [2, 2] } },
          }),
          "deal split: ahead, each tier's most above the last's",
        ],
        [
          "a tier that looks no way ahead of the one below",
          over({
            tiers: ["Easy", "Normal", "Hard"],
            deal: { split: { ...doubling.deal?.split, ahead: [1, 2], deep: [2, 1] } },
          }),
          "deal split: deep, a most for each tier but the last, none below the last's",
        ],
        [
          "a split layer beside another",
          over({ position: { ...doubling.position, more: { domain: "range(0, 1)" } } }),
          "deal split: number is not the position's only layer",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a planner that folds two places into one,", () => {
      const combining = loadDescriptionFile(
        combiningYaml,
        "combining.description.yaml",
      ) as Planning;
      const hint = combining.hint as NonNullable<Planning["hint"]>;
      const [last, ...said] = hint.say;

      it("plans the pick's buttons, to the value finish asks for", () => {
        const out = compile(combining);
        expect(out).toContain(
          '{"folds":"combine","layer":"value","binders":["a","b"],"moves":["add","subtract","multiply","divide"],"signs":["+","−","×","÷"]}',
        );
        expect(out).toMatch(
          /goal: \(_sp: GridSpace, cl: Dealt\): number => \{\s*return cl\.target;/,
        );
        expect(out).toContain('readonly sign: "+" | "−" | "×" | "÷";');
        expect(out).toContain(
          'button: [["add","subtract","multiply","divide"].indexOf(m.move)]',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a planner of no pick",
          {
            ...combining,
            hint: { ...hint, planner: { folds: "add" } },
          } as Planning,
          "hint planner: add is no pick",
        ],
        [
          "a finish that asks for no value on some place",
          {
            ...combining,
            finish: ["forall c in cells: value(c) = target"],
          } as Planning,
          "hint planner: a formula is of another shape",
        ],
        [
          "a value asked for that reads the board",
          {
            ...combining,
            finish: [
              "exists c in cells: value(c) = count(d in cells where value(d) > 0)",
            ],
          } as Planning,
          "reads a layer in its term",
        ],
        [
          "a button ringed by a formula",
          {
            ...combining,
            hint: {
              ...hint,
              say: [
                { ...last, ring: { high: "{a}", button: "{b}", low: "{b}" } },
                ...said,
              ],
            },
          } as Planning,
          "hint say 0 (last) ring button: a button is the move's own, given as move",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("cards dealt from decks, a size aimed at and tiers,", () => {
      const combining = loadDescriptionFile(
        combiningYaml,
        "combining.description.yaml",
      ) as Planning;
      const deal = combining.deal as NonNullable<Planning["deal"]>;
      const cards = deal.cards as NonNullable<typeof deal.cards>;
      const aim = deal.aim as NonNullable<typeof deal.aim>;
      const [large, small] = cards.decks;
      const dealt = (over: Partial<typeof deal>) =>
        ({ ...combining, deal: { ...deal, ...over } }) as Planning;

      it("deals the decks in order, the rest last, and names the tiers in boards", () => {
        const out = compile(combining);
        expect(out).toContain(
          '"decks":[{"values":[25,50,75,100],"copies":1,"count":"large"},{"values":[1,2,3,4,5,6,7,8,9,10],"copies":2,"count":null}]',
        );
        expect(out).toContain(
          '"tiers":{"names":["Easy","Normal"],"letters":"en","doc":"<p>The tier is the fewest moves that make the target: 1 at <em>Easy</em> and 2 at <em>Normal</em>.</p>"}',
        );
        expect(out).toContain(
          '"default":{"w":6,"h":1,"sizes":{"places":6},"settings":{"large":1},"diff":1}',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "two decks with no count",
          dealt({ cards: { ...cards, decks: [large, { values: [1] }, small] } }),
          "deal cards: one deck, the rest, names no count",
        ],
        [
          "a count past its deck",
          dealt({ cards: { ...cards, decks: [{ ...large, values: [25] }, small] } }),
          "deal cards: large may be 2, past a deck of 1",
        ],
        [
          "decks that leave a board short",
          dealt({ cards: { ...cards, decks: [large, { values: [1, 2] }] } }),
          "deal cards: decks that do not fill every board from 3 to 6 places",
        ],
        [
          "a card the layer does not hold",
          {
            ...dealt({
              cards: {
                ...cards,
                decks: [large, { ...small, values: [1000000, ...small.values] }],
              },
            }),
            position: { value: { domain: "range(0, 999999)" } },
          } as Planning,
          "deal cards: 1000000, which value does not hold",
        ],
        [
          "values of every integer written as digits",
          {
            ...combining,
            id: [{ values: "value", digits: true }, ...(combining.id ?? []).slice(1)],
          } as Planning,
          "id: values of value, of every integer, written as more than numbers",
        ],
        [
          "an aim with no cards",
          {
            ...dealt({ cards: undefined, random: "value" }),
            settings: { places: combining.settings?.["places"] },
          } as Planning,
          "deal aim: and no cards dealt",
        ],
        [
          "an aim of a count for each tier but one",
          dealt({ aim: { ...aim, fewest: [1] } }),
          "deal aim: fewest, one count a tier",
        ],
        [
          "an aim outside its size's range",
          dealt({ aim: { ...aim, within: [0, 99] } }),
          "deal aim: within 0 to 99, outside target's range",
        ],
        [
          "tiers that nothing aims by",
          dealt({ aim: undefined }),
          "tiers: and the deal aims at no count by them",
        ],
        [
          "a board of a tier there is not",
          {
            ...combining,
            play: { ...combining.play, boards: ["6l1dh"] },
          } as Planning,
          "play boards: 6l1dh: h is no tier's letter",
        ],
        [
          "a board of the menu that names a tier",
          {
            ...combining,
            play: { ...combining.play, boards: ["6l1de"] },
          } as Planning,
          "play boards: 6l1de names a tier, which boardTiers gives a board",
        ],
        [
          "the tiers of a board the menu has not",
          {
            ...combining,
            play: { ...combining.play, boardTiers: { "5l1": ["Easy", "Easy"] } },
          } as Planning,
          "play boardTiers: 5l1 is not in boards",
        ],
        [
          "a board offered at a tier there is not",
          {
            ...combining,
            play: { ...combining.play, boardTiers: { "6l1": ["Easy", "Hard"] } },
          } as Planning,
          "play boardTiers: Hard is no tier",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a list board of a tiling's tiles,", () => {
      const paving = loadDescriptionFile(
        pavingYaml,
        "paving.description.yaml",
      ) as Planning;
      const paved = (over: Partial<Planning>): Planning =>
        ({ ...paving, ...over }) as Planning;
      const play = paving.play as NonNullable<Planning["play"]>;
      const settings = paving.settings as NonNullable<Planning["settings"]>;
      const { d1: _d1, ...withoutD1 } = paving.sizes;
      const { d2: _d2, ...withoutD2 } = paving.sizes;
      const tiles = (over: object) => ({
        space: { ...paving.space, tiles: { by: "solid", w: "d1", h: "d2", ...over } },
      });

      it("compiles the tiling each solid's faces make, and its boards as strips of their tiles", () => {
        const code = compile(paving);
        expect(code).toContain(
          '"size":{"list":"tiles","tiles":{"by":"solid","solids":["tetrahedron","cube","octahedron","icosahedron"],"w":"d1","h":"d2","area":{"min":1,"max":10000}}}',
        );
        expect(code).toContain(
          '{"w":13,"h":1,"sizes":{"solid":0,"tiles":13,"d1":1,"d2":2}}',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "tiles by no choice",
          paved(tiles({ by: "d1" })),
          "space tiles: by d1, no choice of a size written by codes",
        ],
        [
          "a choice that is no solid",
          paved({
            settings: {
              ...settings,
              solid: {
                ...settings["solid"],
                choices: [
                  { name: "Tetrahedron", code: "t" },
                  { name: "Cube", code: "c" },
                  { name: "Octahedron", code: "o" },
                  { name: "Dodecahedron", code: "x" },
                ],
              },
            } as Planning["settings"],
          }),
          "space tiles: Dodecahedron is no solid whose faces tile",
        ],
        [
          "a side that is the choice's size",
          paved({ ...tiles({ w: "solid" }), sizes: withoutD1 }),
          "space tiles: solid is no size of the tiling's own",
        ],
        [
          "one size for both sides",
          paved({ ...tiles({ h: "d1" }), sizes: withoutD2 }),
          "space tiles: one size for both sides",
        ],
        [
          "a fixed number of tiles",
          paved({ sizes: { ...paving.sizes, tiles: { min: 16, max: 16 } } }),
          "space tiles: the tiling gives tiles, which is fixed",
        ],
        [
          "tiles and no play",
          paved({ play: undefined }),
          "paving: tiles lay out the cells of a list board",
        ],
        [
          "a board that writes no sides",
          paved({ play: { ...play, boards: ["cx"], default: "cx" } }),
          "play boards: cx writes no sides of a tiling",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });
    });

    describe("a solid rolled over its tiling,", () => {
      const planned = loadDescriptionFile(
        tumblingYaml,
        "tumbling.description.yaml",
      ) as Planning;
      // The hint plans the roll, and is refused before its play is.
      const { hint: _planned, ...tumbling } = planned;
      const tumbled = (over: (d: Planning) => object): Planning =>
        ({ ...tumbling, ...over(tumbling) }) as Planning;
      const plannedWith = (over: (d: Planning) => object): Planning =>
        ({ ...planned, ...over(planned) }) as Planning;
      const deal = tumbling.deal as NonNullable<Planning["deal"]>;
      const sprinkle = deal.sprinkle as NonNullable<typeof deal.sprinkle>;

      it("compiles its rolls, its faces' count and its ID's index and capitals", () => {
        const code = compile(tumbling);
        expect(code).toContain('"faces":"nfaces"');
        expect(code).toContain(
          '"rolls":{"lands":"dest","carries":"source","down":"down"}',
        );
        expect(code).toContain(
          '"id":[{"bits":"blue","upper":true},{"at":"at","before":",","once":1,"index":true},{"blank":"paint","faces":"nfaces"}]',
        );
        expect(code).toContain("spread: true,");
        expect(code).toContain("fill: null,");
        expect(code).toContain("return { paint: new Int32Array(cl.nfaces) };");
        expect(code).toContain(
          '"draw":{"tiling":{"layer":"blue","sort":"square","solid":{"at":"at","faces":"paint"}}}',
        );
      });

      /** The description with `draw` in place of its own. */
      const drawing =
        (...draw: object[]) =>
        (d: Planning) => ({ play: { ...d.play, draw } });
      const tiling = { tiling: "blue", sort: "square" };
      const solid = { solid: "at", faces: "paint" };

      it.each<[string, (d: Planning) => object, string]>([
        [
          "tables no deal makes",
          () => ({ deal: { sprinkle } }),
          "deal: nothing makes the table dest",
        ],
        [
          "tables in each other's roles",
          () => ({
            deal: {
              ...deal,
              rolls: { lands: "source", carries: "dest", down: "down" },
            },
          }),
          "deal rolls: lands source, no table of cell,num cell",
        ],
        [
          "a spread with no words for its room",
          () => ({ deal: { ...deal, sprinkle: { ...sprinkle, room: undefined } } }),
          "deal sprinkle: spread over classes, and no words for its room",
        ],
        [
          "a fill with no keep",
          () => ({
            deal: {
              ...deal,
              sprinkle: { ...sprinkle, fill: { value: 1, count: "1", where: "plain" } },
            },
          }),
          "deal sprinkle: a fill and its keep, each with the other",
        ],
        [
          "a faces size a setting gives",
          (d) => ({ id: [...(d.id ?? []), { number: "nfaces", before: "/" }] }),
          "space tiles: the faces nfaces, no size of the solid's own",
        ],
        [
          "an aim toward fewer ways than a tile's sides",
          (d) => ({
            moves: {
              roll: {
                ...d.moves?.["roll"],
                for: "s in cells where at(s) = 1, r in {0, 1, 2} where dest(s, r) != none",
              },
            },
          }),
          "play gestures roll: the aim goes toward r, not a side of s's tile in {0, 1, 2, 3}",
        ],
        [
          "keys that step to a neighbor",
          (d) => ({
            play: { ...d.play, gestures: { roll: { keys: "s", toward: "r" } } },
          }),
          "play gestures roll: the keys step to a neighbor among the eight, and a tile's sides are an aim's",
        ],
        [
          "a solid with no tiling drawn",
          drawing(solid),
          "play draw: a solid rolls over a tiling, and none is drawn",
        ],
        [
          "a tiling drawn beside a pair",
          drawing(tiling, solid, {
            pair: "blue",
            first: 0,
            glyphs: { 0: ".", 1: "o" },
          }),
          "play draw: a tiling is drawn alone, with its solid",
        ],
        [
          "a tiling of a layer over the faces",
          drawing({ ...tiling, tiling: "paint" }),
          "play draw: paint is no layer of 0 or 1 a cell",
        ],
        [
          "a solid on more than one tile",
          (d) => ({
            ...drawing(tiling, { ...solid, solid: "blue" })(d),
          }),
          "play draw: the solid blue is not 1 once",
        ],
        [
          "a solid's faces a layer of the cells",
          drawing(tiling, { ...solid, faces: "blue" }),
          "play draw: blue is no layer of 0 or 1 a face",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(tumbled(over))).toThrow(message);
      });

      it("refuses a tiling drawn on a list board that is no tiling", () => {
        const seating = loadDescriptionFile(
          seatingYaml,
          "seating.description.yaml",
        ) as Planning;
        const json = {
          ...seating,
          play: { ...seating.play, draw: [{ ...tiling, tiling: "taken" }] },
        } as Planning;
        expect(() => compile(json)).toThrow(
          "play draw: a tiling is a tiled board's, and cells are not tiles",
        );
      });

      it("plans its rolls by the aim and the layers its draws name", () => {
        expect(compile(planned)).toContain(
          'export const planner = {"gathers":"roll","budget":2000000,"at":"s","toward":"r","layer":"blue","solid":"at","faces":"paint"} as const;',
        );
      });

      it.each<[string, Planning, string]>([
        [
          "a planner of a roll no aim makes",
          plannedWith(({ play }) => ({
            play: { ...play, gestures: { roll: { tap: "s" } } },
          })),
          "hint planner: no aim makes roll",
        ],
        [
          "a planner of a tiling drawn with no solid",
          plannedWith(({ play }) => ({
            play: { ...play, draw: (play?.draw ?? []).filter((d) => !("solid" in d)) },
          })),
          "hint planner: the board draws no solid on its tiling",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json)).toThrow(message);
      });

      it("refuses rolls off a solid's tiling with faces", () => {
        for (const space of [
          { ...tumbling.space, tiles: undefined },
          { ...tumbling.space, faces: undefined },
        ])
          expect(() => rollsOf({ ...tumbling, space } as PlanningJson)).toThrow(
            "deal rolls: and no solid's tiling with faces",
          );
      });
    });

    describe("a planner that looks ahead, a tap of a value and a deal at random,", () => {
      const pouring = loadDescriptionFile(
        pouringYaml,
        "pouring.description.yaml",
      ) as Planning;
      const poured = (over: (d: Planning) => object): Planning =>
        ({ ...pouring, ...over(pouring) }) as Planning;
      const planner = pouring.hint?.planner as object;
      const gesture = pouring.play?.gestures["pour"] as object;

      it("compiles the fixture's planner, its gesture and its deal", () => {
        const code = compile(pouring);
        expect(code).toContain(
          'export const planner = { ...{"looks":"pour","layer":"tint","depth":2} as const, from: ',
        );
        expect(code).toContain('"of":"tint"');
        expect(code).toContain(
          'export const start = {"random":"tint","zero":[{"layer":"pours","board":true}],"limit":{"size":"limit","extra":"spare"}} as const;',
        );
      });

      it.each<[string, (d: Planning) => object, string]>([
        [
          "a look from a cell that reads a layer",
          (d) => ({
            hint: { ...d.hint, planner: { ...planner, from: "cell(tint(spout), 0)" } },
          }),
          "tint",
        ],
        [
          "a look at a count of the board",
          (d) => ({ hint: { ...d.hint, planner: { ...planner, layer: "pours" } } }),
          "hint planner: pours is no layer of the cells",
        ],
        [
          "a look at a game of two moves",
          (d) => ({
            moves: { ...d.moves, spill: { ...d.moves["pour"] } },
            play: { ...d.play, gestures: { pour: gesture, spill: gesture } },
          }),
          "hint planner: the game has moves beside pour",
        ],
        [
          "a tap of a count of the board",
          (d) => ({
            play: { ...d.play, gestures: { pour: { ...gesture, of: "pours" } } },
          }),
          "play gestures pour: the tap gives a value of pours, no layer of the cells",
        ],
        [
          "a tap of a value that gives a cell",
          (d) => ({
            play: { ...d.play, gestures: { pour: { ...gesture, of: undefined } } },
          }),
          "play gestures pour: the tap gives a cell, and k is num",
        ],
        [
          "a random deal of a layer the id does not write as values",
          (d) => ({ deal: { ...d.deal, random: "pours" } }),
          "deal random: pours, no free values the id writes",
        ],
        [
          "a limit dealt with no random start",
          (d) => ({ deal: { start: "s", limit: d.deal?.limit } }),
          "deal limit: and no start dealt at random",
        ],
        [
          "a limit of a size the id does not write",
          (d) => ({ deal: { ...d.deal, limit: { size: "shades", extra: "spare" } } }),
          "deal limit: shades, no size the id writes",
        ],
        [
          "a limit whose extra is no setting",
          (d) => ({
            deal: { ...d.deal, limit: { size: "limit", extra: "none" } },
            settings: { shades: d.settings?.["shades"] },
          }),
          "deal limit: extra none, no number setting",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile(poured(over))).toThrow(message);
      });
    });

    describe("a board built backward,", () => {
      const fall = loadDescriptionFile(
        fallingYaml,
        "falling.description.yaml",
      ) as Planning;

      it("compiles the layer and the others it zeroes", () => {
        expect(compile(fall)).toContain(
          'export const start = {"backward":"tile","zero":[]} as const;',
        );
      });

      it.each([
        [
          "a layer the id does not write as values",
          { ...fall, deal: { ...fall.deal, backward: "other" } },
          "deal backward: other, no free values the id writes",
        ],
        [
          "values that start at the domain's least",
          { ...fall, id: [{ values: "tile" }] },
          "deal backward: tile, whose values do not start at 1",
        ],
        [
          "a start beside another",
          { ...fall, deal: { ...fall.deal, random: "tile" } },
          "shaped, dealt as cards, as a graph, as a pile, as ropes or as movers, one of them",
        ],
      ])("refuses %s", (_, json, message) => {
        expect(() => compile(json as Planning)).toThrow(message);
      });
    });

    describe("a planner that clears a board of groups,", () => {
      const fall = loadDescriptionFile(
        fallingYaml,
        "falling.description.yaml",
      ) as Planning;
      const hint = fall.hint as NonNullable<Planning["hint"]>;
      const planner = hint.planner as object;
      const say = hint.say;

      it("compiles the planner with its binder, and the view it counts", () => {
        const code = compile(fall);
        expect(code).toContain('"clears":"remove"');
        expect(code).toContain('"cell":"s"');
        expect(code).toContain("lone: (p");
        expect(code).toContain('readonly springs: "none" | "stuck" | "last";');
      });

      it.each<[string, (d: Planning) => object, string]>([
        [
          "a measure that is no definition of one cell",
          (d) => ({ hint: { ...d.hint, planner: { ...planner, fewest: "joined" } } }),
          "hint planner: joined is no definition of one cell",
        ],
        [
          "a layer that is no layer of the cells",
          (d) => ({
            hint: { ...d.hint, planner: { ...planner, layer: "nothing" } },
          }),
          "hint planner: nothing is no layer of the cells",
        ],
        [
          "a word the fact lacks",
          (d) => ({
            hint: {
              ...d.hint,
              say: [{ ...say[0], when: "springs = nothing" }, ...say.slice(1)],
            },
          }),
          "nothing is no word of springs",
        ],
      ])("refuses %s", (_, over, message) => {
        expect(() => compile({ ...fall, ...over(fall) } as Planning)).toThrow(message);
      });
    });

    describe("a network of wires,", () => {
      const wire = { domain: "range(0, 15)" };
      const round = {
        kind: "choice",
        gives: "size",
        choices: [
          { name: "Edged", code: "", rule: "A wall." },
          { name: "Round", code: "r", rule: "None." },
        ],
      };
      const field = { kind: "number", kw: "k", name: "N", doc: "D.", min: 0 };
      const walls = { ...field, letter: "b", decimal: true, max: 1, default: 0 };
      const turns = { ...field, letter: "m", default: 0 };
      const network = {
        wires: "value",
        across: "beside",
        source: "cell(0, 0)",
        lit: "armed",
      };
      const deal = {
        network: { barriers: "walls" },
        shuffle: { times: "turns", unset: "w * h" },
      };
      const wired = (
        over: object = {},
        settings: object = {},
        toDeal: object = {},
      ): Planning =>
        ({
          ...game(
            { for: "c in cells", set: [{ for: "d = c", value: "value(d)" }] },
            "forall c in cells: value(c) > 0",
          ),
          sizes: { w: { min: 2 }, h: { min: 2 }, round: { min: 0, max: 1 } },
          space: {
            grid: { w: "w", h: "h" },
            units: [],
            tables: { beside: { of: ["cell", "num"], to: "cell" } },
          },
          position: { value: wire },
          freedom: { kind: "permute" },
          define: { "armed(c)": "value(c) > 0" },
          views: ["armed"],
          network: { ...network, wraps: "round" },
          settings: { round, walls, turns, ...settings },
          deal: { ...deal, ...toDeal },
          ...over,
        }) as Planning;

      it("is grown by the deal, with no finished board read off the finish", () => {
        const code = compile(wired());
        expect(code).not.toContain("finishedLayers");
        expect(code).toContain(
          '...{"wires":"value","across":"beside","wraps":"round"},',
        );
        expect(code).toContain("views(sp, cl, []).armed(p)");
        expect(code).toContain('tree: { ...network, barriers: "walls" },');
        expect(code).toContain("unshuffled: null,");
        expect(code).toContain("return (sp.w * sp.h);");
      });

      describe("whose planner slides its lines,", () => {
        const sliding = (distance: unknown, over: object = {}): Planning =>
          wired({
            moves: {
              flip: {
                for: "L in lines, t in cells(L) where index(t, cells(L)) > 0, k = index(t, cells(L))",
                set: [{ for: "c in cells(L)", value: "value(c)" }],
              },
            },
            steps: { to: { ring: "cell", move: "slide {ring: this square}" } },
            id: [{ network: "value" }],
            play: {
              gestures: { flip: { line: "L", to: "t", by: "k" } },
              draw: [{ network: "value", sort: "piece", count: "Lit" }],
              boards: ["3x3"],
              noMistakes: "None can be.",
            },
            hint: {
              planner: {
                slides: "flip",
                layer: "value",
                distance,
                budget: { states: 10, exact: { depth: 2, states: 10 } },
              },
              say: [{ step: "to", when: "belongs", ring: "{ends}" }],
            },
            ...over,
          });

        it("needs no finished board read off the finish", () => {
          // Past the planner's checks and the finish's, to its words.
          expect(() => compile(sliding("travel"))).toThrow("hint say 0 (to)");
        });

        it("refuses a price on tangles, where pieces may be alike", () => {
          expect(() => compile(sliding({ tangles: 4, past: 2 }))).toThrow(
            "slides, and tangles, and pieces of value may be alike",
          );
        });

        it("refuses wires no deal grows", () => {
          const d = sliding("travel", {
            finish: ["forall c in cells: value(c) = 1"],
            settings: { round },
            deal: undefined,
          });
          expect(() => compile(d)).toThrow("slides, and value is not the one layer");
        });
      });

      describe("drawn,", () => {
        const drawing = { network: "value", sort: "piece", count: "Lit" };
        const slide = { line: "L", to: "t", by: "k" };
        const drawn = (draw: object[], gesture: object = slide, over: object = {}) =>
          wired({
            moves: {
              flip: {
                for: "L in lines, t in cells(L) where index(t, cells(L)) > 0, k = index(t, cells(L))",
                set: [{ for: "c in cells(L)", value: "value(c)" }],
              },
            },
            id: [{ network: "value" }],
            play: {
              gestures: { flip: gesture },
              draw,
              boards: ["3x3"],
              noMistakes: "None can be.",
            },
            ...over,
          });

        it("is its layer, what a piece is called and what is counted", () => {
          expect(compile(drawn([drawing]))).toContain(
            '"draw":{"network":{"layer":"value","sort":"piece","count":"Lit"}}',
          );
        });

        const tapped = {
          moves: {
            flip: { for: "c in cells", set: [{ for: "d = c", value: "value(d)" }] },
          },
        };
        it.each<[string, Planning, string]>([
          [
            "another layer",
            drawn([{ ...drawing, network: "other" }]),
            "play draw: other, not the network's wires",
          ],
          [
            "beside something else",
            drawn([drawing, { diagram: "beside" }]),
            "play draw: a network is drawn alone",
          ],
          [
            "a piece called a square",
            drawn([{ ...drawing, sort: "square" }]),
            "play draw: a piece's sort is its own, not square",
          ],
          [
            "a piece a callout stripes",
            drawn([drawing], slide, {
              help: {
                rules: "",
                controls: "",
                callouts: [
                  {
                    for: "c in cells",
                    marks: { stripes: { one: "{c}" } },
                    says: "{stripes one: it}",
                  },
                ],
              },
            }),
            "play draw: a callout's stripes, which no piece carries",
          ],
          [
            "lines its squares slide too",
            drawn([drawing], { ...slide, squares: true }),
            "play draw: a network's lines slide, by their arrows alone",
          ],
          [
            "a press on its squares",
            drawn([drawing], { tap: "c", does: "flip it" }, tapped),
            "play draw: a network's lines slide, by their arrows alone",
          ],
        ])("refuses %s", (_, d, message) => {
          expect(() => compile(d)).toThrow(message);
        });
      });

      it.each<[string, Planning, string]>([
        [
          "light by what is no view",
          wired({ views: [] }),
          "network: lit by armed, no view of a cell alone",
        ],
        [
          "light by a view of two cells",
          wired({ define: { "armed(a, c)": "value(a) > value(c)" } }),
          "network: lit by armed, no view of a cell alone",
        ],
        ["none stated", wired({ network: undefined }), "network: the game states none"],
        [
          "wires of other values",
          wired({ position: { value: { domain: "range(0, 7)" } } }),
          "network: wires of value, no layer of range(0, 15)",
        ],
        [
          "another table",
          wired({ network: { ...network, across: "over", wraps: "round" } }),
          "network: over, not the one table",
        ],
        [
          "a table of another shape",
          wired({
            space: {
              grid: { w: "w", h: "h" },
              units: [],
              tables: { beside: { of: ["cell"], to: "cell" } },
            },
          }),
          "network: beside, not the one table",
        ],
        [
          "a size of other values",
          wired({ network: { ...network, wraps: "w" } }),
          "network: wraps by w, no size of 0 and 1",
        ],
        [
          "a source that is no cell",
          wired({ network: { ...network, source: "w", wraps: "round" } }),
          "network source: a cell, and this is",
        ],
        [
          "a source by the position",
          wired({
            network: {
              ...network,
              source: "cell(value(cell(0, 0)), 0)",
              wraps: "round",
            },
          }),
          "value",
        ],
        [
          "nothing to shuffle it",
          wired(
            { settings: { round, walls }, finish: ["forall c in cells: value(c) = 0"] },
            {},
            { shuffle: undefined, scramble: { flip: 0.5 } },
          ),
          "deal network: and nothing shuffles it",
        ],
        [
          "a share that is a whole number",
          wired({}, { walls: { ...walls, decimal: undefined } }),
          "deal network: walls is no decimal from 0 to 1",
        ],
        [
          "a share past 1",
          wired({}, { walls: { ...walls, max: 2 } }),
          "deal network: walls is no decimal from 0 to 1",
        ],
        [
          "a decimal nothing reads as a share",
          wired({}, { turns: { ...turns, decimal: true } }),
          "turns: a decimal, and no share of barriers",
        ],
        [
          "a decimal read as a whole number may be",
          wired({}, { walls: { ...walls, fraction: true } }),
          "walls: a decimal has a range, a default and words alone",
        ],
        [
          "a number of moves where the setting is never 0",
          wired({}, { turns: { ...turns, min: 1, default: 1 } }),
          "turns is never 0, and unset",
        ],
        [
          "a number of moves by the position",
          wired({}, {}, { shuffle: { times: "turns", unset: "value(cell(0, 0))" } }),
          "value",
        ],
        [
          "a number of moves and an arrangement",
          wired({}, {}, { arrange: { layer: "value", mend: "odd", swap: "true" } }),
          "turns unset is moves, and a start is arranged",
        ],
      ])("refuses %s", (_, d, message) => {
        expect(() => compile(d)).toThrow(message);
      });

      describe("with its play,", () => {
        const play = {
          gestures: { flip: { tap: "c", does: "flip it" } },
          draw: [{ pair: "shade", first: 1, glyphs: { 0: ".", 1: "#" } }],
          noMistakes: "None can be.",
        };
        const played = (over: object = {}, id: object[] = []): Planning =>
          wired({
            position: { value: wire, shade: { domain: "range(0, 1)" } },
            deal: undefined,
            play: { ...play, ...over },
            settings: { round },
            id: [{ network: "value" }, { bits: "shade", before: "," }, ...id],
          });
        const plain = { boards: ["2x2"] };

        it("is written by one segment, which has its table and its size", () => {
          expect(compile(played(plain))).toContain(
            '{"network":"value","across":"beside","wraps":"round"}',
          );
        });

        it("refuses a segment of another layer", () => {
          const d = played(plain);
          d.id = [{ network: "shade" }, { bits: "value" }];
          expect(() => compile(d)).toThrow("id: network of shade");
        });

        it("offers named lists smallest first, in the order of the lists", () => {
          const boards = { easy: ["2x2", "3x3"], hard: ["2x2r", "3x3r"] };
          const code = compile(played({ boards }));
          const named = [...code.matchAll(/"w":(\d),[^}]*\},"named":"(\w+)"/g)];
          expect(named.map(([, w, name]) => [w, name].join(" "))).toEqual([
            "2 easy",
            "2 hard",
            "3 easy",
            "3 hard",
          ]);
        });

        it("names no board of the list called unnamed, and sorts it with the rest", () => {
          const boards = { easy: ["3x3"], "(unnamed)": ["2x2r"], hard: ["2x2"] };
          const code = compile(played({ boards }));
          const from = code.indexOf('"boards":[');
          const menu = code.slice(from, code.indexOf('"default":', from));
          const offered = [
            ...menu.matchAll(/\{"w":(\d),[^}]*\}(?:,"named":"([^"]+)")?/g),
          ];
          expect(offered.map(([, w, name]) => `${w} ${name ?? "-"}`)).toEqual([
            "2 -",
            "2 hard",
            "3 easy",
          ]);
        });

        it("refuses a board in two lists", () => {
          const boards = { easy: ["2x2"], hard: ["3x3", "2x2"] };
          expect(() => compile(played({ boards }))).toThrow(
            "play boards: 2x2 is offered twice",
          );
        });
      });
    });

    it.each<[string, Planning["settings"], string]>([
      [
        "nothing reads",
        way({ gives: undefined }),
        "way: gives no size, ruleset or variation",
      ],
      ["after a tier", way({ after: "tier" }), "way: after a tier"],
      [
        "beside another ruleset field",
        {
          ...way(),
          how: {
            ...way()?.["way"],
            choices: [
              { name: "Up", code: "u" },
              { name: "Down", code: "v" },
            ],
          },
        } as Planning["settings"],
        "one field of rulesets",
      ],
    ])("a setting %s", (_, settings, message) => {
      expect(() => compile(dealing(undefined, { settings }))).toThrow(message);
    });
  });

  describe("a game listed as a ruleset of another", () => {
    type Catalog = Planning["catalog"];
    // The fixture's game, by another id and with a `catalog:` of its own.
    const played = loadDescriptionFile(ropingYaml, "roping.description.yaml");
    const born = (id: string, catalog: Catalog) =>
      ({ ...played, game: id, catalog }) as PlanningJson;
    const at = (id: string) => `src/games/${id}/${id}.description.yaml`;
    const all = (toy: object, top: object) =>
      new Map([
        [at("top"), top],
        [at("toy"), toy],
      ]) as Parameters<typeof indexFiles>[0];
    const card = (name: string) => ({
      name,
      description: "A toy",
      objective: "Play.",
      collection: "own",
      family: "moves",
    });
    const plain = { name: "Plain", rule: "As it is." };
    const listing = { collection: "own", ruleset: { of: "top", ...plain } };
    const written = (toy: ReturnType<typeof born>, top: ReturnType<typeof born>) => {
      const files = all(toy, top);
      for (const f of files.values()) checkListing(f, files);
      return {
        code: compileSource(at("toy"), files),
        module: gameModule(at("toy"), toy),
        indexes: indexFiles(files),
      };
    };

    it("differs from one with a card in the catalog's entries and nothing else", () => {
      const own = written(born("toy", card("Toy")), born("top", card("Top")));
      const under = written(
        born("toy", listing),
        born("top", { ...card("Top"), ruleset: plain }),
      );
      expect(under.code).toBe(own.code);
      expect(under.module).toEqual(own.module);
      for (const [path, text] of own.indexes)
        if (path === CATALOG) expect(under.indexes.get(path)).not.toBe(text);
        else expect(under.indexes.get(path)).toBe(text);
      expect(under.indexes.get(CATALOG)).toContain('"of": "top"');
    });

    it.each<[string, Catalog, Catalog, string]>([
      [
        "under no game",
        { ...listing, ruleset: { ...listing.ruleset, of: "gone" } },
        card("Top"),
        "a ruleset of gone, which is no game",
      ],
      [
        "under one that is a ruleset too",
        listing,
        { collection: "own", ruleset: { of: "toy", ...plain } },
        "which is itself a ruleset",
      ],
      [
        "beside a puzzle with no name of its own",
        listing,
        card("Top"),
        "other games are its rulesets, so it names its own",
      ],
      [
        "and a card that names its puzzle with none beside it",
        card("Toy"),
        { ...card("Top"), ruleset: plain },
        "names its ruleset, and no game is listed beside it",
      ],
    ])("is refused %s", (_, toy, top, why) => {
      expect(() => written(born("toy", toy), born("top", top))).toThrow(why);
    });

    it("is left out of the indexes with the game it is under", () => {
      const toy = born("toy", listing);
      const indexes = indexFiles(new Map([[at("toy"), toy]]));
      expect(indexes.get(GAMES)).not.toContain("toy");
    });
  });

  it("registers a born one as the engine's planning game", () => {
    const born: Planning = {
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
    const source = "src/games/toy/toy.description.yaml";
    const file = treesOf<PlanningJson>(born);
    const [path, module] = gameModule(source, file) ?? [];
    expect(path).toBe("src/generated/games/toy/toy.game.ts");
    expect(module).toContain(
      'import { positionGame } from "../../../engine/position/game.ts";',
    );
    expect(module).toContain('export const game = positionGame("toy", compiled);');
    expect(() => gameModule("src/games/other/toy.description.yaml", file)).toThrow(
      "src/games/toy/toy.description.yaml",
    );
    const indexes = indexFiles(new Map([[source, file]]));
    expect(indexes.get(GAMES)).toContain('import "./games/toy/toy.game.ts";');
    expect(indexes.get(GAME_LOADERS)).toContain(
      '"toy": () => import("./games/toy/toy.game.ts"),',
    );
    expect(indexes.get(CATALOG)).toContain('"toy": {');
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

describe("what a board of tiles marks", () => {
  const draw = [{ tiles: "plate", sort: "plate" }];
  const on = (gesture: object) =>
    markedOn({
      play: { gestures: { left: gesture }, draw },
    } as unknown as PlanningJson);

  it("is a tile by its number, or a square, and no stripes", () => {
    const tap = on({ tap: "t", does: "slide it" });
    expect(tap).toEqual({
      sort: "plate",
      striped: false,
      squares: true,
      onCells: false,
    });
  });

  it("is a cell, striped or not, where blocks of them turn", () => {
    const back = { move: "right", does: "turn it back" };
    const block = on({ block: "b", side: "n", does: "turn it", back });
    expect(block).toEqual({
      sort: "plate",
      striped: true,
      squares: null,
      onCells: true,
    });
  });
});

describe("a planner of points put anywhere,", () => {
  const webbing = loadDescriptionFile(
    webbingYaml,
    "webbing.description.yaml",
  ) as Planning;
  const hint = webbing.hint as NonNullable<Planning["hint"]>;
  const [first, ...rest] = hint.say;
  const said = (over: object): Planning => ({
    ...webbing,
    hint: { ...hint, say: [{ ...first, ...over }, ...rest] },
  });
  const change = first.terms?.["change"] as object;

  it.each<[string, Planning, string]>([
    [
      "a spot that is no fact of the planner",
      said({ ring: { point: "{point}", spot: "{point}" } }),
      "a spot is given by the planner's fact of spot",
    ],
    [
      "crossings given by the spot",
      said({
        terms: {
          ...first.terms,
          change: { ...change, marks: { outline: { cleared: "spot" } } },
        },
      }),
      "a cleared is given by the planner's fact of crossings",
    ],
    [
      "a clause its term may not say",
      said({ terms: { ...first.terms, change: { ...change, step: "clear" } } }),
      "clear is no step it may say",
    ],
  ])("refuses %s", (_, d, message) => {
    expect(() => compile(d)).toThrow(message);
  });
});
