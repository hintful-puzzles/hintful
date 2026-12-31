/**
 * The search behind Untangle's hint: the moves it plans and what it measured
 * of each, as facts a sentence is built from.
 *
 * Untangle has no forced move, but it does have a measurable one: each step is
 * the single-point move that removes the most crossings, found by trying every
 * point that is in a crossing against a grid of spots over the whole board
 * (and against its place in the solved layout). The counts are exact, taken
 * on the board the step applies to.
 *
 * **When no single move helps**, greedy play is stuck, and the step instead
 * moves a point to its place in the solved layout (`layout.ts`), which
 * exists for every planar board, with or without the deal's answer. Points
 * already on their place are never moved again by either kind of step, which
 * is what makes the walk terminate and keeps it recompute-stable: a step either
 * removes a crossing without disturbing a placed point, or places one more
 * point, so a plan made again after any step cannot cycle. Such a step is told
 * only by what the player can see: the solved layout it heads for is nothing
 * they have ever been shown.
 *
 * **Once few crossings are left**, single moves thrash, so a plan first looks
 * for a journey (`endgame.ts`): a few marked points moved so that none of
 * their lines crosses anything, found by lifting them off and placing them one
 * at a time into the faces of what remains. A journey is the whole plan, one
 * leg per point, each measured by what it does to its own point's crossings.
 * It keeps the walk terminating by the same argument, since its first leg
 * always cuts crossings without moving a placed point (see `planEndgame`).
 *
 * Otherwise the plan is capped at a few steps: every step is a fresh
 * measurement of the board, so the next request continues exactly where this
 * one stopped. It stops early once few crossings are left, so that the next
 * request can look for a journey.
 */

import { segDist2 } from "../board/plane.ts";
import type { Relation } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { ENDGAME_CROSSINGS, type Endgame, planEndgame } from "./endgame.ts";
import {
  EDGE_GAP,
  intersection,
  pointSpacing,
  samePoint,
  toRational,
  units,
} from "./geometry.ts";
import {
  FRAME_MARGIN,
  HALF_PIXEL,
  snapCellsLandable,
  snapCenter,
  snapDenominator,
  withinReach,
} from "./landing.ts";
import { orientations, solvedLayout } from "./layout.ts";
import {
  type Crossing,
  crossingPairs,
  type Line,
  type Rational,
  segmentsMeet,
} from "./points.ts";

/** A board of points: how many there are, the side of the square they are on,
 * the lines between them and where each stands. */
export interface Untangling {
  readonly n: number;
  readonly w: number;
  readonly lines: readonly Line[];
  readonly pts: readonly Rational[];
}

/** What a move does to its point's crossings. */
export type Change =
  "stay" | "all" | "some" | "cuts" | "keeps" | "keepsClear" | "rises";

/** What is measured of a move. */
export interface UntangleFacts {
  /** The point it moves. */
  readonly point: number;
  /** Where to, alone in its list, which is what a mark is given. */
  readonly spot: readonly Rational[];
  /** The crossings of the point's lines the move clears, where they are now. */
  readonly cleared: readonly Crossing[];
  /** A journey's points still to move after this one, this one first in
   * `moved` and left out of `rest`. */
  readonly moved: readonly number[];
  readonly rest: readonly number[];
  readonly how: Change;
  /** A move on its own, or a leg of a journey of several points. */
  readonly told: "move" | "first" | "next" | "last";
  /** The point's crossings before and after the move, and how many of them it
   * clears, with whether it clears any. */
  readonly before: number;
  readonly after: number;
  readonly removed: number;
  readonly some: boolean;
  readonly better: boolean;
  /** How many crossings the move after it removes, where that repays what
   * this one adds, else 0. */
  readonly opens: number;
  /** A journey's legs, those left after this one, and whether it solves the
   * puzzle. */
  readonly legs: number;
  readonly left: number;
  readonly finishes: boolean;
  /** A journey's leg after its first, and its place in the run. */
  readonly continues: boolean;
  readonly relation: Relation | null;
}

/** Spots tried per axis. Offset from the grid lines so a spot is not
 * collinear with points that sit on whole or half units. */
const GRID = 24;

/** How far, in point spacings, a suggested spot keeps from another point, and
 * a point from a line it is not an end of (either way round) — so a move lands
 * in open space and never looks as if a line runs through a point. */
