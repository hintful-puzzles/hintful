/** What a frame of a board of ropes shows: glides that start from the screen
 * and never jump, an end pulled by a drag, and the order ropes are painted. */

import { describe, expect, it } from "vitest";
import { lengthTo, lineDist2 } from "../../board/plane.ts";
import type { Point } from "../../contract/types.ts";
import { randomNew } from "../../random/index.ts";
import { randomlyMoved, ropeBoard } from "../../testing/ropes.ts";
import type { HookedBoard } from "./board.ts";
import { endAt, layered, type Piece, stretch } from "./layering.ts";
import { moveEnd, takenOut } from "./moves.ts";
import {
  alongLegs,
  CARRY_TIME,
  Glide,
  type Picture,
  pictureOf,
  pulledTo,
  SETTLE_TIME,
  type Shown,
  wayOf,
} from "./picture.ts";
import { resampled } from "./tween.ts";

const TS = 40;
const pixel = (p: Point): Point => ({ x: p.x * TS, y: p.y * TS });
const HOOK = ropeBoard(
  4,
  4,
  [
    [0, 3, { x: 1.5, y: 1.75 }],
    [12, 15, { x: 1.5, y: 1.3 }],
  ],
  "10",
);

/** The most any point of a rope lies from where it did, told by how far along
 * its rope it is. */
function jump(p: Picture, q: Picture): number {
  let most = 0;
  p.lines.forEach((l, a) => {
    const m = q.lines[a];
    if (l === null || m === null) return;
    const [s, t] = [resampled(l), resampled(m)];
    for (const [i, v] of s.entries())
      most = Math.max(most, Math.hypot(v.x - t[i].x, v.y - t[i].y));
  });
  return most;
}

/** Boards one after another, played at random. */
function games(name: string, n: number): HookedBoard[] {
  const rng = randomNew(name);
  let board = ropeBoard(
    5,
    5,
    [
      [0, 24],
      [4, 20],
      [2, 22],
      [10, 14],
    ],
    "010110",
  );
  return Array.from({ length: n }, () => {
    board = randomlyMoved(board, rng);
    return board;
  });
}

describe("a glide", () => {
  it("leaves what the screen shows and comes to the board, with no jump on the way", () => {
    const boards = games("glide", 30);
    for (const [i, board] of boards.slice(1).entries()) {
      const [from, to] = [boards[i], board].map((b) => pictureOf(b, pixel, null));
      const way = new Glide(from, to);
      const whole = jump(from, to);
      let last = way.at(0);
      expect(last).toBe(from);
      for (let k = 1; k <= 20; k++) {
        const now = way.at(k / 20);
        // A place is told by how far along its rope it is, which the rope's
        // length on the way moves: by 1.4 pixels at most in 7,980 steps.
        expect(jump(last, now)).toBeLessThan(whole / 20 + 4);
        last = now;
      }
      expect(last).toBe(to);
    }
  });

  it("keeps who lies over at a hook that the glide does not undo", () => {
    const moved = pictureOf(HOOK, (p) => ({ x: p.x * TS + 9, y: p.y * TS }), null);
    const way = new Glide(pictureOf(HOOK, pixel, null), moved);
    for (const f of [0, 0.2, 0.5, 0.8, 1])
      expect(way.at(f).meets.map((m) => m.over)).toEqual([true, false]);
  });

  it("may start in the middle of another", () => {
    const [a, b, c] = games("again", 3).map((x) => pictureOf(x, pixel, null));
    const half = new Glide(a, b).at(0.4);
    expect(jump(half, new Glide(half, c).at(0.01))).toBeLessThan(4);
  });

  it("takes a rope off by thinning it into its middle", () => {
    const off = { ...HOOK, ropes: [HOOK.ropes[0], null], crossings: [] };
    const way = new Glide(pictureOf(HOOK, pixel, null), pictureOf(off, pixel, null));
    expect([0, 0.5, 0.9].map((f) => way.at(f).sizes[1])).toEqual([
      1,
      0.5,
      expect.closeTo(0.1, 9),
    ]);
  });
});

describe("the way a move is shown", () => {
  /** The hook, and it let go: the first rope's end carried across to hole 14. */
  const move = { rope: 0, end: 0, to: 14 } as const;
  const after = moveEnd(HOOK, move) as HookedBoard;
  const [held, loose] = [HOOK, after].map((b) => pictureOf(b, pixel, null));
  const way = (from: Partial<Shown> = {}) =>
    wayOf(
      { before: HOOK, after, undone: false, shown: held, resting: true, ...from },
      loose,
      pixel,
    );
  const whole = CARRY_TIME + SETTLE_TIME;

  it("carries the end there first, the rope it held as it lay, and then has both at rest", () => {
    const legs = way();
    for (const t of [0, 0.5, 0.99].map((f) => f * CARRY_TIME))
      expect(alongLegs(legs, t).lines[1]).toEqual(held.lines[1]);
    expect(alongLegs(legs, CARRY_TIME).lines[0]?.[0]).toEqual(loose.lines[0]?.[0]);
    expect(alongLegs(legs, whole)).toEqual(loose);
  });

  it("is shown the other way round where it is undone", () => {
    const back = { undone: true, shown: loose };
    const legs = wayOf({ before: HOOK, after, resting: true, ...back }, held, pixel);
    expect(alongLegs(legs, 0)).toEqual(loose);
    // The rope it held bends first, and then lies still as the end goes home.
    for (const t of [0.01, 0.5, 1].map((f) => SETTLE_TIME + f * CARRY_TIME))
      expect(alongLegs(legs, t).lines[1]).toEqual(held.lines[1]);
    expect(alongLegs(legs, whole).lines).toEqual(held.lines);
  });

  it("comes to rest at once from where a drag has the end", () => {
    const shown = pictureOf(HOOK, pixel, { rope: 0, end: 0, at: { x: 1.8, y: 3 } });
    const legs = way({ shown, resting: false });
    expect(legs.map((l) => l.time)).toEqual([SETTLE_TIME]);
    expect(alongLegs(legs, 0)).toEqual(shown);
  });

  it("takes a rope out before those it held stir", () => {
    const out = takenOut(HOOK, 0);
    const to = pictureOf(out, pixel, null);
    const legs = wayOf(
      { before: HOOK, after: out, undone: false, shown: held, resting: true },
      to,
      pixel,
    );
    const half = alongLegs(legs, CARRY_TIME / 2);
    expect(half.sizes).toEqual([0.5, 1]);
    // Its points are spread anew along the line it lies on.
    for (const p of half.lines[1] ?? [])
      expect(lineDist2(p, held.lines[1] as Point[])).toBeLessThan(0.01);
    expect(alongLegs(legs, whole)).toEqual(to);
  });
});

