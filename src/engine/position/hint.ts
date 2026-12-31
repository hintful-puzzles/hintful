/** A planning game's hint and Solve, from the planner its description names
 * and the step it says each planned move as. */

import type {
  GameHint,
  HintMarkLegend,
  HintStep,
  HintTrackVerdict,
  TargetPlay,
} from "../contract/game.ts";
import {
  type MarkedDeadEnd,
  markedDeadEnd,
  NO_MOVE_WORTH_MAKING,
} from "../contract/hint-refusal.ts";
import type { Sentence } from "../contract/hint-words.ts";
import { NARRATION_LIMIT } from "../contract/wording-rules.ts";
import { undoWords } from "../hint/callouts.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionSegment } from "./desc.ts";
import type { Drawing } from "./drawings/drawing.ts";
import type { Finished } from "./finished.ts";
import type { Gesture } from "./gestures/gesture.ts";
import { playOf } from "./hint-play.ts";
import { type Said, type SpokenModule, speakerOf } from "./hint-speaker.ts";
import type { PositionUi } from "./input.ts";
import type { Journey } from "./journey.ts";
import { asLineSlide, type LineSlide } from "./line-slide.ts";
import {
  type Planner,
  type PlannerContext,
  targetBy,
  type Waiting,
} from "./planners/planner.ts";
import { buildPlanner, type PlannerMoves } from "./planners/registry.ts";
import { slideLeft } from "./planners/slides.ts";
import type { PlannerFacts, PlannerName } from "./planners.ts";
import type { PositionDrawState } from "./render.ts";
import type { SolidTiled } from "./rolls.ts";
import type { Wait } from "./waits.ts";

/** The moves a planner plans: the compiled ones, journeys, slides, or marks
 * between paths and the compiled ones. */
type MoveOf<M, K extends PlannerName> = K extends "journeys"
  ? Journey
  : K extends "follows"
    ? M | Wait | { readonly line: readonly M[] }
    : K extends "slides"
      ? LineSlide
      : M;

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
> &
  SpokenModule<R> & {
    /** The dead-end claims `deadEnd` tries. */
    readonly deadEnds: readonly string[];
    /** The words the hint refuses with where a claim holds, by its id. */
    readonly undo?: Readonly<Record<string, string>>;
    /** The words the hint refuses with where the planner proves the board
     * lost. */
    readonly lost?: string;
    /** The definitions the module reads beside its rules, where it has any. */
    views?(
      sp: GridSpace,
      cl: B,
      variations: readonly string[],
    ): Readonly<Record<string, (p: P, ...a: number[]) => readonly number[]>>;
  };

/** What the hint reads of the game's runtime. */
interface Runtime<P extends Layers, M, B, D extends string> {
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
  /** The tiles a tiled board lies on and the solid that rolls over them, or
   * `null` in a game of no tiling. */
  tiledOf: ((s: PositionState<P, B>) => SolidTiled) | null;
}

/** What the hint reads of what the game's description says of its board. */
interface Described<P extends Layers, M, B> {
  readonly gesture: Gesture<P, M, B>;
  readonly drawing: Drawing;
  readonly roles: HintMarkLegend["roles"];
  readonly waiting: Waiting<PositionState<P, B>> | null;
  readonly finished: Finished<PositionState<P, B>> | null;
  readonly id: readonly PositionSegment[];
}

function contextOf<P extends Layers, M, B, D extends string, R extends string>(
  module: PlannedModule<P, M, B, R>,
  runtime: Runtime<P, M, B, D>,
  { gesture, drawing, waiting, finished, id }: Described<P, M, B>,
): PlannerContext<P, M, B, D> {
  const finish = (): Finished<PositionState<P, B>> => {
    if (finished === null)
      throw new Error("position: a planner of a finished board, with none compiled");
    return finished;
  };
  const { rulesOf, spaceOf, executeMove, tiledOf } = runtime;
  return {
    rulesOf,
    spaceOf,
    executeMove,
    tiledOf,
    gesture,
    drawing,
    waiting,
    id,
    deadEnds: module.deadEnds,
    ...(module.views === undefined ? {} : { views: module.views.bind(module) }),
    finish,
    finishedOf(s, layer) {
      const layers = finish().of(s);
      if (layers === null) throw new Error("position: no finished board");
      return layers[layer];
    },
  };
}

/** Whether `a` and `b` have the same name and the same binding, or are lines
 * of such moves. */
function sameMove(a: object, b: object): boolean {
  const [x, y] = [a, b].map((m) => new Map<string, unknown>(Object.entries(m)));
  const same = (v: unknown, u: unknown): boolean =>
    Array.isArray(v) && Array.isArray(u)
      ? v.length === u.length && v.every((one, i) => sameMove(one, u[i]))
      : v === u;
  return x.size === y.size && [...x].every(([k, v]) => same(v, y.get(k)));
}

/** How `m` follows a step asking for `asked`, neither being a line's slide. */
function trackMove<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { rulesOf, drawing: { token } }: PlannerContext<P, M, B, D>,
  m: object,
  asked: object,
  s: PositionState<P, B>,
): HintTrackVerdict {
  if (sameMove(m, asked)) return "completed";
  // A move of the token alone (a walk) keeps the step while the board still
  // allows it; any other move changes what is left to do.
  if (token === undefined || !("move" in m) || !("move" in asked)) return "off";
  const rules = rulesOf(s);
  const after = rules.play(s.position, m as M);
  const alone = Object.keys(after).every(
    (layer) =>
      layer === token ||
      after[layer].every((v: number, c: number) => v === s.position[layer][c]),
  );
  const still =
    alone &&
    rules
      .moves(after, (asked as { move: string }).move)
      .some((move) => sameMove(move as object, asked));
  return still ? "onTrack" : "off";
}

