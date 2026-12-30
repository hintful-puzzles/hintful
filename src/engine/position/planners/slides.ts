/**
 * The planner `slides`: a line of slides from the shared slide planner
 * (`hint/slide-planner.ts`), each told by one piece (`slide-follow.ts`).
 */

import { SEARCH_OUT_OF_REACH } from "../../contract/hint-refusal.ts";
import { SOLUTION_UNKNOWN } from "../../contract/solve-failure.ts";
import type { Size } from "../../contract/types.ts";
import {
  fewestSlides,
  planSlides,
  type SlideMove,
  type SlidePuzzle,
  toroidalDist,
} from "../../hint/slide-planner.ts";
import { arrangementLength, shuffleOf } from "../../solve/arrangement-line.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import { likeTravel } from "../like-travel.ts";
import type { LineSlide, SlidingMove } from "../line-slide.ts";
import type { Planned } from "../planners.ts";
import { followHomes, followPlan } from "../slide-follow.ts";
import { type Builder, parOf } from "./planner.ts";

/** How far a board is from finished: its pieces' travel round the edges to
 * their places, and `tangles` more for each cycle of misplaced pieces beyond
 * the first `past`, which travel prices far too low. */
type SlideDistance = "travel" | { readonly tangles: number; readonly past: number };

/** The slides the planner plans, until the board is finished. The budgets are
 * `SlidePuzzle`'s. */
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

/** How far each cell of a board `w` by `h` is from each other round its
 * edges, by the one and then the other. */
function travelTable({ w, h }: Size): Int32Array {
  const size = w * h;
  return Int32Array.from({ length: size * size }, (_, i) => {
    const [from, to] = [Math.floor(i / size), i % size];
    return (
      toroidalDist(Math.floor(from / w), Math.floor(to / w), h) +
      toroidalDist(from % w, to % w, w)
    );
  });
}

/** `distance` on a board `w` by `h` whose pieces each have one place, as the
 * planner's search asks it of every board it meets. */
