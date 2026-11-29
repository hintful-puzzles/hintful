/**
 * The board of a planning game built from its description's compiled module:
 * its state, the moves played on it, and whether it is finished or lost.
 */

import { rejectMove } from "../contract/assert-never.ts";
import type { GameStatus } from "../contract/types.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { type CarryingMove, type Journey, reachOf } from "./journey.ts";

/** What the board reads of a compiled planning module: positions `P`, moves
 * `M`, what a board deals `B`, and dead-end claims `D`. */
export interface PositionModule<P extends Layers, M, B, D extends string> {
  readonly units: readonly string[];
  rules(sp: GridSpace, dealt: B, variations: readonly string[]): PositionRules<P, M, D>;
  /** What `m`, played from `p`, adds to the count: 1, where absent. */
  weighs?(p: P, m: M, sp: GridSpace, dealt: B): number;
}

/** What stays the same through a game: one object, which every state of the
 * game shares. */
export interface PositionBoard<B> {
  readonly w: number;
  readonly h: number;
  readonly dealt: B;
  readonly variations: readonly string[];
  /** The fewest moves the deal found finish it, or `null` where its desc does
   * not say. */
  readonly par: number | null;
}

/** A state: its board, the compiled position itself, and the moves counted. */
export interface PositionState<P extends Layers, B> {
  readonly board: PositionBoard<B>;
  readonly position: P;
  readonly count: number;
  /** The position the board was dealt in, which every state of a game
   * shares. */
  readonly start: P;
}

/** A move the player makes: the compiled one, or a piece's journey. */
export type PlayedMove<M> = M | Journey;

/** A move: one the player makes, or the line of them Solve plays, from the
 * position the board was dealt in where it says `restart`. */
export type PositionMove<M> =
  | PlayedMove<M>
  | { readonly line: readonly PlayedMove<M>[]; readonly restart?: true };

/** The engine's half of a planning game on `module`'s rules, whose pieces
 * `carrying` takes on journeys, where it has any. */
export function positionPlay<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  game: string,
  module: PositionModule<P, M, B, D>,
  carrying: CarryingMove | null = null,
) {
  type State = PositionState<P, B>;
  type Built = { readonly sp: GridSpace; readonly rules: PositionRules<P, M, D> };
  const built = new WeakMap<PositionBoard<B>, Built>();

  const builtOf = ({ board }: State): Built => {
    const had = built.get(board);
    if (had !== undefined) return had;
    const sp = describedSpace(module.units, board.w, board.h);
    const made = { sp, rules: module.rules(sp, board.dealt, board.variations) };
    built.set(board, made);
    return made;
  };
  const rulesOf = (s: State): PositionRules<P, M, D> => builtOf(s).rules;

  /** Plays a journey, which counts as one move. One that ends where it began
   * is no move. */
  const playJourney = (s: State, m: Journey): State => {
    const { sp, rules } = builtOf(s);
    const position =
      carrying === null || m.to === m.hold
        ? undefined
        : reachOf(carrying, rules, sp, s.position, m.hold).get(m.to);
    if (position === undefined) return rejectMove(m, `${game}: executeMove`);
    return { ...s, position, count: s.count + 1 };
  };

  /** Plays one move. A save's moves are read as they come, so what is no
   * move at all is refused here as an illegal one is. */
  const playOne = (s: State, m: PlayedMove<M>): State => {
    const { sp, rules } = builtOf(s);
    if (typeof m !== "object" || m === null) rejectMove(m, `${game}: executeMove`);
    // Only a compiled move has a name, whatever its binders are called.
    if (!("move" in m)) return playJourney(s, m);
    if (!rules.legal(s.position, m)) rejectMove(m, `${game}: executeMove`);
    const weight = module.weighs?.(s.position, m, sp, s.board.dealt) ?? 1;
    return { ...s, position: rules.play(s.position, m), count: s.count + weight };
  };

  return {
    rulesOf,
    spaceOf: (s: State): GridSpace => builtOf(s).sp,
    executeMove(s: State, m: PositionMove<M>): State {
      if (typeof m !== "object" || m === null || !("line" in m)) return playOne(s, m);
      if (!Array.isArray(m.line)) rejectMove(m, `${game}: executeMove`);
      const from = m.restart === true ? { ...s, position: s.start, count: 0 } : s;
      return m.line.reduce(playOne, from);
    },
    status(s: State): GameStatus {
      const rules = rulesOf(s);
      if (rules.finished(s.position)) return "solved";
      return rules.lost(s.position) ? "lost" : "ongoing";
    },
  };
}
