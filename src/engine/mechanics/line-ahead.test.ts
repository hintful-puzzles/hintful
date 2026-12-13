/**
 * Which lines a stroke from a square takes up to draw again, on a row of
 * the test's own. Path's tests hold the strokes themselves.
 */

import { describe, expect, it } from "vitest";
import { edgeBetween, squareEdges } from "../board/square-edges.ts";
import { lineAhead } from "./line-ahead.ts";

const g = squareEdges(5, 1);
const edge = (i: number) => edgeBetween(g, i, i + 1);

/** The edges, by their left square, a stroke from `from` toward `toward`
 * takes up, on a row holding `numbers` with a line on every edge in
 * `lines`. */
function ahead(
  numbers: readonly number[],
  lines: readonly number[],
  from: number,
  toward: number,
  ordered: boolean,
): number[] {
  const lined = new Set(lines.map(edge));
  const got = lineAhead(
    {
      g,
      lined: (e) => lined.has(e),
      numberAt: (i) => numbers[i],
      takes: (i) => (numbers[i] === 1 || numbers[i] === 3 ? 1 : 2),
      ordered,
      highest: 3,
    },
    from,
    toward,
  );
  return got.map((e) => [0, 1, 2, 3].findIndex((i) => edge(i) === e)).sort();
}

describe("the line ahead of a stroke", () => {
  const ORDERED = [1, 0, 2, 0, 3];
  const ALL = [0, 1, 2, 3];

  it("runs from a number toward the higher numbers, whichever way the stroke goes", () => {
    expect(ahead(ORDERED, ALL, 2, 1, true)).toEqual([2, 3]);
    expect(ahead(ORDERED, ALL, 2, 3, true)).toEqual([2, 3]);
  });

  it("runs from the middle of a line toward the higher numbers", () => {
    expect(ahead(ORDERED, ALL, 1, 0, true)).toEqual([1, 2, 3]);
  });

  it("is nothing from a number with room, stroked a new way", () => {
    expect(ahead(ORDERED, [2, 3], 2, 1, true)).toEqual([]);
  });

  it("is nothing from a loose end", () => {
    expect(ahead(ORDERED, [0], 1, 2, true)).toEqual([]);
  });

  it("is the side away from the number met, between like numbers", () => {
    expect(ahead([1, 0, 0, 0, 0], [0, 1], 1, 0, false)).toEqual([1]);
  });
});
