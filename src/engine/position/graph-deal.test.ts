/**
 * The deal `graph`, and the board it makes of the `webbing` fixture: a planar
 * graph, its answer, and a start on the circle whose lines cross.
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import {
  circleOf,
  crossingPairs,
  extentOf,
  linesOf,
  segmentsMeet,
} from "../points/points.ts";
import { randomNew } from "../random/index.ts";
import { positionDeal } from "./deal.ts";
import { positionParts } from "./game.ts";
import { dealtGraph } from "./graph-deal.ts";

const GRAPH = { graph: "joined", degree: 4, density: 3 };

const boards = Array.from({ length: 40 }, (_, i) => {
  const n = 4 + i;
  return { n, ...dealtGraph(GRAPH, n, randomNew(`graph-${i}`)) };
});

describe("a dealt graph", () => {
  it("gives an answer where no lines cross or pass through a point", () => {
    for (const { n, joined, solved } of boards) {
      expect(solved).toHaveLength(n);
      const lines = linesOf(joined);
      expect(crossingPairs(solved, lines)).toEqual([]);
      for (const { a, b } of lines)
        for (const [i, p] of solved.entries())
          if (i !== a && i !== b)
            expect(segmentsMeet(solved[a], solved[b], p, p)).toBe(false);
    }
  });

  it("numbers its points so that two lines cross on the circle", () => {
    // Four points numbered once leave no lines crossing often enough to show
    // a deal that does not number them again.
    for (let i = 0; i < 60; i++) {
      const n = 4 + (i % 2);
      const { joined } = dealtGraph(GRAPH, n, randomNew(`small-${i}`));
      const circle = circleOf(n, extentOf(n, GRAPH.density));
      expect(crossingPairs(circle, linesOf(joined))).not.toEqual([]);
    }
  });

  it("joins each point to some others, and to no more than the most", () => {
    let full = 0;
    for (const { joined } of boards)
      for (const [a, set] of joined.entries()) {
        expect(set.length).toBeGreaterThan(0);
        expect(set.length).toBeLessThanOrEqual(GRAPH.degree);
        for (const b of set) expect(joined[b]).toContain(a);
        if (set.length === GRAPH.degree) full++;
      }
    // The most is reached.
    expect(full).toBeGreaterThan(0);
  });

  it("fills in every line that would meet nothing", () => {
    let missing = 0;
    for (const { n, joined, solved } of boards) {
      const lines = linesOf(joined);
      const open = (i: number) => joined[i].length < GRAPH.degree;
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
          if (!open(a) || !open(b) || joined[a].includes(b)) continue;
          const blocked =
            solved.some(
              (p, i) => i !== a && i !== b && segmentsMeet(solved[a], solved[b], p, p),
            ) ||
            lines.some(
              (l) =>
                l.a !== a &&
                l.a !== b &&
                l.b !== a &&
                l.b !== b &&
                segmentsMeet(solved[a], solved[b], solved[l.a], solved[l.b]),
            );
          expect(blocked).toBe(true);
          missing++;
        }
    }
    // Lines the fill left out are there to ask about.
    expect(missing).toBeGreaterThan(0);
  });
});

describe("a board dealt as a graph", () => {
  const game = positionParts("webbing", webbing);
  const deal = positionDeal(webbing);

  it("is never dealt finished", () => {
    for (let n = 4; n < 44; n++) {
      const p = game.decodeParams(`${n}`);
      const { desc } = deal(p, randomNew(`graph-${n}`));
      expect(game.status(game.newState(p, desc))).toBe("ongoing");
    }
  });

  it("is the same board from the same seed, and another from another", () => {
    const p = game.decodeParams("12");
    expect(deal(p, randomNew("a"))).toEqual(deal(p, randomNew("a")));
    expect(deal(p, randomNew("a")).desc).not.toBe(deal(p, randomNew("b")).desc);
  });

  it("keeps the answer beside the ID, a point's numbers in turn", () => {
    const p = game.decodeParams("12");
    const { desc, aux } = deal(p, randomNew("a"));
    const at = (aux as string).split(",").map(Number);
    const solved = Array.from({ length: 12 }, (_, i) => ({
      x: at[3 * i],
      y: at[3 * i + 1],
      d: at[3 * i + 2],
    }));
    const { joined } = game.newState(p, desc).board.dealt as unknown as {
      joined: number[][];
    };
    expect(at).toHaveLength(36);
    expect(crossingPairs(solved, linesOf(joined))).toEqual([]);
  });
});
