/**
 * The start a deal sprinkles, on the `gliding` fixture: counts of walls,
 * stops and mines over the board, the ball on a stop square, and gems on the
 * squares where the ball can go and come back from.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { seeded } from "../testing/dealt.ts";
import type { PositionState } from "./board.ts";
import { positionGame } from "./game.ts";
import { farthest, type Sprinkle, sprinkled, sprinkleRoom } from "./sprinkle.ts";

const game = positionGame("gliding", gliding);
type State = PositionState<gliding.Position, gliding.Dealt>;

const SIZES: readonly (readonly [number, number])[] = [
  [5, 5],
  [8, 6],
  [12, 9],
];
const FLOOR = 0;
const GEM = 1;
const MINE = 2;
const STOP = 3;
const WALL = 4;
const DIRS = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

const dealt = (w: number, h: number, seed: string): State => {
  const p = game.decodeParams(`${w}x${h}`);
  return seeded(game, p, seed).state as State;
};

/** The squares a gem could lie on and the ball still come back to where it
 * started, by a search over a square and the way the ball is going, written
 * with no reference to the description's own: the states the ball can come to
 * from the start, and those it can go on from to the start. */
function roundTrip(kind: Int32Array, w: number, h: number, start: number): number[] {
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? WALL : kind[y * w + x];
  // A state is a square and a way. It is at rest where the square stops it or
  // a wall is next, and then it may turn to any way; else it goes on.
  const next = (s: number): number[] => {
    const [c, d] = [Math.floor(s / 8), s % 8];
    const [x, y] = [c % w, Math.floor(c / w)];
    const here = at(x, y);
    if (here === WALL || here === MINE) return [];
    const out: number[] = [];
    const [dx, dy] = DIRS[d];
    const ahead = at(x + dx, y + dy);
    if (here === STOP || ahead === WALL)
      for (let e = 0; e < 8; e++) out.push(c * 8 + e);
    if (ahead !== WALL && ahead !== MINE) out.push((c + dy * w + dx) * 8 + d);
    return out;
  };
  const reach = (from: number[], step: (s: number) => number[]): Set<number> => {
    const seen = new Set(from);
    for (const s of seen) for (const t of step(s)) seen.add(t);
    return seen;
  };
  const states = Array.from({ length: 8 * w * h }, (_, s) => s);
  const back = (t: number): number[] => states.filter((s) => next(s).includes(t));
  const origin = Array.from({ length: 8 }, (_, d) => start * 8 + d);
  const forth = reach(origin, next);
  const home = reach(origin, back);
  return Array.from({ length: w * h }, (_, c) => c).filter(
    (c) =>
      kind[c] === FLOOR &&
      DIRS.some((_, d) => forth.has(c * 8 + d) && home.has(c * 8 + d)),
  );
}

describe("a start sprinkled", () => {
  it("has a fifth each of walls, stops and mines, a ball on a stop, and a fifth of gems", () => {
    for (const [w, h] of SIZES)
      for (let n = 0; n < 5; n++) {
        const { position } = dealt(w, h, `sprinkled ${w} ${n}`);
        const fifth = Math.floor((w * h) / 5);
        const count = (v: number) => position["kind"].filter((k) => k === v).length;
        expect(count(WALL)).toBe(fifth);
        expect(count(MINE)).toBe(fifth);
        expect(count(STOP)).toBe(fifth);
        expect(count(GEM)).toBe(fifth);
        expect(position["ball"].filter((b) => b === 1)).toHaveLength(1);
        expect(position["kind"][position["ball"].indexOf(1)]).toBe(STOP);
      }
  });

  it("puts every gem where the ball can go and come back from", () => {
    let gems = 0;
    for (const [w, h] of SIZES)
      for (let n = 0; n < 4; n++) {
        const { position } = dealt(w, h, `round ${w} ${n}`);
        const bare = position["kind"].map((k) => (k === GEM ? FLOOR : k));
        const allowed = new Set(roundTrip(bare, w, h, position["ball"].indexOf(1)));
        for (const [c, k] of position["kind"].entries())
          if (k === GEM) {
            gems++;
            expect(allowed.has(c)).toBe(true);
          }
      }
    expect(gems).toBeGreaterThan(50);
  });

  it("leaves no square far from one a gem could be on", () => {
    for (let n = 0; n < 10; n++) {
      const { position } = dealt(12, 9, `spread ${n}`);
      const bare = position["kind"].map((k) => (k === GEM ? FLOOR : k));
      const near = roundTrip(bare, 12, 9, position["ball"].indexOf(1));
      expect(farthest(12, 9, near)).toBeLessThanOrEqual(3);
    }
  });

  it("is a board Solve finishes, whatever its size", () => {
    for (const [w, h] of SIZES) {
      const s = dealt(w, h, `solved ${w}`);
      expect(game.solve(s, s)).not.toHaveProperty("error");
    }
  });

  it("is dealt from the seed alone", () => {
    expect(dealt(8, 6, "same").position).toEqual(dealt(8, 6, "same").position);
    expect(dealt(8, 6, "same").position).not.toEqual(dealt(8, 6, "other").position);
  });
});

