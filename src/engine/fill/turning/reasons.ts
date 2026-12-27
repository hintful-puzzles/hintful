/**
 * Why a step of the ladder holds on a board of turned pieces (`play.turns`),
 * in the terms a player records: the ways a square can turn, each ruled out
 * by a known side, a loop, a group sealed off, or a square beside it left no
 * way to turn. The description's ladder decides each step; this says why, for
 * the hint's words, reading the same facts a player can record: **side
 * notes** (a wire crosses this side, or none does), **locks**, and the
 * **walls** the board shows. A square's own orientation is unknown until it
 * is locked, however it happens to be turned.
 *
 * A way of turning a square is ruled out at a rung by the first of these that
 * holds, each rung adding one (`play.turns.reasons` names the techniques of
 * each, and an idea it does not name rules nothing out):
 *
 * - **side** (`fit`): it contradicts a wall, a note, or a locked neighbor;
 * - **loop**: its new wires join two squares the known wires already join;
 * - **sealed** (`seal`): its wires, and the squares they could run on to,
 *   reach fewer squares than there are. A wire runs on across a side some way
 *   of each square there wires, between squares that are not dead ends, and
 *   ends at a dead end;
 * - **neighbor** (`strand`): turned so, it leaves a square beside it no way
 *   to turn that fits the known sides and closes no loop.
 *
 * Each mirrors what a description of the rung states, and `hint.ts`
 * refuses a step whose ways this does not rule out as the ladder did.
 */

import { Dsf } from "../../board/dsf.ts";
import { anticlockwise, DIRECTIONS, opposite } from "../../board/square-edges.ts";
import { offset } from "../../mechanics/wires.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import type { FactGraph } from "../../solve/fact-graph.ts";
import type { FillBoard, FillModule } from "../board.ts";
import {
  geometryOfBoard,
  LOCKED,
  NO_WIRE,
  recordedValues,
  type TurnedGeometry,
  turnedOf,
  WIRE,
  wallsOf,
  wrapsOf,
} from "./turning.ts";

/** A firing of the ladder as a walk took it: the square it is about, and the
 * side it notes, absent for a lock. */
export interface Fired {
  readonly c: number;
  readonly e?: number;
}

/** What is known about the side between two squares: nothing, a wire, or none. */
export type Known = 0 | typeof WIRE | typeof NO_WIRE;

/** Where a known side comes from: a wall, a note, or a locked square beside it
 * (which one), in the order a sentence would rather cite them. */
export type SideSource =
  | { readonly kind: "wall" }
  | { readonly kind: "note" }
  | { readonly kind: "lock"; readonly at: number };

/** A side, named from square `at` in direction `dir`. */
export interface Side {
  readonly at: number;
  readonly dir: number;
}

/**
 * What is known, read off the walk's marks and the graph of the facts its
 * firings made: a side is known where the marks have it, and it comes from
 * the player's own record (a wall, a note, the lowest-index locked square
 * beside it) or from the firing that placed it. The walk returns with a
 * firing's facts already on the marks, so {@link before} reads them as not
 * yet known, which is how the firing's sentence found the board.
 */
export class Facts {
  readonly w: number;
  readonly h: number;
  readonly wraps: boolean;
  readonly g: TurnedGeometry;
  /** Per square, its wire mask: as the board shows it until the hint locks
   * the square, then as the lock turns it (orientation is irrelevant
   * before). */
  readonly wires: Uint8Array;
  /** Per square, whether the player or the hint has locked it. */
  readonly locked: Uint8Array;
  /** Per square, its walled sides. */
  private readonly walls: Uint8Array;
  /** The ideas the board rules turnings out with. */
  readonly ideas: ReadonlySet<Rung>;
  /** How many squares there are, each with a wire: the size of the network. */
  readonly area: number;
  /** Per edge, what the player's own record says: the marks' seed. */
  private readonly rooted: Int16Array;
  /** The edges the firing being explained placed, which it found open. */
  private hidden: ReadonlySet<number> = new Set();
  /** The sides `assuming` supposes, by edge, and the square it locks. */
  private readonly supposed = new Map<number, Known>();
  private supposedAt = -1;

  constructor(
    module: FillModule,
    private readonly board: FillBoard,
    private readonly m: CellMarks,
    private readonly graph: FactGraph,
    /** The firings the walk took, by their place in the graph. */
    private readonly fired: readonly Fired[],
  ) {
    this.w = board.w;
    this.h = board.h;
    this.wraps = wrapsOf(module, board.dealt);
    this.g = geometryOfBoard(module, board);
    const { tiles } = turnedOf(board);
    this.wires = Uint8Array.from(tiles, (t) => t & 0xf);
    this.locked = Uint8Array.from(tiles, (t) => (t & LOCKED ? 1 : 0));
    this.walls = wallsOf(module, board);
    this.area = board.w * board.h;
    this.ideas = new Set(Object.keys(module.play?.turns?.reasons ?? {}) as Rung[]);
    this.rooted = recordedValues(module, board);
  }

