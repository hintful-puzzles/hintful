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
import { CELL, type Relation, type Sentence } from "../contract/hint-words.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import type { Voice } from "../hint/step-voice.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionGesture, PositionUi } from "./input.ts";
import { membersOf, type PositionDrawState } from "./render.ts";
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

/** What the hint reads of a compiled module: the planner `toggles`, whose
 * move's cell is its binder `cell`, and the steps. */
export interface PlannedModule<P extends Layers, M, B, R extends string> {
  readonly planner: {
    readonly toggles: string;
    readonly cell: string;
    readonly layer: string;
    readonly relation: string;
  };
  finishedLayers(sp: GridSpace, dealt: B): Layers;
  /** Every step `say` may give, each a rung. */
  readonly rungs: readonly R[];
  say(
    p: P,
    m: M,
    facts: { readonly left: number; readonly only: boolean },
    sp: GridSpace,
    dealt: B,
  ): { readonly step: R; readonly said: Said };
  voice(v: Voice<Point>): { sentence(step: never, said: never): Sentence };
}

/** The hint, Solve and `hasNoSolution` of the game `module` compiles. */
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
  gesture: PositionGesture,
  roles: HintMarkLegend["roles"],
) {
  type State = PositionState<P, B>;
  const { planner } = module;
  const speak = module.voice({ kind: CELL, value: String });

  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;

  /** The presses `s` allows, and what they must put right. The compiler holds
   * the planner's move to be the game's one, legal whatever the position. */
  const togglingOf = (s: State): { moves: readonly M[]; toggling: Toggling } => {
    const moves = rulesOf(s).moves(s.position);
    const goal = module.finishedLayers(spaceOf(s), s.board.dealt)[planner.layer];
    const now = s.position[planner.layer];
    return {
      moves,
      toggling: {
        presses: moves.map((m) =>
          membersOf(s.board, planner.relation, cellOf(m, planner.cell)),
        ),
        wrong: Array.from(now, (v, c) => v !== goal[c]),
      },
    };
  };

  /** The planned moves from `s`, and whether no other set finishes it. */
  const planOf = (s: State): { line: M[]; only: boolean } | null => {
    const { moves, toggling } = togglingOf(s);
    const answer = fewestToggles(toggling);
    return answer === null
      ? null
      : { line: answer.presses.map((i) => moves[i]), only: answer.only };
  };

  /** The sentence `module.say` gives `m` from `s`, its cells as points. */
  const spoken = (
    s: State,
    m: M,
    facts: { left: number; only: boolean },
  ): { rung: R; words: Sentence } => {
    const { step, said } = module.say(s.position, m, facts, spaceOf(s), s.board.dealt);
    const at = (cells: readonly number[]) => cells.map((c) => squareAt(c, s.board));
    const marks = Object.fromEntries(
      Object.entries(said.marks ?? {}).map(([role, sets]) => [
        role,
        // The compiler holds every mark to the sort `cell`.
        { cell: at(sets["cell"]) },
      ]),
    );
    const told = { ...said, ring: at(said.ring ?? []), marks };
    // The module's `say` gives what its own `voice` takes, which it is
    // typechecked to; only the cells' indices are points here.
    return { rung: step, words: speak.sentence(step as never, told as never) };
  };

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
      // every press can be taken back.
      if (plan === null) return { ok: false, error: PUZZLE_NOT_REASONABLE };
      let s = start;
      const steps = plan.line.map((m, i): HintStep<PositionMove<M>, unknown, R> => {
        const facts = { left: plan.line.length - i, only: plan.only };
        const { rung, words } = spoken(s, m, facts);
        s = { ...s, position: rulesOf(s).play(s.position, m) };
        return { move: m, rung, explanation: words.text, words };
      });
      // A finished board, which the midend answers before asking.
      if (steps.length === 0) return { ok: false, error: NO_MOVE_WORTH_MAKING };
      return { ok: true, steps };
    },
    rungs: module.rungs,
    marks: { roles },
    // Any other move changes what is left to do.
    keepTrack: (m, { move }) => (sameMove(m, move) ? "completed" : "off"),
    targets: (s, m) => {
      if ("line" in m) throw new Error("position: a hint makes one move at a time");
      return [squareAt(cellOf(m, gesture.tap), s.board)];
    },
  };

  return {
    hint,
    hasNoSolution: (s: State): boolean =>
      rulesOf(s).deadEnd(s.position) !== null || !canToggle(togglingOf(s).toggling),
    solve(_start: State, s: State): SolveResult<PositionMove<M>> {
      const plan = planOf(s);
      return plan === null
        ? { ok: false, error: NO_SOLUTION }
        : { ok: true, move: { line: plan.line } };
    },
  };
}

/** Whether `a` and `b` have the same name and the same binding. */
function sameMove(a: object, b: object): boolean {
  const [x, y] = [a, b].map((m) => new Map<string, unknown>(Object.entries(m)));
  return x.size === y.size && [...x].every(([k, v]) => y.get(k) === v);
}
