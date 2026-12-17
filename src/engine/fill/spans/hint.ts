/**
 * The hint of a board of spans (`play.spans`): a step is one firing of the
 * ladder, shown as the lines it leaves to draw and the limits it leaves to
 * set, since what it learns of a line is more often a fewest or a most than
 * the count. A player makes a step a drag at a time, so a move toward it
 * keeps the hint, which then asks for the rest.
 */

import type { HintStep, HintTrackVerdict } from "../../contract/game.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import {
  type DescribedEdgeHint,
  describedEdgeHint,
  type Fired,
} from "../../hint/described-edge-hint.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { type FillHintModule, tierOfBoard } from "../hint.ts";
import { ASKED_SPAN } from "../marks.ts";
import type { FillMove } from "../notes.ts";
import { marksOf } from "../solving.ts";
import {
  drawnOn,
  limitOn,
  type Spans,
  spanFinish,
  spanMost,
  spansOf,
} from "./spans.ts";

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

interface Context<C> {
  readonly board: FillBoard<C>;
  readonly spans: Spans;
  readonly most: number;
}

/** Whether each line edit `m` makes is one the step asks of, a move toward
 * the count it asks for and not past it. */
function toward<C>(
  m: Edit,
  targets: readonly SpanTarget[],
  { board, spans, most }: Context<C>,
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

type Says = Record<
  string,
  { terms: object; marks: { outline?: readonly number[] }; arm?: string }
>;

export interface SpansHint<C>
  extends DescribedEdgeHint<FillBoard<C>, FillMove, SpansHighlights, string> {
  readonly rungs: readonly string[];
  keepTrack(
    m: FillMove,
    step: HintStep<FillMove, SpansHighlights>,
    board: FillBoard<C>,
  ): HintTrackVerdict;
}

/** The fewest and the most lines a candidate mask of a line's edges allows:
 * value `n + 1` is `n` lines. */
const fewest = (mask: number): number => 30 - Math.clz32(mask & -mask);
const atMost = (mask: number): number => 30 - Math.clz32(mask);

/** The firing's targets: the lines it left with more to draw, or fewer to
 * allow, than it found. */
function targetsOf<C>({ taken, before, marks, ctx }: Fired<unknown, Context<C>>) {
  const touched = new Set<number>();
  for (let i = 0; i < taken.facts.length; i += 3) {
    const s = ctx.spans.of[taken.facts[i + 1]];
    if (s >= 0) touched.add(s);
  }
  const out: SpanTarget[] = [];
  for (const s of [...touched].sort((a, b) => a - b)) {
    const { edges } = ctx.spans.list[s];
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
function keepTrack<C extends object>(
  module: FillModule<C> & FillHintModule<C>,
  apply: (board: FillBoard<C>, edit: Edit) => FillBoard<C>,
  m: FillMove,
  step: HintStep<FillMove, SpansHighlights>,
  board: FillBoard<C>,
): HintTrackVerdict {
  const targets = step.highlights?.targets ?? [];
  const spans = spansOf(module, board);
  if ("type" in m) {
    // Marking an island done locks its lines, so a step that still asks for
    // one of them cannot be made.
    if (m.type !== "done") return "off";
    const c = spans.clue.indexOf(m.k);
    const marking = board.done[m.kind]?.[m.k] !== 1;
    return marking && targets.some((t) => spans.at[c].includes(t.span))
      ? "off"
      : "onTrack";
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

export function spansHint<C extends object>(
  module: FillModule<C> & FillHintModule<C>,
  apply: (board: FillBoard<C>, edit: Edit) => FillBoard<C>,
): SpansHint<C> {
  const rungs = module.SAYS_KINDS ?? [];
  const walk = describedEdgeHint<
    FillBoard<C>,
    FillMove,
    SpansHighlights,
    SpansHighlights,
    Context<C>,
    Says,
    string,
    number
  >({
    name: "spans hint",
    walk(board) {
      const { marks, ok, entries } = marksOf(module, board);
      if (!ok) return null;
      const ctx = {
        board,
        spans: spansOf(module, board),
        most: spanMost(module, board),
      };
      return { marks, entries, ctx };
    },
    tiers: { lowest: tierOfBoard(module), count: module.tiers.length },
    done: (marks, { board }) => spanFinish(module, board, marks.cands) !== null,
    // A firing reads the islands it speaks of and writes those its lines join.
    writes: (taken, ctx) => {
      const out: number[] = [];
      for (let i = 0; i < taken.facts.length; i += 3) {
        const s = ctx.spans.of[taken.facts[i + 1]];
        if (s >= 0) out.push(ctx.spans.list[s].a, ctx.spans.list[s].b);
      }
      return out;
    },
    step: (fired) => {
      const targets = targetsOf(fired);
      if (targets.length === 0) return [];
      const { joins = [] } = fired.says.terms as { joins?: readonly number[] };
      const { of } = fired.ctx.spans;
      const highlights = {
        targets,
        joins: [...new Set(joins.map((e) => of[e]).filter((s) => s >= 0))],
      };
      return [
        { move: moveOf(fired.ctx.spans, targets), highlights, marked: highlights },
      ];
    },
    width: (b) => b.w,
    ringKind: ASKED_SPAN,
    ringNoun: "line",
    ring: (marked) => marked.targets.map((t) => t.span),
    // A technique's `links` term names lines by their edges. A line is no
    // square, so it is cast to what the walk's marks are typed as.
    termKinds: { links: ASKED_SPAN as unknown as MarkKind<Point> },
    termAt: {
      links: (e, board) => spansOf(module, board).of[e] as unknown as Point,
    },
    ...(module.STATED === undefined ? {} : { stated: module.STATED }),
  });

  return {
    ...walk,
    rungs,
    keepTrack: (m, step, board) => keepTrack(module, apply, m, step, board),
  };
}
