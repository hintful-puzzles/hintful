/** A planning game's hint and Solve, from the planner its description names
 * and the step it says each planned move as. */

import { coord } from "../board/geometry.ts";
import { FREE_NAMES } from "../color/colors.ts";
import type {
  GameHint,
  HintMarkLegend,
  HintResult,
  HintStep,
  HintTrackVerdict,
  SolveResult,
  TargetPlay,
} from "../contract/game.ts";
import {
  GAME_OVER,
  type MarkedDeadEnd,
  markedDeadEnd,
  NO_MOVE_WORTH_MAKING,
  PUZZLE_NOT_REASONABLE,
  SEARCH_OUT_OF_REACH,
} from "../contract/hint-refusal.ts";
import {
  CELL,
  JOURNEY,
  type MarkKind,
  type Noun,
  type Relation,
  type Sentence,
  SQUARE,
  whole,
} from "../contract/hint-words.ts";
import {
  NO_SOLUTION,
  NO_SOLUTION_FROM_HERE,
  SOLUTION_UNKNOWN,
} from "../contract/solve-failure.ts";
import type { Point } from "../contract/types.ts";
import { NARRATION_LIMIT } from "../contract/wording-rules.ts";
import { squareAt, undoWords } from "../hint/callouts.ts";
import {
  type SearchOutcome,
  searchRefusal,
  solveBySearch,
} from "../hint/search-outcome.ts";
import type { Voice } from "../hint/step-voice.ts";
import { click, drag } from "../input/hint-gesture.ts";
import {
  CROSSING,
  extentOf,
  linesOf,
  POINT,
  pointsOf,
  type Rational,
  SPOT,
} from "../points/points.ts";
import { followsSpot, type Untangling, untanglePlan } from "../points/untangle.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { blockKind } from "./block-draw.ts";
import type {
  PlayedMove,
  PositionBoard,
  PositionMove,
  PositionState,
} from "./board.ts";
import { shapeOf as cardsShape } from "./cards-draw.ts";
import { cardsLayout, middleOf } from "./cards-layout.ts";
import { colorWordOf } from "./colors-draw.ts";
import { type PositionSegment, turnedOf } from "./desc.ts";
import type { Finished } from "./finished.ts";
import type { PositionGesture, PositionUi } from "./input.ts";
import type { Journey } from "./journey.ts";
import { journeySearch } from "./journey-search.ts";
import {
  arrowOf,
  asLineSlide,
  type LineSlide,
  type SlidingMove,
} from "./line-slide.ts";
import type { PositionDraw } from "./look.ts";
import { wiredKind } from "./network-draw.ts";
import type { PathLayers } from "./paths.ts";
import { BUTTON, pickGesture } from "./pick-input.ts";
import { type ClearsMove, clearer } from "./planners/clears.ts";
import { type FinishesMove, jumper, jumpMove } from "./planners/finishes.ts";
import { type FoldsMove, folder } from "./planners/folds.ts";
import { type FollowsMove, followWaits } from "./planners/follows.ts";
import { type GathersMove, gatherer } from "./planners/gathers.ts";
import { type HomingMove, homingLine } from "./planners/homing.ts";
import { type JourneysMove, journeyChain } from "./planners/journeys.ts";
import { type LooksMove, looksLine } from "./planners/looks.ts";
import { type PushesMove, pusher } from "./planners/pushes.ts";
import { type ReachesMove, reacher, type Table } from "./planners/reaches.ts";
import { plannedSlides, type SlidesMove, slideLeft } from "./planners/slides.ts";
import { plannedStages, type StagesMove } from "./planners/stages.ts";
import { canToggle, fewestToggles, type Toggling } from "./planners/toggles.ts";
import { type ToursMove, tourer } from "./planners/tours.ts";
import type { Planned, PlannerFacts, PlannerName } from "./planners.ts";
import { pixelOf } from "./points-draw.ts";
import { borderOf, membersOf, type PositionDrawState } from "./render.ts";
import type { SolidTiled } from "./rolls.ts";
import { sideClick } from "./side-aim-input.ts";
import { pieceKind } from "./tiles.ts";
import { tubeCenter } from "./tubes-layout.ts";
import { WAIT, type Wait } from "./waits.ts";

/** What a step is told by, its elements the cells' indices, and its ring by
 * sort where it decides several. */
interface Said {
  readonly ring?: readonly number[] | Readonly<Record<string, readonly number[]>>;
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
  readonly follows: FollowsMove;
  readonly slides: SlidesMove;
  readonly stages: StagesMove;
  readonly looks: LooksMove;
  readonly clears: ClearsMove;
  readonly finishes: FinishesMove;
  readonly reaches: ReachesMove;
  readonly tours: ToursMove;
  readonly pushes: PushesMove;
  readonly folds: FoldsMove;
  readonly gathers: GathersMove;
  readonly untangles: { readonly untangles: string };
}

/** The moves a planner plans: the compiled ones, journeys, slides, or marks
 * between paths and the compiled ones. */
