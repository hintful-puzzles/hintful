/**
 * Boards of movers, dealt and searched, on the `stopping` fixture: the search
 * against a list of every position its compiled move reaches, and a deal
 * against what it promises.
 */

import { describe, expect, it } from "vitest";
import * as stopping from "../../generated/engine/testing/fixtures/stopping/stopping.compiled.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import {
  byWalks,
  floorOf,
  openFloor,
  purposesOf,
  type Slide,
  slidesFrom,
  slideTo,
  standingOf,
  wallsOf,
} from "./movers.ts";
import { dealtMovers } from "./movers-deal.ts";
import { fewestSlides, slidesToEach } from "./movers-search.ts";

type P = stopping.Position;

const ASKED = { corners: 3, walk: 3 };

function board(w: number, h: number, movers: number, slides: number, seed: string) {
  const dealt = dealtMovers({ w, h, movers, slides, ...ASKED }, randomNew(seed));
  const sp = describedSpace(stopping.units, w, h);
  const rules = stopping.rules(sp, { pucks: movers }, []);
  const layer = (cells: readonly number[]): Int32Array => {
    const out = new Int32Array(w * h);
    for (const [i, c] of cells.entries()) out[c] = i + 1;
    return out;
  };
  const position = (at: readonly number[]): P => ({
    puck: layer(at),
    wall: wallsOf(dealt.floor),
    goal: layer([dealt.goal]),
  });
  /** The fewest compiled moves that finish from `at`, or null where none do. */
  const fewest = (at: readonly number[]): number | null => {
    const seen = new Set([String(at)]);
    let level = [position(at)];
    for (let d = 0; level.length > 0; d++) {
      if (level.some((p) => rules.finished(p))) return d;
      level = level.flatMap((p) =>
        rules.moves(p).flatMap((m) => {
          const q = rules.play(p, m);
          const key = String(standingOf(q.puck));
          if (seen.has(key)) return [];
          seen.add(key);
          return [q];
        }),
      );
    }
    return null;
  };
  return { ...dealt, fewest };
}

/** Where the movers stand after `line`, each slide held to go as it says. */
const played = (
  floor: ReturnType<typeof openFloor>,
  at: readonly number[],
  line: readonly Slide[],
): readonly number[] =>
  line.reduce((now, s) => {
    expect(now[s.mover]).toBe(s.from);
    expect(slideTo(floor, now, s.from, s.way)).toBe(s.to);
    return now.with(s.mover, s.to);
  }, at);

/** `at` after a few slides at random. */
function wandered(b: ReturnType<typeof board>, seed: string): readonly number[] {
  const rng = randomNew(seed);
  let at = b.at;
  for (let k = 0; k < 8 && at[0] !== b.goal; k++) {
    const slides = slidesFrom(b.floor, at);
    const s = slides[randomUpto(rng, slides.length)];
    at = at.with(s.mover, s.to);
  }
  return at;
}

describe("the fewest slides to the goal", () => {
  it("are as many as a list of every position finds, and a loss is proved where it finds none", () => {
    const said = { found: 0, lost: 0 };
    for (let i = 0; i < 40; i++) {
      const b = board(5, 5, 2, 4, `fewest-${i}`);
      const at = wandered(b, `walk-${i}`);
      const { outcome } = fewestSlides(b.floor, at, b.goal, 100_000);
      const least = b.fewest(at);
      expect(outcome.kind).toBe(least === null ? "lost" : "found");
      if (outcome.kind === "found") {
        expect(outcome.line).toHaveLength(least ?? -1);
        expect(played(b.floor, at, outcome.line)[0]).toBe(b.goal);
        said.found++;
      } else said.lost++;
    }
    expect(said.found).toBeGreaterThan(20);
    expect(said.lost).toBeGreaterThan(0);
  });

  it("are out of reach past the budget", () => {
    const b = board(6, 6, 3, 5, "budget");
    expect(fewestSlides(b.floor, b.at, b.goal, 5).outcome).toEqual({
      kind: "out-of-reach",
    });
  });

  it("are the same found for every square at once", () => {
    // Enough boards that a position is come to first by more slides than it needs,
    // on the way to a goal.
    for (let i = 0; i < 12; i++) {
      const b = board(6, 6, 3, 5, `each-${i}`);
      slidesToEach(b.floor, b.at, 5).forEach((far, c) => {
        const { outcome } = fewestSlides(b.floor, b.at, c, 100_000);
        const least = outcome.kind === "found" ? outcome.line.length : 99;
        expect(far).toBe(least <= 5 ? least : -1);
      });
    }
  });
});

