/**
 * The planner `brings`: the fewest slides that bring the marked of several
 * movers (`movers.ts`) to rest on its goal, and what each is for, read back
 * from the goal.
 *
 * It searches on squares and walls of its own and plays each slide it plans as
 * the compiled move, so a move of the description that went otherwise would
 * throw. A player who follows the hint is told of one line throughout: the rest
 * of a shortest line is a shortest one.
 */

import type { PositionBoard, PositionState } from "../board.ts";
import {
  byWalks,
  type Floor,
  floorOf,
  type Slide,
  standingOf,
  WAY_NAMES,
  WAYS,
  walksOf,
} from "../movers.ts";
import { fewestSlides } from "../movers-search.ts";
import { binderOf } from "../named-move.ts";
import type { PlannerFacts } from "../planners.ts";
import type { Layers } from "../position-runtime.ts";
import {
  type SearchOutcome,
  searchRefusal,
  solveBySearch,
  type Unfinished,
} from "../search/search-outcome.ts";
import type { Builder, Planner, PlannerContext } from "./planner.ts";

/** The move `brings` plans, the game's one; its binders, the mover's square and
 * the one beside it that it is sent through; the layers of the movers, the
 * walls and the goal; and the positions a search may list. */
export interface BringsMove {
  readonly brings: string;
  readonly from: string;
  readonly to: string;
  readonly movers: string;
  readonly walls: string;
  readonly goal: string;
  readonly budget: number;
}

/** A line, and where the movers stand before each of its slides. */
interface Line {
  readonly line: readonly Slide[];
  readonly before: readonly (readonly number[])[];
}

/** Where the movers stand before each slide of `line` and after the last. */
function standings(at: readonly number[], line: readonly Slide[]) {
  let now = at;
  const after = line.map((s) => {
    now = now.with(s.mover, s.to);
    return now;
  });
  return [at, ...after];
}

/** What is said of the slides of the walk `line` begins, as far as no other
 * mover's comes between them. */
export function toldOf(floor: Floor, { line, before }: Line): PlannerFacts<"brings">[] {
  const walk = walksOf(floor, line).find((k) => k.slides[0] === 0);
  // A finished board, which the midend answers before asking.
  if (walk === undefined) return [];
  const { slides, purpose } = walk;
  const last = line[slides[slides.length - 1]];
  const by = purpose.kind === "goal" ? last : line[purpose.by];
  return slides
    .filter((i, k) => i === k)
    .map((i) => ({
      left: line.length - i,
      slides: slides.length - i,
      way: WAY_NAMES[line[i].way],
      lands: line[i].to,
      role: purpose.kind,
      rests: last.to,
      helps: before[i][by.mover],
      there: by.to,
      later:
        i === slides[slides.length - 1]
          ? purpose.kind !== "goal" && purpose.by > i + 1
          : slides[slides.length - 1] >= slides.length,
      continues: i > 0,
    }));
}

/** The compiled move that makes `slide` in `s`. */
function moveOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  how: BringsMove,
  s: PositionState<P, B>,
  { from, way }: Slide,
): M {
  const toward = from + WAYS[way].y * s.board.w + WAYS[way].x;
  const move = cx
    .rulesOf(s)
    .moves(s.position, how.brings)
    .find(
      (m) =>
        m.move === how.brings &&
        binderOf(m, how.from) === from &&
        binderOf(m, how.to) === toward,
    );
  if (move === undefined)
    throw new Error(`brings: no ${how.brings} from ${from} toward ${toward}`);
  return move;
}

/** `line` from `s` as the compiled moves, held to go as planned. */
function played<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  how: BringsMove,
  s: PositionState<P, B>,
  { line, before }: Line,
): M[] {
  let at = s;
  const moves = line.map((slide, i) => {
    const move = moveOf(cx, how, at, slide);
    at = { ...at, position: cx.rulesOf(at).play(at.position, move) };
    if (`${standingOf(at.position[how.movers])}` !== `${before[i + 1]}`)
      throw new Error(`brings: a ${how.brings} does not stop where planned`);
    return move;
  });
  if (!cx.rulesOf(at).finished(at.position))
    throw new Error("brings: the slides planned do not finish the board");
  return moves;
}

/** The line from a state: the rest of the last line where the state is on it,
 * and otherwise one newly found. */
function liner<P extends Layers, B>(how: BringsMove) {
  let last: (Line & { readonly board: PositionBoard<B> }) | null = null;
  return (s: PositionState<P, B>): Line | Unfinished => {
    const at = standingOf(s.position[how.movers]);
    if (last !== null && last.board === s.board) {
      const k = last.before.findIndex((b) => `${b}` === `${at}`);
      if (k >= 0) return { line: last.line.slice(k), before: last.before.slice(k) };
    }
    const floor = floorOf(s.position[how.walls], s.board.w, s.board.h);
    const goal = s.position[how.goal].indexOf(1);
    const { outcome } = fewestSlides(floor, at, goal, how.budget);
    if (outcome.kind !== "found") return outcome;
    const line = byWalks(floor, at, outcome.line);
    last = { board: s.board, line, before: standings(at, line) };
    return last;
  };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: BringsMove): Planner<PositionState<P, B>, M> {
  type State = PositionState<P, B>;
  const lineFrom = liner<P, B>(how);
  const found = (s: State): SearchOutcome<M> => {
    const line = lineFrom(s);
    return "kind" in line ? line : { kind: "found", line: played(cx, how, s, line) };
  };
  return {
    finds: true,
    aims: "fewest",
    plan(s) {
      const line = lineFrom(s);
      if ("kind" in line) return searchRefusal(line);
      const moves = played(cx, how, s, line);
      const floor = floorOf(s.position[how.walls], s.board.w, s.board.h);
      return toldOf(floor, line).map((facts, i) => ({ move: moves[i], facts }));
    },
    canFinish(s) {
      const line = lineFrom(s);
      return !("kind" in line) || line.kind !== "lost";
    },
    solve: (start, s) =>
      solveBySearch(start, s, found, (from, line) =>
        from === s ? { line } : { line, restart: true },
      ),
  };
}

export const bringsPlanner: Builder<BringsMove> = build;
