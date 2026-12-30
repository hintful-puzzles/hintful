/**
 * The next step of bringing pieces home one at a time, where the one hole on a
 * full grid changes places with a piece beside it: the planner `homing`.
 *
 * Each time it finishes a side of what is left of the grid, so that the pieces
 * there need not move again: a row, or a column where that is shorter, on a
 * side the hole does not finish on. A piece is walked to its place by the
 * rules of upstream's `fifteen.c` (`next_move`). Its last two cannot be placed
 * one after the other without disturbing the first, so they are placed
 * together by a search of the corner, where upstream has a table.
 */

import type { Size } from "../../contract/types.ts";
import { arrangementLength } from "../../solve/arrangement-line.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import type { Planned } from "../planners.ts";
import { type Builder, parOf, whollyShown } from "./planner.ts";

/** The move `homing`, which takes the hole of the arranged `layer` from its
 * binder `hole` to its binder `to`. */
export interface HomingMove {
  readonly homing: string;
  readonly layer: string;
  readonly hole: string;
  readonly to: string;
}

/**
 * The moves that finish `start`, or `null` where none do. `finished` is the
 * finished layer. Each move is one the rules list and is played by them, so a
 * move that is not a change of places with a piece beside the hole is an
 * error, and never a wrong plan.
 */
export function homingLine<P extends Layers, M extends { readonly move: string }>(
  { homing, layer, hole, to }: HomingMove,
  rules: PositionRules<P, M>,
  finished: ArrayLike<number>,
  { w, h }: Size,
  start: P,
): Planned<M, "homing">[] | null {
  const homeOf = new Map(Array.from(finished, (value, c) => [value, c]));
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const line: { move: M; piece: number; goal: number; home: number }[] = [];
  // The place being filled. While its piece is brought there, one home before
  // it on the same side may be moved aside and back, and cells rise along a
  // side, so the place is the highest the steps have been for.
  let home = -1;
  let p = start;
  // Upstream's bound on its own plan, which no board that finishes reaches.
  for (let left = 5 * (w * h) ** 3; ; left--) {
    if (left === 0) throw new Error(`${homing}: homing does not finish`);
    const moves = rules.moves(p).filter((m) => m.move === homing);
    if (moves.length === 0) return null;
    const from = cellOf(moves[0], hole);
    const values = p[layer];
    const homes = Array.from(values, (value) => homeOf.get(value) ?? -1);
    const step = homingStep({ w, h, home: homes, hole: from });
    if (step === "stuck") return null;
    if (step === "done") break;
    const move = moves.find((m) => cellOf(m, to) === step.to);
    if (move === undefined)
      throw new Error(`${homing}: the hole cannot go from ${from} to ${step.to}`);
    home = Math.max(home, step.target);
    const piece = values[step.to];
    const goal = finished[home];
    line.push({ move, piece, goal, home });
    const empty = values[from];
    p = rules.play(p, move);
    if (p[layer][from] !== piece || p[layer][step.to] !== empty)
      throw new Error(`${homing}: the hole and a piece beside it do not change places`);
    if (piece === goal && from === home) home = -1;
  }
  // Whether a piece stays is a fact about the moves after the one that moved
  // it.
  const lastOf = new Map(line.map(({ piece }, i) => [piece, i]));
  return line.map(({ move, piece, goal, home: place }, i) => ({
    move,
    facts: { goal, home: place, stays: lastOf.get(piece) === i },
  }));
}

/** Where the pieces of a grid stand. */
export interface Homing {
  readonly w: number;
  readonly h: number;
  /** For each cell, the cell that what stands on it finishes on, the hole
   * included. */
  readonly home: readonly number[];
  readonly hole: number;
}

/** The hole's next cell, beside it, and the home of the piece this is for. */
export interface HomingStep {
  readonly to: number;
  readonly target: number;
}

/** A place in what is left of the grid: how far along the side being
 * finished, and how far in from it. */
interface Spot {
  readonly u: number;
  readonly v: number;
}