describe("a line read by walks", () => {
  it("has the same slides and the same end, and changes mover no more often", () => {
    const changes = (line: readonly Slide[]) =>
      line.filter((s, i) => i > 0 && line[i - 1].mover !== s.mover).length;
    let fewer = 0;
    for (let i = 0; i < 30; i++) {
      const b = board(6, 6, 3, 5, `walks-${i}`);
      const { outcome } = fewestSlides(b.floor, b.at, b.goal, 100_000);
      if (outcome.kind !== "found") throw new Error("a dealt board with no line");
      const told = byWalks(b.floor, b.at, outcome.line);
      expect(new Set(told)).toEqual(new Set(outcome.line));
      expect(played(b.floor, b.at, told)).toEqual(played(b.floor, b.at, outcome.line));
      expect(changes(told)).toBeLessThanOrEqual(changes(outcome.line));
      if (changes(told) < changes(outcome.line)) fewer++;
    }
    expect(fewer).toBeGreaterThan(0);
  });

  it("says a slide stops the next mover, and one that leaves its way frees it", () => {
    // One row of five: the marked mover on 0, another on 3 and then on 4.
    const floor = openFloor(5, 2);
    const slide = (mover: number, way: number, from: number, to: number) => ({
      mover,
      way,
      from,
      to,
    });
    expect(purposesOf(floor, [slide(1, 1, 3, 4), slide(0, 1, 0, 3)])[0]).toEqual({
      kind: "stop",
      by: 1,
    });
    expect(purposesOf(floor, [slide(1, 2, 3, 8), slide(0, 1, 0, 4)])[0]).toEqual({
      kind: "clear",
      by: 1,
    });
  });

  it("says a slide lets another past, though its own mover goes on after", () => {
    // The other leaves the marked one's row, and comes back up behind it.
    const floor = openFloor(5, 2);
    const slide = (mover: number, way: number, from: number, to: number) => ({
      mover,
      way,
      from,
      to,
    });
    const line = [
      slide(1, 2, 2, 7),
      slide(0, 1, 0, 4),
      slide(1, 0, 7, 2),
      slide(0, 3, 4, 3),
    ];
    expect(purposesOf(floor, line).map((p) => p.kind)).toEqual([
      "clear",
      "onward",
      "stop",
      "goal",
    ]);
  });

  it("throws on a slide that is for nothing", () => {
    const floor = openFloor(5, 2);
    const idle = { mover: 1, way: 1, from: 7, to: 9 };
    expect(() =>
      purposesOf(floor, [idle, { mover: 0, way: 1, from: 0, to: 4 }]),
    ).toThrow("for nothing");
  });
});

describe("a deal of movers", () => {
  it("has its goal as many slides off as asked, never reached by the marked mover alone", () => {
    for (let i = 0; i < 15; i++) {
      const b = board(6, 6, 2, 4, `deal-${i}`);
      expect(b.fewest(b.at)).toBe(4);
      // With the other mover walled in by nothing but its own standing still.
      const reached = new Set([b.at[0]]);
      for (const c of reached)
        for (let way = 0; way < 4; way++)
          reached.add(slideTo(b.floor, b.at.slice(1), c, way));
      expect(reached.has(b.goal)).toBe(false);
    }
  });

  it("writes walls that read back as the floor they are of", () => {
    const { floor } = board(6, 6, 2, 3, "walls");
    expect(floorOf(wallsOf(floor), 6, 6)).toEqual(floor);
  });
});
