/**
 * A planning game built from its compiled description: its params, its menu
 * and its game ID on the `stepping` fixture, which has no deal or planner,
 * on `toggling` its rulesets, its deal, its hint and its Solve, and on
 * `tinting` a limit the desc writes, the board lost at it and the blink of
 * the move that loses it, on `scoring` the score the status bar says, and
 * on `seating` a board whose cells are a list.
 */

import { describe, expect, it } from "vitest";
import * as combining from "../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import * as paving from "../../generated/engine/testing/fixtures/paving/paving.compiled.ts";
import * as scoring from "../../generated/engine/testing/fixtures/scoring/scoring.compiled.ts";
import * as seating from "../../generated/engine/testing/fixtures/seating/seating.compiled.ts";
import * as stepping from "../../generated/engine/testing/fixtures/stepping/stepping.compiled.ts";
import * as tinting from "../../generated/engine/testing/fixtures/tinting/tinting.compiled.ts";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
import * as tumbling from "../../generated/engine/testing/fixtures/tumbling/tumbling.compiled.ts";
import { COL_ERROR } from "../color/roles.ts";
import {
  DESC_MALFORMED,
  DESC_TOO_SHORT,
  descBadCharacter,
} from "../contract/desc-error.ts";
import { PUZZLE_NOT_REASONABLE } from "../contract/hint-refusal.ts";
import { GATED, LISTED, sectionState } from "../contract/sections.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import { describeParams } from "../game-id/param-label.ts";
import { rulesetField } from "../game-id/ruleset.ts";
import { randomNew } from "../random/index.ts";
import { type Flash, LOSS_BLINK_S, NO_FLASH, ownFlash } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import type { PositionState } from "./board.ts";
import { decodePosition, encodePosition } from "./desc.ts";
import { positionDeal, positionGame, positionParts } from "./game.ts";
import { rollTables, solidTiles } from "./rolls.ts";
import { SOLIDS, SolidType } from "./solids.ts";

const game = positionParts("stepping", stepping);
const { id } = stepping.play;

describe("a size a planning game's setting gives", () => {
  it("is in its params, and is what the rules read", () => {
    const p = game.decodeParams("3x2b2");
    expect(p.sizes).toEqual({ back: 2 });
    expect(game.encodeParams(p, false)).toBe("3x2b2");
    expect(game.validateParams(game.decodeParams("3x2b3"), false)).not.toBeNull();
    // The piece on the last square but one.
    expect(game.status(game.newState(p, "08,00"))).toBe("solved");
    expect(game.status(game.newState(game.decodeParams("3x2b1"), "08,00"))).toBe(
      "ongoing",
    );
  });
});