describe("the farthest a cell is from the nearest of some", () => {
  it("counts a step to any of the eight neighbors as one", () => {
    expect(farthest(5, 5, [12])).toBe(2);
    expect(farthest(5, 5, [0])).toBe(4);
    expect(farthest(5, 1, [0, 4])).toBe(2);
  });

  it("is endless where there are none to go from", () => {
    expect(farthest(3, 3, [])).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("the cells a start fills with its value", () => {
  /** A start on a row of `w` squares: some walls, the ball on the last square, and gems where `where` holds, which it reads a call
   * at a time. */
  const row = (
    w: number,
    where: (call: number) => number[],
    keep = [2, 3],
    walls = 1,
    gems = 1,
  ) => {
    let calls = 0;
    const start: Sprinkle<Layers, object> = {
      sprinkle: "kind",
      counts: () => [[4, walls]],
      once: { layer: "ball", on: (p) => [p["kind"].length - 1] },
      spread: false,
      faces: () => ({}),
      fill: {
        value: 1,
        count: () => gems,
        where: () => where(calls++),
        near: keep[0],
        patience: keep[1],
      },
      room: null,
    };
    const p = sprinkled(start, describedSpace([], w, 1), {}, randomNew("row"));
    return { p, calls };
  };

  it("are bare squares, though the cells it is given are not all", () => {
    for (let n = 0; n < 20; n++) {
      const { p } = row(4, () => [0, 1, 2, 3], [9, 1]);
      expect(p["kind"].filter((k) => k === 1)).toHaveLength(1);
      expect(p["kind"].filter((k) => k === 4)).toHaveLength(1);
      expect(p["kind"][p["ball"].indexOf(1)]).not.toBe(1);
    }
  });

  it("are enough, or the board is dealt again", () => {
    const { p, calls } = row(6, (call) => (call < 3 ? [1] : [1, 2, 3]), [9, 1], 0, 2);
    expect(calls).toBe(4);
    expect(p["kind"].filter((k) => k === 1)).toHaveLength(2);
  });

  it("are as near every square as asked, the distance a step more each time the boards are refused", () => {
    // From the first of 9 squares, the last is 8 away: 2, 3, ... 8 is six
    // steps more, after three boards each.
    const { calls } = row(9, () => [0], [2, 3], 0);
    expect(calls).toBe(3 * 6 + 1);
  });
});

describe("counts spread over classes of tile", () => {
  /** Two of value 1 and four of value 2 spread over `classes` on a row of
   * cells, the token on a cell that holds 0. */
  const start: Sprinkle<Layers, object> = {
    sprinkle: "kind",
    counts: () => [
      [1, 2],
      [2, 4],
    ],
    spread: true,
    faces: () => ({ paint: new Int32Array(3) }),
    once: {
      layer: "at",
      on: (p) => [...p["kind"].keys()].filter((c) => p["kind"][c] === 0),
    },
    fill: null,
    room: { counts: "Too few of a class.", once: "No cell left.", doc: "" },
  };
  const row = (n: number) => describedSpace([], n, 1);
  const classes = { of: [0, 1, 0, 1, 0, 1, 0, 1], count: 2 };

  it("give each class its share of each count, the token on a cell left 0", () => {
    const rng = randomNew("spread");
    for (let n = 0; n < 30; n++) {
      const p = sprinkled(start, row(8), {}, rng, classes);
      for (const k of [0, 1]) {
        const own = classes.of.flatMap((c, i) => (c === k ? [p["kind"][i]] : []));
        expect(own.filter((v) => v === 1)).toHaveLength(1);
        expect(own.filter((v) => v === 2)).toHaveLength(2);
      }
      expect(p["kind"][p["at"].indexOf(1)]).toBe(0);
      expect([...p["paint"]]).toEqual([0, 0, 0]);
    }
  });

  it("refuse a board with a class short of its share, or no cell left over", () => {
    expect(sprinkleRoom(start, row(8), {}, classes)).toBeNull();
    expect(
      sprinkleRoom(start, row(8), {}, { of: [0, 0, 0, 0, 0, 0, 1, 1], count: 2 }),
    ).toBe("Too few of a class.");
    expect(sprinkleRoom(start, row(6), {}, { of: [0, 1, 0, 1, 0, 1], count: 2 })).toBe(
      "No cell left.",
    );
    const unspread = { ...start, spread: false };
    expect(sprinkleRoom(unspread, row(5), {}, null)).toBe("Too few of a class.");
    expect(sprinkleRoom(unspread, row(7), {}, null)).toBeNull();
  });

  it("is refused where a count does not divide among the classes", () => {
    expect(() =>
      sprinkled(start, row(9), {}, randomNew("thirds"), {
        of: [0, 1, 2, 0, 1, 2, 0, 1, 2],
        count: 3,
      }),
    ).toThrow(/unevenly/);
  });
});