type MoveOf<M, K extends PlannerName> = K extends "journeys"
  ? Journey
  : K extends "follows"
    ? M | Wait
    : K extends "slides"
      ? LineSlide
      : M;

/** What the planner `follows` reads of a board of paths beside its module. */
interface Waiting<S> {
  readonly paths: PathLayers;
  /** The way out of the path whose head is on `head`. */
  outOf(s: S, head: number): readonly number[];
}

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
  /** The dead-end claims `deadEnd` tries. */
  readonly deadEnds: readonly string[];
  /** The words the hint refuses with where a claim holds, by its id. */
  readonly undo?: Readonly<Record<string, string>>;
  /** The words the hint refuses with where the planner proves the board lost. */
  readonly lost?: string;
  /** The definitions the module reads beside its rules, where it has any. */
  views?(
    sp: GridSpace,
    cl: B,
    variations: readonly string[],
  ): Readonly<Record<string, (p: P, ...a: number[]) => readonly number[]>>;
  /** Every step `say` may give, each a rung. */
  readonly rungs: readonly R[];
  /** Each step's ring, the sort it decides, by the step's name. */
  readonly STEPS?: Readonly<
    Record<string, { readonly ring: string | readonly string[] }>
  >;
  /** The sorts of a step's ring that are squares, on a board whose other
   * marks are on its tiles. */
  readonly squareSorts?: readonly string[];
  voice<E>(v: Voice<E>): { sentence(step: never, said: never): Sentence };
};

/** What plans a game's moves: the line its hint shows, or why there is none;
 * Solve's whole line, from a planner that gives Solve one; and whether a state
 * can be finished, from a planner that knows it without a search. */
interface Planner<S, M> {
  plan(
    s: S,
    aux?: string,
    /** Whether the player's drops land on the snap grid. */
    snap?: boolean,
  ):
    | readonly Planned<PlayedMove<M>, PlannerName>[]
    | Extract<HintResult<PositionMove<M>>, { ok: false }>;
  solve?(start: S, s: S): SolveResult<PositionMove<M>>;
  canFinish?(s: S): boolean;
  /** How `made` follows the step that asks for `asked`, where that is not by
   * being the same move. */
  keepTrack?(made: PositionMove<M>, asked: PositionMove<M>, s: S): HintTrackVerdict;
}

/** The sorts of a step's marks that are not drawn as the game's cell, each
 * with its kind; the sort whose marks are two cells each, where there is one;
 * and the sorts that are places of their own, and no cell's. */
function sortKinds<E>(
  squareSorts: readonly string[],
  draw: PositionDraw,
  picking: object | null,
) {
  const as = (kind: unknown) => kind as MarkKind<E>;
  // A jump is two cells, the piece's and the hole's, and a set of them is
  // those in pairs. A push is two cells too, the piece's and the square it
  // goes onto.
  const jumpSort =
    "discs" in draw
      ? draw.discs.jumps
      : "cells" in draw
        ? draw.cells.pushes
        : undefined;
  const placeKinds =
    "points" in draw
      ? [["spot", as(SPOT)] as const, ["cleared", as(CROSSING)] as const]
      : [];
  const kinds: (readonly [string, MarkKind<E>])[] = [
    ...squareSorts.map((sort) => [sort, as(SQUARE)] as const),
    ...(jumpSort === undefined ? [] : [[jumpSort, as(JOURNEY)] as const]),
    // A pick's button is marked by its move.
    ...(picking === null ? [] : [[BUTTON.name, as(BUTTON)] as const]),
    ...placeKinds,
  ];
  return { jumpSort, kinds, placed: new Set<string>(placeKinds.map(([s]) => s)) };
}

/** The mark that the path `ring` is on waits on the one on `on`. */
function waitOf<P extends Layers, B>(
  waiting: Waiting<PositionState<P, B>> | null,
  s: PositionState<P, B>,
  [from]: readonly number[],
  on: number,
): Wait {
  const numbers = waiting === null ? [] : s.position[waiting.paths.paths];
  const m = { wait: numbers[from], on: numbers[on] };
  if (!m.wait || !m.on || m.wait === m.on)
    throw new Error("position: a step marks a wait that is not between two paths");
  return m;
}

/** The hint, Solve and proof of no solution of the game `module` compiles, whose
 * marks are on what `draw` draws, and whose finished board is `finished`'s,
 * where it has one. */
