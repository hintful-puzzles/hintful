/**
 * The hint of a board of spans (`play.spans`): a step is one firing of the
 * ladder, shown as the lines it leaves to draw and the limits it leaves to
 * set, since what it learns of a line is more often a fewest or a most than
 * the count. So a step is made from what the firing did to the edges' marks,
 * where the fill hint's (`../hint.ts`) is made from the values its facts
 * place. A player makes a step a drag at a time, so a move toward it keeps the
 * hint, which then asks for the rest.
 */

import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
  MoveVerdict,
} from "../../contract/game.ts";
import {
  CONTRADICTION_UNLOCALIZED,
  DEDUCTION_EXHAUSTED,
} from "../../contract/hint-refusal.ts";
import { CELL, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { type Judging, judgeWalked } from "../../hint/move-judge.ts";
import { servedPlan, type WalkedFiring, type WalkedSteps } from "../../hint/serving.ts";
import { statedSentence } from "../../hint/stated.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import { TIERS } from "../../solve/ladder-runtime.ts";
import { type Along, ladderWalk, type Taken } from "../../solve/ladder-walk.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { applyDone } from "../clues-done.ts";
import type { Edit } from "../edit.ts";
import { DEFAULT_PLAN, spokenOf, techniqueOf } from "../hint/described-hint.ts";
import { type FillHintModule, tierOfBoard } from "../hint.ts";
import { ASKED_SPAN } from "../marks.ts";
import type { FillMove } from "../notes.ts";
import { marksOf } from "../solving.ts";
import { shortDone } from "./answer.ts";
import {
  drawnOn,
  limitOn,
  type Spans,
  spanFinish,
  spanMost,
  spansOf,
} from "./spans.ts";

/** The hint, by name, for its step budget and its errors. */
const NAME = "spans hint";

type SpansModule = FillModule & FillHintModule;

/** What a step asks of one line. */
export interface SpanTarget {
  readonly span: number;
  /** The lines to draw, or `null` where the step draws none. */
  readonly lines: number | null;
  /** The limit to set, or `null` where the step sets none. */
  readonly limit: number | null;
}

/** What a step of a board of spans marks beside its words. */
export interface SpansHighlights {
  readonly targets: readonly SpanTarget[];
  /** The lines drawn that join the islands of a group the step speaks of
   * (a technique's `joins` term), outlined with its islands. */
  readonly joins: readonly number[];
}

interface Context {
  readonly board: FillBoard;
  readonly spans: Spans;
  readonly most: number;
}

/** Whether each line edit `m` makes is one the step asks of, a move toward
 * the count it asks for and not past it. */
function toward(
  m: Edit,
  targets: readonly SpanTarget[],
  { board, spans, most }: Context,
): boolean {
  const edits = [
    { list: m.set, key: "lines" },
    { list: m.limit, key: "limit" },
  ] as const;
  for (const { list = [], key } of edits)
    for (let i = 0; i < list.length; i += 2) {
      const s = spans.of[list[i]];
      const want = targets.find((t) => t.span === s)?.[key] ?? null;
      if (want === null) return false;
      const span = spans.list[s];
      const stored = list[i + 1];
      if (key === "lines") {
        const n = Math.max(stored, 1) - 1;
        if (n <= drawnOn(board, span) || n > want) return false;
      } else {
        const n = stored === 0 ? most : stored - 1;
        if (n >= limitOn(board, span, most) || n < want) return false;
      }
    }
  return true;
}

/** What a firing says: its terms, the islands it marks by role, and the arm
 * and the wording that held where it has several. */
interface Says {
  readonly arm?: string;
  readonly wording?: number;
  readonly terms: object;
  readonly marks: {
    readonly outline?: readonly number[];
    readonly stripes?: readonly number[];
    readonly reads?: readonly number[];
  };
}

type Step = HintStep<FillMove, SpansHighlights, string>;

export interface SpansHint {
  readonly rungs: readonly string[];
  plan(board: FillBoard): HintResult<FillMove, SpansHighlights, string>;
  judgeMove(before: FillBoard, after: FillBoard): MoveVerdict | null;
  keepTrack(
    m: FillMove,
    step: HintStep<FillMove, SpansHighlights>,
    board: FillBoard,
  ): HintTrackVerdict;
}

/** The fewest and the most lines a candidate mask of a line's edges allows:
 * value `n + 1` is `n` lines. */
const fewest = (mask: number): number => 30 - Math.clz32(mask & -mask);
const atMost = (mask: number): number => 30 - Math.clz32(mask);

/** The targets of a firing that made `facts`: the lines it left with more to
 * draw, or fewer to allow, than it found (`before`, each edge's candidates). */
function targetsOf(
  facts: ArrayLike<number>,
  before: Int32Array,
  marks: CellMarks,
  spans: Spans,
): SpanTarget[] {
  const out: SpanTarget[] = [];
  for (const s of spansTouched(facts, spans)) {
    const { edges } = spans.list[s];
    const now = marks.cands[edges[0]];
    // A step's move is all the player is shown, and it writes a whole line.
    if (edges.some((e) => marks.cands[e] !== now))
      throw new Error("spans hint: a firing leaves a line its marks cannot show");
    const was = before[edges[0]];
    const lines = fewest(now) > fewest(was) ? fewest(now) : null;
    const limit = atMost(now) < atMost(was) ? atMost(now) : null;
    if (lines !== null || limit !== null) out.push({ span: s, lines, limit });
  }
  return out;
}

/** The lines `facts` are about, in order. */
function spansTouched(facts: ArrayLike<number>, spans: Spans): number[] {
  const touched = new Set<number>();
  for (let i = 0; i < facts.length; i += 3) {
    const s = spans.of[facts[i + 1]];
    if (s >= 0) touched.add(s);
  }
  return [...touched].sort((a, b) => a - b);
}

const moveOf = (spans: Spans, targets: readonly SpanTarget[]): Edit => {
  const written = (key: "lines" | "limit", stored: (n: number) => number) =>
    targets.flatMap((t) => {
      const n = t[key];
      return n === null ? [] : spans.list[t.span].edges.flatMap((e) => [e, stored(n)]);
    });
  const set = written("lines", (n) => n + 1);
  const limit = written("limit", (n) => n + 1);
  return {
    ...(limit.length > 0 ? { limit } : {}),
    ...(set.length > 0 ? { set } : {}),
  };
};

/** Whether move `m` follows `step`, which is narrowed to what is left of it
 * where the move goes part of the way. */
function keepTrack(
  module: SpansModule,
  apply: (board: FillBoard, edit: Edit) => FillBoard,
  m: FillMove,
  step: HintStep<FillMove, SpansHighlights>,
  board: FillBoard,
): HintTrackVerdict {
  const targets = step.highlights?.targets ?? [];
  const spans = spansOf(module, board);
  if ("type" in m) {
    // Marking an island done locks its lines, so where it is short, this step
    // or a later one asks for a line that cannot be drawn.
    if (m.type !== "done") return "off";
    return shortDone(module, applyDone(board, m)).includes(m.k) ? "off" : "onTrack";
  }
  const most = spanMost(module, board);
  if (!toward(m, targets, { board, spans, most })) return "off";
  if (m.set === undefined && m.limit === undefined) return "off";
  const after = apply(board, m);
  const left = targets.filter((t) => {
    const span = spans.list[t.span];
    return (
      (t.lines !== null && drawnOn(after, span) !== t.lines) ||
      (t.limit !== null && limitOn(after, span, most) !== t.limit)
    );
  });
  if (left.length === 0) return "completed";
  narrowStep(step, spans, left);
  return "onTrack";
}

/** Narrow `step` to ask for the targets `left` alone. */
function narrowStep(
  step: HintStep<FillMove, SpansHighlights>,
  spans: Spans,
  left: readonly SpanTarget[],
): void {
  step.move = moveOf(spans, left);
  step.highlights = { targets: left, joins: step.highlights?.joins ?? [] };
  if (!step.words) return;
  const kept = new Set(left.map((t) => ASKED_SPAN.key(t.span)));
  step.words = step.words.narrow(
    (role, _kind, key) => role !== "ring" || kept.has(key),
  );
  step.explanation = step.words.text;
}

/** The walk of the ladder from `board` at tier `cap`, or `null` where the
 * player's marks clash. Judging a move, it is aimed at the move's facts and
 * traced. */
function spansWalk(
  module: SpansModule,
  board: FillBoard,
  cap: number,
  { judging = null, along }: WalkAs,
) {
  const { marks, ok, entries } = marksOf(module, board);
  if (!ok) return null;
  const spans = spansOf(module, board);
  marks.budget = stepBudget(NAME);
  // A firing reads the islands it speaks of, and writes those its lines join.
  const walk = ladderWalk(
    marks,
    entries,
    { [TIERS]: cap },
    (taken) => {
      const says = spokenOf<Says>(taken).says.marks;
      return [...(says.reads ?? []), ...(says.outline ?? [])];
    },
    {
      writes: ({ facts }) =>
        spansTouched(facts, spans).flatMap((s) => [spans.list[s].a, spans.list[s].b]),
      ...(judging === null ? {} : { aim: judging.aim }),
      ...(along === undefined ? {} : { along }),
    },
  );
  if (judging !== null)
    judging.traced = walk.trace(() => {
      const again = marksOf(module, board).marks;
      again.budget = stepBudget(NAME);
      return again;
    });
  return { marks, spans, walk };
}

/** The steps the ladder makes from `board` at tier `cap`, or why there are
 * none to give: the player's marks `clash`, or the walk found a
 * `contradiction`. Judging a move, the walk runs until `judging` says the
 * move's facts are made, past the plan's length. */
function stepsAt(
  module: SpansModule,
  board: FillBoard,
  cap: number,
  as: WalkAs = {},
): WalkedSteps<Step, Taken> | "contradiction" | "clash" {
  const { judging = null, along } = as;
  const started = spansWalk(module, board, cap, as);
  if (started === null) return "clash";
  const { marks, spans, walk } = started;
  const steps: Step[] = [];
  const walked: WalkedFiring<Taken>[] = [];
  const goesOn = (): boolean =>
    judging !== null
      ? !judging.done(marks)
      : along !== undefined ||
        ((steps.length < DEFAULT_PLAN || !walked.some((w) => w.is === "builds")) &&
          spanFinish(module, board, marks.cands) === null);
  while (goesOn()) {
    const before = marks.cands.slice();
    const known = walk.graph.facts.length;
    const taken = walk.next();
    if (taken === "contradiction") return taken;
    if (taken === null) break;
    const targets = targetsOf(taken.facts, before, marks, spans);
    // A firing that leaves nothing to draw or to limit is no step.
    judging?.took(walk.graph, known, taken.entry.name, targets.length > 0);
    if (targets.length > 0) steps.push(stepOf(module, board, spans, taken, targets));
    // A line drawn is some of the answer, and a limit a note beside it.
    const builds = targets.some((t) => t.lines !== null);
    walked.push({
      firing: taken,
      is: targets.length === 0 ? "unshown" : builds ? "builds" : "note",
    });
  }
  return { steps, taken: walked };
}

/** How a walk is taken: to judge a move, or along the firings a plan chose. */
interface WalkAs {
  readonly judging?: Judging | null;
  readonly along?: Along<Taken>;
}

/** The plan from `board` at tier `cap`: the walk's steps that bring the player
 * closer to the answer, or why there are none to give. */
function planAt(
  module: SpansModule,
  board: FillBoard,
  cap: number,
): Step[] | "contradiction" | "clash" {
  let stopped: "contradiction" | "clash" | null = null;
  const spans = spansOf(module, board);
  const islands = (facts: Taken["facts"]): Set<number> =>
    new Set(
      spansTouched(facts, spans).flatMap((s) => [spans.list[s].a, spans.list[s].b]),
    );
  const { steps } = servedPlan(
    (along?: Along<Taken>): WalkedSteps<Step, Taken> => {
      const got = stepsAt(module, board, cap, { along });
      if (typeof got !== "string") return got;
      stopped = got;
      return { steps: [], taken: [] };
    },
    {
      fresh: () => {
        const { marks } = marksOf(module, board);
        marks.budget = stepBudget(NAME);
        return marks;
      },
      rank: ({ entry }) => entry.tier,
      // A fact about a line is about the islands at its ends.
      reads: (firing) => {
        const at = islands(firing.facts);
        return (...fact) => [...islands(fact)].some((c) => at.has(c));
      },
    },
  );
  return stopped ?? steps;
}

/** The step that asks for `targets`, in the words the firing's technique
 * states. */
function stepOf(
  module: SpansModule,
  { w }: FillBoard,
  spans: Spans,
  taken: Taken,
  targets: readonly SpanTarget[],
): Step {
  const { says } = spokenOf<Says>(taken);
  const technique = techniqueOf(taken);
  const rung = says.arm === undefined ? technique : `${technique}.${says.arm}`;
  const stated = module.STATED?.[rung];
  const clauses = stated?.step?.[says.wording ?? 0];
  if (clauses === undefined) throw new Error(`${NAME}: ${rung} is not stated`);
  const at = (c: number): Point => ({ x: c % w, y: Math.floor(c / w) });
  const words = statedSentence<Point, number>(clauses, {
    kind: CELL,
    at,
    ringKind: ASKED_SPAN,
    ringNoun: "line",
    ring: targets.map((t) => t.span),
    // A technique's `links` term names lines by their edges. A line is no
    // square, so it is cast to what the walk's marks are typed as.
    termKinds: { links: ASKED_SPAN as unknown as MarkKind<Point> },
    termAt: { links: (e) => spans.of[e] as unknown as Point },
    marks: {
      outline: (says.marks.outline ?? []).map(at),
      stripes: (says.marks.stripes ?? []).map(at),
    },
    terms: {
      ...says.terms,
      ...Object.fromEntries(
        (stated?.several ?? []).map((n) => [n, targets.length > 1]),
      ),
    },
    value: String,
  });
  const { joins = [] } = says.terms as { joins?: readonly number[] };
  return {
    move: moveOf(spans, targets),
    rung,
    explanation: words.text,
    words,
    highlights: {
      targets,
      joins: [...new Set(joins.map((e) => spans.of[e]).filter((s) => s >= 0))],
    },
  };
}

/** The plan from `board`, at the lowest tier with something to say. */
function planOf(
  module: SpansModule,
  board: FillBoard,
  lowest: number,
): HintResult<FillMove, SpansHighlights, string> {
  let steps = planAt(module, board, lowest);
  for (
    let cap = lowest + 1;
    Array.isArray(steps) && steps.length === 0 && cap < module.tiers.length;
    cap++
  )
    steps = planAt(module, board, cap);
  // A contradiction here is the player's own: the mistake check re-solves from
  // the clues and finds none to name, so it is left unlocalized.
  if (steps === "contradiction") return { ok: false, error: CONTRADICTION_UNLOCALIZED };
  return steps === "clash" || steps.length === 0
    ? { ok: false, error: DEDUCTION_EXHAUSTED }
    : { ok: true, steps };
}

/** What Check & save says of the last move: nothing where the walk from the
 * board before it finds the marks inconsistent. */
function judgeMoveOf(
  module: SpansModule,
  before: FillBoard,
  after: FillBoard,
): MoveVerdict | null {
  let clashed = false;
  const verdict = judgeWalked(
    before,
    after,
    (board) => {
      const { marks, ok } = marksOf(module, board);
      return ok ? marks : null;
    },
    (judging) => {
      const top = module.tiers.length - 1;
      clashed = typeof stepsAt(module, before, top, { judging }) === "string";
    },
  );
  return clashed ? null : verdict;
}

export function spansHint(
  module: SpansModule,
  apply: (board: FillBoard, edit: Edit) => FillBoard,
): SpansHint {
  const lowest = tierOfBoard(module);
  return {
    rungs: module.SAYS_KINDS ?? [],
    plan: (board) => planOf(module, board, lowest(board)),
    judgeMove: (before, after) => judgeMoveOf(module, before, after),
    keepTrack: (m, step, board) => keepTrack(module, apply, m, step, board),
  };
}