const POINT_GAP = 0.45;
const LINE_GAP = 0.2;

/** The gaps' scale for the second search, when no roomy spot helps. Slightly
 * tighter is enough: in a sample of 12 boards followed to the end, it took the
 * rearranging steps with no visible payoff from 55 to none. */
const CRAMPED = 0.8;

/** Softening term for the spread score, so a coincident pair scores high but
 * finite. */
const SPREAD_EPS = 0.25;

const MAX_PLAN_STEPS = 6;

/** How far a spot is moved to one the pointer can land on: in the layout's
 * 1/64 steps off the snap grid (an eighth of a unit), in cells on it. */
const NUDGE_REACH = 8;
const SNAP_REACH = 2;

/** Added to every clearance {@link Board.steady} measures in floats: far above
 * their rounding error on these boards, and far below any gap it keeps. */
const FLOAT_MARGIN = 1e-9;

/** Passes over the solved layout moving its points onto landable spots, each
 * move able to unsettle a point already checked. */
const LAYOUT_PASSES = 4;

/** How many placements a stall-breaking step looks one move past. */
const LOOKAHEAD = 6;

/** One board under consideration: positions, and what is fixed about it. */
class Board {
  readonly adj: number[][];
  pu: Point[];
  /** The gaps above, and the frame margin, in model units for this board. */
  readonly pointGap: number;
  readonly lineGap: number;
  readonly edgeGap: number;
  /** How far each point may sit from where this board has it, on each axis:
   * nothing for one the player placed, {@link Board.drift} for one a planned
   * step drops, wherever the pointer lands it. */
  readonly loose: number[];
  /** Whether a spot must be a snap cell (the snap-to-grid preference). */
  snap = false;

  /** How far a drop aimed at a spot can land from it, on each axis. A snapped
   * drop lands on the cell itself: `snapCellsLandable` keeps cells more than a
   * half-pixel box apart, so no other cell is within reach of one. */
  get drift(): number {
    return this.snap ? 0 : HALF_PIXEL;
  }

  constructor(
    readonly n: number,
    readonly w: number,
    readonly edges: readonly Line[],
    readonly pts: Rational[],
  ) {
    const spacing = pointSpacing(n, w);
    this.pointGap = POINT_GAP * spacing;
    this.lineGap = LINE_GAP * spacing;
    this.edgeGap = EDGE_GAP * spacing;
    this.adj = Array.from({ length: n }, () => []);
    for (const e of edges) {
      this.adj[e.a].push(e.b);
      this.adj[e.b].push(e.a);
    }
    this.pu = pts.map(units);
    this.loose = new Array<number>(n).fill(0);
  }

  move(v: number, to: Rational): void {
    this.pts[v] = to;
    this.pu[v] = units(to);
  }

  /** A counter of the crossings `v`'s lines would make with `v` at a given
   * spot — estimated in floats, for the search. Each of `v`'s lines is tested
   * against a flat copy of the lines it could cross, since the search calls
   * this hundreds of times per point. */
  estimator(v: number): (p: Point) => number {
    const pu = this.pu;
    const lines = this.adj[v].map((u) => {
      const segs: number[] = [];
      for (const f of this.edges) {
        if (f.a === v || f.b === v || f.a === u || f.b === u) continue;
        segs.push(pu[f.a].x, pu[f.a].y, pu[f.b].x, pu[f.b].y);
      }
      return { ux: pu[u].x, uy: pu[u].y, segs: Float64Array.from(segs) };
    });
    return (p) => {
      let c = 0;
      for (const { ux, uy, segs } of lines) {
        const dx = ux - p.x;
        const dy = uy - p.y;
        for (let i = 0; i < segs.length; i += 4) {
          const cx = segs[i];
          const cy = segs[i + 1];
          const ex = segs[i + 2] - cx;
          const ey = segs[i + 3] - cy;
          // Which side of line c-e are p and u, and of line p-u are c and e?
          const s1 = ex * (p.y - cy) - ey * (p.x - cx);
          const s2 = ex * (uy - cy) - ey * (ux - cx);
          if (s1 * s2 >= 0) continue;
          const s3 = dx * (cy - p.y) - dy * (cx - p.x);
          const s4 = dx * (segs[i + 3] - p.y) - dy * (segs[i + 2] - p.x);
          if (s3 * s4 < 0) c++;
        }
      }
      return c;
    };
  }

