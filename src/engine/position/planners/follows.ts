/**
 * The planner `follows`: from a piece the player's marks say is waited on, to
 * the nearest piece that blocks it, and so on to one that nothing blocks,
 * which leaves with the pieces joined to it by marks. Each link of that chain
 * is a mark the player can make. A piece is a path, keyed by its head, or a
 * place (`waits.ts`).
 */

import { GAME_OVER, PUZZLE_NOT_REASONABLE } from "../../contract/hint-refusal.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { click, drag } from "../../input/hint-gesture.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { Planned } from "../planners.ts";
import { chainOf, toggleWait, WAIT, type Wait, type WaitPieces } from "../waits.ts";
import { type Builder, cellOf, type Waiting } from "./planner.ts";

/** The move the planner ends with, which takes off the piece keyed at its
 * binder `head`. */
export interface FollowsMove {
  readonly follows: string;
  readonly head: string;
}

/** How a board's pieces leave, as the planner plays them ahead. */
interface Leaving<P extends Layers, M> {
  /** The move that takes off the piece keyed at `head` in `p`, or `null`
   * where a piece blocks it. */
  leave(p: P, head: number): M | null;
  play(p: P, m: M): P;
}

type Step<M> = Planned<M | Wait | { readonly line: readonly M[] }, "follows">;

/**
 * The marks still to make from the first piece `waits` says is waited on,
 * then the pull of the piece nothing blocks that the chain ends at. With no
 * mark to go on from, the one move of a piece that can leave, or `null` where
 * none can. `blockersOf` gives the cells of what blocks the piece keyed at a
 * cell.
 *
 * A pull takes every piece joined to it by marks (`chainOf`), so before it,
 * a piece of its chain that another would still block at its turn is marked
 * as waiting on the nearest such, which is then followed in turn. The pull is
 * then the line of moves the chain is.
 *
 * Each step is the first of a plan made afresh with the marks before it, so
 * a plan asked again part of the way is the rest of this one.
 */
function followWaits<P extends Layers, M extends object>(
  pieces: WaitPieces,
  position: P,
  waits: readonly Wait[],
  w: number,
  blockersOf: (key: number) => readonly number[],
  leaving: Leaving<P, M>,
): readonly Step<M>[] | null {
  const plan: Step<M>[] = [];
  for (let made = waits; ; ) {
    const step = nextStep(pieces, position, made, w, blockersOf, leaving);
    if (step === null) return null;
    plan.push(step);
    if (!("wait" in step.move)) return plan;
    const marked = toggleWait(pieces, position, made, step.move);
    if (marked === null) throw new Error("position: a planned mark is no mark");
    made = marked;
  }
}

/** What a step reads of the pieces of `position`. */
function piecesOn<P extends Layers>(
  pieces: WaitPieces,
  position: P,
  w: number,
  blockersOf: (key: number) => readonly number[],
) {
  const keys = pieces.keys(position);
  return {
    numberOf: (c: number): number => pieces.at(position, c),
    heads: [...keys.values()],
    /** The nearest cell of what blocks the piece keyed at `from` that a piece
     * is on in `p`. */
    nearest(from: number, p: Layers = position): number | null {
      const far = (c: number): number =>
        Math.abs((c % w) - (from % w)) +
        Math.abs(Math.floor(c / w) - Math.floor(from / w));
      return blockersOf(from)
        .filter((c) => pieces.at(p, c) !== 0)
        .reduce<number | null>(
          (best, c) => (best === null || far(c) < far(best) ? c : best),
          null,
        );
    },
    headOf(piece: number): number {
      const found = keys.get(piece);
      if (found === undefined) throw new Error(`position: piece ${piece} is gone`);
      return found;
    },
  };
}

type Pieces = ReturnType<typeof piecesOn>;

