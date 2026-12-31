/** The start a deal scatters, on the `hauling` fixture's rules with a guard
 * put on them, and a start for each ruleset, on the `railing` fixture. */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import * as railing from "../../generated/engine/testing/fixtures/railing/railing.compiled.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { seeded } from "../testing/dealt.ts";
import { byRules } from "../testing/journey-rules.ts";
import { positionGame } from "./game.ts";
import type { PositionRules } from "./position-runtime.ts";
import { type Scatter, scattered, scatteredStart } from "./scatter.ts";

type Rules = PositionRules<hauling.Position, hauling.Move>;

const sp = describedSpace([], 4, 4);
const MAIN = [0];

const scatter = (
  over: Partial<Pick<Scatter, "shapes" | "fill">> & { crossed?: readonly number[] },
  seed: string,
): Int32Array =>
  scattered(
    sp,
    1,
    { mainCells: MAIN, open: sp.cells, crossed: new Set(over.crossed ?? []) },
    { shapes: ["##"], fill: 1, ...over },
    randomNew(seed),
  );

/** Each piece of `layer` but the main one, as its cells. */
const piecesOf = (layer: Int32Array): number[][] =>
  [...new Set(layer.filter((v) => v > 1))].map((v) =>
    sp.cells.filter((c) => layer[c] === v),
  );

const SEEDS = Array.from({ length: 30 }, (_, k) => `scatter ${k}`);

describe("pieces scattered", () => {
  it("are of the shapes given, turned and reflected every way", () => {
    const seen = new Set(
      SEEDS.flatMap((seed) =>
        piecesOf(scatter({ shapes: ["###/#.."] }, seed)).map((cells) => {
          const left = Math.min(...cells.map((c) => c % 4));
          const top = Math.floor(cells[0] / 4);
          return cells.map((c) => c - (top * 4 + left)).join(" ");
        }),
      ),
    );
    // An L of four cells, in each of its eight ways and no other.
    expect([...seen].sort()).toEqual(
      [
        "0 1 2 4",
        "0 1 2 6",
        "0 4 5 6",
        "2 4 5 6",
        "0 1 4 8",
        "0 1 5 9",
        "0 4 8 9",
        "1 5 8 9",
      ].sort(),
    );
  });

  it("leave the main piece where it is, and stop once enough is covered", () => {
    for (const seed of SEEDS) {
      const layer = scatter({ fill: 0.4 }, seed);
      expect(sp.cells.filter((c) => layer[c] === 1)).toEqual(MAIN);
      // Six of the fifteen open cells.
      expect(piecesOf(layer)).toHaveLength(3);
    }
  });

  it("never cover two of the crossed cells", () => {
    const crossed = [4, 5, 6, 7];
    const on = SEEDS.flatMap((seed) =>
      piecesOf(scatter({ crossed }, seed)).map(
        (cells) => cells.filter((c) => crossed.includes(c)).length,
      ),
    );
    expect(Math.max(...on)).toBe(1);
  });
});

describe("a scattered start", () => {
  const free: Rules = hauling.rules(sp, {}, []);
  /** Crate 1 goes along its row, the last one, and the others up and down. */
  const ruled: Rules = {
    ...free,
    legal: (p, m) =>
      free.legal(p, m) && (p.crate[m.a] === 1) === (Math.abs(m.a - m.n) === 1),
  };
  const start: Scatter = {
    scatter: hauling.planner,
    limit: "limit",
    main: () => [12],
    open: () => sp.cells,
    crossed: () => [12, 13, 14, 15],
    shapes: ["##", "#"],
    fill: 0.6,
    least: 3,
    harder: 0,
    layers: { wall: () => [] },
  };
  const deal = (seed: string, limit: number, rules = ruled, easier = free) =>
    scatteredStart(
      start,
      hauling.play,
      { w: 4, h: 4, diff: 0, settings: { limit } },
      { rules, easier },
      sp,
      randomNew(seed),
    ) as hauling.Position;
  const fewest = (rules: Rules, p: hauling.Position) =>
    byRules(hauling.play.gesture, 1, rules, sp, p).fewest;

  // Each board is searched again by its rules, which is nearly all this file
  // costs. The same is asked of every deal, so two boards are enough.
  it("takes at least its least under the rule, and fewer without it", () => {
    for (const seed of SEEDS.slice(0, 2)) {
      const position = deal(seed, 99);
      const needed = fewest(ruled, position) ?? 0;
      expect(needed).toBeGreaterThanOrEqual(3);
      expect(fewest(free, position)).toBeLessThan(needed);
    }
  });

  it("is never a board that takes as many either way", () => {
    expect(() => deal("same", 99, ruled, ruled)).toThrow("needs its rule: gave up");
  });

  it("takes no more than the limit, though that is under its least", () => {
    for (const seed of SEEDS.slice(0, 3)) expect(fewest(ruled, deal(seed, 2))).toBe(2);
  });

  it("is refused where a journey cannot be taken back", () => {
    // A crate but the first goes down and never up again.
    const falling: Rules = {
      ...ruled,
      legal: (p, m) => ruled.legal(p, m) && (p.crate[m.a] === 1 || m.n > m.a),
    };
    expect(() => {
      for (const seed of SEEDS) deal(seed, 99, falling);
    }).toThrow("a journey that cannot be taken back");
  });
});

describe("a start each ruleset has of its own", () => {
  const game = positionGame("railing", railing);
  const dealt = (params: string, seed: string) => {
    const p = game.decodeParams(params);
    const s = seeded(game, p, seed).state;
    /** The fewest journeys from the start where wagons go as `rails` says. */
    const fewest = (rails: number) =>
      byRules(railing.play.gesture, 1, railing.rules(sp, { rails }, []), sp, s.position)
        .fewest;
    return {
      par: game.moveTarget?.of(s)?.moves ?? 0,
      main: s.position.wagon.indexOf(1),
      fewest,
    };
  };

  it("is carved under one, and scattered under the other to need it", () => {
    const [seed] = SEEDS;
    const free = dealt("4x4", seed);
    expect(free.main).toBe(0);
    expect(free.fewest(0)).toBe(free.par);

    const railed = dealt("4x4r", seed);
    // Wagon 1 goes along the last row alone.
    expect(railed.main).toBeGreaterThanOrEqual(12);
    expect(railed.fewest(1)).toBe(railed.par);
    expect(railed.fewest(0)).toBeLessThan(railed.par);
  });
});