// biome-ignore-start lint/complexity/useMaxParams: openspec change fill-modes-as-records replaces this function with a registry of planners, so it is not re-signed here.
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: openspec change fill-modes-as-records replaces this function with a registry of planners, so it is not split here.
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: openspec change fill-modes-as-records replaces this function with a registry of planners, so it is not split here.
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
    tiledOf,
    verbs,
  }: {
    /** The game's verbs, which make a step that names only its targets, or
     * `null` in a game whose input declares none. */
    verbs:
      | TargetPlay<
          PositionState<P, B>,
          PositionMove<M>,
          PositionUi,
          PositionDrawState,
          unknown
        >["verbs"]
      | null;
    rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
    spaceOf(s: PositionState<P, B>): GridSpace;
    executeMove(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
    /** The tiles a tiled board lies on and the solid that rolls over them,
     * or `null` in a game of no tiling. */
    tiledOf: ((s: PositionState<P, B>) => SolidTiled) | null;
  },
  gesture: PositionGesture,
  draw: PositionDraw,
  roles: HintMarkLegend["roles"],
  waiting: Waiting<PositionState<P, B>> | null,
  finished: Finished<PositionState<P, B>> | null,
  id: readonly PositionSegment[],
) {
  // biome-ignore-end lint/complexity/useMaxParams: the parameter list ends here.
  type State = PositionState<P, B>;

  /** The binder a press gives. */
  const tapOf = (): string => {
    if ("block" in gesture) return gesture.block;
    if (!("tap" in gesture)) throw new Error("position: a hint's tap, and no tap");
    return gesture.tap;
  };

  const picking = "picks" in gesture ? gesture : null;

  /** The layer of the token a board of cells draws, where it draws one. */
  const token = "cells" in draw ? draw.cells.mover : null;
  /** Whether `m`, one of the rules' moves, changes the token's layer alone. */
  const movesTokenAlone = (s: PositionState<P, B>, m: object): boolean => {
    if (token === null || !("move" in m)) return false;
    const after = rulesOf(s).play(s.position, m as M);
    return Object.keys(after).every(
      (layer) =>
        layer === token ||
        after[layer].every((v: number, c: number) => v === s.position[layer][c]),
    );
  };
  /** Whether the step's move `asked` is still the board's after `m`. */
  const stillAllowed = (s: PositionState<P, B>, m: object, asked: object): boolean => {
    if (!("move" in asked)) return false;
    const after = rulesOf(s).play(s.position, m as M);
    return rulesOf(s)
      .moves(after, (asked as M).move)
      .some((move) => sameMove(move, asked));
  };

  /** Binder `name` of `m`, a cell. */
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;

  /** A cell whose value of `layer` is the one the tap gives `m`: the first
   * beside a cell whose value `m` changes, where the player looks, or else
   * the first. */
  const showing = (s: State, m: M, layer: string): number => {
    const values = s.position[layer];
    const value = cellOf(m, tapOf());
    const after = rulesOf(s).play(s.position, m)[layer];
    const changed = (c: number) => after[c] !== values[c];
    const { adj4 } = spaceOf(s);
    const cells = Array.from(values.keys()).filter((c) => values[c] === value);
    const pressed = cells.find((c) => adj4[c].some(changed)) ?? cells[0];
    if (pressed === undefined)
      throw new Error(`position: no cell shows the value ${value} a hint taps`);
    return pressed;
  };

  const finish = (): Finished<State> => {
    if (finished === null)
      throw new Error("position: a planner of a finished board, with none compiled");
    return finished;
  };
  /** `layer` as `finish` states it, for a planner the compiler holds to
   * that. */
  const finishedOf = (s: State, layer: string): Layers[string] => {
    const layers = finish().of(s);
    if (layers === null) throw new Error("position: no finished board");
    return layers[layer];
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

  const follows = ({ follows: name, head }: FollowsMove): Planner<State, M> => {
    if (waiting === null) throw new Error("position: follows, and no paths' way out");
    const { paths, outOf } = waiting;
    return {
      plan(s) {
        const rules = rulesOf(s);
        if (rules.lost(s.position)) return { ok: false, error: GAME_OVER };
        const leave = (from: number): M => {
          const found = rules
            .moves(s.position)
            .find((m) => m.move === name && cellOf(m, head) === from);
          if (found === undefined)
            throw new Error(`position: nothing is on the way out, and no ${name}`);
          return found;
        };
        return (
          followWaits(
            paths,
            s.position,
            s.waits,
            s.board.w,
            (from) => outOf(s, from),
            leave,
          ) ?? { ok: false, error: PUZZLE_NOT_REASONABLE }
        );
      },
    };
  };

  const slidingOf = (): SlidingMove => {
    if (!("slides" in gesture))
      throw new Error("position: a hint's slide, and no line slides");
    return gesture;
  };

  const slides = (how: SlidesMove): Planner<State, M> => ({
    plan(s, aux) {
      const { stated, of } = finish();
      const layers = of(s, aux);
      if (layers === null) return { ok: false, error: SOLUTION_UNKNOWN };
      return (
        plannedSlides(
          how,
          slidingOf(),
          rulesOf(s),
          spaceOf(s),
          { goal: layers[how.layer], stated },
          s,
        ) ?? { ok: false, error: SEARCH_OUT_OF_REACH }
      );
    },
  });

  const stages = (how: StagesMove): Planner<State, M> => ({
    plan(s) {
      if (!("block" in gesture))
        throw new Error("position: a hint's staged plan, and no block moves");
      const turned = turnedOf(id, how.layer, s.board.variations);
      return (
        plannedStages(
          how,
          gesture,
          rulesOf(s),
          finishedOf(s, how.layer),
          turned === null ? null : { layer: turned.layer, ways: turned.letters.length },
          s.position,
        ) ?? { ok: false, error: SEARCH_OUT_OF_REACH }
      );
    },
  });

  /** The line `looks` makes from `s`, or `null` where it stops short: the
   * board is then lost before it is finished. */
  const looks = (how: LooksMove): Planner<State, M> => {
    const lineOf = (s: State): readonly M[] | null => {
      const { line, finished } = looksLine(how, rulesOf(s), spaceOf(s), s.position);
      return finished ? line : null;
    };
    const fallsShort = { ok: false, error: NO_SOLUTION_FROM_HERE } as const;
    return {
      plan(s) {
        if (rulesOf(s).lost(s.position)) return { ok: false, error: GAME_OVER };
        const line = lineOf(s);
        return line === null ? fallsShort : line.map((move) => ({ move, facts: {} }));
      },
      solve(_start, s) {
        const line = lineOf(s);
        return line === null ? fallsShort : { ok: true, move: { line } };
      },
    };
  };

  /** The line `clears` finds, and what it says of the first move. */
  const clears = (how: ClearsMove): Planner<State, M> => {
    const { views } = module;
    if (views === undefined)
      throw new Error("position: clears, and the module reads no view");
    const on = (s: State) =>
      clearer(
        how,
        rulesOf(s),
        spaceOf(s),
        (p) => views(spaceOf(s), s.board.dealt, s.board.variations)[how.fewest](p),
        module.deadEnds as readonly D[],
        s.position,
      );
    const moveOf = (g: readonly number[]): M =>
      ({ move: how.clears, [how.cell]: g[0] }) as unknown as M;
    return {
      plan(s) {
        const planner = on(s);
        const found = planner.find();
        if (found.kind !== "found") return searchRefusal(found);
        const [g] = found.line;
        // A finished board, which the midend answers before asking.
        if (g === undefined) return [];
        const values = Int32Array.from(s.position[how.layer]);
        const move = moveOf(g);
        planner.agrees(values, g, (p) => rulesOf(s).play(p, move));
        return [{ move, facts: planner.factsOf(values, found.line) }];
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) =>
            from === s
              ? { line: line.map(moveOf) }
              : { line: line.map(moveOf), restart: true },
        ),
    };
  };

  /** The line `finishes` finds, and what it says of the jumps that open it. */
  const finishes = (how: FinishesMove): Planner<State, M> => {
    const { views } = module;
    if (views === undefined)
      throw new Error("position: finishes, and the module reads no view");
    const on = (s: State) =>
      jumper<P, M, D>(how, spaceOf(s), s.position, rulesOf(s), (p) =>
        views(spaceOf(s), s.board.dealt, s.board.variations)[how.alone](p),
      );
    return {
      plan(s) {
        const planner = on(s);
        const found = planner.find();
        if (found.kind !== "found") return searchRefusal(found);
        const [j] = found.line;
        // A finished board, which the midend answers before asking.
        if (j === undefined) return [];
        planner.agrees(s.position, j, rulesOf(s) as unknown as PositionRules<P, M>);
        return planner
          .factsOf(s.position, found.line)
          .map((facts, i) => ({ move: jumpMove<M>(how, found.line[i]), facts }));
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => {
            const moves = line.map((j) => jumpMove<M>(how, j));
            return from === s ? { line: moves } : { line: moves, restart: true };
          },
        ),
    };
  };

  /** The line `reaches` finds, and what it says of the move that opens it. */
  const reaches = (how: ReachesMove): Planner<State, M> => {
    // The sweep of each game's board, kept while the board is: its next hint
    // is asked of a position the sweep listed.
    const kept = new WeakMap<object, { table: Table | null }>();
    const on = (s: State) => {
      const memo = kept.get(s.board) ?? { table: null };
      kept.set(s.board, memo);
      return reacher<P, M, D>(how, spaceOf(s), s.position, rulesOf(s), memo);
    };
    return {
      plan(s) {
        const planner = on(s);
        const found = planner.find();
        if (found.kind !== "found") return searchRefusal(found);
        const [move] = found.line;
        // A finished board, which the midend answers before asking.
        if (move === undefined) return [];
        // One rival is all a judging has to settle.
        return [{ move, facts: planner.factsOf(found.line, 1) }];
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => (from === s ? { line } : { line, restart: true }),
        ),
    };
  };

  /** The leg `tours` goes by to the nearest cell it can collect, and what is
   * said of each slide of it; Solve is the whole tour. */
  const tours = (how: ToursMove): Planner<State, M> => {
    const on = (s: State) => tourer<P, M, D>(how, spaceOf(s), s.position, rulesOf(s));
    return {
      plan(s) {
        if (rulesOf(s).lost(s.position)) return { ok: false, error: GAME_OVER };
        const found = on(s).leg();
        if (found.kind === "leg")
          return found.line.map((move, i) => ({ move, facts: found.facts[i] }));
        if (found.kind !== "found") return searchRefusal(found);
        // A finished board, which the midend answers before asking.
        return [];
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => (from === s ? { line } : { line, restart: true }),
        ),
    };
  };

  /** The push, or one piece's run of pushes, the search's line opens with,
   * and what is said of each; Solve is the whole line. */
  const pushes = (how: PushesMove): Planner<State, M> => {
    const on = (s: State) => pusher<P, M, D>(how, spaceOf(s), s.position, rulesOf(s));
    return {
      plan(s) {
        const planner = on(s);
        planner.agrees();
        const found = planner.plan();
        if (found.kind !== "planned") return searchRefusal(found);
        // A finished board gives none, which the midend answers before asking.
        return found.line.map((move, i) => ({ move, facts: found.facts[i] }));
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => (from === s ? { line } : { line, restart: true }),
        ),
    };
  };

  /** The first fold of a shortest line `folds` finds, and what is said of
   * it; Solve is the whole line. The search is exhaustive, so it proves a
   * board lost where it finds none. */
  const folds = (how: FoldsMove): Planner<State, M> => {
    const on = (s: State) =>
      folder<P, M, D>(
        how,
        s.position,
        rulesOf(s),
        how.goal(spaceOf(s), s.board.dealt as never),
      );
    return {
      plan(s) {
        const planned = on(s).plan();
        if (planned === null) return searchRefusal({ kind: "lost" });
        // A finished board, which the midend answers before asking.
        return planned === "finished" ? [] : [planned];
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => (from === s ? { line } : { line, restart: true }),
        ),
      canFinish: (s) => on(s).fewest() !== null,
    };
  };

  /** The plan `gathers` finds, told in legs, each roll with what is said of
   * it; Solve is the whole plan, where it reaches the finish. */
  const gathers = (how: GathersMove): Planner<State, M> => {
    if (tiledOf === null) throw new Error("position: gathers, and no tiling");
    const on = (s: State) => gatherer<P, M, D>(how, tiledOf(s), s.position, rulesOf(s));
    return {
      plan(s) {
        const planner = on(s);
        planner.agrees();
        const found = planner.plan();
        if (found.kind !== "planned") return searchRefusal(found);
        // A finished board gives none, which the midend answers before asking.
        return found.line.map((move, i) => ({ move, facts: found.facts[i] }));
      },
      solve: (start, s) =>
        solveBySearch(
          start,
          s,
          (from) => on(from).find(),
          (from, line) => (from === s ? { line } : { line, restart: true }),
        ),
    };
  };

  /** The search's moves of a board of points (`points/untangle.ts`), and the
   * drops that follow them: within a half pixel of the spot, with the same
   * crossings. */
  const untangles = (): Planner<State, M> => {
    if (!("puts" in gesture) || !("points" in draw))
      throw new Error("position: untangles, and no point is put");
    const { at, lines, density } = draw.points;
    const [bx, by, bd] = gesture.at;
    const boardOf = (s: State): Untangling => {
      const n = s.board.w;
      const joined = (s.board.dealt as Record<string, number[][]>)[lines];
      return {
        n,
        w: extentOf(n, density),
        lines: linesOf(joined),
        pts: pointsOf(s.position, at),
      };
    };
    /** The point `m` puts and where, or `null` of another move. */
    const putBy = (m: object): { point: number; to: Rational } | null => {
      const made = m as Readonly<Record<string, unknown>>;
      if (made["move"] !== gesture.puts) return null;
      const [x, y, d] = gesture.at.map((b) => made[b] as number);
      return { point: made[gesture.point] as number, to: { x, y, d } };
    };
    return {
      plan(s, aux, snap) {
        const plan = untanglePlan(boardOf(s), aux, snap);
        if (plan === null) return { ok: false, error: NO_MOVE_WORTH_MAKING };
        return plan.map((facts) => {
          const [{ x, y, d }] = facts.spot;
          const move = {
            move: gesture.puts,
            [gesture.point]: facts.point,
            [bx]: x,
            [by]: y,
            [bd]: d,
          } as unknown as M;
          return { move, facts };
        });
      },
      keepTrack(made, asked, s) {
        const [got, want] = [putBy(made), putBy(asked)];
        if (got === null || want === null || got.point !== want.point) return "off";
        return followsSpot(boardOf(s), want.point, got.to, want.to)
          ? "completed"
          : "off";
      },
    };
  };

  const plannerOf = (): Planner<State, M> => {
    const { planner } = module;
    if ("untangles" in planner) return untangles();
    if ("gathers" in planner) return gathers(planner);
    if ("folds" in planner) return folds(planner);
    if ("pushes" in planner) return pushes(planner);
    if ("tours" in planner) return tours(planner);
    if ("finishes" in planner) return finishes(planner);
    if ("reaches" in planner) return reaches(planner);
    if ("clears" in planner) return clears(planner);
    if ("looks" in planner) return looks(planner);
    if ("stages" in planner) return stages(planner);
    if ("follows" in planner) return follows(planner);
    if ("toggles" in planner) return toggles(planner);
    if ("slides" in planner) return slides(planner);
    return "homing" in planner ? homing(planner) : journeys(planner);
  };
  const { plan: planOf, solve, canFinish, keepTrack: trackOf } = plannerOf();

  /** Says a step with its cells as `placeOf` gives them, marked as `kind` and
   * called `noun`, where they are not the game's cell. */
  const speaker = <E>(
    kind: MarkKind<E>,
    placeOf: (s: State, c: number) => E,
    noun?: Noun,
  ) => {
    const { squareSorts = [] } = module;
    const { jumpSort, kinds, placed } = sortKinds<E>(squareSorts, draw, picking);
    const voice = module.voice<E>({
      kind,
      // A board of colors or of tubes says a value by the name of its color.
      value:
        "colors" in draw
          ? colorWordOf(draw)
          : "tubes" in draw
            ? (v: number) => FREE_NAMES[v - 1]
            : String,
      ...(noun === undefined ? {} : { noun }),
      // The compiler has a step mark this sort only where `follows` plans.
      ...("follows" in module.planner
        ? { kinds: { [WAIT.name]: WAIT as MarkKind<unknown> as MarkKind<E> } }
        : kinds.length > 0
          ? { kinds: Object.fromEntries(kinds) }
          : {}),
    });
    return (s: State, step: R, said: Said): Sentence => {
      const at = (cells: readonly number[]): E[] => cells.map((c) => placeOf(s, c));
      /** Cells in pairs, each a mark of two: a jump's, or a push's. */
      const pairs = (cells: readonly number[]): E[] =>
        Array.from(
          { length: cells.length / 2 },
          (_, i) =>
            ({
              from: placeOf(s, cells[2 * i]),
              to: placeOf(s, cells[2 * i + 1]),
            }) as unknown as E,
        );
      const { ring = [] } = said;
      const ringed = isCells(ring)
        ? jumpSort !== undefined && module.STEPS?.[step].ring === jumpSort
          ? pairs(ring)
          : at(ring)
        : Object.fromEntries(
            Object.entries(ring).map(([sort, cells]) => [
              sort,
              // `kinds` draws a square by its index, and a button by its
              // move, which `say` gives as its index in the row.
              // A spot and a crossing are places, and no cell's.
              squareSorts.includes(sort) || placed.has(sort)
                ? cells
                : sort === BUTTON.name && picking !== null
                  ? cells.map((k) => picking.buttons[k].move)
                  : at(cells),
            ]),
          );
      const marks = Object.fromEntries(
        Object.entries(said.marks ?? {}).map(([role, sets]) => [
          role,
          Object.fromEntries(
            Object.entries(sets).map(([sort, cells]) => [
              sort,
              sort === WAIT.name && "follows" in module.planner
                ? // `kinds` draws these, and nothing else reads them.
                  (cells.map((c) =>
                    waitOf(waiting, s, isCells(ring) ? ring : [], c),
                  ) as unknown as E[])
                : sort === jumpSort
                  ? pairs(cells)
                  : placed.has(sort)
                    ? (cells as unknown as E[])
                    : at(cells),
            ]),
          ),
        ]),
      );
      const told = { ...said, ring: ringed, marks };
      // The module's `say` gives what its own `voice` takes, which it is
      // typechecked to; only the cells' indices are something else here. The
      // compiler holds every mark to the one sort `draw` draws.
      return voice.sentence(step as never, told as never);
    };
  };
  const squareOf = (s: State, c: number) => squareAt(c, s.board);
  const speak =
    "points" in draw
      ? speaker(POINT, (_s, c) => c)
      : "tiles" in draw && "block" in gesture
        ? speaker(blockKind(draw), (_s, c) => c)
        : "tiles" in draw
          ? speaker(pieceKind(draw), (s, c) => s.position[draw.tiles.layer][c])
          : "network" in draw
            ? speaker(wiredKind(draw), (_s, c) => c)
            : "pieces" in draw
              ? // A reference names one piece, over all its cells.
                speaker(whole(CELL), squareOf, draw.pieces.layer)
              : "paths" in draw
                ? speaker(whole(CELL), squareOf, draw.paths.paths)
                : speaker(CELL, squareOf);

  /** The middle of the square at `at`, which may be off the grid, in
   * pixels. */
  const middleAt = (tileSize: number, { x, y }: Point): Point => {
    const half = Math.floor(tileSize / 2);
    const inset = borderOf(gesture)(tileSize);
    return {
      x: coord(x, tileSize, inset) + half,
      y: coord(y, tileSize, inset) + half,
    };
  };
  /** Where a board of cards lays target `t`: a card, or a pick's button. */
  const onCards = (s: State, tileSize: number, t: Point): Point => {
    if (!("cards" in draw)) throw new Error("position: a card, and no cards");
    const shape = cardsShape(draw, s.board.w * s.board.h, picking);
    const { places, buttons } = cardsLayout(shape, tileSize);
    return middleOf(t.y === 0 ? places[t.x] : buttons[t.x]);
  };
  const middle = (s: State, tileSize: number, cell: number): Point =>
    "tubes" in draw
      ? tubeCenter(s.board, tileSize, cell % s.board.w)
      : "cards" in draw
        ? onCards(s, tileSize, { x: cell, y: 0 })
        : middleAt(tileSize, squareAt(cell, s.board));

  const clicking = () => {
    if (verbs === null)
      throw new Error("position: a hint names targets, and the game has no verbs");
    return verbs;
  };

  const hint: GameHint<
    State,
    PositionMove<M>,
    PositionUi,
    PositionDrawState,
    unknown,
    R
  > = {
    plan(start, aux, ui) {
      const plan = planOf(start, aux, ui?.snap === true);
      if ("ok" in plan) return plan;
      let s = start;
      const steps = plan.map(
        ({ move, facts }): HintStep<PositionMove<M>, unknown, R> => {
          const sayOf = (told: typeof facts) =>
            module.say(
              s.position,
              // `PlannedBy` pairs the planner with the `say` that takes its
              // moves and facts, which the choice of planner above does not
              // narrow.
              move as never,
              told as never,
              spaceOf(s),
              s.board.dealt,
            );
          const slide = asLineSlide(move);
          if ("network" in draw && slide !== null && Math.abs(slide.by) !== 1)
            throw new Error("position: a mark on a cell, and a slide made in parts");
          let { step, said } = sayOf(facts);
          let words = speak(s, step, said);
          // The pieces coming back are on the board to see, so a sentence
          // too long for a glance is said again without them.
          if (
            words.text.length > NARRATION_LIMIT &&
            "returns" in facts &&
            (facts as PlannerFacts<"stages">).returns.length > 0
          ) {
            ({ step, said } = sayOf({ ...facts, returns: [] }));
            words = speak(s, step, said);
          }
          s = executeMove(s, move);
          return {
            move,
            rung: step,
            explanation: words.text,
            words,
            ...("continues" in facts && facts.continues
              ? { continuesPrevious: true }
              : {}),
          };
        },
      );
      // A finished board, which the midend answers before asking.
      if (steps.length === 0) return { ok: false, error: NO_MOVE_WORTH_MAKING };
      return { ok: true, steps };
    },
    rungs: module.rungs,
    marks: { roles },
    keepTrack(m, step, s) {
      if (trackOf !== undefined) return trackOf(m, step.move, s);
      const [made, asked] = [asLineSlide(m), asLineSlide(step.move)];
      if (made === null || asked === null) {
        if (sameMove(m, step.move)) return "completed";
        // A move of the token alone (a walk) keeps the step while the board
        // still allows it; any other move changes what is left to do.
        return movesTokenAlone(s, m) && stillAllowed(s, m, step.move)
          ? "onTrack"
          : "off";
      }
      const n = spaceOf(s).lineCells[asked.slide].length;
      const left = slideLeft(made, asked, n);
      if (left === null) return "off";
      if (left === 0) return "completed";
      step.move = { slide: asked.slide, by: left };
      return "onTrack";
    },
    play:
      picking !== null
        ? {
            // The taps from the pick as it stands.
            gesture(s, ui, { tileSize }, m) {
              if (!("move" in m)) throw new Error("position: a hint picks one move");
              return pickGesture(picking, m, ui.pick ?? null, (t) =>
                onCards(s, tileSize, t),
              );
            },
          }
        : "puts" in gesture && "points" in draw
          ? {
              // Grab the point and drop it on its spot.
              gesture(s, _ui, { tileSize }, m) {
                const made = m as unknown as Readonly<Record<string, number>>;
                const [x, y, d] = gesture.at.map((b) => made[b]);
                const from = pointsOf(s.position, draw.points.at)[made[gesture.point]];
                return [
                  drag(pixelOf(from, tileSize), {
                    x: (x * tileSize) / d,
                    y: (y * tileSize) / d,
                  }),
                ];
              },
            }
          : "carries" in gesture
            ? {
                // The press is on the piece's first cell, so the pointer lets go
                // where that cell lands.
                gesture(s, _ui, { tileSize }, m) {
                  if (!("hold" in m))
                    throw new Error("position: a hint makes one journey");
                  return [drag(middle(s, tileSize, m.hold), middle(s, tileSize, m.to))];
                },
              }
            : "aims" in gesture && tiledOf !== null
              ? {
                  // A click beyond the side the token is aimed across.
                  gesture(s, _ui, { tileSize }, m) {
                    if (!("move" in m))
                      throw new Error("position: a hint makes one aim");
                    const at = cellOf(m, gesture.aim);
                    const way = cellOf(m, gesture.toward);
                    return [click(sideClick(tiledOf(s), tileSize, at, way))];
                  },
                }
              : "aims" in gesture
                ? {
                    // The press is on the token, and the pointer lets go on the
                    // neighbor it goes to, which lies in the octant it is aimed.
                    gesture(s, _ui, { tileSize }, m) {
                      if (!("move" in m))
                        throw new Error("position: a hint makes one aim");
                      return [
                        drag(
                          middle(s, tileSize, cellOf(m, gesture.aim)),
                          middle(s, tileSize, cellOf(m, gesture.toward)),
                        ),
                      ];
                    },
                  }
                : "lifts" in gesture
                  ? {
                      // The press is on the source, and the pointer lets go on the
                      // target.
                      gesture(s, _ui, { tileSize }, m) {
                        if (!("move" in m))
                          throw new Error("position: a hint makes one lift");
                        return [
                          drag(
                            middle(s, tileSize, cellOf(m, gesture.from)),
                            middle(s, tileSize, cellOf(m, gesture.to)),
                          ),
                        ];
                      },
                    }
                  : "slides" in gesture
                    ? {
                        // Each click of the arrow the step fills is one square.
                        gesture(s, _ui, { tileSize }, m) {
                          const slide = asLineSlide(m);
                          if (slide === null)
                            throw new Error("position: a hint slides one line");
                          const at = middleAt(tileSize, arrowOf(slide, s.board));
                          return Array.from({ length: Math.abs(slide.by) }, () =>
                            click(at),
                          );
                        },
                      }
                    : waiting !== null && "follows" in module.planner
                      ? {
                          // A drag makes a mark whatever path the player has picked.
                          gesture(s, _ui, { tileSize }, m) {
                            if ("move" in m)
                              return [click(middle(s, tileSize, cellOf(m, tapOf())))];
                            if (!("wait" in m))
                              throw new Error(
                                "position: a hint makes one mark or one tap",
                              );
                            const on = (path: number): Point =>
                              middle(
                                s,
                                tileSize,
                                s.position[waiting.paths.paths].indexOf(path),
                              );
                            return [drag(on(m.wait), on(m.on))];
                          },
                        }
                      : "tap" in gesture && gesture.run !== undefined
                        ? {
                            // A run's move is a drag of one square from the cell it
                            // drags; a tap's, a press.
                            gesture(s, _ui, { tileSize }, m) {
                              const { run } = gesture;
                              if (!("move" in m) || run === undefined)
                                throw new Error(
                                  "position: a hint makes one move at a time",
                                );
                              if (
                                m.move === gesture.move ||
                                m.move === gesture.otherwise
                              )
                                return [click(middle(s, tileSize, cellOf(m, tapOf())))];
                              if (m.move !== run.runs)
                                throw new Error(
                                  `position: a hint's ${m.move}, which no pointer makes`,
                                );
                              const { w } = s.board;
                              const [from, back] = [
                                cellOf(m, run.drag),
                                cellOf(m, run.behind),
                              ];
                              const to =
                                from +
                                (Math.floor(from / w) - Math.floor(back / w)) * w +
                                (from % w) -
                                (back % w);
                              return [
                                drag(
                                  middle(s, tileSize, from),
                                  middle(s, tileSize, to),
                                ),
                              ];
                            },
                          }
                        : "tap" in gesture && gesture.selects !== undefined
                          ? {
                              // A press selects the move's cells and a second makes it, so
                              // where they are selected, one press makes it.
                              gesture(s, ui, { tileSize }, m) {
                                if (!("move" in m))
                                  throw new Error(
                                    "position: a hint makes one tap at a time",
                                  );
                                const cell = cellOf(m, tapOf());
                                const at = click(middle(s, tileSize, cell));
                                return ui.selected?.cells.includes(cell) === true
                                  ? [at]
                                  : [at, at];
                              },
                            }
                          : {
                              verbs: clicking(),
                              targets(s, m) {
                                // A tap makes neither a line nor a journey.
                                if (!("move" in m))
                                  throw new Error(
                                    "position: a hint makes one tap at a time",
                                  );
                                const of = "of" in gesture ? gesture.of : undefined;
                                const pressed =
                                  of === undefined
                                    ? cellOf(m, tapOf())
                                    : showing(s, m, of);
                                return [squareAt(pressed, s.board)];
                              },
                            },
  };

  // A game with no dead-end claim, whose planner only searches, proves nothing.
  const proves = module.deadEnds.length > 0 || canFinish !== undefined;
  const { undo = {}, lost } = module;
  if (lost !== undefined && canFinish === undefined)
    throw new Error(
      "position: the hint says why a board is lost, and its planner proves none",
    );
  const undoSaid = undoWords<State>();
  return {
    hint,
    ...(proves
      ? {
          noSolution: (s: State): boolean | MarkedDeadEnd => {
            const rules = rulesOf(s);
            const claim = rules.deadEnd(s.position);
            const says = claim === null ? undefined : undo[claim];
            // A claim with words says why, outlining the cells it names.
            if (claim !== null && says !== undefined)
              return markedDeadEnd(
                undoSaid(says, rules.witnesses(claim, s.position), s, s.board),
              );
            if (claim !== null) return true;
            const finishes = canFinish?.(s) ?? true;
            if (finishes || lost === undefined) return !finishes;
            // Words with no reference, which outline nothing.
            return markedDeadEnd(undoSaid(lost, [], s, s.board));
          },
        }
      : {}),
    ...(solve === undefined ? {} : { solve }),
  };
}

/** Whether a step's ring is one set of cells, and not one for each sort. */
const isCells = (ring: NonNullable<Said["ring"]>): ring is readonly number[] =>
  Array.isArray(ring);

/** Whether `a` and `b` have the same name and the same binding. */
function sameMove(a: object, b: object): boolean {
  const [x, y] = [a, b].map((m) => new Map<string, unknown>(Object.entries(m)));
  return x.size === y.size && [...x].every(([k, v]) => y.get(k) === v);
}
