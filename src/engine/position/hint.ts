/** A planning game's hint and Solve, from the planner its description names
 * and the step it says each planned move as. */

import { coord } from "../board/geometry.ts";
import type {
  GameHint,
  HintMarkLegend,
  HintResult,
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
import type { Point } from "../contract/types.ts";
import { squareAt } from "../hint/callouts.ts";
import {
  type SearchOutcome,
  searchRefusal,
  solveBySearch,
} from "../hint/search-outcome.ts";
import type { Voice } from "../hint/step-voice.ts";
import { drag } from "../input/hint-gesture.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type {
  PlayedMove,
  PositionBoard,
  PositionMove,
  PositionState,
} from "./board.ts";
import { type HomingMove, homingLine } from "./homing.ts";
import type { PositionGesture, PositionUi } from "./input.ts";
import type { Journey } from "./journey.ts";
import { type JourneysMove, journeyChain } from "./journey-plan.ts";
import { journeySearch } from "./journey-search.ts";
import type { PositionDraw } from "./look.ts";
import type { Planned, PlannerFacts, PlannerName } from "./planners.ts";
import { border, membersOf, type PositionDrawState } from "./render.ts";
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
  readonly journeys: JourneysMove;
}

/** The moves a planner plans: the compiled ones, or journeys. */
type MoveOf<M, K extends PlannerName> = K extends "journeys" ? Journey : M;

