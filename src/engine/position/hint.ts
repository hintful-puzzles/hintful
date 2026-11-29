/** A planning game's hint and Solve, from the planner its description names
 * and the step it says each planned move as. */

import type {
  GameHint,
  HintMarkLegend,
  HintStep,
  SolveResult,
} from "../contract/game.ts";
import {
  NO_MOVE_WORTH_MAKING,
  PUZZLE_NOT_REASONABLE,
} from "../contract/hint-refusal.ts";
import {
  CELL,
  type MarkKind,
  type Noun,
  type Relation,
  type Sentence,
  whole,
} from "../contract/hint-words.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import { squareAt } from "../hint/callouts.ts";
import type { Voice } from "../hint/step-voice.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import { type HomingMove, homingLine } from "./homing.ts";
import type { PositionUi, TapGesture } from "./input.ts";
import type { PositionDraw } from "./look.ts";
import type { Planned, PlannerFacts, PlannerName } from "./planners.ts";
import { membersOf, type PositionDrawState } from "./render.ts";
import { pieceKind } from "./tiles.ts";
import { canToggle, fewestToggles, type Toggling } from "./toggles.ts";

/** What a step is told by, its elements the cells' indices. */
interface Said {
  readonly ring?: readonly number[];
  readonly marks?: Readonly<
    Record<string, Readonly<Record<string, readonly number[]>>>
  >;
  readonly terms?: object;
  readonly relation?: Relation;
}

/** The move `toggles`, whose binder `cell` is the pressed cell, flips `layer`
 * on the cells `relation` gives it. */
interface TogglesMove {
  readonly toggles: string;
  readonly cell: string;
  readonly layer: string;
  readonly relation: string;
}

/** What each planner is told of its move. */
interface PlannerMoves {
  readonly toggles: TogglesMove;
  readonly homing: HomingMove;
}

/** A planner, and the step each move it plans is said as. */
type PlannedBy<P extends Layers, M, B, R extends string> = {
  readonly [K in PlannerName]: {
    readonly planner: PlannerMoves[K];
    say(
      p: P,
      m: M,
      facts: PlannerFacts<K>,
      sp: GridSpace,
      dealt: B,
    ): { readonly step: R; readonly said: Said };
  };
}[PlannerName];

/** What the hint reads of a compiled module. */
export type PlannedModule<P extends Layers, M, B, R extends string> = PlannedBy<
  P,
  M,
  B,
  R
> & {
  finishedLayers(sp: GridSpace, dealt: B): Layers;
  /** Every step `say` may give, each a rung. */
  readonly rungs: readonly R[];
  voice<E>(v: Voice<E>): { sentence(step: never, said: never): Sentence };
};

/** The moves that finish a state, in order, or `null` where none do; and
 * whether some do, where that is known without a search. */
interface Planner<S, M> {
  plan(s: S): readonly Planned<M, PlannerName>[] | null;
  canFinish(s: S): boolean;
}

/** The hint, Solve and `hasNoSolution` of the game `module` compiles, whose
 * marks are on what `draw` draws. */