/** What is left of the grid, seen from the side being finished. */
interface Side {
  readonly length: number;
  readonly depth: number;
  cellAt(s: Spot): number;
  spotOf(c: number): Spot;
}

/** The next step, `"done"` where every piece is home, or `"stuck"` where the
 * last corner cannot be finished. */
export function homingStep({
  w,
  h,
  home,
  hole,
}: Homing): HomingStep | "done" | "stuck" {
  for (const side of sidesOf(w, h, home[hole])) {
    for (let u = 0; u < side.length; u++) {
      const target = side.cellAt({ u, v: 0 });
      if (home[target] === target) continue;
      const spotOf = (piece: number): Spot => side.spotOf(home.indexOf(piece));
      const to = holeStep(side, u, spotOf, side.spotOf(hole));
      return to === null ? "stuck" : { to: side.cellAt(to), target };
    }
  }
  return "done";
}

/** The sides in the order they are finished, until the hole's own cell, at
 * `end`, is all that is left. */
function* sidesOf(w: number, h: number, end: number): Generator<Side> {
  const ex = end % w;
  const ey = Math.floor(end / w);
  let [left, top, wide, high] = [0, 0, w, h];
  while (wide > 1 || high > 1) {
    const [x0, y0, x1, y1] = [left, top, left + wide - 1, top + high - 1];
    if (wide <= high) {
      const far = ey === y0;
      yield {
        length: wide,
        depth: high,
        cellAt: ({ u, v }) => (far ? y1 - v : y0 + v) * w + x0 + u,
        spotOf: (c) => {
          const y = Math.floor(c / w);
          return { u: (c % w) - x0, v: far ? y1 - y : y - y0 };
        },
      };
      if (!far) top++;
      high--;
    } else {
      const far = ex === x0;
      yield {
        length: high,
        depth: wide,
        cellAt: ({ u, v }) => (y0 + u) * w + (far ? x1 - v : x0 + v),
        spotOf: (c) => {
          const x = c % w;
          return { u: Math.floor(c / w) - y0, v: far ? x1 - x : x - x0 };
        },
      };
      if (!far) left++;
      wide--;
    }
  }
}

/** Where the hole goes next, to bring the piece whose place is `at` along
 * `side` there, those before it being home; `null` where it cannot be. */
function holeStep(
  side: Side,
  at: number,
  spotOf: (piece: number) => Spot,
  hole: Spot,
): Spot | null {
  const { length, depth } = side;
  const last = length - 1;
  const wide = Math.min(2, length);
  const deep = Math.min(3, depth);
  const first = length - wide;
  const piece = spotOf(side.cellAt({ u: at, v: 0 }));

  if (at >= first) {
    const pair = Array.from({ length: wide }, (_, i) =>
      spotOf(side.cellAt({ u: first + i, v: 0 })),
    );
    if ([hole, ...pair].every(({ u, v }) => u >= first && u <= last && v < deep)) {
      const slot = ({ u, v }: Spot): number => v * wide + u - first;
      const to = cornerStep(wide, deep, slot(hole), pair.map(slot));
      return to === null ? null : { u: first + (to % wide), v: Math.floor(to / wide) };
    }
  }
  if (at < last) return walk(piece, hole, { u: at, v: 0 });

  // The last piece is brought next to its place, and the hole after it, which
  // puts both in the corner.
  if (hole.v === 0) return { u: hole.u, v: 1 };
  if (piece.u !== last || piece.v !== 1) {
    // Walked as seen from the side's other end, so the hole keeps clear of
    // the pieces already home.
    const flip = ({ u, v }: Spot): Spot => ({ u: last - u, v });
    return flip(walk(flip(piece), flip(hole), { u: 0, v: 1 }));
  }
  return hole.u === last ? { u: hole.u, v: hole.v - 1 } : { u: hole.u + 1, v: hole.v };
}

