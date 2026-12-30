/** The start a deal carves, with a stand-in for the search that judges it. */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { NONE } from "../game-id/settings/number.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { byRules } from "../testing/journey-rules.ts";
import { carved, carvedStart } from "./carve.ts";

const sp = describedSpace([], 4, 3);
// The main piece on the first two cells, and every other cell open.
const MAIN = [0, 1];
const OPEN = sp.cells.slice(2);

const carve = (
  fewest: (pieces: Int32Array) => number | null,
  seed = "carve",
): ReturnType<typeof carved> => carved(sp, 1, MAIN, OPEN, fewest, randomNew(seed));

const empties = (pieces: Int32Array): number[] =>
  sp.cells.filter((c) => pieces[c] === 0);
const count = (pieces: Int32Array): number =>
  new Set(pieces.filter((piece) => piece > 1)).size;

describe("a carved start", () => {
  it("takes single pieces from the last column up, until the board finishes", () => {
    // Nothing merges, so what is left is what was taken away.
    const { pieces, fewest } = carve((p) =>
      empties(p).length === 4 && count(p) === 6 ? 7 : null,
    );
    expect(empties(pieces)).toEqual([3, 7, 10, 11]);
    expect(fewest).toBe(7);
    for (const c of sp.cells) expect(pieces[c] === 1).toBe(MAIN.includes(c));
  });

  it("is asked of a board the last piece has gone from", () => {
    const { pieces } = carve((p) => (count(p) === 0 ? 1 : null));
    expect(empties(pieces)).toEqual(OPEN);
  });

  it("is refused where taking every piece away does not finish it", () => {
    expect(() => carve(() => null)).toThrow("no carved board can be finished");
  });

  it("merges neighbors while the board finishes, and never the main piece", () => {
    const { pieces, fewest } = carve((p) => count(p));
    expect(count(pieces)).toBe(1);
    expect(fewest).toBe(1);
    expect(sp.cells.filter((c) => pieces[c] === 1)).toEqual(MAIN);
  });

  it("gives the fewest of the board it deals, not of one it refused", () => {
    const { pieces, fewest } = carve((p) => (count(p) >= 4 ? 100 - count(p) : null));
    expect(count(pieces)).toBe(4);
    expect(fewest).toBe(96);
  });

  it("never merges again two pieces it was refused, nor what either is now part of", () => {
    /** Each piece of `p` but the main one, as its cells. */
    const piecesOf = (p: Int32Array): number[][] =>
      [...new Set(p.filter((v) => v > 1))].map((v) =>
        sp.cells.filter((c) => p[c] === v),
      );
    const within = (a: readonly number[], b: readonly number[]): boolean =>
      a.every((c) => b.includes(c));
    let refusals = 0;
    for (let seed = 0; seed < 40; seed++) {
      let kept: number[][] | null = null;
      let asked = 0;
      const refused: number[][][] = [];
      carve((p) => {
        const now = piecesOf(p);
        if (kept !== null) {
          const merged = kept.filter(
            (a) => !now.some((b) => b.length === a.length && within(a, b)),
          );
          expect(merged).toHaveLength(2);
          const [x, y] = merged;
          for (const [a, b] of refused)
            expect(
              (within(a, x) && within(b, y)) || (within(a, y) && within(b, x)),
            ).toBe(false);
          if (++asked % 2 === 0) {
            refused.push(merged);
            refusals++;
            return null;
          }
        }
        kept = now;
        return 1;
      }, `refused ${seed}`);
    }
    expect(refusals).toBeGreaterThan(40);
  });

  it("is bound by no limit where the limit is none", () => {
    const rules = hauling.rules(sp, {}, []);
    const fewestOf = (limit: number): number => {
      const p = carvedStart(
        hauling.start,
        hauling.play,
        { w: 4, h: 3, diff: 0, settings: { limit } },
        rules,
        sp,
        randomNew("none"),
      );
      return byRules(hauling.play.gesture, 1, rules, sp, p).fewest ?? 0;
    };
    const free = fewestOf(NONE);
    // More journeys than any board here takes.
    expect(free).toBe(fewestOf(99));
    expect(fewestOf(free - 1)).toBeLessThan(free);
  });

  it("is merged in an order of the seed's", () => {
    const deal = (seed: string): string =>
      carve((p) => (count(p) >= 4 ? 1 : null), seed).pieces.join();
    expect(deal("a")).toBe(deal("a"));
    const seeds = Array.from({ length: 8 }, (_, k) => deal(`seed ${k}`));
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });
});
