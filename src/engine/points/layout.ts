/**
 * A board of points' layout with no lines crossing: what Solve lands on, and
 * what a hint aims at when no single move helps.
 *
 * It comes from the answer its deal kept (`aux`) when the session has one, and
 * otherwise from the lines alone (`planar.ts`), so a shared game ID or a
 * resumed save can be solved just like a freshly dealt board. Either way the
 * result is **exact** and **checked with the board's own crossing pass** before
 * it is returned: a layout that failed the check would hand the player a
 * "solution" the board does not accept.
 */

import { segDist2, segmentsCross } from "../board/plane.ts";
import type { Point } from "../contract/types.ts";
import { EDGE_GAP, pointSpacing, samePoint, toRational, units } from "./geometry.ts";
import { planarLayout } from "./planar.ts";
import { crossingPairs, type Line, type Rational } from "./points.ts";

/** A layout as `aux` holds it: each point's `x`, `y` and `d` in turn. */
export const writeLayout = (pts: readonly Rational[]): string =>
  pts.flatMap(({ x, y, d }) => [x, y, d]).join();

/** The `n` points `aux` holds, or `null` where it holds no such thing. */
export function readLayout(aux: string, n: number): Rational[] | null {
  const at = aux.split(",").map(Number);
  if (at.length !== 3 * n || !at.every(Number.isSafeInteger)) return null;
  const pts = Array.from({ length: n }, (_, i) => ({
    x: at[3 * i],
    y: at[3 * i + 1],
    d: at[3 * i + 2],
  }));
  return pts.every((p) => p.d > 0) ? pts : null;
}

/** The margin the layout keeps inside the play box — the hint's frame margin,
 * so a point placed by the hint's fallback sits as far in as any other. */
const fillMargin = (n: number, w: number): number => EDGE_GAP * pointSpacing(n, w);

/** The closest, in point spacings, the relaxation lets a point come to another
 * point or to a line it is not an end of. */
const CLEARANCE = 0.4;

const RELAX_ITERATIONS = 120;

/** Distinct points, and no two lines crossing or touching. */
function isUntangled(pts: readonly Rational[], lines: readonly Line[]): boolean {
  const keys = new Set(
    pts.map((p) => `${(p.x / p.d).toFixed(9)},${(p.y / p.d).toFixed(9)}`),
  );
  if (keys.size !== pts.length) return false;
  return crossingPairs(pts, lines).length === 0;
}

/** Scale `pts` (any units) to fill the box `m..w-m`, independently on each
 * axis when `stretch` (any affine map keeps a drawing crossing-free), else
 * uniformly about the center. */
function fillBox(pts: readonly Point[], w: number, stretch: boolean): Point[] {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const bw = Math.max(...xs) - minX;
  const bh = Math.max(...ys) - minY;
  const avail = w - 2 * fillMargin(pts.length, w);
  const sx = bw > 1e-9 ? avail / bw : 1;
  const sy = bh > 1e-9 ? avail / bh : 1;
  const s = Math.min(sx, sy);
  const kx = stretch ? sx : s;
  const ky = stretch ? sy : s;
  const ox = (w - bw * kx) / 2;
  const oy = (w - bh * ky) / 2;
  return pts.map((p) => ({ x: ox + (p.x - minX) * kx, y: oy + (p.y - minY) * ky }));
}

/** The pull on point `v`: away from every other, and in along its lines, `k`
 * the length at which the two balance. */
function pullOn(
  v: number,
  pos: readonly Point[],
  joined: readonly number[],
  k: number,
): [number, number] {
  let fx = 0;
  let fy = 0;
  for (let u = 0; u < pos.length; u++) {
    if (u === v) continue;
    const dx = pos[v].x - pos[u].x;
    const dy = pos[v].y - pos[u].y;
    const d2 = Math.max(dx * dx + dy * dy, 1e-6);
    fx += (dx * k * k) / d2;
    fy += (dy * k * k) / d2;
  }
  for (const u of joined) {
    const dx = pos[u].x - pos[v].x;
    const dy = pos[u].y - pos[v].y;
    const d = Math.hypot(dx, dy);
    fx += (dx * d) / k;
    fy += (dy * d) / k;
  }
  return [fx, fy];
}

