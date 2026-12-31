/**
 * The board of a planning game built from its description's compiled module:
 * its state, the moves played on it, and whether it is finished or lost.
 */

import { rejectMove } from "../contract/assert-never.ts";
import type { GameStatus } from "../contract/types.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import type { BlockGesture } from "./block-input.ts";
import { type CarryingMove, type Journey, reachOf } from "./journey.ts";
import {
  compiledSlide,
  type LineSlide,
  type SlidingMove,
  slidWhole,
} from "./line-slide.ts";
import { binderOf } from "./named-move.ts";
import { leavesWhole, type PathLayers } from "./paths.ts";
import { type Placing, placedBoard } from "./place.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import { toggleWait, type Wait, type WaitPieces, waitsLeft } from "./waits.ts";

/** What the board reads of a compiled planning module: positions `P`, moves
 * `M`, what a board deals `B`, and dead-end claims `D`. */
export interface PositionModule<P extends Layers, M, B, D extends string> {
  readonly units: readonly string[];
  rules(sp: GridSpace, dealt: B, variations: readonly string[]): PositionRules<P, M, D>;
  /** What `m`, played from `p`, adds to the count: 1, where absent. */
  weighs?(p: P, m: M, sp: GridSpace, dealt: B): number;
  /** Each layer a move assigns, as every finished position holds it: compiled
   * where something reads it. */
  finishedLayers?(sp: GridSpace, dealt: B, variations: readonly string[]): Layers;
}

/** What stays the same through a game: one object, which every state of the
 * game shares. */
export interface PositionBoard<B> {
  readonly w: number;
  readonly h: number;
  readonly dealt: B;
  readonly variations: readonly string[];
  /** The moves its deal shuffled it by, a line that finishes it, or `null`
   * where the params do not say. */
  readonly shuffled: number | null;
}

const dealtAs = (dealt: unknown, name: string): unknown =>
  (dealt as Readonly<Record<string, unknown>>)[name];

/** The size `name` among what a board deals, which the engine is told by its
 * name alone. */
export function sizeOf(dealt: unknown, name: string): number {
  const size = dealtAs(dealt, name);
  if (typeof size === "number") return size;
  throw new Error(`position: a board that deals no size ${name}`);
}

/** The relation `name` among what a board deals, by element the elements in its
 * set, told by its name alone as {@link sizeOf} is. */
export function relationOf(
  dealt: unknown,
  name: string,
): readonly (readonly number[])[] {
  const sets = dealtAs(dealt, name);
  if (Array.isArray(sets)) return sets;
  throw new Error(`position: a board that deals no relation ${name}`);
}

/** A state: its board, the compiled position itself, and the moves counted. */
export interface PositionState<P extends Layers, B> {
  readonly board: PositionBoard<B>;
  readonly position: P;
  readonly count: number;
  /** The piece the last move took on a journey: where its first cell is, and
   * where that was before its journeys in a row. `null` where the last move
   * was no journey, or took the piece back there. */
  readonly carried: { readonly from: number; readonly at: number } | null;
  /** The slide the last move was, or `null` where it was none. */
  readonly slid: LineSlide | null;
  /** The block the last move moved, by its first cell, and whether by the
   * move back, or `null` where it moved none. */
  readonly block: BlockMoved | null;
  /** The position the board was dealt in, which every state of a game
   * shares. */
  readonly start: P;
  /** The player's marks between two pieces, in a game that has them. */
  readonly waits: readonly Wait[];
  /** The positions a line of moves passed through on its way here, in
   * order, so a draw may play it move by move; none after one move. */
  readonly via: readonly P[];
}

/** A block a move moved: its first cell, and whether by the move back. */
export interface BlockMoved {
  readonly at: number;
  readonly back: boolean;
}

/** A move the player makes: the compiled one, a piece's journey, a line's
 * slide, or a mark between two paths, which is not counted. */
export type PlayedMove<M> = M | Journey | LineSlide | Wait;

/** A move: one the player makes, or Solve's, which places the finished board
 * or plays a line of them, from the position the board was dealt in where it
 * says `restart`. */
export type PositionMove<M> =
  | PlayedMove<M>
  | Placing
  | { readonly line: readonly PlayedMove<M>[]; readonly restart?: true };

