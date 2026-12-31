/**
 * A planning game's start of points and lines: a planar graph, dealt round a
 * circle so that its lines cross (upstream untangle.c's `new_game_desc`).
 *
 * Points are scattered on the cells of the board's square and joined by the
 * shortest lines that meet nothing, always from the point with the fewest, so
 * the graph is planar by construction and the number of lines falls out of the
 * fill. The points are then numbered at random round the circle they start on
 * until two lines cross, and the scattered places, where none do, are the
 * answer the deal keeps.
 */

import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { writeLayout } from "../points/layout.ts";
import {
  circleOf,
  crossingPairs,
  extentOf,
  type Line,
  type Rational,
  segmentsMeet,
} from "../points/points.ts";
import type { RandomState } from "../random/index.ts";
import type { StartKind } from "./start.ts";

/** The start a deal makes of relation `graph`: no point of it on more than
 * `degree` lines, on the square `density` says, as the board is drawn. */
export interface Graph {
  readonly graph: string;
  readonly degree: number;
  readonly density: number;
}

/** A dealt graph, in the numbering its ID writes. */
export interface DealtGraph {
  /** Each point's neighbors, in order. */
  readonly joined: number[][];
  /** Where each point stands with no lines crossing. */
  readonly solved: Rational[];
}

/** The lines between scattered points `pts`, none meeting another or passing
 * through a point, and no point on more than `degree`: each time, from the
 * point on the fewest lines that can still take one, the shortest to a point
 * after it in that order. */
function planarLines(pts: readonly Rational[], degree: number): Line[] {
  const n = pts.length;
  const lines: Line[] = [];
  const sets = pts.map(() => new Set<number>());
  // A line with an end in common cannot cross it.
  const blocked = (u: number, v: number): boolean =>
    pts.some((p, k) => k !== u && k !== v && segmentsMeet(pts[u], pts[v], p, p)) ||
    lines.some(
      ({ a, b }) =>
        a !== u &&
        a !== v &&
        b !== u &&
        b !== v &&
        segmentsMeet(pts[u], pts[v], pts[a], pts[b]),
    );
  const squared = (u: number, v: number): number =>
    (pts[u].x - pts[v].x) ** 2 + (pts[u].y - pts[v].y) ** 2;
  /** Adds one line, where one may be added. */
  const extend = (): boolean => {
    const order = pts
      .map((_, i) => i)
      .sort((p, q) => sets[p].size - sets[q].size || p - q);
    for (let i = 0; i < n; i++) {
      const u = order[i];
      if (sets[u].size >= degree) break;
      // The points before `u` in the order have already tried it.
      const v = order
        .slice(i + 1)
        .filter((v) => sets[v].size < degree && !sets[u].has(v))
        .sort((p, q) => squared(u, p) - squared(u, q) || p - q)
        .find((v) => !blocked(v, u));
      if (v === undefined) continue;
      sets[u].add(v);
      sets[v].add(u);
      lines.push({ a: Math.min(u, v), b: Math.max(u, v) });
      return true;
    }
    return false;
  };
  while (extend());
  return lines;
}

/** The graph `start` deals on `n` points. */
export function dealtGraph(
  { degree, density }: Graph,
  n: number,
  rng: RandomState,
): DealtGraph {
  const side = extentOf(n, density);
  const cells = Array.from({ length: side * side }, (_, c) => c);
  shuffle(cells, rng);
  const pts = cells
    .slice(0, n)
    .map((c) => ({ x: c % side, y: Math.floor(c / side), d: 1 }));
  const lines = planarLines(pts, degree);

  const circle = circleOf(n, side);
  const at = pts.map((_, i) => i);
  const numbered = () => lines.map(({ a, b }) => ({ a: at[a], b: at[b] }));
  const attempt = retryLimit("position: a graph whose lines cross on the circle");
  do {
    attempt();
    shuffle(at, rng);
  } while (crossingPairs(circle, numbered()).length === 0);

  const sets = pts.map(() => new Set<number>());
  for (const { a, b } of numbered()) {
    sets[a].add(b);
    sets[b].add(a);
  }
  const solved = new Array<Rational>(n);
  // The middle of the point's cell.
  for (const [i, p] of pts.entries())
    solved[at[i]] = { x: 2 * p.x + 1, y: 2 * p.y + 1, d: 2 };
  return { joined: sets.map((set) => [...set].sort((a, b) => a - b)), solved };
}

/** The ID lays the start, so the graph is all that is dealt. */
export const graphKind: StartKind<Graph> = {
  deal(start, { p, rng }) {
    const { joined, solved } = dealtGraph(start, p.w * p.h, rng);
    return {
      position: {},
      dealt: { [start.graph]: joined },
      aux: writeLayout(solved),
    };
  },
  room: null,
  tiers: null,
  finish: null,
};