  neighbor(i: number, d: number): number {
    const o = offset(i % this.w, Math.floor(i / this.w), d, this.w, this.h);
    return o.y * this.w + o.x;
  }
  /** What is known of side `d` of square `i`. A side that joins no square, across
   * the edge of a grid that does not wrap there, is the wall the board draws
   * round it. */
  get(i: number, d: number): Known {
    const e = this.g.sideEdge[i * 16 + d];
    if (e < 0) return NO_WIRE;
    const supposed = this.supposed.get(e);
    if (supposed !== undefined) return supposed;
    if (this.hidden.has(e)) return 0;
    return this.m.grid[e] as Known;
  }
  /** Where the known side `d` of square `i` comes from. */
  from(i: number, d: number): SideSource {
    if (this.walls[i] & d) return { kind: "wall" };
    const e = this.g.sideEdge[i * 16 + d];
    const j = this.neighbor(i, d);
    if (this.supposed.has(e)) return { kind: "lock", at: this.supposedAt };
    if (this.rooted[e] !== 0) {
      if (this.board.values[e] !== 0) return { kind: "note" };
      const { tiles } = turnedOf(this.board);
      return { kind: "lock", at: Math.min(...[i, j].filter((t) => tiles[t] & LOCKED)) };
    }
    // A side is placed as the edge's own value, a fact about a "cell".
    const by = this.fired[this.graph.factsAbout("cells", e)[0].firing];
    return by.e === undefined ? { kind: "lock", at: by.c } : { kind: "note" };
  }
  /** What `look` reads with the edges `placed` (a firing's) as they were
   * before it. */
  before<T>(placed: ReadonlySet<number>, look: () => T): T {
    this.hidden = placed;
    try {
      return look();
    } finally {
      this.hidden = new Set();
    }
  }
  /** Record square `i` locked by the hint, showing `wires`. */
  lock(i: number, wires: number): void {
    this.locked[i] = 1;
    this.wires[i] = wires;
  }
  /** What `look` reads with square `i` locked showing `wires`. The lock is
   * taken back after. */
  assuming<T>(i: number, wires: number, look: () => T): T {
    const was = this.wires[i];
    const open = DIRECTIONS.filter((d) => this.get(i, d) === 0);
    this.wires[i] = wires;
    this.supposedAt = i;
    for (const d of open)
      this.supposed.set(this.g.sideEdge[i * 16 + d], wires & d ? WIRE : NO_WIRE);
    try {
      return look();
    } finally {
      for (const d of open) this.supposed.delete(this.g.sideEdge[i * 16 + d]);
      this.wires[i] = was;
    }
  }
}

/** The distinct ways a square's wires can be turned. */
function turnings(wires: number): number[] {
  const out = [wires];
  for (let w = anticlockwise(wires); w !== wires; w = anticlockwise(w)) out.push(w);
  return out;
}

const arms = (wires: number): number => DIRECTIONS.filter((d) => wires & d).length;

/** A way of turning contradicts known sides; `sides` are all of them, from
 * the square. */
interface Clash {
  readonly kind: "side";
  readonly sides: readonly Side[];
}

/** A way of turning joins, by its new wires in `dirs`, squares the known wires
 * already join; `path` is the known-wire route between them. */
interface Loop {
  readonly kind: "loop";
  readonly dirs: readonly number[];
  readonly path: readonly number[];
}

/** Why one way of turning a square is ruled out. */
export type Why =
  | Clash
  | Loop
  /** It would split the grid in two: the squares its wires reach, and run on
   * to, and the rest. `group` is the smaller part, which shows where the split
   * is, and `joined` whether that is the part the square joins. */
  | {
      readonly kind: "sealed";
      readonly group: readonly number[];
      readonly joined: boolean;
    }
  /** It leaves square `at`, beside it, no way to turn: `ways` are all of that
   * square's, each with why it cannot be once this one is turned so. A side
   * the two squares share is known there only while this one is turned so. */
  | {
      readonly kind: "neighbor";
      readonly at: number;
      readonly ways: readonly { readonly wires: number; readonly why: Clash | Loop }[];
    };