/** Where the hole goes next, to walk `piece` to `to`. */
function walk(piece: Spot, hole: Spot, to: Spot): Spot {
  const inward: Spot = { u: hole.u, v: hole.v + 1 };
  const outward: Spot = { u: hole.u, v: hole.v - 1 };
  const along = (by: number): Spot => ({ u: hole.u + by, v: hole.v });
  const toPiece = along(hole.u < piece.u ? 1 : -1);
  const off = piece.u - to.u;
  const deep = piece.v - to.v;
  /** Whether the hole is on the side of the piece that it must move to. */
  const ahead = off * (piece.u - hole.u) > 0;

  if (hole.v < piece.v) {
    if (hole.u === piece.u || (hole.v === to.v && hole.u === to.u)) return inward;
    return !ahead || deep > Math.abs(off) ? toPiece : inward;
  }
  if (hole.v === piece.v) {
    if (off === 0) return hole.u > piece.u || deep > 1 ? outward : inward;
    if (ahead) return toPiece;
    return hole.v === to.v || (hole.v === to.v + 1 && hole.u < to.u) ? inward : outward;
  }
  if (off === 0) return hole.u > piece.u ? outward : along(1);
  if (hole.u === piece.u) return along(hole.u < to.u ? 1 : -1);
  if (ahead) return hole.v === to.v + 1 && hole.u < to.u ? toPiece : outward;
  return deep > Math.abs(off) ? outward : toPiece;
}

/**
 * The first slot the hole moves to on a shortest way to put each of `pieces`
 * in the slot of its own index, in a corner `wide` by `deep` whose slots are
 * numbered in reading order; `null` where there is none. Of ways as short it
 * takes the first by the order the slots are tried in at each move, so after
 * a move of the way chosen the rest of it is chosen again.
 */
function cornerStep(
  wide: number,
  deep: number,
  hole: number,
  pieces: readonly number[],
): number | null {
  interface Node {
    readonly hole: number;
    readonly pieces: readonly number[];
    readonly first: number | null;
  }
  const queue: Node[] = [{ hole, pieces, first: null }];
  const seen = new Set([String([hole, ...pieces])]);
  for (const at of queue) {
    if (at.first !== null && at.pieces.every((slot, i) => slot === i)) return at.first;
    const u = at.hole % wide;
    const next = [
      ...(at.hole + wide < wide * deep ? [at.hole + wide] : []),
      ...(at.hole >= wide ? [at.hole - wide] : []),
      ...(u > 0 ? [at.hole - 1] : []),
      ...(u < wide - 1 ? [at.hole + 1] : []),
    ];
    for (const to of next) {
      const moved = at.pieces.map((slot) => (slot === to ? at.hole : slot));
      const key = String([to, ...moved]);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ hole: to, pieces: moved, first: at.first ?? to });
    }
  }
  return null;
}

/** How many moves a good line has. Bringing the pieces home one at a time
 * takes half as many again. */
function homingLength<P extends Layers, M extends { readonly move: string }>(
  { homing, layer, hole }: HomingMove,
  rules: PositionRules<P, M>,
  goal: Layers[string],
  { adj4 }: GridSpace,
  p: P,
): number | null {
  const open = rules.moves(p).find((m) => m.move === homing);
  if (open === undefined) return null;
  return arrangementLength({
    start: p[layer],
    goal,
    ways: 1,
    facing: new Uint8Array(goal.length),
    shuffles: Array.from(adj4, (beside, c) =>
      beside
        .filter((d) => d > c)
        .map((d) => ({ cells: [c, d], from: [d, c], spin: [0, 0] })),
    ).flat(),
    hole: p[layer][(open as Readonly<Record<string, unknown>>)[hole] as number],
  });
}

export const homingPlanner: Builder<HomingMove> = (cx, how) => ({
  ...whollyShown((s) =>
    homingLine(how, cx.rulesOf(s), cx.finishedOf(s, how.layer), s.board, s.position),
  ),
  aims: (s) =>
    parOf(
      homingLength(
        how,
        cx.rulesOf(s),
        cx.finishedOf(s, how.layer),
        cx.spaceOf(s),
        s.position,
      ),
    ),
});
