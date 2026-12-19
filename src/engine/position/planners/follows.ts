/**
 * The planner `follows`: from a path the player's marks say is waited on, to
 * the nearest path on its way out, and so on to one with none there, which
 * leaves with the paths joined to it by marks. Each link of that chain is a
 * mark the player can make.
 */

import { GAME_OVER, PUZZLE_NOT_REASONABLE } from "../../contract/hint-refusal.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { click, drag } from "../../input/hint-gesture.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PathLayers } from "../paths.ts";
import type { Planned } from "../planners.ts";
import { chainOf, toggleWait, WAIT, type Wait } from "../waits.ts";
import { type Builder, cellOf, type Waiting } from "./planner.ts";

/** The move the planner ends with, which takes off the path whose head its
 * binder `head` is. */
export interface FollowsMove {
  readonly follows: string;
  readonly head: string;
}

/** How a board's paths leave, as the planner plays them ahead. */
interface Leaving<P extends Layers, M> {
  /** The move that takes off the path whose head is on `head` in `p`, or
   * `null` where a path is on its way out. */
  leave(p: P, head: number): M | null;
  play(p: P, m: M): P;
}

type Step<M> = Planned<M | Wait | { readonly line: readonly M[] }, "follows">;

/**
 * The marks still to make from the first path `waits` says is waited on, then
 * the pull of the path with none on its way out that the chain ends at. With
 * no mark to go on from, the one move of a path that can leave, or `null`
 * where none can. `outOf` gives the way out of the path whose head is on a
 * cell.
 *
 * A pull takes every path joined to it by marks (`chainOf`), so before it,
 * a path of its chain that another would still be on the way out of at its
 * turn is marked as waiting on the nearest such, which is then followed in
 * turn. The pull is then the line of moves the chain is.
 *
 * Each step is the first of a plan made afresh with the marks before it, so
 * a plan asked again part of the way is the rest of this one.
 */
function followWaits<P extends Layers, M extends object>(
  layers: PathLayers,
  position: P,
  waits: readonly Wait[],
  w: number,
  outOf: (head: number) => readonly number[],
  leaving: Leaving<P, M>,
): readonly Step<M>[] | null {
  const plan: Step<M>[] = [];
  for (let made = waits; ; ) {
    const step = nextStep(layers, position, made, w, outOf, leaving);
    if (step === null) return null;
    plan.push(step);
    if (!("wait" in step.move)) return plan;
    const marked = toggleWait(layers, position, made, step.move);
    if (marked === null) throw new Error("position: a planned mark is no mark");
    made = marked;
  }
}

/** What a step reads of the paths of `position`. */
function pathsOf<P extends Layers>(
  { paths, head }: PathLayers,
  position: P,
  w: number,
  outOf: (head: number) => readonly number[],
) {
  const numbers = position[paths];
  const heads = Array.from(numbers, (_, c) => c).filter((c) => position[head][c] === 1);
  return {
    numbers,
    heads,
    /** The nearest cell on the way out from `from` that a path is on in `p`. */
    nearest(from: number, p: Layers = position): number | null {
      const far = (c: number): number =>
        Math.abs((c % w) - (from % w)) +
        Math.abs(Math.floor(c / w) - Math.floor(from / w));
      return outOf(from)
        .filter((c) => p[paths][c] !== 0)
        .reduce<number | null>(
          (best, c) => (best === null || far(c) < far(best) ? c : best),
          null,
        );
    },
    headOf(path: number): number {
      const found = heads.find((c) => numbers[c] === path);
      if (found === undefined) throw new Error(`position: path ${path} has no head`);
      return found;
    },
  };
}

type Paths = ReturnType<typeof pathsOf>;

/** The first step of `followWaits`' plan, with the marks `waits`. */
function nextStep<P extends Layers, M extends object>(
  layers: PathLayers,
  position: P,
  waits: readonly Wait[],
  w: number,
  outOf: (head: number) => readonly number[],
  leaving: Leaving<P, M>,
): Step<M> | null {
  const board = pathsOf(layers, position, w, outOf);
  const { numbers, heads, nearest, headOf } = board;
  const isMade = ({ wait, on }: Wait): boolean =>
    waits.some((m) => m.wait === wait && m.on === on);

  const start =
    waits.length > 0 ? headOf(waits[0].on) : heads.find((c) => nearest(c) === null);
  if (start === undefined) return null;

  let from = start;
  for (const seen = new Set<number>(); ; ) {
    // No board loads that has a circle by its moves.
    if (seen.has(from))
      throw new Error("position: paths wait on each other in a circle");
    seen.add(from);
    const on = nearest(from);
    if (on === null) return pullStep(board, position, waits, numbers[from], leaving);
    const mark: Wait = { wait: numbers[from], on: numbers[on] };
    if (!isMade(mark)) return { move: mark, facts: { head: from, on, joined: false } };
    from = headOf(mark.on);
  }
}