describe("a whole planning game", () => {
  const toggle = positionGame("toggling", toggling);
  type State = PositionState<toggling.Position, toggling.Dealt>;
  const boards = toggle.menu?.boards ?? [];

  /** The fewest presses that finish `s`, and how many sets of presses do, by
   * trying every set with the compiled moves. */
  const byTrying = (s: State) => {
    const rules = toggling.rules(
      describedSpace(toggling.units, s.board.w, s.board.h),
      s.board.dealt,
      [],
    );
    const moves = rules.moves(s.position);
    let fewest = Number.POSITIVE_INFINITY;
    let sets = 0;
    for (let set = 0; set < 1 << moves.length; set++) {
      const made = moves.filter((_, i) => (set & (1 << i)) !== 0);
      if (!rules.finished(made.reduce((p, m) => rules.play(p, m), s.position)))
        continue;
      sets++;
      fewest = Math.min(fewest, made.length);
    }
    return { fewest, sets };
  };

  it("offers its rulesets, which a full ID alone writes, the default's too", () => {
    expect(rulesetField(toggle)).not.toBeNull();
    expect(boards.map((p) => toggle.encodeParams(p, true))).toEqual([
      "2x2a",
      "3x1a",
      "3x3g",
    ]);
    expect(boards.map((p) => toggle.encodeParams(p, false))).toEqual([
      "2x2",
      "3x1",
      "3x3",
    ]);
    expect(toggle.decodeParams("4x4")).toEqual(toggle.decodeParams("4x4a"));
    expect(toggle.decodeParams("4x4g")).not.toEqual(toggle.decodeParams("4x4a"));
  });

  it("deals the relation its ruleset's formula gives", () => {
    const { desc } = toggle.newDesc(toggle.decodeParams("2x2a"), randomNew("a"));
    const s = toggle.newState(toggle.decodeParams("2x2a"), desc);
    expect(s.board.dealt.changes).toEqual([[0, 1], [1], [2, 3], [3]]);
  });

  it("grows a relation that is even, in bounds, joined up and all different", () => {
    const p = toggle.decodeParams("4x4g");
    const seen = new Set<string>();
    for (let n = 0; n < 20; n++) {
      const { changes } = toggle.newState(
        p,
        toggle.newDesc(p, randomNew(`grown-${n}`)).desc,
      ).board.dealt;
      seen.add(JSON.stringify(changes));
      expect(new Set(changes.map(String)).size).toBe(16);
      // A member each to start, then `add` more.
      expect(changes.flat().length).toBe(16 + 2 * 16);
      const holders = changes.map(
        (_, d) => changes.filter((s) => s.includes(d)).length,
      );
      expect(Math.max(...holders) - Math.min(...holders)).toBeLessThanOrEqual(1);
      changes.forEach((set, c) => {
        const near = (a: number, b: number) => [
          Math.abs((a % 4) - (b % 4)),
          Math.abs(Math.floor(a / 4) - Math.floor(b / 4)),
        ];
        for (const d of set) expect(Math.max(...near(c, d))).toBeLessThanOrEqual(1);
        const joined = new Set([c]);
        for (let grew = true; grew; ) {
          grew = false;
          for (const d of set)
            if (
              !joined.has(d) &&
              [...joined].some((e) => near(d, e)[0] + near(d, e)[1] === 1)
            ) {
              joined.add(d);
              grew = true;
            }
        }
        expect([...joined].sort((a, b) => a - b)).toEqual(set);
      });
    }
    expect(seen.size).toBe(20);
  });

  it("deals an unfinished board, and plans the fewest compiled moves to its finish", () => {
    let only = 0;
    let several = 0;
    for (const p of [...boards, ...["3x3a", "3x2g"].map((q) => toggle.decodeParams(q))])
      for (let n = 0; n < 12; n++) {
        const { desc } = toggle.newDesc(p, randomNew(`deal-${n}`));
        const start = toggle.newState(p, desc);
        expect(toggle.status(start)).toBe("ongoing");
        expect(toggle.mistakes?.noSolution?.(start)).toBe(false);
        const { fewest, sets } = byTrying(start);
        const plan = toggle.hint.plan(start);
        if (!plan.ok) throw new Error(plan.error.toString());
        expect(plan.steps.length).toBe(fewest);
        let s = start;
        plan.steps.forEach((step, i) => {
          expect(bindingDefects(toggle, s, toggle.newUi(s), step)).toEqual([]);
          if (step.rung === "planned") {
            expect(step.explanation).toContain(`${fewest - i} presses`);
            expect(/the one answer/i.test(step.explanation)).toBe(sets === 1);
            if (sets === 1) only++;
            else several++;
          }
          // Refused unless the compiled rules call it legal.
          s = toggle.executeMove(s, step.move);
          const rest = toggle.hint.plan(s);
          if (rest.ok)
            expect(rest.steps.map((t) => t.move)).toEqual(
              plan.steps.slice(i + 1).map((t) => t.move),
            );
        });
        expect(toggle.status(s)).toBe("solved");

        const solved = toggle.solve(start, start);
        if (!solved.ok) throw new Error("no solution");
        // It lands where the steps did, the positions it passed kept beside.
        expect(toggle.executeMove(start, solved.move)).toEqual({
          ...s,
          via: expect.any(Array),
        });
      }
    // Vacuity: both claims of a planned step were held to the count of sets.
    expect(only).toBeGreaterThan(0);
    expect(several).toBeGreaterThan(0);
  });

  it("keeps a plan only through the move it asks for, made at its square", () => {
    const start = toggle.newState(toggle.decodeParams("2x2a"), "c631,a");
    const plan = toggle.hint.plan(start);
    if (!plan.ok) throw new Error(plan.error.toString());
    const [step] = plan.steps;
    const { c } = step.move as toggling.PressMove;
    const track = (at: number) =>
      toggle.hint.keepTrack({ move: "press", c: at }, step, start);
    expect(track(c)).toBe("completed");
    expect(track((c + 1) % 4)).toBe("off");
    expect(toggle.hint.play.targets?.(start, step.move, step)).toEqual([
      { x: c % 2, y: Math.floor(c / 2) },
    ]);
  });

  it("says where no presses finish a board", () => {
    // No square's set has square 0, which is wrong.
    const s = toggle.newState(toggle.decodeParams("2x2a"), "0631,e");
    expect(toggle.mistakes?.noSolution?.(s)).toBe(true);
    expect(toggle.hint.plan(s)).toEqual({ ok: false, error: PUZZLE_NOT_REASONABLE });
    expect(toggle.solve(s, s)).toEqual({ ok: false, error: NO_SOLUTION });
  });
});