/** The ways a square can turn that a rung leaves, and why each other is out. */
export interface Survey {
  readonly alive: readonly number[];
  readonly ruledOut: readonly { readonly wires: number; readonly why: Why }[];
}

function wiredComponents(f: Facts): Dsf {
  const n = f.w * f.h;
  const dsf = new Dsf(n);
  for (let i = 0; i < n; i++)
    for (const d of DIRECTIONS)
      if (f.get(i, d) === WIRE) dsf.merge(i, f.neighbor(i, d));
  return dsf;
}

/** The known-wire route from `a` to `b`, which must be joined. */
function wiredPath(f: Facts, a: number, b: number): number[] {
  const prev = new Map<number, number>([[a, a]]);
  const queue = [a];
  for (let q = 0; q < queue.length; q++) {
    const t = queue[q];
    if (t === b) break;
    for (const d of DIRECTIONS) {
      if (f.get(t, d) !== WIRE) continue;
      const u = f.neighbor(t, d);
      if (prev.has(u)) continue;
      prev.set(u, t);
      queue.push(u);
    }
  }
  const out = [b];
  for (let t = b; t !== a; ) {
    t = prev.get(t) ?? a;
    out.push(t);
  }
  return out.reverse();
}

/** The known sides turning `i` to `w` contradicts. */
function clashOf(f: Facts, i: number, w: number): Clash | null {
  const clash = DIRECTIONS.filter((d) => {
    const k = f.get(i, d);
    return k !== 0 && (k === WIRE) !== ((w & d) !== 0);
  });
  return clash.length > 0
    ? { kind: "side", sides: clash.map((dir) => ({ at: i, dir })) }
    : null;
}

/** The loop turning `i` to `w` closes, across sides not yet known, through
 * squares the known wires (`comps`) already join. */
function loopOf(f: Facts, i: number, w: number, comps: Dsf): Loop | null {
  const joined: { d: number; t: number }[] = [];
  for (const d of DIRECTIONS) {
    if (!(w & d) || f.get(i, d) !== 0) continue;
    const t = f.neighbor(i, d);
    const twin = comps.equivalent(t, i)
      ? { d: 0, t: i }
      : joined.find((j) => comps.equivalent(j.t, t));
    if (twin)
      return {
        kind: "loop",
        dirs: twin.d ? [twin.d, d] : [d],
        path: wiredPath(f, twin.t, t),
      };
    joined.push({ d, t });
  }
  return null;
}

/** Whether some way square `t` can turn that fits its known sides wires side
 * `d`. */
function usable(f: Facts, t: number, d: number): boolean {
  return turnings(f.wires[t]).some((w) => (w & d) !== 0 && clashOf(f, t, w) === null);
}

/**
 * Where a wire can run on, for the facts as they stand: across the sides
 * some way of each square there wires, between two squares that are not dead
 * ends, and on to the dead ends beside.
 */
class Runs {
  constructor(private readonly f: Facts) {}

  /** Whether a wire can cross side `d` of square `i`: both squares either side
   * lead on, and some way of each wires it. */
  private passes(i: number, d: number): boolean {
    const f = this.f;
    const j = f.neighbor(i, d);
    return (
      arms(f.wires[i]) > 1 &&
      arms(f.wires[j]) > 1 &&
      usable(f, i, d) &&
      usable(f, j, opposite(d))
    );
  }

  /** The squares a wire from square `i` across its side `d` could reach: the
   * square `j` there, and on from each side `j` could carry it on across, the
   * run past it across sides of neither `i` nor `j`. */
  reach(i: number, d: number): number[] {
    const f = this.f;
    const j = f.neighbor(i, d);
    const into = f.g.sideEdge[i * 16 + d];
    const out = new Set([j]);
    const shut = new Set<number>();
    for (const t of [i, j])
      for (const e of DIRECTIONS) {
        const edge = f.g.sideEdge[t * 16 + e];
        if (edge >= 0) shut.add(edge);
      }
    const inSide = DIRECTIONS.find((e) => f.g.sideEdge[j * 16 + e] === into) ?? 0;
    for (const e of DIRECTIONS) {
      const y = f.g.sideEdge[j * 16 + e];
      if (y < 0 || y === into) continue;
      const carries = turnings(f.wires[j]).some(
        (w) => (w & inSide) !== 0 && (w & e) !== 0 && clashOf(f, j, w) === null,
      );
      if (carries) for (const t of this.runAvoiding(f.neighbor(j, e), shut)) out.add(t);
    }
    return [...out];
  }