type Hint<P extends Layers, M, B, R extends string> = GameHint<
  PositionState<P, B>,
  PositionMove<M>,
  PositionUi,
  PositionDrawState,
  unknown,
  R
>;

function keepTrackBy<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  cx: PlannerContext<P, M, B, D>,
  planner: Planner<PositionState<P, B>, M>,
): NonNullable<Hint<P, M, B, R>["keepTrack"]> {
  return (m, step, s) => {
    if (planner.keepTrack !== undefined) return planner.keepTrack(m, step.move, s);
    const [made, asked] = [asLineSlide(m), asLineSlide(step.move)];
    if (made === null || asked === null) return trackMove(cx, m, step.move, s);
    const left = slideLeft(made, asked, cx.spaceOf(s).lineCells[asked.slide].length);
    if (left === null) return "off";
    if (left === 0) return "completed";
    step.move = { slide: asked.slide, by: left };
    return "onTrack";
  };
}

/** The steps the hint shows from a board: the planner's line, each move said
 * on the board it is made on. */
function planBy<P extends Layers, M, B, D extends string, R extends string>(
  module: PlannedModule<P, M, B, R>,
  cx: PlannerContext<P, M, B, D>,
  planner: Planner<PositionState<P, B>, M>,
): Hint<P, M, B, R>["plan"] {
  const { speech } = cx.drawing;
  const { buttons = null } = cx.gesture;
  const speak = speakerOf<P, B, R>({ module, speech, buttons, marked: planner.marked });
  const told = (s: PositionState<P, B>, move: PositionMove<M>, facts: object) => {
    const sayOf = (by: object): { step: R; words: Sentence } => {
      // `PlannedBy` pairs the planner with the `say` that takes its moves and
      // facts, which the registry's choice of planner does not narrow.
      const { step, said } = module.say(
        s.position,
        move as never,
        by as never,
        cx.spaceOf(s),
        s.board.dealt,
      );
      return { step, words: speak(s, step, said) };
    };
    const whole = sayOf(facts);
    if (whole.words.text.length <= NARRATION_LIMIT) return whole;
    const shorter = planner.shorter?.(facts) ?? null;
    return shorter === null ? whole : sayOf(shorter);
  };
  return (start, aux, ui) => {
    const snaps = ui !== undefined && cx.gesture.snaps?.(ui) === true;
    const plan = planner.plan(start, aux, snaps);
    if ("ok" in plan) return plan;
    // A finished board, which the midend answers before asking.
    if (plan.length === 0) return { ok: false, error: NO_MOVE_WORTH_MAKING };
    let s = start;
    const steps = plan.map(({ move, facts }): HintStep<PositionMove<M>, unknown, R> => {
      const slide = asLineSlide(move);
      if (speech.follows !== true && slide !== null && Math.abs(slide.by) !== 1)
        throw new Error("position: a mark on a cell, and a slide made in parts");
      const { step, words } = told(s, move, facts);
      s = cx.executeMove(s, move);
      return {
        move,
        rung: step,
        explanation: words.text,
        words,
        ...("continues" in facts && facts.continues ? { continuesPrevious: true } : {}),
      };
    });
    return { ok: true, steps };
  };
}

/** Whether a board can no longer be finished, with the words for why where the
 * game has them. */
function noSolutionBy<P extends Layers, M, B, D extends string, R extends string>(
  { undo = {}, lost }: PlannedModule<P, M, B, R>,
  { rulesOf }: PlannerContext<P, M, B, D>,
  planner: Planner<PositionState<P, B>, M>,
) {
  type State = PositionState<P, B>;
  const undoSaid = undoWords<State>();
  return (s: State): boolean | MarkedDeadEnd => {
    const rules = rulesOf(s);
    const claim = rules.deadEnd(s.position);
    const says = claim === null ? undefined : undo[claim];
    // A claim with words says why, outlining the cells it names.
    if (claim !== null && says !== undefined)
      return markedDeadEnd(
        undoSaid(says, rules.witnesses(claim, s.position), s, s.board),
      );
    if (claim !== null) return true;
    const finishes = planner.canFinish?.(s) ?? true;
    if (finishes || lost === undefined) return !finishes;
    // Words with no reference, which outline nothing.
    return markedDeadEnd(undoSaid(lost, [], s, s.board));
  };
}

/** The hint, Solve and proof of no solution of the game `module` compiles. */
export function positionHint<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  module: PlannedModule<P, M, B, R>,
  runtime: Runtime<P, M, B, D>,
  described: Described<P, M, B>,
) {
  const cx = contextOf(module, runtime, described);
  const planner = buildPlanner(cx, module.planner);
  const hint: Hint<P, M, B, R> = {
    plan: planBy(module, cx, planner),
    rungs: module.rungs,
    marks: { roles: described.roles },
    keepTrack: keepTrackBy(cx, planner),
    ...(planner.finds === true ? { finds: true } : {}),
    play: playOf({ cx, planner, verbs: runtime.verbs }),
  };
  // A game with no dead-end claim, whose planner only searches, proves nothing.
  const proves = module.deadEnds.length > 0 || planner.canFinish !== undefined;
  if (module.lost !== undefined && planner.canFinish === undefined)
    throw new Error(
      "position: the hint says why a board is lost, and its planner proves none",
    );
  return {
    hint,
    ...(proves ? { noSolution: noSolutionBy<P, M, B, D, R>(module, cx, planner) } : {}),
    ...(planner.solve === undefined ? {} : { solve: planner.solve.bind(planner) }),
    targetOf: (dealt: PositionState<P, B>, aux?: string) =>
      targetBy(planner, dealt, aux),
  };
}