describe("a planning game's proof that a board has no solution", () => {
  it("is there only where a claim or the planner can prove it", () => {
    // Neither fixture makes a claim, and only a planner of presses proves.
    expect([...hauling.deadEnds, ...toggling.deadEnds]).toEqual([]);
    expect(positionGame("toggling", toggling).mistakes?.noSolution).toBeDefined();
    expect(positionGame("hauling", hauling).mistakes?.noSolution).toBeUndefined();
    const claiming = { ...hauling, deadEnds: ["jammed" as never] };
    expect(positionGame("hauling", claiming).mistakes?.noSolution).toBeDefined();
  });

  it("refuses words for a lost board where the planner proves none", () => {
    expect(() => positionGame("hauling", { ...hauling, lost: "Stuck" })).toThrow(
      /its planner proves none/,
    );
    expect(() =>
      positionGame("toggling", { ...toggling, lost: "Stuck" }),
    ).not.toThrow();
  });

  it("refuses a board the planner proves lost in its words, closed on Undo", () => {
    const game = positionGame("combining", {
      ...combining,
      lost: "Nothing left makes it",
    });
    const p = game.decodeParams("6");
    // Five products of 1 leave a lone 1, which makes no 7.
    let s = game.newState(p, "1,1,1,1,1,1=7");
    for (const b of [1, 2, 3, 4, 5])
      s = game.executeMove(s, { move: "multiply", a: 0, b });
    expect(game.mistakes?.noSolution?.(s)).toMatchObject({
      words: { text: "Nothing left makes it. Undo." },
    });
  });
});

describe("a planning game's board turned on its side", () => {
  it("is another board of the game, but for one with a gate", () => {
    const plain = positionParts("hauling", hauling);
    expect(sectionState(plain, "transposeParams").kind).toBe("implemented");
    const { pieces } = hauling.play.draw;
    const play = { ...hauling.play, draw: { pieces: { ...pieces, gate: "wall" } } };
    const gated = positionParts("hauling", { ...hauling, play });
    expect(sectionState(gated, "transposeParams")).toEqual({
      kind: "notApplicable",
      reason: GATED,
    });
  });
});

describe("a board whose cells are a list, on `seating`", () => {
  const seat = positionParts("seating", seating);

  it("offers boards by the setting that gives its length, written bare, named by its words", () => {
    expect(seat.menu.boards.map((p) => seat.encodeParams(p, true))).toEqual([
      "3",
      "5",
      "9",
    ]);
    expect(seat.encodeParams(seat.defaultParams(), true)).toBe("5");
    expect(describeParams(seat, seat.decodeParams("7"))).toBe("7 seats");
    expect(seat.validateParams(seat.decodeParams("12"), true)).not.toBeNull();
  });

  it("is a strip of its length, whose length the rules read, and loads and writes its ID", () => {
    const p = seat.decodeParams("4");
    expect(p).toMatchObject({ w: 4, h: 1 });
    let s = seat.newState(p, "1,0,1,0");
    expect([...s.position.taken]).toEqual([1, 0, 1, 0]);
    expect(
      encodePosition(seating.play.id, 4, { position: s.position, ...s.board }),
    ).toBe("1,0,1,0");
    s = seat.executeMove(s, { move: "leave", a: 0 });
    expect(seat.status(s)).toBe("ongoing");
    s = seat.executeMove(s, { move: "leave", a: 2 });
    expect(seat.status(s)).toBe("solved");
    // The finish counts the empty seats against the length: a shorter
    // length read would leave it unfinished, a longer one never finish.
    expect(seat.status(seat.newState(seat.decodeParams("3"), "0,0,0"))).toBe("solved");
  });

  it("is never turned on its side", () => {
    expect(sectionState(seat, "transposeParams")).toEqual({
      kind: "notApplicable",
      reason: LISTED,
    });
  });
});