  /** {@link run} from `u`, its group joined across no side in `shut`. */
  private runAvoiding(u: number, shut: ReadonlySet<number>): number[] {
    const f = this.f;
    const group = new Set([u]);
    const todo = [u];
    for (let t = todo.pop(); t !== undefined; t = todo.pop())
      for (const d of DIRECTIONS) {
        const edge = f.g.sideEdge[t * 16 + d];
        if (edge < 0 || shut.has(edge) || !this.passes(t, d)) continue;
        const z = f.neighbor(t, d);
        if (group.has(z)) continue;
        group.add(z);
        todo.push(z);
      }
    const out = new Set(group);
    for (const t of group) {
      if (arms(f.wires[t]) < 2) continue;
      for (const d of DIRECTIONS) {
        if (f.g.sideEdge[t * 16 + d] < 0) continue;
        const z = f.neighbor(t, d);
        if (arms(f.wires[z]) === 1 && usable(f, t, d) && usable(f, z, opposite(d)))
          out.add(z);
      }
    }
    return [...out];
  }
}

/** What turning `i` to `wires` would close off from the rest, where its
 * wires and the squares they could reach reach fewer squares than there are. */
function sealedBy(f: Facts, i: number, wires: number, runs: Runs): Why | null {
  const reached = new Set([i]);
  for (const d of DIRECTIONS)
    if (wires & d) for (const t of runs.reach(i, d)) reached.add(t);
  if (reached.size >= f.area) return null;
  const joined = reached.size - 1 <= f.area - reached.size;
  const group = joined
    ? [...reached].filter((t) => t !== i)
    : Array.from({ length: f.area }, (_, t) => t).filter((t) => !reached.has(t));
  return { kind: "sealed", group, joined };
}

/**
 * Why turning `i` to `wires` leaves a square beside it no way to turn: each
 * way of that square contradicts the known sides, this one's as turned so
 * among them, or closes a loop through the known wires and this one's.
 */
function strandedBy(f: Facts, i: number, wires: number): Why | null {
  return f.assuming(i, wires, () => {
    const comps = wiredComponents(f);
    for (const d of DIRECTIONS) {
      if (f.g.sideEdge[i * 16 + d] < 0) continue;
      const j = f.neighbor(i, d);
      if (j === i || DIRECTIONS.every((e) => f.get(j, e) !== 0)) continue;
      const ways: { wires: number; why: Clash | Loop }[] = [];
      for (const w of turnings(f.wires[j])) {
        const why =
          clashOf(f, j, w) ?? (f.ideas.has("loop") ? loopOf(f, j, w, comps) : null);
        if (why === null) break;
        ways.push({ wires: w, why });
      }
      if (ways.length === turnings(f.wires[j]).length)
        return { kind: "neighbor", at: j, ways };
    }
    return null;
  });
}

/** The rungs of the ladder, in its order: each rules out what the ones
 * before it do, and more. */
export const RUNGS = ["fit", "loop", "seal", "strand"] as const;
export type Rung = (typeof RUNGS)[number];

/** Every way square `i` could turn, and why each the rung `rung` rules out
 * is: by the first reason that holds, in the rungs' order. */
export function survey(f: Facts, i: number, rung: Rung): Survey {
  const k = RUNGS.indexOf(rung);
  const comps = k >= 1 && f.ideas.has("loop") ? wiredComponents(f) : null;
  const runs = k >= 2 && f.ideas.has("seal") ? new Runs(f) : null;
  const alive: number[] = [];
  const ruledOut: { wires: number; why: Why }[] = [];
  for (const w of turnings(f.wires[i])) {
    const why =
      clashOf(f, i, w) ??
      (comps && loopOf(f, i, w, comps)) ??
      (runs && sealedBy(f, i, w, runs)) ??
      (k >= 3 ? strandedBy(f, i, w) : null);
    if (why) ruledOut.push({ wires: w, why });
    else alive.push(w);
  }
  return { alive, ruledOut };
}

/** One fact a step adds, and the reasons it rests on: the ways of turning the
 * square that would have said otherwise, each with why it cannot. */
export type Step =
  | {
      readonly kind: "note";
      readonly at: number;
      readonly dir: number;
      readonly value: typeof WIRE | typeof NO_WIRE;
      readonly alive: readonly number[];
      readonly because: readonly { readonly wires: number; readonly why: Why }[];
    }
  | {
      readonly kind: "lock";
      readonly at: number;
      readonly wires: number;
      readonly because: readonly { readonly wires: number; readonly why: Why }[];
    };

/** Record the lock a lock step makes on `f`; a note step is on the marks
 * already. */
export function record(f: Facts, step: Step): void {
  if (step.kind === "lock") f.lock(step.at, step.wires);
}