  /** The lines of `v`'s crossing pairs with `v` at `p`, exactly as the board
   * counts them. `segmentsMeet()` is not symmetric when a point lies on a line, so
   * each pair is tested in `crossingPairs`' argument order — the later edge
   * first — or a count could differ by one from the red lines on screen. */
  crossingsAt(v: number, p: Rational): { u: number; f: Line }[] {
    const { edges } = this;
    const at = (x: number): Rational => (x === v ? p : this.pts[x]);
    const out: { u: number; f: Line }[] = [];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.a !== v && e.b !== v) continue;
      const u = e.a === v ? e.b : e.a;
      for (let j = 0; j < edges.length; j++) {
        const f = edges[j];
        if (f.a === v || f.b === v || f.a === u || f.b === u) continue;
        const [hi, lo] = j > i ? [f, e] : [e, f];
        if (segmentsMeet(at(hi.a), at(hi.b), at(lo.a), at(lo.b))) out.push({ u, f });
      }
    }
    return out;
  }

  /** Is `p` a clear spot for `v`: off the frame, away from the other points,
   * off every line it is not an end of, and with its own lines passing no
   * other point? `scale` shrinks the point and line gaps, never the frame's. */
  isClear(v: number, p: Point, scale = 1): boolean {
    const { pu, edgeGap, w } = this;
    const pointGap = this.pointGap * scale;
    const lineGap = this.lineGap * scale;
    // A hairline under the margin passes: the solved layout sits exactly on
    // it before positions are rounded to 1/64.
    if (Math.min(p.x, p.y, w - p.x, w - p.y) < edgeGap - 1 / 32) return false;
    for (let x = 0; x < this.n; x++) {
      if (x === v) continue;
      if ((p.x - pu[x].x) ** 2 + (p.y - pu[x].y) ** 2 < pointGap ** 2) return false;
      for (const u of this.adj[v]) {
        if (x !== u && segDist2(pu[x], p, pu[u]) < lineGap ** 2) return false;
      }
    }
    for (const f of this.edges) {
      if (f.a === v || f.b === v) continue;
      if (segDist2(p, pu[f.a], pu[f.b]) < lineGap ** 2) return false;
    }
    return true;
  }

  /** How crowded `v` would be at `p` (lower is more spacious). The walls of
   * the box count as neighbors along their length, or the roomiest spot is
   * always against a wall and the board ends up hugging its frame. */
  crowding(v: number, p: Point): number {
    let s = 0;
    for (let u = 0; u < this.n; u++) {
      if (u !== v)
        s += 1 / (Math.hypot(p.x - this.pu[u].x, p.y - this.pu[u].y) + SPREAD_EPS);
    }
    const wallWeight = Math.sqrt(this.n);
    for (const gap of [p.x, p.y, this.w - p.x, this.w - p.y]) {
      s += wallWeight / (gap + SPREAD_EPS);
    }
    return s;
  }

  centroid(v: number): Point | null {
    const nb = this.adj[v];
    if (nb.length === 0) return null;
    let x = 0;
    let y = 0;
    for (const u of nb) {
      x += this.pu[u].x;
      y += this.pu[u].y;
    }
    return { x: x / nb.length, y: y / nb.length };
  }

  /** Where `v`'s crossings that a move to `to` removes sit now. */
  cleared(v: number, to: Rational): Crossing[] {
    const after = this.crossingsAt(v, to);
    return this.crossingsAt(v, this.pts[v])
      .filter(({ u, f }) => !after.some((a) => a.u === u && a.f === f))
      .map(({ u, f }) => ({
        ...intersection(this.pu[v], this.pu[u], this.pu[f.a], this.pu[f.b]),
        lines: `${v}-${u}x${f.a}-${f.b}`,
      }));
  }

  /** Is `v`'s set of crossing pairs the same with `v` at `p` as at `q`? */
  sameCrossings(v: number, p: Rational, q: Rational): boolean {
    const a = this.crossingsAt(v, p);
    const b = this.crossingsAt(v, q);
    return (
      a.length === b.length && a.every((c) => b.some((d) => d.u === c.u && d.f === c.f))
    );
  }

  /**
   * Do `v`'s crossing pairs stay the same wherever `v` lands within `hv` of
   * `q` on each axis, and every other point within its own `loose` of where
   * this board has it?
   *
   * Two closed segments change whether they meet only where an end of one lies
   * on the other: elsewhere they either cross properly or keep a gap, and both
   * survive a small enough nudge. The positions allowed form a product of
   * squares, which is connected, so a pair that can never pass through such a
   * position keeps its status throughout. An end `X` (off by at most `hX` on
   * each axis) can lie on a segment `YZ` (ends off by at most `hY`, `hZ`) only
   * if its nominal position is within `hX + max(hY, hZ)` of the nominal segment
   * on each axis, and so within `√2` times that in a straight line. So every end
   * of either line of each pair `crossingsAt` counts is kept further than that
   * from the other line. The distances are floats, and the margin added is far
   * above their error on a board this size, which only makes the test stricter.
   */
  steady(v: number, q: Point, hv: number): boolean {
    const { pu, loose } = this;
    const at = (x: number) => (x === v ? q : pu[x]);
    const slack = (x: number) => (x === v ? hv : loose[x]);
    const apart = (x: number, a: number, b: number): boolean => {
      const h = slack(x) + Math.max(slack(a), slack(b));
      if (h === 0) return true;
      // An end fixed exactly on a fixed end of the other line stays on it.
      const pinned = (e: number) =>
        slack(x) === 0 && slack(e) === 0 && samePoint(this.pts[x], this.pts[e]);
      if (x !== v && (pinned(a) || pinned(b))) return true;
      const r = Math.SQRT2 * h + FLOAT_MARGIN;
      return segDist2(at(x), at(a), at(b)) > r * r;
    };
    for (const u of this.adj[v]) {
      for (const f of this.edges) {
        if (f.a === v || f.b === v || f.a === u || f.b === u) continue;
        if (
          !apart(v, f.a, f.b) ||
          !apart(u, f.a, f.b) ||
          !apart(f.a, v, u) ||
          !apart(f.b, v, u)
        ) {
          return false;
        }
      }
    }
    // Nor may it share a spot with another point, where a drag grabs either.
    for (let x = 0; x < this.n; x++) {
      if (x !== v && !apart(x, v, v)) return false;
    }
    return true;
  }

  /** Are `v`'s crossing pairs where it stands certain, wherever the points a
   * planned step dropped have landed? */
  steadyWhere(v: number): boolean {
    return this.taken(v) && this.steady(v, this.pu[v], this.loose[v]);
  }

  /** Whether a press where `v` stands takes `v`: of points the player put on
   * one spot, it takes the first (`points-input.ts`'s `under`). */
  private taken(v: number): boolean {
    const here = this.pts[v];
    return !this.pts.some((p, x) => x < v && samePoint(p, here));
  }

  /**
   * The spot nearest `t`, at most `reach` grid steps from it, where the pointer
   * can drop `v` and that gives `v` the crossing pairs it has at `t`; `t`
   * itself when it is one, `null` when none is near. Off the snap grid the
   * steps are the layout's 1/64; on it, a spot is a snap cell.
   */
  land(
    v: number,
    t: Rational,
    reach = this.snap ? SNAP_REACH : NUDGE_REACH,
  ): Rational | null {
    const { w } = this;
    for (const q of this.spotsNear(t, reach)) {
      const p = units(q);
      if (Math.min(p.x, p.y, w - p.x, w - p.y) < FRAME_MARGIN) continue;
      // Two points on one spot would be one blob, and a drag grabs either.
      if (this.pts.some((x, i) => i !== v && samePoint(x, q))) continue;
      if (!this.steady(v, p, this.drift)) continue;
      if (samePoint(q, t) || this.sameCrossings(v, q, t)) return q;
    }
    return null;
  }

  /** The grid spots within `reach` steps of `t` on each axis, nearest first. */
  private spotsNear(t: Rational, reach: number): Rational[] {
    const { n, w } = this;
    const tu = units(t);
    let d = toRational(tu).d;
    let at = (k: number) => k;
    let index = (c: number) => Math.round(c * d);
    let valid = (_k: number) => true;
    if (this.snap) {
      if (!snapCellsLandable(n, w)) return [];
      d = snapDenominator(n);
      at = (g) => snapCenter(w, g);
      index = (c) => Math.round((c * n - c - w / 2) / w);
      valid = (g) => g >= 0 && g <= n - 2;
    }
    const gx = index(tu.x);
    const gy = index(tu.y);
    const out: { q: Rational; dist: number }[] = [];
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        if (!valid(gx + i) || !valid(gy + j)) continue;
        const q = { x: at(gx + i), y: at(gy + j), d };
        const u = units(q);
        out.push({ q, dist: (u.x - tu.x) ** 2 + (u.y - tu.y) ** 2 });
      }
    }
    return out.sort((a, b) => a.dist - b.dist).map((o) => o.q);
  }
}