describe("a list board of a tiling's tiles, on `paving`", () => {
  const pave = positionParts("paving", paving);

  it("offers its menu's boards, each a strip of its tiles, named by its solid", () => {
    expect(pave.menu.boards.map((p) => pave.encodeParams(p, true))).toEqual([
      "c4x4",
      "t1x2",
      "o2x2",
      "i3x3",
    ]);
    expect(pave.menu.boards.map((p) => p.w)).toEqual([16, 13, 24, 54]);
    expect(pave.menu.boards.map((p) => describeParams(pave, p))).toEqual([
      "Cube",
      "Tetrahedron",
      "Octahedron",
      "Icosahedron",
    ]);
  });

  it("loads a board of its tiles, whose count the rules read", () => {
    const p = pave.decodeParams("t1x2");
    const lit = Array.from({ length: 13 }, (_, i) => (i === 12 ? 1 : 0));
    let s = pave.newState(p, lit.join(","));
    expect(pave.status(s)).toBe("ongoing");
    s = pave.executeMove(s, { move: "out", a: 12 });
    // The finish counts the dark tiles against the tiles: read as any other
    // count, the board would not finish.
    expect(pave.status(s)).toBe("solved");
  });

  it("turns a grid of squares on its side, and not a patch of triangles", () => {
    expect(sectionState(pave, "transposeParams")).toEqual({ kind: "implemented" });
    const turned = pave.transposeParams?.(pave.decodeParams("c3x5")) ?? null;
    expect(turned === null ? null : pave.encodeParams(turned, true)).toBe("c5x3");
    expect(pave.transposeParams?.(pave.decodeParams("i3x3"))).toBeNull();
  });
});

describe("a solid rolled over its tiling, on `tumbling`", () => {
  const tumble = positionParts("tumbling", tumbling);
  const deal = positionDeal(tumbling);

  it("loads a board with the tables its solid's rolls fill, and rolls by them", () => {
    const p = tumble.decodeParams("c4x4");
    let s = tumble.newState(p, "0F00,0");
    const cube = SOLIDS[SolidType.Cube];
    expect(s.board.dealt).toMatchObject(rollTables(solidTiles(cube, 4, 4), cube));
    expect(s.position.paint).toHaveLength(6);
    // Down onto a painted square: the face that comes down takes its paint.
    s = tumble.executeMove(s, { move: "roll", s: 0, r: 3 });
    expect(s.position.at.indexOf(1)).toBe(4);
    expect(s.position.blue[4]).toBe(0);
    expect([...s.position.paint].filter((v) => v === 1)).toHaveLength(1);
  });

  it("refuses a board short of its deal's room, in the deal's words", () => {
    expect(tumble.validateParams(tumble.decodeParams("c2x3"), true)).toBe(
      "The grid is too small to place the solid on an empty square.",
    );
    expect(tumble.validateParams(tumble.decodeParams("o0x3"), true)).toBe(
      "The grid is too small to place all the painted squares.",
    );
  });

  it("deals a face's worth of paint to each class of tile, the solid on a plain one", () => {
    const p = tumble.decodeParams("t1x2");
    const tetra = SOLIDS[SolidType.Tetrahedron];
    const tiles = solidTiles(tetra, 1, 2);
    const rng = randomNew("tumbling");
    for (let n = 0; n < 20; n++) {
      const s = tumble.newState(p, deal(p, rng).desc);
      const painted = tiles.flatMap((t, c) =>
        s.position.blue[c] === 1 ? [t.tetraClass] : [],
      );
      expect(painted.sort()).toEqual([0, 1, 2, 3]);
      expect(s.position.blue[s.position.at.indexOf(1)]).toBe(0);
    }
  });
});

describe("a planning game from its description", () => {
  it("has the menu's boards, and the default it names", () => {
    expect(game.menu.boards.map((p) => game.encodeParams(p, true))).toEqual([
      "3x2b1",
      "3x4b1",
    ]);
    expect(game.encodeParams(game.defaultParams(), true)).toBe("3x4b1");
    expect(game.decodeParams("5x7")).toMatchObject({ w: 5, h: 7 });
  });

  it("loads a game ID and plays it to the finish", () => {
    // The piece on the first square, a pit on the second: `100000,010000`.
    let s = game.newState(game.decodeParams("3x2"), "80,40");
    expect([...s.position.piece]).toEqual([1, 0, 0, 0, 0, 0]);
    expect([...s.position.pit]).toEqual([0, 1, 0, 0, 0, 0]);
    expect(encodePosition(id, 3, { position: s.position, ...s.board })).toBe("80,40");
    for (const [a, b] of [
      [0, 3],
      [3, 4],
      [4, 5],
    ])
      s = game.executeMove(s, { move: "step", a, b });
    expect(game.status(s)).toBe("solved");
    expect(game.statusbarText(s, game.newUi(s))).toBe("Moves: 3");
  });
});