/** The press on the chain of `path`, which has none on its way out: the line
 * it takes, or first the mark of a path of it that would snag at its turn. */
function pullStep<P extends Layers, M extends object>(
  { numbers, nearest, headOf }: Paths,
  position: P,
  waits: readonly Wait[],
  path: number,
  { leave, play }: Leaving<P, M>,
): Step<M> {
  // Every mark is so, and none is a circle on a board that loads. The path
  // pressed is the lowest numbered that marks let go first.
  const joined = chainOf(waits, path).order;
  const pressed = Math.min(
    ...joined.filter((p) => !waits.some((m) => m.wait === p && joined.includes(m.on))),
  );
  // The press's own order, which takes a path that can leave first.
  const boards = [position];
  const leaves = (one: number, gone: readonly number[]): boolean => {
    while (boards.length <= gone.length) {
      const last = boards[boards.length - 1];
      const m = leave(last, headOf(gone[boards.length - 1]));
      boards.push(m === null ? last : play(last, m));
    }
    return leave(boards[gone.length], headOf(one)) !== null;
  };
  const line: M[] = [];
  let p = position;
  for (const one of chainOf(waits, pressed, leaves).order) {
    const m = leave(p, headOf(one));
    if (m === null) {
      const on = nearest(headOf(one), p);
      if (on === null)
        throw new Error("position: a path cannot leave, with none in its way");
      return {
        move: { wait: one, on: numbers[on] },
        facts: { head: headOf(one), on, joined: false },
      };
    }
    line.push(m);
    p = play(p, m);
  }
  const at = headOf(pressed);
  const joinedTo = line.length > 1;
  return {
    move: joinedTo ? { line } : line[0],
    facts: { head: at, on: at, joined: joinedTo },
  };
}

/** The mark that the path `ring` is on waits on the one on `on`. */
function waitOf<S extends { readonly position: Layers }>(
  waiting: Waiting<S>,
  s: S,
  [from]: readonly number[],
  on: number,
): Wait {
  const numbers = s.position[waiting.paths.paths];
  const m = { wait: numbers[from], on: numbers[on] };
  if (!m.wait || !m.on || m.wait === m.on)
    throw new Error("position: a step marks a wait that is not between two paths");
  return m;
}

export const followsPlanner: Builder<FollowsMove> = (cx, { follows: name, head }) => {
  const { waiting } = cx;
  if (waiting === null) throw new Error("position: follows, and no paths' way out");
  const { paths, outOf } = waiting;
  return {
    plan(s) {
      const rules = cx.rulesOf(s);
      if (rules.lost(s.position)) return { ok: false, error: GAME_OVER };
      const leave = (p: typeof s.position, from: number) =>
        rules.moves(p).find((m) => m.move === name && cellOf(m, head) === from) ?? null;
      return (
        followWaits(paths, s.position, s.waits, s.board.w, (from) => outOf(s, from), {
          leave,
          play: (p, m) => rules.play(p, m),
        }) ?? {
          ok: false,
          error: PUZZLE_NOT_REASONABLE,
        }
      );
    },
    marked: {
      kind: WAIT as MarkKind<unknown>,
      of: (s, ring, c) => waitOf(waiting, s, ring, c),
    },
    // A drag makes a mark whatever path the player has picked.
    gesture({ middle, tap }, s, m) {
      // The path pressed goes first, and it is the one the step rings.
      if ("line" in m) {
        const [first] = m.line;
        if (first === undefined || !("move" in first))
          throw new Error("position: a hint's pull of a chain that is no pull");
        return [click(middle(cellOf(first, tap())))];
      }
      if ("move" in m) return [click(middle(cellOf(m, tap())))];
      if (!("wait" in m)) throw new Error("position: a hint makes one mark or one tap");
      const on = (path: number) => middle(s.position[paths.paths].indexOf(path));
      return [drag(on(m.wait), on(m.on))];
    },
  };
};