/**
 * Spread a crossing-free drawing out without ever letting it tangle: a
 * spring-and-repulsion pull on each point in turn, where a step is taken only
 * if the point's lines still cross nothing and it comes no closer than
 * `CLEARANCE` point spacings to any other point or line (or no closer than it
 * already was). The shift
 * drawing it starts from crowds its points along one edge of a triangle; this
 * is what makes the result read as a layout rather than a proof.
 */
function relax(start: readonly Point[], lines: readonly Line[], w: number): Point[] {
  const n = start.length;
  const pos = start.map((p) => ({ ...p }));
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const e of lines) {
    adj[e.a].push(e.b);
    adj[e.b].push(e.a);
  }
  const lo = fillMargin(n, w);
  const hi = w - lo;
  const minGap = CLEARANCE * pointSpacing(n, w);
  const k = (hi - lo) / Math.sqrt(n);

  /** The smallest distance from point `v` at `p` to another point or a line
   * it is not an end of, and from `v`'s lines to the other points — or -1 if
   * one of its lines would cross another. */
  const clearance = (v: number, p: Point): number => {
    let c2 = Infinity;
    for (let u = 0; u < n; u++) {
      if (u === v) continue;
      c2 = Math.min(c2, (p.x - pos[u].x) ** 2 + (p.y - pos[u].y) ** 2);
    }
    for (const e of lines) {
      if (e.a === v || e.b === v) continue;
      c2 = Math.min(c2, segDist2(p, pos[e.a], pos[e.b]));
      for (const u of adj[v]) {
        if (e.a === u || e.b === u) continue;
        if (segmentsCross(p, pos[u], pos[e.a], pos[e.b])) return -1;
      }
    }
    for (const u of adj[v]) {
      for (let x = 0; x < n; x++) {
        if (x === v || x === u) continue;
        c2 = Math.min(c2, segDist2(pos[x], p, pos[u]));
      }
    }
    return Math.sqrt(c2);
  };

  for (let it = 0; it < RELAX_ITERATIONS; it++) {
    const temp = k * 0.25 * (1 - it / RELAX_ITERATIONS) + 0.005;
    for (let v = 0; v < n; v++) {
      const [fx, fy] = pullOn(v, pos, adj[v], k);
      const f = Math.hypot(fx, fy);
      if (f < 1e-9) continue;
      const before = clearance(v, pos[v]);
      const floor = Math.min(minGap, before);
      // The full step, else half of it, else a quarter.
      for (let scale = 1; scale >= 0.25; scale /= 2) {
        const step = Math.min(f, temp) * scale;
        const p = {
          x: Math.min(hi, Math.max(lo, pos[v].x + (fx / f) * step)),
          y: Math.min(hi, Math.max(lo, pos[v].y + (fy / f) * step)),
        };
        if (clearance(v, p) >= floor) {
          pos[v] = p;
          break;
        }
      }
    }
  }
  return pos;
}

/** The deal's answer, scaled up to fill the box. */
function fromAux(aux: string, n: number, lines: readonly Line[], w: number) {
  const raw = readLayout(aux, n);
  if (raw === null || !isUntangled(raw, lines)) return null;
  const filled = fillBox(raw.map(units), w, false).map(toRational);
  // Rounding a scaled layout could in principle close a near-collinear gap;
  // the unscaled one is exact.
  return isUntangled(filled, lines) ? filled : raw;
}

/** A layout computed from the lines alone, or `null` for a non-planar graph
 * (which only a hand-typed description can be). */