describe("a relation in a planning game's desc", () => {
  const toggle = positionGame("toggling", toggling);

  it.each([
    // Each square's set in turn: `1100 0110 0011 0001`, then `1010`.
    ["2x2", "c631,a", [[0, 1], [1, 2], [2, 3], [3]], [1, 0, 1, 0]],
    // Rows that end inside a digit: `101 010 110`, then `011`.
    ["3x1", "ab0,6", [[0, 2], [1], [0, 1]], [0, 1, 1]],
  ])("is each cell's set, on %s", (params, desc, changes, shade) => {
    const { board, position } = toggle.newState(toggle.decodeParams(params), desc);
    expect(board.dealt).toEqual({ changes });
    expect([...position.shade]).toEqual(shade);
    expect(encodePosition(toggling.play.id, board.w, { position, ...board })).toBe(
      desc,
    );
  });

  it("is what its moves are played by", () => {
    const start = toggle.newState(toggle.decodeParams("2x2"), "c631,a");
    const next = toggle.executeMove(start, { move: "press", c: 1 });
    expect([...next.position.shade]).toEqual([1, 1, 0, 0]);
  });

  it("is refused cut short, or with a bit past its last pair", () => {
    expect(decodePosition(toggling.play.id, { w: 2, h: 2 }, "c63,a").ok).toBe(false);
    expect(decodePosition(toggling.play.id, { w: 3, h: 1 }, "ab1,6").ok).toBe(false);
  });
});

describe("numbered pieces in a planning game's desc", () => {
  const pieces = [{ pieces: "block", main: 1, wall: "ground", gate: "field" }] as const;
  const read = (desc: string, w: number, h = 1) =>
    decodePosition(pieces, { w, h }, desc);

  it("are read as upstream wrote a board of Slide's, and written back", () => {
    const desc = "w7md1a2w2d5d1a2w2a4w2d6ad6efewd6d6aefew6";
    const board = read(desc, 6, 7);
    if (!board.ok) throw new Error(board.error);
    const { position } = board.value;
    const rows = (layer: Int32Array | Float64Array) =>
      Array.from({ length: 7 }, (_, y) => [...layer.slice(6 * y, 6 * y + 6)].join(" "));
    expect(rows(position["block"])).toEqual([
      "0 0 0 0 0 0",
      "0 1 1 2 3 0",
      "0 1 1 4 5 0",
      "0 6 7 8 9 0",
      "0 6 10 8 0 0",
      "0 6 10 11 0 0",
      "0 0 0 0 0 0",
    ]);
    expect(rows(position["ground"])).toEqual([
      "1 1 1 1 1 1",
      "1 0 0 0 0 1",
      "1 0 0 0 0 1",
      "1 0 0 0 0 1",
      "1 0 0 0 0 0",
      "1 0 0 0 0 0",
      "1 1 1 1 1 1",
    ]);
    const gate = [...position["field"]].flatMap((v, c) => (v === 1 ? [c] : []));
    expect(gate).toEqual([29, 35]);
    expect(encodePosition(pieces, 6, board.value)).toBe(desc);
  });

  it("are read whether a run is counted or written out", () => {
    expect(read("maaee", 5)).toEqual(read("ma2e2", 5));
  });

  it.each([
    ["no main piece", "a2e2", "no main piece"],
    ["two main pieces", "m2e2", "more than one main piece"],
    ["a count of one", "me1e2", "out of range"],
    ["a run past the board", "me4", "too long"],
    ["more cells after the board", "me3e", "too long"],
    ["fewer cells than the board", "me2", "too short"],
    ["a cell that follows none", "d1me2", DESC_MALFORMED],
    ["a cell that follows an empty one", "emed1", DESC_MALFORMED],
    ["two cells that follow one", "md1d2e", DESC_MALFORMED],
    ["a gate under a later cell", "mfd1e2", descBadCharacter("d")],
  ])("are refused with %s", (_, desc, message) => {
    const board = read(desc, 4);
    expect(board.ok ? "read" : board.error).toContain(message);
  });

  it("are refused with a letter the description gives no layer", () => {
    for (const desc of ["mae2", "awe2", "fae3"])
      expect(decodePosition([{ pieces: "block" }], { w: 4, h: 1 }, desc).ok).toBe(
        false,
      );
    expect(decodePosition([{ pieces: "block" }], { w: 4, h: 1 }, "ad1ae").ok).toBe(
      true,
    );
  });
});