/** The first step of `followWaits`' plan, with the marks `waits`. */
function nextStep<P extends Layers, M extends object>(
  pieces: WaitPieces,
  position: P,
  waits: readonly Wait[],
  w: number,
  blockersOf: (key: number) => readonly number[],
  leaving: Leaving<P, M>,
): Step<M> | null {
  const board = piecesOn(pieces, position, w, blockersOf);
  const { numberOf, heads, nearest, headOf } = board;
  const isMade = ({ wait, on }: Wait): boolean =>
    waits.some((m) => m.wait === wait && m.on === on);

  const start =
    waits.length > 0 ? headOf(waits[0].on) : heads.find((c) => nearest(c) === null);
  if (start === undefined) return null;

  let from = start;
  for (const seen = new Set<number>(); ; ) {
    // No board loads that has a circle by its moves.
    if (seen.has(from))
      throw new Error("position: pieces wait on each other in a circle");
    seen.add(from);
    const on = nearest(from);
    if (on === null) return pullStep(board, position, waits, numberOf(from), leaving);
    const mark: Wait = { wait: numberOf(from), on: numberOf(on) };
    if (!isMade(mark)) return { move: mark, facts: { head: from, on, joined: false } };
    from = headOf(mark.on);
  }
}

/** The press on the chain of `path`, which nothing blocks: the line it takes,
 * or first the mark of a piece of it that would snag at its turn. */
function pullStep<P extends Layers, M extends object>(
  { numberOf, nearest, headOf }: Pieces,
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
        throw new Error("position: a piece cannot leave, with none in its way");
      return {
        move: { wait: one, on: numberOf(on) },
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

/** The mark that the piece `ring` is on waits on the one on `on`. */
function waitOf<S extends { readonly position: Layers }>(
  { pieces }: Waiting<S>,
  s: S,
  [from]: readonly number[],
  on: number,
): Wait {
  const m = { wait: pieces.at(s.position, from), on: pieces.at(s.position, on) };
  if (!m.wait || !m.on || m.wait === m.on)
    throw new Error("position: a step marks a wait that is not between two pieces");
  return m;
}

export const followsPlanner: Builder<FollowsMove> = (cx, { follows: name, head }) => {
  const { waiting } = cx;
  if (waiting === null) throw new Error("position: follows, and no pieces that wait");
  const { pieces, blockersOf } = waiting;
  return {
    // Each piece leaves once, and the pieces left are what the player is told.
    aims: null,
    plan(s) {
      const rules = cx.rulesOf(s);
      if (rules.lost(s.position)) return { ok: false, error: GAME_OVER };
      const leave = (p: typeof s.position, from: number) =>
        rules.moves(p).find((m) => m.move === name && cellOf(m, head) === from) ?? null;
      return (
        followWaits(
          pieces,
          s.position,
          s.waits,
          s.board.w,
          (from) => blockersOf(s, from),
          {
            leave,
            play: (p, m) => rules.play(p, m),
          },
        ) ?? {
          ok: false,
          error: PUZZLE_NOT_REASONABLE,
        }
      );
    },
    marked: {
      kind: WAIT as MarkKind<unknown>,
      of: (s, ring, c) => waitOf(waiting, s, ring, c),
    },
    // A drag makes a mark whatever piece the player has picked.
    gesture({ middle, tap }, s, m) {
      // The piece pressed goes first, and it is the one the step rings.
      if ("line" in m) {
        const [first] = m.line;
        if (first === undefined || !("move" in first))
          throw new Error("position: a hint's pull of a chain that is no pull");
        return [click(middle(cellOf(first, tap())))];
      }
      if ("move" in m) return [click(middle(cellOf(m, tap())))];
      if (!("wait" in m)) throw new Error("position: a hint makes one mark or one tap");
      const on = (piece: number) => middle(pieces.first(s.position, piece));
      // A left drag is the view's, so a mark is the right button's drag.
      return [drag(on(m.wait), on(m.on), { button: "secondary" })];
    },
  };
};
