/**
 * The planner `slides`: a line of slides from the shared slide planner
 * (`hint/slide-planner.ts`), and the piece each one is told by. A slide moves
 * a whole line, so which of its pieces a step follows is read off the plan.
 */

import type { Size } from "../contract/types.ts";
import {
  planSlides,
  type SlideMove,
  type SlidePuzzle,
  toroidalDist,
} from "../hint/slide-planner.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { LineSlide, SlidingMove } from "./line-slide.ts";
import type { Planned } from "./planners.ts";

/** How far a board is from finished: its pieces' travel round the edges to
 * their places, and `tangles` more for each cycle of misplaced pieces beyond
 * the first `past`, which travel prices far too low. */
type SlideDistance = "travel" | { readonly tangles: number; readonly past: number };

/** The slides the planner plans, until `layer` is as the finished board has
 * it. The budgets are `SlidePuzzle`'s. */
export interface SlidesMove {
  readonly slides: string;
  readonly layer: string;
  readonly distance: SlideDistance;
  readonly budget: {
    readonly states: number;
    readonly exact: { readonly depth: number; readonly states: number };
    readonly deep?: { readonly forward: number; readonly back: number };
  };
}

/** The cell each piece of `goal` finishes on, by its value. */
function homesOf(goal: Layers[string]): Int32Array {
  const homes = new Int32Array(Math.max(...goal) + 1).fill(-1);
  goal.forEach((piece, c) => {
    homes[piece] = c;
  });
  return homes;
}

/** `distance` on a board `w` by `h`, as the planner's search asks it of every
 * board it meets. */
export function slideDistance(
  distance: SlideDistance,
  homes: Int32Array,
  { w, h }: Size,
): (board: Int32Array) => number {
  const size = w * h;
  const travel = Int32Array.from({ length: size * size }, (_, i) => {
    const [from, to] = [Math.floor(i / size), i % size];
    return (
      toroidalDist(Math.floor(from / w), Math.floor(to / w), h) +
      toroidalDist(from % w, to % w, w)
    );
  });
  const traveled = (board: Int32Array): number => {
    let total = 0;
    for (let c = 0; c < size; c++) total += travel[c * size + homes[board[c]]];
    return total;
  };
  if (distance === "travel") return traveled;

  const { tangles, past } = distance;
  const seen = new Uint8Array(size);
  return (board) => {
    seen.fill(0);
    let cycles = 0;
    for (let c = 0; c < size; c++) {
      if (seen[c] === 1 || homes[board[c]] === c) continue;
      cycles++;
      for (let at = c; seen[at] === 0; at = homes[board[at]]) seen[at] = 1;
    }
    return traveled(board) + tangles * Math.max(0, cycles - past);
  };
}

/** Whether `m` takes back some of `last`, a slide of a line of `n` cells. */
function takesBack(last: number, m: number, n: number): boolean {
  const shorter = (by: number): number => toroidalDist(((by % n) + n) % n, 0, n);
  return shorter(last + m) < shorter(last);
}

/**
 * The slides toward `goal` from `p`, with the piece each is told by, or `null`
 * where the searches run out of reach. They may stop at a board nearer to
 * `goal`. One that is not a shortest line to it never opens by taking back
 * some of `slid`, the player's last slide.
 */
export function plannedSlides<P extends Layers, M>(
  { layer, distance, budget }: SlidesMove,
  { line, by }: SlidingMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  goal: Layers[string],
  { w, h }: Size,
  p: P,
  slid: LineSlide | null,
): Planned<LineSlide, "slides">[] | null {
  const homes = homesOf(goal);
  const binder = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  // `describedSpace` numbers the rows and then the columns.
  const lineOf = ({ axis, index }: SlideMove): number =>
    axis === "row" ? index : h + index;
  const moves = rules.moves(p).map((m): SlideMove => {
    const at = binder(m, line);
    const delta = binder(m, by);
    return at < h
      ? { axis: "row", index: at, delta }
      : { axis: "col", index: at - h, delta };
  });
  const { exact, deep } = budget;
  const puzzle: SlidePuzzle = {
    w,
    h,
    start: Int32Array.from(p[layer]),
    goal: Int32Array.from(goal),
    moves,
    heuristic: slideDistance(distance, homes, { w, h }),
    maxStates: budget.states,
    exactSearch: { maxDepth: exact.depth, maxStates: exact.states },
    ...(deep === undefined
      ? {}
      : { deepSearch: { forwardDepth: deep.forward, databaseDepth: deep.back } }),
    ...(slid === null
      ? {}
      : {
          rejectFirstMove: (m: SlideMove) =>
            lineOf(m) === slid.slide &&
            takesBack(slid.by, m.delta, sp.lineCells[slid.slide].length),
        }),
  };
  const plan = planSlides(puzzle);
  if (plan.moves.length === 0 && !plan.reachedGoal) return null;

  const slides = plan.moves.map((m) => ({
    slide: lineOf(m),
    cells: sp.lineCells[lineOf(m)],
    on: m.delta,
  }));
  /** Where `slide` takes the piece on `c`, one of its cells. */
  const landing = ({ cells, on }: (typeof slides)[number], c: number): number => {
    const n = cells.length;
    return cells[(((cells.indexOf(c) + on) % n) + n) % n];
  };

  const planned: Planned<LineSlide, "slides">[] = [];
  let board = puzzle.start;
  slides.forEach((slide, i) => {
    const { cells } = slide;
    const before = planned[i - 1]?.facts;
    // The slide before this one looked ahead to it, and said where it ends.
    const continues = before !== undefined && before.ends !== before.lands;
    const first = (from: readonly number[]): number =>
      from.reduce((a, b) => (homes[board[b]] < homes[board[a]] ? b : a));
    const astray = cells.filter((c) => homes[board[c]] !== c);
    const moved = continues ? before.lands : first(astray.length > 0 ? astray : cells);
    const lands = landing(slide, moved);

    const next = slides[i + 1];
    const crosses =
      next !== undefined &&
      next.slide < h !== slide.slide < h &&
      next.cells.includes(lands);
    const ends = crosses ? landing(next, lands) : lands;
    planned.push({
      // The way that keeps the piece on the grid, whichever the search took.
      move: { slide: slide.slide, by: cells.indexOf(lands) - cells.indexOf(moved) },
      facts: { moved, lands, ends, continues },
    });

    const after = board.slice();
    for (const c of cells) after[landing(slide, c)] = board[c];
    board = after;
  });
  return planned;
}

/** What is left of the hinted slide `step` after the player's `made`: 0 where
 * it is done, whichever way round, and `null` where `made` is of another line,
 * goes the other way or goes past it. `n` is how many cells its line has. */
export function slideLeft(made: LineSlide, step: LineSlide, n: number): number | null {
  if (made.slide !== step.slide) return null;
  const left = step.by - made.by;
  if (left % n === 0) return 0;
  const short =
    Math.sign(made.by) === Math.sign(step.by) && Math.abs(made.by) < Math.abs(step.by);
  return short ? left : null;
}