export function slideDistance(
  distance: SlideDistance,
  homes: Int32Array,
  { w, h }: Size,
): (board: Int32Array) => number {
  const size = w * h;
  const travel = travelTable({ w, h });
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

const binder = (m: unknown, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

/** The board `p` as the shared planner takes it, to be brought to `goal`, and
 * the line of the grid each of its moves slides. */
function puzzleOf<P extends Layers, M>(
  { layer, distance, budget }: SlidesMove,
  { line, by }: SlidingMove,
  rules: PositionRules<P, M>,
  { w, h }: GridSpace,
  { goal, stated }: { readonly goal: Layers[string]; readonly stated: boolean },
  p: P,
): { readonly puzzle: SlidePuzzle; lineOf(m: SlideMove): number } {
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
    heuristic: stated
      ? slideDistance(distance, homesOf(goal), { w, h })
      : likeTravel(goal, travelTable({ w, h })),
    ...(stated
      ? {}
      : { isGoal: (board: Int32Array) => rules.finished({ ...p, [layer]: board }) }),
    maxStates: budget.states,
    exactSearch: { maxDepth: exact.depth, maxStates: exact.states },
    ...(deep === undefined
      ? {}
      : { deepSearch: { forwardDepth: deep.forward, databaseDepth: deep.back } }),
  };
  return { puzzle, lineOf };
}

/**
 * The slides toward `goal` from `p`, with the piece each is told by, or `null`
 * where the searches run out of reach. They may stop at a board nearer to
 * `goal`. One that is not a shortest line to it never opens by taking back
 * some of `slid`, the player's last slide. Where `goal` is not `stated`, the
 * compiler lets pieces be alike, and any board the rules call finished will
 * do.
 */
export function plannedSlides<P extends Layers, M>(
  how: SlidesMove,
  sliding: SlidingMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  to: { readonly goal: Layers[string]; readonly stated: boolean },
  { position: p, slid }: { readonly position: P; readonly slid: LineSlide | null },
): Planned<LineSlide, "slides">[] | null {
  const { w, h } = sp;
  const { goal, stated } = to;
  const { squares } = sliding;
  const travel = travelTable({ w, h });
  const { puzzle, lineOf } = puzzleOf(how, sliding, rules, sp, to, p);
  const plan = planSlides({
    ...puzzle,
    ...(slid === null
      ? {}
      : {
          rejectFirstMove: (m: SlideMove) =>
            lineOf(m) === slid.slide &&
            takesBack(slid.by, m.delta, sp.lineCells[slid.slide].length),
        }),
  });
  if (plan.moves.length === 0 && !plan.reachedGoal) return null;

  const lines = plan.moves.map((m) => ({
    slide: lineOf(m),
    cells: sp.lineCells[lineOf(m)],
    on: m.delta,
  }));
  const told = stated
    ? followHomes(lines, puzzle.start, goal, homesOf(goal))
    : followPlan(lines, puzzle.start, goal, (a, b) => travel[a * w * h + b]);
  return lines.map(({ slide, cells, on }, i) => {
    const facts = told[i];
    const n = cells.length;
    const ahead = ((on % n) + n) % n;
    // Where a square slides its lines, the way that keeps the piece on the
    // grid, whichever the search took. Arrows alone take a click a square, so
    // there it is the shorter.
    const by = squares
      ? cells.indexOf(facts.lands) - cells.indexOf(facts.moved)
      : 2 * ahead <= n
        ? ahead
        : ahead - n;
    return { move: { slide, by }, facts };
  });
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

/** How many slides a good line has. */
const slidesLength = ({ w, h, start, goal, moves }: SlidePuzzle): number =>
  arrangementLength({
    start,
    goal,
    ways: 1,
    facing: new Uint8Array(start.length),
    shuffles: moves.map(({ axis, index, delta }) =>
      shuffleOf(
        Array.from(start, (_, c) => {
          const [x, y] = [c % w, Math.floor(c / w)];
          if ((axis === "row" ? y : x) !== index) return c;
          return axis === "row"
            ? y * w + ((((x - delta) % w) + w) % w)
            : ((((y - delta) % h) + h) % h) * w + x;
        }),
      ),
    ),
    hole: null,
  });

export const slidesPlanner: Builder<SlidesMove> = (cx, how) => {
  type State = Parameters<typeof cx.rulesOf>[0];
  const slidingOf = (): SlidingMove => {
    if (!("slides" in cx.gesture))
      throw new Error("position: a hint's slide, and no line slides");
    return cx.gesture;
  };
  /** The finished board of `s`'s layer, or `null` where none is found. */
  const goalOf = (s: State, aux?: string) => {
    const { stated, of } = cx.finish();
    const layers = of(s, aux);
    return layers && { goal: layers[how.layer], stated };
  };
  return {
    // The heuristic's plans are about twice as long as a 4x4 board needs, so
    // past the exact search's reach the line is another's. A network may be
    // finished by another tree than the one found, and nearer.
    aims(s, aux) {
      const to = goalOf(s, aux);
      if (to === null) return null;
      const { puzzle } = puzzleOf(
        how,
        slidingOf(),
        cx.rulesOf(s),
        cx.spaceOf(s),
        to,
        s.position,
      );
      const good = slidesLength(puzzle);
      // The exact search is worth its cost only where it can end.
      const exact = good > how.budget.exact.depth ? null : fewestSlides(puzzle);
      return exact === null ? parOf(good) : { moves: exact, proved: to.stated };
    },
    plan(s, aux) {
      const sliding = slidingOf();
      const to = goalOf(s, aux);
      if (to === null) return { ok: false, error: SOLUTION_UNKNOWN };
      return (
        plannedSlides(how, sliding, cx.rulesOf(s), cx.spaceOf(s), to, s) ?? {
          ok: false,
          error: SEARCH_OUT_OF_REACH,
        }
      );
    },
  };
};