describe("an end a drag pulls", () => {
  const pull = (at: Point) => pictureOf(HOOK, pixel, { rope: 0, end: 0, at });

  it("moves its own stretch alone, over everything, the rest as it lies", () => {
    const at = { x: 0.2, y: 2.6 };
    const { lines, meets } = pull(at);
    expect(lines[0]?.[0]).toEqual(pixel(at));
    // The stretch over the left leg; past the bend the hook still under.
    const own = meets.filter((m) => m.a === 0 && m.b === 1).sort((p, q) => p.x - q.x);
    expect(own[0].over).toBe(true);
    expect(own[own.length - 1].over).toBe(false);
  });

  it("stays in its hole until the pointer leaves it, and never jumps to it", () => {
    const home = { x: 100, y: 100 };
    expect(pulledTo(home, { x: 108, y: 105 }, TS)).toEqual(home);
    let last = home;
    for (let d = 0; d <= 80; d++) {
      const now = pulledTo(home, { x: 100 + d, y: 100 }, TS);
      expect(now.x - last.x).toBeLessThan(3.5);
      last = now;
    }
    expect(last).toEqual({ x: 180, y: 100 });
  });
});

describe("the order ropes are painted in", () => {
  /** The crossings of `picture` whose rope on top is painted first. */
  const wrong = (picture: Picture) => {
    const pieces = layered(picture, 0);
    const at = (rope: number, x: number) => {
      const d = lengthTo(picture.lines[rope] as readonly Point[], x);
      return pieces.findIndex((p) => p.rope === rope && d >= p.from && d < p.to);
    };
    return picture.meets.filter(({ a, b, x, y, over }) => at(a, x) > at(b, y) !== over);
  };

  it("paints ropes that lie one on the next whole, where three meet in a spot", () => {
    // The owner's playtest: three ropes through one place, painted again over
    // each other in patches, one ending in the middle of the next.
    const three = ropeBoard(
      5,
      5,
      [
        [0, 24],
        [4, 20],
        [2, 22],
      ],
      "111",
    );
    expect(layered(pictureOf(three, pixel, null), 0)).toEqual(
      [2, 1, 0].map((rope) => ({ rope, from: 0, to: Infinity })),
    );
  });

  it("cuts one rope of a hook once", () => {
    const pieces = layered(pictureOf(HOOK, pixel, null), 0);
    expect(pieces).toHaveLength(3);
    expect(wrong(pictureOf(HOOK, pixel, null))).toEqual([]);
  });

  it("has the rope on top painted last at every crossing play comes to", () => {
    let met = 0;
    for (const board of games("layers", 200)) {
      const picture = pictureOf(board, pixel, null);
      met += picture.meets.length;
      expect(wrong(picture)).toEqual([]);
    }
    expect(met).toBeGreaterThan(500);
  });

  /** How far the cut ends of `pieces` come from the middle of the ropes over
   * them, drawn 10 pixels wide and kept 6 clear: the least and the most of
   * their nearest points. */
  const clearOf = ({ lines }: Picture, pieces: readonly Piece[]): number[] =>
    pieces.flatMap(({ rope, starts, ends }) =>
      [starts, ends].flatMap((under, k) => {
        if (under === undefined) return [];
        const [line, other] = [rope, under.rope].map((r) => lines[r] as Point[]);
        const { rest } = endAt({ line, under, other, before: k === 1, gap: 6 }, 10);
        const near = stretch(other, under.along - 24, under.along + 24);
        return [Math.sqrt(Math.min(...rest.map((p) => lineDist2(p, near))))];
      }),
    );

  it("ends a rope cut close by another crossing at the edge of the rope over it", () => {
    // The owner's playtest: three ropes in a ring in one spot, one of them
    // ending on top of the rope that lay over it.
    const spot = ropeBoard(
      8,
      10,
      [
        [20, 39, { x: 5.66, y: 5.03 }],
        [38, 55, { x: 6.31, y: 5.57 }],
        [69, 63, { x: 5.65, y: 4.55 }, { x: 6.5, y: 5.14 }],
      ],
      "00101",
    );
    const picture = pictureOf(spot, pixel, null);
    const clear = clearOf(picture, layered(picture, 0));
    expect(clear.length).toBeGreaterThan(1);
    for (const d of clear) expect(d).toBeCloseTo(6, 0);
  });

  it("covers a rope with its pieces, end to end", () => {
    const line = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    expect(stretch(line, 0, Infinity)).toEqual(line);
    expect(stretch(line, 5, 12)).toEqual([
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 2 },
    ]);
  });
});