export function positionHint<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  module: PlannedModule<P, M, B, R>,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  spaceOf: (s: PositionState<P, B>) => GridSpace,
  gesture: TapGesture,
  draw: PositionDraw,
  roles: HintMarkLegend["roles"],
) {
  type State = PositionState<P, B>;

  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;

  const finishedOf = (s: State, layer: string): Layers[string] =>
    module.finishedLayers(spaceOf(s), s.board.dealt)[layer];

  const toggles = ({ cell, layer, relation }: TogglesMove): Planner<State, M> => {
    /** The presses `s` allows, and what they must put right. The compiler
     * holds the move to be the game's one, legal whatever the position. */
    const togglingOf = (s: State): { moves: readonly M[]; toggling: Toggling } => {
      const moves = rulesOf(s).moves(s.position);
      const goal = finishedOf(s, layer);
      return {
        moves,
        toggling: {
          presses: moves.map((m) => membersOf(s.board, relation, cellOf(m, cell))),
          wrong: Array.from(s.position[layer], (v, c) => v !== goal[c]),
        },
      };
    };
    return {
      plan(s) {
        const { moves, toggling } = togglingOf(s);
        const answer = fewestToggles(toggling);
        if (answer === null) return null;
        const { presses, only } = answer;
        return presses.map((i, made) => ({
          move: moves[i],
          facts: { left: presses.length - made, only },
        }));
      },
      canFinish: (s) => canToggle(togglingOf(s).toggling),
    };
  };

  const homing = (how: HomingMove): Planner<State, M> => ({
    plan: (s) =>
      homingLine(how, rulesOf(s), finishedOf(s, how.layer), s.board, s.position),
    // A dead-end claim alone says where it cannot.
    canFinish: () => true,
  });

  const { plan: planOf, canFinish } =
    "toggles" in module.planner ? toggles(module.planner) : homing(module.planner);

  /** Says a step with its cells as `placeOf` gives them, marked as `kind` and
   * called `noun`, where they are not the game's cell. */
  const speaker = <E>(
    kind: MarkKind<E>,
    placeOf: (s: State, c: number) => E,
    noun?: Noun,
  ) => {
    const voice = module.voice<E>({
      kind,
      value: String,
      ...(noun === undefined ? {} : { noun }),
    });
    return (s: State, step: R, said: Said): Sentence => {
      const at = (cells: readonly number[]): E[] => cells.map((c) => placeOf(s, c));
      const marks = Object.fromEntries(
        Object.entries(said.marks ?? {}).map(([role, sets]) => [
          role,
          Object.fromEntries(Object.entries(sets).map(([sort, c]) => [sort, at(c)])),
        ]),
      );
      const told = { ...said, ring: at(said.ring ?? []), marks };
      // The module's `say` gives what its own `voice` takes, which it is
      // typechecked to; only the cells' indices are something else here. The
      // compiler holds every mark to the one sort `draw` draws.
      return voice.sentence(step as never, told as never);
    };
  };
  const squareOf = (s: State, c: number) => squareAt(c, s.board);
  const speak =
    "tiles" in draw
      ? speaker(pieceKind(draw), (s, c) => s.position[draw.tiles.layer][c])
      : "pieces" in draw
        ? // A reference names one piece, over all its cells.
          speaker(whole(CELL), squareOf, draw.pieces.layer)
        : speaker(CELL, squareOf);

  const hint: GameHint<
    State,
    PositionMove<M>,
    PositionUi,
    PositionDrawState,
    unknown,
    R
  > = {
    plan(start) {
      const plan = planOf(start);
      // No board that loads: one nothing finishes is refused at load, and
      // every move can be taken back.
      if (plan === null) return { ok: false, error: PUZZLE_NOT_REASONABLE };
      let s = start;
      const steps = plan.map(
        ({ move, facts }): HintStep<PositionMove<M>, unknown, R> => {
          const { step, said } = module.say(
            s.position,
            move,
            // `PlannedBy` pairs the planner with the `say` that takes its
            // facts, which the choice of planner above does not narrow.
            facts as never,
            spaceOf(s),
            s.board.dealt,
          );
          const words = speak(s, step, said);
          s = { ...s, position: rulesOf(s).play(s.position, move) };
          return { move, rung: step, explanation: words.text, words };
        },
      );
      // A finished board, which the midend answers before asking.
      if (steps.length === 0) return { ok: false, error: NO_MOVE_WORTH_MAKING };
      return { ok: true, steps };
    },
    rungs: module.rungs,
    marks: { roles },
    // Any other move changes what is left to do.
    keepTrack: (m, { move }) => (sameMove(m, move) ? "completed" : "off"),
    targets: (s, m) => {
      // A tap makes neither a line nor a journey.
      if (!("move" in m)) throw new Error("position: a hint makes one tap at a time");
      return [squareAt(cellOf(m, gesture.tap), s.board)];
    },
  };

  return {
    hint,
    hasNoSolution: (s: State): boolean =>
      rulesOf(s).deadEnd(s.position) !== null || !canFinish(s),
    solve(_start: State, s: State): SolveResult<PositionMove<M>> {
      const plan = planOf(s);
      return plan === null
        ? { ok: false, error: NO_SOLUTION }
        : { ok: true, move: { line: plan.map(({ move }) => move) } };
    },
  };
}

/** Whether `a` and `b` have the same name and the same binding. */
function sameMove(a: object, b: object): boolean {
  const [x, y] = [a, b].map((m) => new Map<string, unknown>(Object.entries(m)));
  return x.size === y.size && [...x].every(([k, v]) => y.get(k) === v);
}