/** The spots tried for every point: an offset grid over the play box, inside
 * the frame margin `lo`. */
function gridSpots(w: number, lo: number): Rational[] {
  const span = w - 2 * lo;
  const spots: Rational[] = [];
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      spots.push(
        toRational({
          x: lo + (span * (i + 0.37)) / (GRID - 0.26),
          y: lo + (span * (j + 0.61)) / (GRID - 0.26),
        }),
      );
    }
  }
  return spots;
}

/** Each point's place in the solved layout, moved onto a spot the pointer can
 * land on; `null` for a point with no such spot near its place, and for all of
 * them when there is no layout. */
type Places = readonly (Rational | null)[] | null;

interface Clearing {
  vertex: number;
  to: Rational;
}

/**
 * The unplaced point and clear spot that remove the most crossings, the
 * roomiest spot among equals — checked exactly, or `null` if no single move
 * to a spot clear at gap `scale` removes any.
 */
function bestClearing(
  board: Board,
  spots: readonly Rational[],
  placed: readonly boolean[],
  targets: Places,
  scale: number,
): Clearing | null {
  const found: { v: number; p: Rational; gain: number }[] = [];
  for (let v = 0; v < board.n; v++) {
    if (placed[v]) continue;
    const estimate = board.estimator(v);
    const base = estimate(board.pu[v]);
    if (base === 0) continue;
    const options = spots.slice();
    const home = targets?.[v] ?? null;
    if (home !== null) options.push(home);
    const c = board.centroid(v);
    if (c) options.push(toRational(c));
    for (const p of options) {
      const gain = base - estimate(units(p));
      if (gain > 0) found.push({ v, p, gain });
    }
  }
  found.sort((a, b) => b.gain - a.gain);

  // Settle the candidates one gain at a time, best first: only the spots that
  // tie for the best gain still standing need the dearer clearance, spread and
  // exact checks.
  const before = new Map<number, number>();
  for (let i = 0; i < found.length; ) {
    let j = i;
    while (j < found.length && found[j].gain === found[i].gain) j++;
    // Among equals, a move onto the point's place in the solved layout first
    // — it will not have to move again — then the roomiest spot.
    const tier = found
      .slice(i, j)
      .filter(({ v, p }) => board.isClear(v, units(p), scale))
      .map((c) => {
        const home = targets?.[c.v] ?? null;
        return {
          ...c,
          home: home !== null && samePoint(c.p, home) ? 0 : 1,
          crowd: board.crowding(c.v, units(c.p)),
        };
      })
      .sort((a, b) => a.home - b.home || a.crowd - b.crowd || a.v - b.v);
    for (const { v, p } of tier) {
      let b = before.get(v);
      if (b === undefined) {
        b = board.steadyWhere(v) ? board.crossingsAt(v, board.pts[v]).length : -1;
        before.set(v, b);
      }
      // The spot moved to where the pointer can drop the point, with the same
      // crossings, so the counts below are what any drop there makes.
      const to = b < 0 ? null : board.land(v, p);
      if (to === null) continue;
      const after = board.crossingsAt(v, to).length;
      if (after < b) return { vertex: v, to };
    }
    i = j;
  }
  return null;
}

