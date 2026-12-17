/**
 * A board of spans (`play.spans`) judged against its answer: a span is wrong
 * with more lines than the answer draws there or a limit under it, and an
 * island wrong where it is marked done short of its number, since the mark
 * locks lines the answer still adds.
 */

import type { FillMistake } from "../answer.ts";
import { type FillBoard, type FillModule, listOf } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillMove } from "../notes.ts";
import { drawnOn, limitOn, type Span, spanMost, spansOf } from "./spans.ts";

/** Each island marked done whose lines fall short of its number. */
function shortDone<C>(module: FillModule<C>, board: FillBoard<C>): FillMistake[] {
  const kind = module.play?.spans?.clue ?? "";
  const list = listOf(board.dealt, kind as keyof C);
  const spans = spansOf(module, board);
  const flags = board.done[kind];
  return Array.from(list.at, (c, k) => {
    const drawn = spans.at[c].reduce((n, s) => n + drawnOn(board, spans.list[s]), 0);
    return flags?.[k] === 1 && drawn < list.v[k]
      ? { cell: k, kind: "done" as const }
      : null;
  }).filter((m) => m !== null);
}

/** Each wrong span once, by its first edge, then each island wrongly marked
 * done: a line is one mistake however long it is. */
export function spanMistakes<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  answer: Int16Array,
): FillMistake[] {
  const most = spanMost(module, board);
  const out: FillMistake[] = [];
  for (const span of spansOf(module, board).list) {
    const needed = Math.max(answer[span.edges[0]], 1) - 1;
    if (drawnOn(board, span) <= needed && limitOn(board, span, most) >= needed)
      continue;
    out.push({ cell: span.edges[0], kind: "value" });
  }
  return [...out, ...shortDone(module, board)];
}

/** Each wrong span emptied of its lines and its limit, and each island then
 * short unmarked. */
export function clearSpans<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  mistakes: readonly FillMistake[],
): readonly FillMove[] {
  const set: number[] = [];
  const limit: number[] = [];
  const values = board.values.slice();
  const spans = spansOf(module, board);
  for (const m of mistakes) {
    if (m.kind !== "value") continue;
    for (const e of spans.list[spans.of[m.cell]].edges) {
      values[e] = 0;
      set.push(e, 0);
      if (board.limits?.[e]) limit.push(e, 0);
    }
  }
  const kind = module.play?.spans?.clue ?? "";
  const after = { ...board, values };
  // Emptying a span can leave an island marked done short.
  const marked = new Set(
    [...mistakes, ...shortDone(module, after)]
      .filter((m) => m.kind === "done")
      .map((m) => m.cell),
  );
  const edit: Edit = { set, ...(limit.length > 0 ? { limit } : {}) };
  return [
    ...(set.length > 0 ? [edit] : []),
    ...[...marked].map((k) => ({ type: "done" as const, kind, k })),
  ];
}

/** The edit that draws the answer's lines and lifts the player's limits. */
export function fillSpans<C>(board: FillBoard<C>, answer: Int16Array): Edit {
  const set: number[] = [];
  const limit: number[] = [];
  answer.forEach((v, e) => {
    const want = v === 1 ? 0 : v;
    if (board.values[e] !== want) set.push(e, want);
    if (board.limits?.[e]) limit.push(e, 0);
  });
  return { set, ...(limit.length > 0 ? { limit } : {}) };
}

/** The edit that writes the whole of the first span the solved board holds
 * other lines on, or `null` where none differs. */
export function revealSpan<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  solved: FillBoard<C>,
): Edit | null {
  const differs = (span: Span): boolean =>
    drawnOn(board, span) !== drawnOn(solved, span);
  const span = spansOf(module, board).list.find(differs);
  if (span === undefined) return null;
  return { set: span.edges.flatMap((e) => [e, solved.values[e]]) };
}