describe("a cell and a number in a planning game's desc", () => {
  const segments = [
    { bits: "wall" },
    { at: "goal", before: ",", once: 1 },
    { number: "par", before: ",", optional: true },
  ] as const;
  const size = { w: 3, h: 2 };
  const read = (desc: string) => decodePosition(segments, size, desc);

  it.each([
    ["80,2,1,14", 5, 14],
    ["80,1,0,0", 1, 0],
    ["80,0,1", 3, null],
  ])("are read from %s, and written back", (desc, cell, par) => {
    const start = read(desc);
    if (!start.ok) throw new Error(start.error);
    expect(start.value.position["goal"].indexOf(1)).toBe(cell);
    expect(start.value.position["goal"].filter((v) => v !== 0)).toHaveLength(1);
    expect(start.value.par).toBe(par);
    expect(encodePosition(segments, size.w, start.value)).toBe(desc);
  });

  it.each([
    ["a column past the last", "80,3,0"],
    ["a row past the last", "80,0,2"],
    ["no row", "80,1"],
    ["nothing after the number's comma", "80,1,1,"],
    ["a number past the most", "80,1,1,1000001"],
    ["more after the number", "80,1,1,4,"],
  ])("are refused with %s", (_, desc) => {
    expect(read(desc).ok).toBe(false);
  });

  it("are refused without the number, where it is not optional", () => {
    const [bits, at] = segments;
    const always = [bits, at, { number: "par", before: "," }] as const;
    expect(decodePosition(always, size, "80,1,1").ok).toBe(false);
    const start = decodePosition(always, size, "80,1,1,6");
    if (!start.ok) throw new Error(start.error);
    expect(() => encodePosition(always, 3, { ...start.value, par: null })).toThrow(
      "no par",
    );
  });
});

describe("the status bar of a board shuffled by a number of moves", () => {
  const shuffles = {
    kind: "number",
    id: "shuffles",
    letter: "m",
    kw: "shuffles",
    name: "Shuffles",
    doc: "How many moves mix the board.",
    min: 0,
    default: 0,
    brief: true,
    omitted: true,
  } as const;
  const mixed = positionParts("stepping", {
    ...stepping,
    play: {
      ...stepping.play,
      settings: [...stepping.play.settings, shuffles],
      shuffles: "shuffles",
    },
  });

  it.each([
    ["3x2b2m7", "Moves: 0 (target 7)"],
    ["3x2b2", "Moves: 0"],
  ])("gives the number as the target, and nothing for none: %s", (id, said) => {
    const s = mixed.newState(mixed.decodeParams(id), "80,00");
    expect(mixed.statusbarText(s, mixed.newUi(s))).toBe(said);
  });
});

describe("a menu whose boards are in named lists", () => {
  it("calls each its size and its list's name, and no other board", () => {
    const boards = [
      { w: 3, h: 2, sizes: { back: 1 }, named: "easy" },
      { w: 3, h: 2, sizes: { back: 2 }, named: "hard" },
    ];
    const named = positionParts("stepping", {
      ...stepping,
      play: { ...stepping.play, boards },
    });
    const { title } = named.menu;
    const called = (id: string) => title?.(named.decodeParams(id));
    expect(named.menu.boards.map((p) => title?.(p))).toEqual(["3x2 easy", "3x2 hard"]);
    expect(called("3x4b1")).toBeNull();
    expect(game.menu.title).toBeUndefined();
  });
});

describe("a list of values from 1", () => {
  const segments = [{ list: "drum", from: 1 }] as const;
  const size = { w: 2, h: 2 };

  it("is read and written back", () => {
    const start = decodePosition(segments, size, "4,1,3,2");
    if (!start.ok) throw new Error(start.error);
    expect([...start.value.position["drum"]]).toEqual([4, 1, 3, 2]);
    expect(encodePosition(segments, size.w, start.value)).toBe("4,1,3,2");
  });

  it.each(["0,1,2,3", "5,1,2,3", "1,1,2,3"])("is refused as %s", (desc) => {
    expect(decodePosition(segments, size, desc).ok).toBe(false);
  });
});

