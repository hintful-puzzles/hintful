/**
 * The geometry a board on a tiling is aimed and noted by, on every tiling
 * there is: the keyboard's dot cursor reaches every edge, and a corner is
 * where a press in it lands.
 */

import { describe, expect, it } from "vitest";
import { ALL_GRID_TYPES } from "../../board/grid/grid-tilings.ts";
import type { Grid, GridDot, GridEdge, GridFace } from "../../board/grid/index.ts";
import { drawPatch } from "../../generate/patch.ts";
import {
  type DotCursor,
  farDot,
  newDotCursor,
  nextEdgeFor,
  walkEdge,
} from "../../input/dot-cursor.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
} from "../../input/pointer.ts";
import { randomNew } from "../../random/index.ts";
import { tilingSpace } from "../../solve/describe-runtime.ts";
import { cornerArc, cornerAt, cursorCorner } from "./notes.ts";

const ARROWS = [
  { button: CURSOR_UP, dx: 0, dy: -1 },
  { button: CURSOR_RIGHT, dx: 1, dy: 0 },
  { button: CURSOR_DOWN, dx: 0, dy: 1 },
  { button: CURSOR_LEFT, dx: -1, dy: 0 },
] as const;

/** A patch of each tiling, large enough for every kind of dot it has. */
const patch = (type: (typeof ALL_GRID_TYPES)[number]): Grid =>
  drawPatch(type, 7, 7, randomNew(`geometry-${type}`)).grid;

/** Aim `arrow` `count` times from a fresh cursor on `dot`, as that many
 * Shift+arrow presses would, and return the edge chosen after each. */
function aimsFrom(dot: GridDot, arrow: number, count: number): GridEdge[] {
  const cursor: DotCursor = { dot: dot.index, edge: -1, arrow: 0, visible: false };
  const seen: GridEdge[] = [];
  for (let i = 0; i < count; i++) {
    const e = nextEdgeFor(cursor, dot, arrow);
    if (e === null) break;
    cursor.edge = e.index;
    cursor.arrow = arrow;
    seen.push(e);
  }
  return seen;
}

/** The edges some walk takes, and the dots a walk from the start can reach. */
function walkCoverage(grid: Grid): { edges: Set<number>; dots: Set<number> } {
  const edges = new Set<number>();
  for (const d of grid.dots) {
    for (const { button } of ARROWS) {
      const e = walkEdge(d, button);
      if (e) edges.add(e.index);
    }
  }
  const start = newDotCursor(grid).dot;
  const dots = new Set<number>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const d = grid.dots[queue.pop() as number];
    for (const { button } of ARROWS) {
      const e = walkEdge(d, button);
      if (!e) continue;
      const far = farDot(e, d).index;
      if (!dots.has(far)) {
        dots.add(far);
        queue.push(far);
      }
    }
  }
  return { edges, dots };
}

describe("the dot cursor, on every tiling", () => {
  it.each(ALL_GRID_TYPES)("walks or aims to every edge of %s", (type) => {
    const grid = patch(type);
    const { edges, dots } = walkCoverage(grid);
    expect(dots.size).toBe(grid.numDots);

    // A walk never goes against its arrow.
    for (const d of grid.dots) {
      for (const { button, dx, dy } of ARROWS) {
        const e = walkEdge(d, button);
        if (!e) continue;
        const far = farDot(e, d);
        expect(dx * (far.x - d.x) + dy * (far.y - d.y)).toBeGreaterThan(0);
      }
    }

    // Kite/dart is the one tiling walking leaves edges of: its dots of degree
    // five leave an edge the nearest choice from neither end. Aiming takes it.
    const unwalkable = grid.edges.filter((e) => !edges.has(e.index));
    if (type === "penrose_p2_kite") {
      expect(unwalkable.length).toBeGreaterThan(0);
      expect(unwalkable.length).toBeLessThanOrEqual(9);
      for (const e of unwalkable)
        expect(
          [e.dot1, e.dot2].some((d) =>
            ARROWS.some((a) => aimsFrom(d, a.button, d.edges.length).includes(e)),
          ),
        ).toBe(true);
    } else {
      expect(unwalkable).toEqual([]);
    }

    // As many presses of one arrow as a dot has edges visit each once, and
    // the next wraps.
    for (const dot of grid.dots) {
      const degree = dot.edges.length;
      for (const { button } of ARROWS) {
        const cycle = aimsFrom(dot, button, degree + 1);
        expect(new Set(cycle.slice(0, degree).map((e) => e.index)).size).toBe(degree);
        expect(cycle[degree]).toBe(cycle[0]);
      }
    }
  });
});

/** Whether a grid point lies inside a face's polygon: the even-odd rule, written
 * here so the check does not lean on the module it checks. */
function insideFace(f: GridFace, x: number, y: number): boolean {
  const pts = f.dots.flatMap((d) => (d === null ? [] : [d]));
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

describe("a corner is where a press in it lands, on every tiling", () => {
  it.each(ALL_GRID_TYPES)("on %s", (type) => {
    const grid = patch(type);
    const sp = tilingSpace(grid);

    for (const dot of grid.dots) {
      let total = 0;
      for (const a of sp.cellAngles[dot.index])
        total += Math.abs(cornerArc(grid, sp, a).sweep);
      expect(total, `dot ${dot.index}`).toBeCloseTo(2 * Math.PI, 6);
    }

    // Points on a small circle round each corner's dot, each classified by the
    // face whose polygon holds it, must resolve to that face's angle there.
    let corners = 0;
    const seen = new Set<number>();
    for (const f of grid.faces) {
      for (const d of f.dots) {
        if (d === null) continue;
        corners++;
        const want = sp.faceAngles[f.index].find((a) => sp.angleCell[a] === d.index);
        const shortest = Math.min(
          ...d.edges.map((e) => {
            const far = farDot(e, d);
            return Math.hypot(far.x - d.x, far.y - d.y);
          }),
        );
        for (let k = 0; k < 90; k++) {
          const a = (k * 2 * Math.PI) / 90 + 0.01;
          const x = d.x + 0.1 * shortest * Math.cos(a);
          const y = d.y + 0.1 * shortest * Math.sin(a);
          if (!insideFace(f, x, y)) continue;
          expect(cornerAt(grid, sp, x, y), `face ${f.index} dot ${d.index}`).toBe(want);
          seen.add(want as number);
        }
      }
    }
    // Every face's every corner was sampled, not only the wide ones.
    expect(seen.size).toBe(corners);
    expect(
      cornerAt(grid, sp, grid.lowestX - 10 * grid.tileSize, grid.lowestY),
    ).toBeNull();

    // Every angle is the one Enter notes from one of its own two edges.
    for (const [angle, pair] of sp.angleEdges.entries()) {
      const dot = sp.angleCell[angle];
      const from = pair.filter(
        (edge) => cursorCorner(sp, { dot, edge, arrow: 0, visible: true }) === angle,
      );
      expect(from, `angle ${angle}`).toHaveLength(1);
    }
  });
});
