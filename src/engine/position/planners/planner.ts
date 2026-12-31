/**
 * What a planner is to a planning game's hint: a record in this directory,
 * under the key a description names it by, which `registry.ts` lists. The hint
 * asks the one its game names for everything that differs between planners,
 * and names none.
 */

import type { HintResult, HintTrackVerdict, SolveResult } from "../../contract/game.ts";
import { PUZZLE_NOT_REASONABLE } from "../../contract/hint-refusal.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { NO_SOLUTION } from "../../contract/solve-failure.ts";
import type { MoveTarget, Point, PointerAction } from "../../contract/types.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import type { PlayedMove, PositionMove, PositionState } from "../board.ts";
import type { PositionSegment } from "../desc.ts";
import type { Drawing } from "../drawings/drawing.ts";
import type { Finished } from "../finished.ts";
import type { Gesture } from "../gestures/gesture.ts";
import type { Planned, PlannerName } from "../planners.ts";
import type { SolidTiled } from "../rolls.ts";
import type { WaitPieces } from "../waits.ts";

/** What a planner of pieces that wait on others reads of a board beside its
 * module. */
export interface Waiting<S> {
  readonly pieces: WaitPieces;
  /** The cells of the pieces that block the piece keyed at `key`. */
  blockersOf(s: S, key: number): readonly number[];
}

/** What the hint hands the planner it builds. */
export interface PlannerContext<P extends Layers, M, B, D extends string> {
  rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
  spaceOf(s: PositionState<P, B>): GridSpace;
  executeMove(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
  /** The tiles a tiled board lies on and the solid that rolls over them, or
   * `null` in a game of no tiling. */
  readonly tiledOf: ((s: PositionState<P, B>) => SolidTiled) | null;
  /** How the player makes a move. */
  readonly gesture: Gesture<P, M, B>;
  /** How the board is drawn. */
  readonly drawing: Drawing;
  readonly waiting: Waiting<PositionState<P, B>> | null;
  readonly id: readonly PositionSegment[];
  /** The dead-end claims `deadEnd` tries. */
  readonly deadEnds: readonly string[];
  /** The definitions the module reads beside its rules, where it has any. */
  readonly views?: (
    sp: GridSpace,
    cl: B,
    variations: readonly string[],
  ) => Readonly<Record<string, (p: P, ...a: number[]) => readonly number[]>>;
  /** The game's finished board. Throws in a game that compiles none. */
  finish(): Finished<PositionState<P, B>>;
  /** `layer` as `finish` states it, for a planner the compiler holds to
   * that. */
  finishedOf(s: PositionState<P, B>, layer: string): Layers[string];
}

/** What plans a game's moves, built for one game. */
export interface Planner<S, M> {
  /** The line the hint shows, or why there is none. A step may be a line of
   * moves where one press makes them (`follows`' pull of a chain). */
  plan(
    s: S,
    aux?: string,
    /** Whether the player's drops land on the snap grid. */
    snap?: boolean,
  ):
    | readonly Planned<PlayedMove<M> | { readonly line: readonly M[] }, PlannerName>[]
    | Extract<HintResult<PositionMove<M>>, { ok: false }>;
  /** Solve's whole line, from a planner that gives Solve one. */
  solve?(start: S, s: S): SolveResult<PositionMove<M>>;
  /** That Solve's line from a board as dealt is a shortest one, or how many
   * moves a shortest one has, `null` where that is not known. */
  readonly aims?: "fewest" | ((dealt: S, aux?: string) => number | null);
  /** That whatever `plan` gives is the start of a line the planner has found
   * to the finish, so a state it plans for can be finished. Solve's line is
   * then the hint's own, and the player's par where none is known to be a
   * shortest; without it the par is the hint played to the end
   * (`midend/hint-target.ts`), which may go another way (`tours`). */
  readonly finds?: true;
  /** Whether a state can be finished, from a planner that knows it at the cost
   * of a hint. */
  canFinish?(s: S): boolean;
  /** How `made` follows the step that asks for `asked`, where that is not by
   * being the same move. */
  keepTrack?(made: PositionMove<M>, asked: PositionMove<M>, s: S): HintTrackVerdict;
  /** The facts to say a step by again where its sentence is too long for a
   * glance, or `null` where they leave nothing out. */
  shorter?(facts: object): object | null;
  /** A sort of mark that is the planner's own, and no cell's: its kind, and
   * the mark it puts on cell `c` of a step that rings `ring`. */
  readonly marked?: {
    readonly kind: MarkKind<unknown>;
    of(s: S, ring: readonly number[], c: number): unknown;
  };
  /** The gesture that makes a planned move, where the game's gesture does not
   * say it. */
  gesture?(
    on: {
      /** The middle of a cell, in pixels. */
      middle(cell: number): Point;
      /** The binder a press gives. */
      tap(): string;
    },
    s: S,
    m: PositionMove<M>,
  ): readonly PointerAction[];
}

/** What `planner` gives the player to aim at on a board as dealt, which is
 * neither finished nor lost, or `null` where that is the hint's to give. */
export function targetBy<S, M>(
  { aims, finds, solve }: Pick<Planner<S, M>, "aims" | "finds" | "solve">,
  dealt: S,
  aux?: string,
): MoveTarget | null {
  const fewest = typeof aims === "function" ? aims(dealt, aux) : null;
  if (fewest !== null) return { moves: fewest, proved: true };
  if (aims !== "fewest" && !finds) return null;
  const solved = solve?.(dealt, dealt);
  if (!solved?.ok) return null;
  const { move } = solved;
  if (typeof move !== "object" || move === null || !("line" in move)) return null;
  return { moves: move.line.length, proved: aims === "fewest" };
}

/** Planner `K`, told `H` of its move, as it is registered. */
export type Builder<H> = <
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  how: H,
) => Planner<PositionState<P, B>, M>;

/** What a planner reads of a board to say whether it can be sorted. */
export interface SorterContext<P extends Layers, M, D extends string> {
  readonly sp: GridSpace;
  readonly rules: PositionRules<P, M, D>;
  /** The definitions the module reads beside its rules, where it has any. */
  readonly views: Readonly<
    Record<string, (p: P, ...a: number[]) => readonly number[]>
  > | null;
}

/** Whether some line of moves finishes a position, by planner `K`'s search,
 * told `H` of its move. */
export type Sorter<H> = <
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: H,
  cx: SorterContext<P, M, D>,
) => (position: P) => boolean;

/** Binder `name` of `m`, a cell. */
export const cellOf = (m: object, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

/** A planner whose hint shows its whole line. */
export const whollyShown = <S, M>(
  line: (s: S) => readonly Planned<M, PlannerName>[] | null,
): Planner<S, M> => ({
  // No board that loads has none: one nothing finishes is refused at load,
  // and every move can be taken back.
  plan: (s) =>
    (line(s) as readonly Planned<PlayedMove<M>, PlannerName>[] | null) ?? {
      ok: false,
      error: PUZZLE_NOT_REASONABLE,
    },
  solve(_start, s) {
    const planned = line(s);
    return planned === null
      ? { ok: false, error: NO_SOLUTION }
      : {
          ok: true,
          move: { line: planned.map(({ move }) => move) } as PositionMove<M>,
        };
  },
});