/** What a board plays beside its compiled moves. */
interface Played {
  /** The move that takes its pieces on journeys. */
  readonly carrying?: CarryingMove | null;
  /** The move that slides its lines. */
  readonly sliding?: SlidingMove | null;
  /** The moves of its blocks. */
  readonly blocks?: BlockGesture | null;
  /** Its paths: a move takes one of them off it whole, or none, and any other
   * throws. */
  readonly paths?: PathLayers | null;
  /** The pieces the player marks between, where they mark any. A mark goes
   * when either of its two does. */
  readonly marks?: WaitPieces | null;
  /** The layer of the pieces that Solve places finished. */
  readonly places?: string | null;
}

type BuiltBoard<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
> = { readonly sp: GridSpace; readonly rules: PositionRules<P, M, D> };

/** Plays a journey. One that ends where it began is no move. A piece's
 * journeys in a row could be made as one, so they count as one, as a
 * planner counts them, and as none once they take the
 * piece back. */
function playJourney<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  game: string,
  carrying: CarryingMove | null,
  { sp, rules }: BuiltBoard<P, M, D>,
  s: PositionState<P, B>,
  m: Journey,
): PositionState<P, B> {
  const position =
    carrying === null || m.to === m.hold
      ? undefined
      : reachOf(carrying, rules, sp, s.position, m.hold).get(m.to);
  if (position === undefined) return rejectMove(m, `${game}: executeMove`);
  const { carried, count } = s;
  // Nothing else has moved since, so the piece there is the same one.
  if (carried?.at !== m.hold)
    return { ...s, position, count: count + 1, carried: { from: m.hold, at: m.to } };
  if (carried.from === m.to) return { ...s, position, count: count - 1, carried: null };
  return { ...s, position, carried: { from: carried.from, at: m.to } };
}

/** What a board's own moves, the ones no rule compiles, are played by. */
interface Playing<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
> {
  readonly game: string;
  readonly module: PositionModule<P, M, B, D>;
  builtOf(s: PositionState<P, B>): BuiltBoard<P, M, D>;
  readonly played: Required<Pick<Played, "sliding" | "paths" | "marks" | "places">>;
}

/** Makes or takes off a mark, which changes nothing else. A lost board takes
 * no new mark, but one may still come off, as clearing a mistake does. */
function playWait<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { game, builtOf, played: { marks } }: Playing<P, M, B, D>,
  s: PositionState<P, B>,
  m: Wait,
): PositionState<P, B> {
  const lost = builtOf(s).rules.lost(s.position);
  const made = !s.waits.some((w) => w.wait === m.wait && w.on === m.on);
  const waits =
    marks === null || (lost && made) ? null : toggleWait(marks, s.position, s.waits, m);
  return waits === null ? rejectMove(m, `${game}: executeMove`) : { ...s, waits };
}

/** Plays a slide as the compiled move it is, and keeps which way it went. */
function playSlide<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { game, builtOf, played: { sliding } }: Playing<P, M, B, D>,
  s: PositionState<P, B>,
  m: LineSlide,
  playOne: (s: PositionState<P, B>, m: M) => PositionState<P, B>,
): PositionState<P, B> {
  const { sp, rules } = builtOf(s);
  const move =
    sliding === null ? null : compiledSlide(sliding, rules, sp, s.position, m);
  if (move === null) return rejectMove(m, `${game}: executeMove`);
  const next = playOne(s, move);
  if (!slidWhole(s.position, next.position, sp.lineCells[m.slide], m.by))
    throw new Error(`${game}: ${move.move} does not slide one line whole`);
  return { ...next, slid: { slide: m.slide, by: m.by } };
}

/** `s`'s position with its pieces placed as `place` has them, or `null` where
 * that is no board Solve places. */
function placed<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, builtOf, played: { places } }: Playing<P, M, B, D>,
  s: PositionState<P, B>,
  place: unknown,
): P | null {
  if (places === null) return null;
  const { dealt, variations } = s.board;
  const { sp, rules } = builtOf(s);
  const finished = module.finishedLayers?.(sp, dealt, variations) ?? {};
  return placedBoard(places, rules, s.position, place, finished);
}

/** Places the finished board, which counts as one move and is no slide. */
function playPlacing<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: Playing<P, M, B, D>, s: PositionState<P, B>, m: Placing): PositionState<P, B> {
  const position = placed(cx, s, m.place);
  if (position === null) return rejectMove(m, `${cx.game}: executeMove`);
  return {
    ...s,
    position,
    count: s.count + 1,
    carried: null,
    slid: null,
    block: null,
  };
}

