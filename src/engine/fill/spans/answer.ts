/**
 * A board of spans (`play.spans`) judged against its answer: a span is wrong
 * with more lines than the answer draws there or a limit under it, and an
 * island wrong where it is marked done short of its number, since the mark
 * locks lines the answer still adds.
 */

import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { listOf } from "../space.ts";
import { drawnOn, limitOn, limitSlot, type Span, spanMost, spansOf } from "./spans.ts";

/** Each island marked done whose lines fall short of its number, by its
 * clue. */
export function shortDone(module: FillModule, board: FillBoard): number[] {
  const kind = module.play?.spans?.clue ?? "";
  const list = listOf(board.dealt, kind);
  const spans = spansOf(module, board);
  const flags = board.done[kind];
  return [...list.at.keys()].filter((k) => {
    const drawn = spans.at[list.at[k]].reduce(
      (n, s) => n + drawnOn(board, spans.list[s]),
      0,
    );
    return flags?.[k] === 1 && drawn < list.v[k];
  });
}

/** Each wrong span once, by its first edge: a line is one mistake however
 * long it is. */
export function wrongSpans(
  module: FillModule,
  board: FillBoard,
  answer: Int16Array,
): number[] {
  const most = spanMost(module, board);
  return spansOf(module, board)
    .list.filter((span) => {
      const needed = Math.max(answer[span.edges[0]], 1) - 1;
      return drawnOn(board, span) > needed || limitOn(board, span, most) < needed;
    })
    .map((span) => span.edges[0]);
}

/** The edit that draws the answer's lines and lifts the player's limits. */
export function fillSpans(board: FillBoard, answer: Int16Array): Edit {
  const set: number[] = [];
  const limit: number[] = [];
  const limits = limitSlot.of(board);
  answer.forEach((v, e) => {
    const want = v === 1 ? 0 : v;
    if (board.values[e] !== want) set.push(e, want);
    if (limits[e]) limit.push(e, 0);
  });
  return { set, ...(limit.length > 0 ? { limit } : {}) };
}

/** The edit that writes the whole of the first span the solved board holds
 * other lines on, or `null` where none differs. */
export function revealSpan(
  module: FillModule,
  board: FillBoard,
  solved: FillBoard,
): Edit | null {
  const differs = (span: Span): boolean =>
    drawnOn(board, span) !== drawnOn(solved, span);
  const span = spansOf(module, board).list.find(differs);
  if (span === undefined) return null;
  return { set: span.edges.flatMap((e) => [e, solved.values[e]]) };
}
