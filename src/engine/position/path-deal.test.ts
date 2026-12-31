/** The start a deal lays, and the refusal of a board whose paths cannot all
 * leave, on the `departing` fixture. */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { DESC_NO_SOLUTION, loadVerdict } from "../contract/desc-error.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { encodePosition } from "./desc.ts";
import { positionGame, positionParts } from "./game.ts";
import { type Lay, laidStart } from "./path-deal.ts";
import { leavingLine, pathCells, pathsLeft } from "./paths.ts";

const { start, play } = departing;
const game = positionParts("departing", departing);
/** The fixture as a game whose player marks nothing. */
const { waits: _, ...unmarkedPlay } = play;
const unmarked = {
  ...departing,
  play: { ...unmarkedPlay, noMistakes: "None can be." },
};
type Position = departing.Position;

const boardOf = (w: number, h: number) => {
  const sp = describedSpace([], w, h);
  return { sp, rules: departing.rules(sp, {}, []) };
};

const deal = (
  w: number,
  h: number,
  seed: string,
  over: Partial<Lay<Position, departing.Dealt>> = {},
): Position => {
  const { sp, rules } = boardOf(w, h);
  const laid = laidStart({ ...start, ...over }, rules, sp, {}, randomNew(seed));
  return laid as Position;
};

const BOARDS = [
  [2, 2],
  [5, 5],
  [6, 9],
  [12, 10],
].flatMap(([w, h]) =>
  Array.from({ length: 10 }, (_, k) => ({ w, h, seed: `laid ${k}` })),
);

describe("paths laid", () => {
  it("are emptied by any of the moves that take one off, in any order", () => {
    let pulled = 0;
    let blocked = 0;
    for (const { w, h, seed } of BOARDS) {
      const { rules } = boardOf(w, h);
      const order = randomNew(`order ${seed}`);
      let p = deal(w, h, seed);
      expect(rules.finished(p)).toBe(false);
      while (!rules.finished(p)) {
        const moves = rules.moves(p);
        const clear = moves.filter((m) => m.move === "send");
        blocked += moves.length - clear.length;
        expect(clear, `${w}x${h} ${seed}`).not.toEqual([]);
        p = rules.play(p, clear[randomUpto(order, clear.length)]);
        pulled++;
      }
    }
    expect(pulled).toBeGreaterThan(BOARDS.length);
    // Boards on which nothing waited would pass the rest.
    expect(blocked).toBeGreaterThan(pulled);
  });

  it("load as they were dealt", () => {
    for (const { w, h, seed } of BOARDS) {
      const position = deal(w, h, seed);
      const desc = encodePosition(play.id, w, { position, dealt: {} });
      const params = game.decodeParams(`${w}x${h}`);
      expect(
        loadVerdict(
          { ...game, deal: { finishesByDeduction: () => true } },
          params,
          desc,
        ),
      ).toBeNull();
      const loaded = game.newState(params, desc).position;
      expect(loaded.way).toEqual(position.way);
      expect(loaded.engine).toEqual(position.engine);
      expect(loaded.crash.some((v) => v !== 0)).toBe(false);
    }
  });

  it("cover most of the board, and are no longer than the longest", () => {
    const lengths = new Set<number>();
    for (const { w, h, seed } of BOARDS.filter((b) => b.w > 2)) {
      const position = deal(w, h, seed);
      const paths = [...pathCells(start.lay, position, w).values()];
      for (const cells of paths) lengths.add(cells.length);
      const covered = paths.reduce((sum, cells) => sum + cells.length, 0);
      expect(covered / (w * h), `${w}x${h} ${seed}`).toBeGreaterThan(0.8);
    }
    expect([...lengths].sort()).toEqual([2, 3, 4, 5, 6]);
  });

  it("throw where the way out is not the rules' own", () => {
    // With no way out, nothing is kept from blocking anything.
    expect(() => {
      for (const { w, h, seed } of BOARDS) deal(w, h, seed, { out: () => [] });
    }).toThrow("the paths laid cannot all leave");
  });
});

describe.each([
  ["with marks", game],
  ["with none", positionParts("unmarked", unmarked)],
])("a desc of paths that cannot all leave, in a game %s", (_, on) => {
  const verdict = (desc: string, params: string) =>
    loadVerdict(
      { ...on, deal: { finishesByDeduction: () => true } },
      on.decodeParams(params),
      desc,
    );

  it.each([
    ["two that face each other", "rRLl4", "4x2"],
    // Each engine points at the next train, round the middle square.
    ["a circle of four", "rRdU1DuLl", "3x3"],
    // It turns back on itself, and points at its own last square.
    ["one on its own way out", "dllR1u", "3x2"],
    ["two that face each other, beside one that is clear", "rRLlrR2", "4x2"],
  ])("is refused: %s", (_, desc, params) => {
    expect(verdict(desc, params)).toBe(DESC_NO_SOLUTION);
  });

  it("is not one whose paths wait in a line", () => {
    expect(verdict("rRrR4", "4x2")).toBeNull();
  });
});

describe("a board of paths", () => {
  it("says it has no solution in one way: by Solve, where the player marks it", () => {
    expect(game.mistakes?.noSolution).toBeUndefined();
    expect(game.mistakes?.find).toBeDefined();
  });

  it("is not one with no solution for being lost since it was dealt", () => {
    const on = positionParts("unmarked", unmarked);
    const s = on.newState(on.decodeParams("4x2"), "rRrR4");
    const lost = on.executeMove(s, { move: "collide", a: 1 });
    expect(on.status(lost)).toBe("lost");
    expect(on.mistakes?.noSolution?.(lost)).toBe(false);
  });

  it("is refused in a whole game, whose own deals load, with a planner's proof too", () => {
    // The fixture has no planner. This one is never asked for a line: its game
    // has a claim, so its planner has a proof of its own, which never holds.
    const planned = {
      ...unmarked,
      planner: hauling.planner,
      say: hauling.say,
      voice: hauling.voice,
      rungs: hauling.rungs,
      deadEnds: ["jammed"],
      play: { ...unmarked.play, hintMarks: {} },
    };
    const whole = positionGame("departing", planned as never);
    const p = whole.decodeParams("6x9");
    expect(loadVerdict(whole, p, whole.newDesc(p, randomNew("whole")).desc)).toBeNull();
    expect(loadVerdict(whole, whole.decodeParams("4x2"), "rRLl4")).toBe(
      DESC_NO_SOLUTION,
    );
    // The planner's Solve would give journeys, which no path makes.
    const s = whole.newState(whole.decodeParams("4x2"), "rRrR4");
    expect(whole.solve(s, s)).toEqual({
      ok: true,
      move: {
        line: [
          { move: "send", a: 3 },
          { move: "send", a: 1 },
        ],
      },
    });
  });

  it("has no line, where one that can has each of its paths once", () => {
    const { rules } = boardOf(4, 2);
    const s = game.newState(game.decodeParams("4x2"), "rRrR4");
    const left = (p: typeof s.position) => pathsLeft(start.lay, p);
    expect(leavingLine("send", left, rules, s.position)).toEqual([
      { move: "send", a: 3 },
      { move: "send", a: 1 },
    ]);
  });
});