/** The block `m` moves, where it is one of `blocks`' two moves; the compiler
 * holds both to the one binder. */
function blockMovedBy(
  blocks: BlockGesture | null,
  m: { readonly move: string },
): BlockMoved | null {
  if (blocks === null) return null;
  const back = m.move === blocks.back.move;
  if (!back && m.move !== blocks.move) return null;
  return { at: binderOf(m, blocks.block), back };
}

/** `s` before any move was made. */
const startedAgain = <P extends Layers, B>(
  s: PositionState<P, B>,
): PositionState<P, B> => ({
  ...s,
  position: s.start,
  count: 0,
  carried: null,
  slid: null,
  block: null,
  waits: [],
});

/** The engine's half of a planning game on `module`'s rules. */
export function positionPlay<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  game: string,
  module: PositionModule<P, M, B, D>,
  {
    carrying = null,
    sliding = null,
    blocks = null,
    paths = null,
    marks = null,
    places = null,
  }: Played = {},
) {
  type State = PositionState<P, B>;
  type Built = BuiltBoard<P, M, D>;
  const built = new WeakMap<PositionBoard<B>, Built>();

  const builtOf = ({ board }: { readonly board: PositionBoard<B> }): Built => {
    const had = built.get(board);
    if (had !== undefined) return had;
    const sp = describedSpace(module.units, board.w, board.h);
    const made = { sp, rules: module.rules(sp, board.dealt, board.variations) };
    built.set(board, made);
    return made;
  };
  const rulesOf = (s: State): PositionRules<P, M, D> => builtOf(s).rules;

  const cx: Playing<P, M, B, D> = {
    game,
    module,
    builtOf,
    played: { sliding, paths, marks, places },
  };

  /** Plays one move. A save's moves are read as they come, so what is no
   * move at all is refused here as an illegal one is. */
  const playOne = (s: State, m: PlayedMove<M>): State => {
    const { sp, rules } = builtOf(s);
    if (typeof m !== "object" || m === null) rejectMove(m, `${game}: executeMove`);
    // Only a compiled move has a name, whatever its binders are called.
    if (!("move" in m)) {
      if ("slide" in m) return playSlide(cx, s, m, playOne);
      return "wait" in m
        ? playWait(cx, s, m)
        : playJourney(game, carrying, builtOf(s), s, m);
    }
    if (!rules.legal(s.position, m)) rejectMove(m, `${game}: executeMove`);
    const weight = module.weighs?.(s.position, m, sp, s.board.dealt) ?? 1;
    const position = rules.play(s.position, m);
    const block = blockMovedBy(blocks, m);
    if (paths !== null && !leavesWhole(paths, s.position, position))
      throw new Error(`${game}: ${m.move} does not take one path whole, or none`);
    return {
      ...s,
      position,
      count: s.count + weight,
      carried: null,
      slid: null,
      block,
      waits: marks === null ? s.waits : waitsLeft(marks, position, s.waits),
    };
  };

  return {
    rulesOf,
    /** The rules on `board`, for what is drawn of it with no state. */
    rulesOnBoard: (board: PositionBoard<B>): PositionRules<P, M, D> =>
      builtOf({ board }).rules,
    placed: (s: State, place: unknown): P | null => placed(cx, s, place),
    spaceOf: (s: State): GridSpace => builtOf(s).sp,
    executeMove(s: State, m: PositionMove<M>): State {
      // A compiled move may have a binder of either name.
      if (typeof m !== "object" || m === null || "move" in m)
        return { ...playOne(s, m as PlayedMove<M>), via: [] };
      if ("place" in m) return { ...playPlacing(cx, s, m), via: [] };
      if (!("line" in m)) return { ...playOne(s, m), via: [] };
      if (!Array.isArray(m.line)) rejectMove(m, `${game}: executeMove`);
      const from = m.restart === true ? startedAgain(s) : s;
      const states = [from];
      for (const one of m.line) states.push(playOne(states[states.length - 1], one));
      return {
        ...states[states.length - 1],
        via: states.slice(1, -1).map((t) => t.position),
      };
    },
    status(s: State): GameStatus {
      const rules = rulesOf(s);
      if (rules.finished(s.position)) return "solved";
      return rules.lost(s.position) ? "lost" : "ongoing";
    },
  };
}