/**
 * The unplaced point to move to its place when no move removes a crossing.
 *
 * Any unplaced point keeps the walk terminating, so the choice is free, and it
 * is made for what the player sees. A point in no crossing, or one a hair from
 * its place, makes a move with nothing to show for it, so those go last; so
 * does a place that is crowded or has a line through it. Among the rest, each
 * placement is tried and the next move searched, and the one whose next move
 * removes the most crossings, less any the placement adds, wins — the payoff
 * the narration can then name.
 */
function nextToPlace(
  board: Board,
  spots: readonly Rational[],
  placed: readonly boolean[],
  targets: readonly (Rational | null)[],
): number {
  const candidates: { v: number; rank: number; net: number }[] = [];
  for (let v = 0; v < board.n; v++) {
    const place = targets[v];
    if (placed[v] || place === null) continue;
    // The place is fixed, so it is one to drop the point on only if the pointer
    // can land it there with the crossings the step will count.
    if (!board.steadyWhere(v) || board.land(v, place, 0) === null) continue;
    const t = units(place);
    const here = board.pu[v];
    const estimate = board.estimator(v);
    const now = estimate(here);
    const idle = now === 0 || Math.hypot(t.x - here.x, t.y - here.y) < board.pointGap;
    const crowded = !board.isClear(v, t);
    candidates.push({
      v,
      rank: (idle ? 2 : 0) + (crowded ? 1 : 0),
      net: -(estimate(t) - now),
    });
  }
  if (candidates.length === 0) return -1;
  const bestRank = Math.min(...candidates.map((c) => c.rank));
  // Each lookahead is a full search, so only the few that add fewest crossings
  // are looked past.
  const tier = candidates
    .filter((c) => c.rank === bestRank)
    .sort((a, b) => b.net - a.net || a.v - b.v)
    .slice(0, LOOKAHEAD);

  // Look one move past each placement in the best tier.
  const trialPlaced = placed.slice();
  for (const c of tier) {
    const from = board.pts[c.v];
    const place = targets[c.v];
    if (place === null) continue;
    board.move(c.v, place);
    trialPlaced[c.v] = true;
    const next =
      bestClearing(board, spots, trialPlaced, targets, 1) ??
      bestClearing(board, spots, trialPlaced, targets, CRAMPED);
    if (next) {
      const x = next.vertex;
      c.net +=
        board.crossingsAt(x, board.pts[x]).length -
        board.crossingsAt(x, next.to).length;
    }
    trialPlaced[c.v] = false;
    board.move(c.v, from);
  }
  tier.sort((a, b) => b.net - a.net || a.v - b.v);
  return tier[0].v;
}