/** A planner, and the step each move it plans is said as. */
type PlannedBy<P extends Layers, M, B, R extends string> = {
  readonly [K in PlannerName]: {
    readonly planner: PlannerMoves[K];
    say(
      p: P,
      m: MoveOf<M, K>,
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
  /** Compiled where something reads it: `toggles`, `homing` or a scramble. */
  finishedLayers?(sp: GridSpace, dealt: B): Layers;
  /** The dead-end claims `deadEnd` tries. */
  readonly deadEnds: readonly string[];
  /** Every step `say` may give, each a rung. */
  readonly rungs: readonly R[];
  voice<E>(v: Voice<E>): { sentence(step: never, said: never): Sentence };
};

/** What plans a game's moves: the line its hint shows, or why there is none;
 * Solve's whole line; and whether a state can be finished, from a planner that
 * knows it without a search. */
interface Planner<S, M> {
  plan(
    s: S,
  ):
    | readonly Planned<PlayedMove<M>, PlannerName>[]
    | Extract<HintResult<PositionMove<M>>, { ok: false }>;
  solve(start: S, s: S): SolveResult<PositionMove<M>>;
  canFinish?(s: S): boolean;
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
  {
    rulesOf,
    spaceOf,
    executeMove,
  }: {
    rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
    spaceOf(s: PositionState<P, B>): GridSpace;
    executeMove(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
  },
  gesture: PositionGesture,
  draw: PositionDraw,
  roles: HintMarkLegend["roles"],
) {
  type State = PositionState<P, B>;

  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;

  const finishedOf = (s: State, layer: string): Layers[string] => {
    if (module.finishedLayers === undefined)
      throw new Error("position: a planner of a finished board, with none compiled");
    return module.finishedLayers(spaceOf(s), s.board.dealt)[layer];
  };

  /** A planner whose hint shows its whole line. */
  const whollyShown = (
    line: (s: State) => readonly Planned<M, PlannerName>[] | null,
  ): Planner<State, M> => ({
    // No board that loads has none: one nothing finishes is refused at load,
    // and every move can be taken back.
    plan: (s) => line(s) ?? { ok: false, error: PUZZLE_NOT_REASONABLE },
    solve(_start, s) {
      const planned = line(s);
      return planned === null
        ? { ok: false, error: NO_SOLUTION }
        : { ok: true, move: { line: planned.map(({ move }) => move) } };
    },
  });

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
      ...whollyShown((s) => {
        const { moves, toggling } = togglingOf(s);
        const answer = fewestToggles(toggling);
        if (answer === null) return null;
        const { presses, only } = answer;
        return presses.map((i, made) => ({
          move: moves[i],
          facts: { left: presses.length - made, only },
        }));
      }),
      canFinish: (s) => canToggle(togglingOf(s).toggling),
    };
  };

  const homing = (how: HomingMove): Planner<State, M> =>
    whollyShown((s) =>
      homingLine(how, rulesOf(s), finishedOf(s, how.layer), s.board, s.position),
    );

  const journeys = (how: JourneysMove): Planner<State, M> => {
    const { pieces } = how.journeys;
    const find = (s: State): SearchOutcome<Journey> =>
      journeySearch(how.journeys, how.main, rulesOf(s), spaceOf(s), s.position).fewest(
        s.position,
        { budget: how.budget },
      );

    /** The last line found, and each position on it. */
    let last: {
      readonly board: PositionBoard<B>;
      readonly positions: readonly P[];
      readonly line: readonly Journey[];
    } | null = null;

    /** The rest of the last line where `s` is on it, which is a shortest one
     * too, so a player who follows the hint is told of one line throughout;
     * otherwise a line newly found. */
    const lineFrom = (s: State) => {
      if (last !== null && last.board === s.board) {
        const { positions, line } = last;
        const k = positions.findIndex((p) =>
          p[pieces].every((v, c) => v === s.position[pieces][c]),
        );
        if (k >= 0) return { positions: positions.slice(k), line: line.slice(k) };
      }
      const found = find(s);
      if (found.kind !== "found") return found;
      const positions = [s.position];
      let at = s;
      for (const m of found.line) {
        at = executeMove(at, m);
        positions.push(at.position);
      }
      if (!rulesOf(at).finished(at.position))
        throw new Error("position: the journeys planned do not finish the board");
      last = { board: s.board, positions, line: found.line };
      return last;
    };
    return {
      plan(s) {
        const planned = lineFrom(s);
        return "kind" in planned
          ? searchRefusal(planned)
          : journeyChain(how, rulesOf(s), spaceOf(s), planned.positions, planned.line);
      },
      solve: (start, s) =>
        solveBySearch(start, s, find, (from, line) =>
          from === s ? { line } : { line, restart: true },
        ),
    };
  };

  const plannerOf = (): Planner<State, M> => {
    const { planner } = module;
    if ("toggles" in planner) return toggles(planner);
    return "homing" in planner ? homing(planner) : journeys(planner);
  };
  const { plan: planOf, solve, canFinish } = plannerOf();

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
        : "paths" in draw
          ? speaker(whole(CELL), squareOf, draw.paths.paths)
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
      if ("ok" in plan) return plan;
      let s = start;
      const steps = plan.map(
        ({ move, facts }): HintStep<PositionMove<M>, unknown, R> => {
          const { step, said } = module.say(
            s.position,
            // `PlannedBy` pairs the planner with the `say` that takes its
            // moves and facts, which the choice of planner above does not
            // narrow.
            move as never,
            facts as never,
            spaceOf(s),
            s.board.dealt,
          );
          const words = speak(s, step, said);
          s = executeMove(s, move);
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
    ...("carries" in gesture
      ? {
          // The press is on the piece's first cell, so the pointer lets go
          // where that cell lands.
          gesture(s, _ui, { tileSize }, m) {
            if (!("hold" in m)) throw new Error("position: a hint makes one journey");
            const middle = (cell: number): Point => {
              const { x, y } = squareAt(cell, s.board);
              const half = Math.floor(tileSize / 2);
              const inset = border(tileSize);
              return {
                x: coord(x, tileSize, inset) + half,
                y: coord(y, tileSize, inset) + half,
              };
            };
            return [drag(middle(m.hold), middle(m.to))];
          },
        }
      : {
          targets(s, m) {
            // A tap makes neither a line nor a journey.
            if (!("move" in m))
              throw new Error("position: a hint makes one tap at a time");
            return [squareAt(cellOf(m, gesture.tap), s.board)];
          },
        }),
  };

  // A game with no dead-end claim, whose planner only searches, proves nothing.
  const proves = module.deadEnds.length > 0 || canFinish !== undefined;
  return {
    hint,
    ...(proves
      ? {
          hasNoSolution: (s: State): boolean =>
            rulesOf(s).deadEnd(s.position) !== null || canFinish?.(s) === false,
        }
      : {}),
    solve,
  };
}

/** Whether `a` and `b` have the same name and the same binding. */
function sameMove(a: object, b: object): boolean {
  const [x, y] = [a, b].map((m) => new Map<string, unknown>(Object.entries(m)));
  return x.size === y.size && [...x].every(([k, v]) => y.get(k) === v);
}