function fromLines(n: number, lines: readonly Line[], w: number) {
  const grid = planarLayout(n, lines);
  if (grid === null) return null;
  const stretched = fillBox(grid, w, true);
  const relaxed = relax(stretched, lines, w).map(toRational);
  if (isUntangled(relaxed, lines)) return relaxed;
  const plain = stretched.map(toRational);
  if (isUntangled(plain, lines)) return plain;
  // The shift drawing itself, exactly: integer grid points need no rounding.
  const sx = Math.max(1, ...grid.map((p) => p.x));
  const sy = Math.max(1, ...grid.map((p) => p.y));
  const d = 2 * sx * sy;
  const shift = grid.map((p) => ({
    x: sx * sy + 2 * p.x * (w - 1) * sy,
    y: sx * sy + 2 * p.y * (w - 1) * sx,
    d,
  }));
  // `null` is the planarity test's proof alone, so a drawing of a planar
  // graph that crosses is a fault in the drawing and no answer at all.
  if (!isUntangled(shift, lines)) {
    throw new Error("position: a planar drawing crosses itself");
  }
  return shift;
}

/** Layouts per board and per aux, keyed on the lines, one array through a
 * game. */
const cache = new WeakMap<readonly Line[], Map<string, Rational[] | null>>();

/** The board's untangled layout, in a fixed orientation, or `null` if the
 * graph has none. */
export function solvedLayout(
  n: number,
  w: number,
  lines: readonly Line[],
  aux?: string,
): Rational[] | null {
  let perBoard = cache.get(lines);
  if (perBoard === undefined) {
    perBoard = new Map();
    cache.set(lines, perBoard);
  }
  const key = aux ?? "";
  const hit = perBoard.get(key);
  if (hit !== undefined) return hit;
  const layout = (aux ? fromAux(aux, n, lines, w) : null) ?? fromLines(n, lines, w);
  perBoard.set(key, layout);
  return layout;
}

/**
 * `layout` under whichever of the square's eight symmetries has the most
 * points of `pts` already exactly in place, then the least motion (upstream
 * Solve's criterion). Putting the placed count first is what lets a hint
 * recomputed mid-plan pick up the orientation it was building.
 */
export function closestOrientation(
  layout: readonly Rational[],
  pts: readonly Rational[],
  w: number,
): Rational[] {
  let best: Rational[] = [];
  let bestPlaced = -1;
  let bestDist = Infinity;
  for (const t of orientations(layout, w)) {
    let placed = 0;
    let dist = 0;
    for (let v = 0; v < pts.length; v++) {
      if (samePoint(pts[v], t[v])) placed++;
      const a = units(pts[v]);
      const b = units(t[v]);
      dist += (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    }
    if (placed > bestPlaced || (placed === bestPlaced && dist < bestDist)) {
      best = t;
      bestPlaced = placed;
      bestDist = dist;
    }
  }
  return best;
}

/** The eight rotations and reflections of the square, as the 2x2 matrix
 * `[m0 m1; m2 m3]` (upstream untangle.c's `solve`). */
function dihedralMatrix(i: number): [number, number, number, number] {
  const mat: [number, number, number, number] = [0, 0, 0, 0];
  mat[i & 1] = i & 2 ? 1 : -1;
  mat[3 - (i & 1)] = i & 4 ? 1 : -1;
  return mat;
}

/** `layout` under each of the eight symmetries of the `w`-square. */
export function orientations(layout: readonly Rational[], w: number): Rational[][] {
  return Array.from({ length: 8 }, (_, k) => orientLayout(layout, w, k));
}

/** `layout` under dihedral symmetry `k` of the `w`-square — exact, since each
 * symmetry only negates and swaps coordinates about the center. */
function orientLayout(layout: readonly Rational[], w: number, k: number): Rational[] {
  const [m0, m1, m2, m3] = dihedralMatrix(k);
  return layout.map((p) => {
    const px = 2 * p.x - w * p.d;
    const py = 2 * p.y - w * p.d;
    return {
      x: m0 * px + m1 * py + w * p.d,
      y: m2 * px + m3 * py + w * p.d,
      d: 2 * p.d,
    };
  });
}