/**
 * The solved layout with every point moved onto a spot the pointer can drop it
 * on: steady, so the layout stays crossing-free wherever each point lands
 * within {@link HALF_PIXEL} of its place, or with snapping on, on a snap cell
 * of its own. A point is moved only to a spot with the crossing pairs its
 * place had, which is none, so the moves keep the layout solved; a point with
 * no such spot near has no place.
 */
function landedLayout(
  state: Untangling,
  layout: readonly Rational[],
  snap: boolean,
): (Rational | null)[] {
  const b = new Board(state.n, state.w, state.lines, layout.slice());
  b.snap = snap;
  b.loose.fill(b.drift);
  const places: (Rational | null)[] = layout.slice();
  for (let pass = 0; pass < LAYOUT_PASSES; pass++) {
    let moved = false;
    for (let v = 0; v < state.n; v++) {
      const t = places[v];
      if (t === null) continue;
      const q = b.land(v, t);
      places[v] = q;
      if (q !== null && !samePoint(q, t)) {
        b.move(v, q);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return places.map((t, v) => (t !== null && b.steadyWhere(v) ? t : null));
}

interface LandedOrientation {
  oriented: Rational[];
  places: (Rational | null)[];
}

/** Per solved layout (`solvedLayout` returns one array per board), and per
 * snap setting: the landed places depend on nothing else. */
const landedCache = new WeakMap<
  readonly Rational[],
  Map<boolean, LandedOrientation[]>
>();

/** `layout` under each symmetry of the square, with its landed places. */
function landedOrientations(
  state: Untangling,
  layout: readonly Rational[],
  snap: boolean,
): LandedOrientation[] {
  let bySnap = landedCache.get(layout);
  if (bySnap === undefined) {
    bySnap = new Map();
    landedCache.set(layout, bySnap);
  }
  let out = bySnap.get(snap);
  if (out === undefined) {
    out = orientations(layout, state.w).map((oriented) => ({
      oriented,
      places: landedLayout(state, oriented, snap),
    }));
    bySnap.set(snap, out);
  }
  return out;
}

/**
 * The solved layout under whichever of the square's symmetries has the most
 * points of the board on their places, then the least motion to it, with those
 * places moved to land on (`landedLayout`). This is `closestOrientation`'s
 * criterion, counted against the landed places: a point the hint placed is on
 * one of those, not on the layout's own spot, and counting it against the
 * layout's spot let the orientation turn under a point just placed and send
 * the hint back for it.
 */
function closestPlaces(
  state: Untangling,
  layout: readonly Rational[],
  snap: boolean,
): { layout: Rational[]; places: (Rational | null)[] } {
  const options = landedOrientations(state, layout, snap).map(
    ({ oriented, places }) => {
      let placed = 0;
      let dist = 0;
      for (const [v, p] of state.pts.entries()) {
        if (onItsPlace(p, places[v])) placed++;
        const a = units(p);
        const b = units(oriented[v]);
        dist += (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      }
      return { layout: oriented, places, placed, dist };
    },
  );
  return options.reduce((best, o) =>
    o.placed > best.placed || (o.placed === best.placed && o.dist < best.dist)
      ? o
      : best,
  );
}

/** Each point's place, as the hint measures "on its place": `null` when there
 * is no solved layout. */
export function solvedPlaces(
  board: Untangling,
  aux?: string,
  snap = false,
): (Rational | null)[] | null {
  const layout = solvedLayout(board.n, board.w, board.lines, aux);
  return layout ? closestPlaces(board, layout, snap).places : null;
}

/** Is `p` on its place: within the half-pixel box a drop aimed at the place
 * lands in? Such a point is never moved again, which is what keeps the walk
 * terminating; within that box its crossings are the place's own. */
const onItsPlace = (p: Rational, place: Rational | null): boolean =>
  place !== null && withinReach(p, place);

/** A planned move, and the exact counts it is told by. */
interface Measured {
  vertex: number;
  to: Rational;
  before: number;
  after: number;
  cleared: Crossing[];
}

function measured(board: Board, vertex: number, to: Rational): Measured {
  return {
    vertex,
    to,
    before: board.crossingsAt(vertex, board.pts[vertex]).length,
    after: board.crossingsAt(vertex, to).length,
    cleared: board.cleared(vertex, to),
  };
}

const untangled = (board: Board): boolean =>
  crossingPairs(board.pts, board.edges).length === 0;

/** A move told on its own. One to the solved layout is told by what it does
 * on the board, the layout itself being nothing the player can see, and by
 * the crossings the next move removes, when that repays what this one adds:
 * "…but frees a move that removes N" justifies the move, so it is said only
 * when the next move takes back at least what this one adds. */
function alone(p: Measured, next: Measured | null): UntangleFacts {
  const gain = next === null ? 0 : next.before - next.after;
  const better = p.after < p.before;
  return {
    point: p.vertex,
    spot: [p.to],
    cleared: p.cleared,
    moved: [p.vertex],
    rest: [],
    how: better
      ? p.after > 0
        ? "cuts"
        : "all"
      : p.after !== p.before
        ? "rises"
        : p.before === 0
          ? "keepsClear"
          : "keeps",
    told: "move",
    before: p.before,
    after: p.after,
    removed: p.cleared.length,
    some: p.cleared.length > 0,
    better,
    opens: !better && gain > 0 && gain >= p.after - p.before ? gain : 0,
    legs: 1,
    left: 0,
    finishes: false,
    continues: false,
    relation: null,
  };
}

/** Leg `leg` of a journey of `legs`, whose points after it are `rest`. */
function legOf(
  p: Measured,
  leg: number,
  legs: number,
  rest: readonly number[],
  finishes: boolean,
): UntangleFacts {
  const better = p.after < p.before;
  const at = leg === 0 ? "first" : rest.length === 0 ? "last" : "next";
  return {
    ...alone(p, null),
    moved: [p.vertex, ...rest],
    rest,
    how:
      p.after === 0
        ? p.before === 0
          ? "stay"
          : "all"
        : better && p.cleared.length > 0
          ? "some"
          : better
            ? "cuts"
            : p.after === p.before
              ? "keeps"
              : "rises",
    told: at,
    opens: 0,
    legs,
    left: rest.length,
    finishes,
    continues: leg > 0,
    relation: { kind: "sequence", at },
  };
}

/**
 * An endgame's moves as one journey, each leg measured on the board as it
 * then stands. `null` when a leg has no spot near its own that the pointer
 * can land on with the same crossings, or when, so moved, the journey no
 * longer does what its first leg says.
 */
function journey(board: Board, { moves, finishes }: Endgame): UntangleFacts[] | null {
  const legs: UntangleFacts[] = [];
  for (const [i, leg] of moves.entries()) {
    const { vertex } = leg;
    const to = board.steadyWhere(vertex) ? board.land(vertex, leg.to) : null;
    if (to === null) return null;
    const p = measured(board, vertex, to);
    board.move(vertex, to);
    board.loose[vertex] = board.drift;
    const rest = moves.slice(i + 1).map((mv) => mv.vertex);
    legs.push(
      moves.length === 1 ? alone(p, null) : legOf(p, i, moves.length, rest, finishes),
    );
  }
  const done = finishes
    ? untangled(board)
    : moves.every(
        ({ vertex }) => board.crossingsAt(vertex, board.pts[vertex]).length === 0,
      );
  return done ? legs : null;
}

/** The moves a hint shows from `start`, or `null` where no move is worth
 * making. `aux` is the deal's answer, where the board has one, and `snap`
 * whether the player's drops land on the snap grid. */
export function untanglePlan(
  start: Untangling,
  aux?: string,
  snap = false,
): readonly UntangleFacts[] | null {
  const { n, w, lines } = start;
  const board = new Board(n, w, lines, start.pts.slice());
  board.snap = snap;
  const layout = solvedLayout(n, w, lines, aux);
  const closest = layout ? closestPlaces(start, layout, snap) : null;
  const oriented = closest?.layout ?? null;
  const targets = closest?.places ?? null;
  const spots = gridSpots(w, Math.max(board.edgeGap, FRAME_MARGIN));
  /** The next move from the board as it stands, or `null` when it is solved or
   * nothing is left to try. */
  const nextMove = (): Measured | null => {
    if (untangled(board)) return null;
    const placed = board.pts.map((p, v) => onItsPlace(p, targets?.[v] ?? null));
    // A roomy spot if one removes a crossing, else a tighter one: a cramped
    // move that helps beats a rearrangement the player cannot see a reason for.
    const clearing =
      bestClearing(board, spots, placed, targets, 1) ??
      bestClearing(board, spots, placed, targets, CRAMPED);
    if (clearing) return measured(board, clearing.vertex, clearing.to);
    if (targets === null) return null;
    const v = nextToPlace(board, spots, placed, targets);
    const place = v < 0 ? null : targets[v];
    return place === null ? null : measured(board, v, place);
  };

  const onPlace = board.pts.map((p, v) => onItsPlace(p, targets?.[v] ?? null));
  const endgame = planEndgame(n, w, lines, board.pts, oriented, onPlace);
  // On a board of its own: a journey given up on leaves its legs moved.
  const trial = new Board(n, w, lines, start.pts.slice());
  trial.snap = snap;
  const legs = endgame === null ? null : journey(trial, endgame);
  if (legs !== null) return legs;

  const planned: Measured[] = [];
  let next = nextMove();
  while (next !== null && planned.length < MAX_PLAN_STEPS) {
    planned.push(next);
    board.move(next.vertex, next.to);
    board.loose[next.vertex] = board.drift;
    next = nextMove();
    // Once few crossings are left, the next request may find a journey, so
    // the plan stops here rather than walk past it.
    if (crossingPairs(board.pts, lines).length <= ENDGAME_CROSSINGS) break;
  }
  // `next` is now the move after the plan's last step, so that step is told
  // exactly as it would be at the head of the next request's plan.
  return planned.length === 0
    ? null
    : planned.map((p, i) => alone(p, planned[i + 1] ?? next));
}

/**
 * Whether dropping `point` at `got` follows the step that asks for it at
 * `want`: within the half-pixel box of the spot, where the pointer puts it at
 * every tile size from `TS_MIN` up, with the crossing pairs it has at the
 * spot, which are what the step's words count and ring. The plan asks only
 * for spots whose whole box gives those pairs, so every such drop completes
 * the step; a drop outside the box is off the plan, whose later steps count on
 * the point being in it.
 */
export function followsSpot(
  board: Untangling,
  point: number,
  got: Rational,
  want: Rational,
): boolean {
  if (!withinReach(got, want)) return false;
  const at = new Board(board.n, board.w, board.lines, board.pts.slice());
  return at.sameCrossings(point, got, want);
}