describe("a planning game's desc", () => {
  it.each([
    ["cut short", "80,4", DESC_TOO_SHORT],
    ["with no piece", "00,40", DESC_MALFORMED],
    ["with two pieces, where the layer holds one", "c0,40", DESC_MALFORMED],
  ])("is refused %s", (_, desc, error) => {
    expect(decodePosition(id, { w: 3, h: 2 }, desc)).toEqual({ ok: false, error });
  });

  it.each([
    ["a set bit past the board", "81,40"],
    ["no separator", "8040"],
    ["more after the board", "80,400"],
    ["an uppercase digit", "80,4A"],
  ])("is refused with %s", (_, desc) => {
    expect(decodePosition(id, { w: 3, h: 2 }, desc).ok).toBe(false);
  });
});

describe("a limit the desc writes, on `tinting`", () => {
  const tint = positionParts("tinting", tinting);
  const read = (params: string, desc: string) =>
    tint.newState(tint.decodeParams(params), desc);
  // Two squares, one press from flat; the limit, one press.
  const start = read("2x1c3", "20,1");
  const missed = tint.executeMove(start, { move: "press", c: 1 });

  it("is said beside the moves, and the board is lost at it", () => {
    expect(tint.statusbarText(start, tint.newUi(start))).toBe("Moves: 0 (limit 1)");
    expect(tint.status(missed)).toBe("lost");
    const ui = tint.newUi(missed);
    expect(tint.statusbarText(missed, ui)).toBe("Moves: 1 (limit 1)");
    // A lost board takes no move.
    expect(() => tint.executeMove(missed, { move: "press", c: 0 })).toThrow(
      "unrecognized",
    );
  });

  it("blinks the board on the move that loses it, and on no other", () => {
    const won = tint.executeMove(start, { move: "press", c: 0 });
    expect(tint.flashLength(start, missed, 1)).toBe(LOSS_BLINK_S);
    expect(tint.flashLength(start, won, 1)).toBe(0);
    // Undone, the loss is taken back.
    expect(tint.flashLength(missed, start, -1)).toBe(0);
    // A board lost already is not lost again.
    expect(tint.flashLength(missed, missed, 1)).toBe(0);
  });

  it("blinks in the error color on its first and third beats", () => {
    const ds = tint.newDrawState(missed, 48);
    const errors = (flash: Flash) => {
      const dr = new RecordingDrawing(tint.colors(DEFAULT_BACKGROUND));
      tint.redraw(dr, ds, {
        prev: null,
        state: missed,
        dir: 1,
        ui: tint.newUi(missed),
        animTime: 0,
        flash,
      });
      return dr.ops.filter((o) => o.op === "rect" && o.color === COL_ERROR).length;
    };
    const beat = LOSS_BLINK_S / 3;
    expect(errors(NO_FLASH)).toBe(0);
    expect(errors(ownFlash(beat / 2))).toBe(2);
    expect(errors(ownFlash(beat * 1.5))).toBe(0);
    expect(errors(ownFlash(beat * 2.5))).toBe(2);
    expect(errors(NO_FLASH)).toBe(0);
  });
});

describe("a score of the board, on `scoring`", () => {
  const scored = positionParts("scoring", scoring);

  it("is said after the moves, as the moves add to it", () => {
    // Three squares of color 1 and two of color 2: under (n-1)², taking the
    // first color scores 4, and the second 1.
    const start = scored.newState(scored.decodeParams("3x2c3s1"), "1,1,2,1,2,3");
    const bar = (s: typeof start) => scored.statusbarText(s, scored.newUi(s));
    expect(bar(start)).toBe("Moves: 0   Score: 0");
    const once = scored.executeMove(start, { move: "take", s: 0 });
    const twice = scored.executeMove(once, { move: "take", s: 2 });
    expect(bar(once)).toBe("Moves: 1   Score: 4");
    expect(bar(twice)).toBe("Moves: 2   Score: 5");
    // Under (n-2)², the same first color scores 1.
    const sub2 = scored.newState(scored.decodeParams("3x2c3s2"), "1,1,2,1,2,3");
    expect(bar(scored.executeMove(sub2, { move: "take", s: 0 }))).toBe(
      "Moves: 1   Score: 1",
    );
  });
});
