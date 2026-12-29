/** What a board of spans (`play.spans`) keeps: the most lines the player lets
 * each span carry. */

import type { FillBoard, FillModule } from "../board.ts";
import { edited } from "../edit-writes.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, layerPlayed, type MarkRecord } from "../state.ts";
import { fillSpans, shortDone, wrongSpans } from "./answer.ts";
import { holdSpans, limitSlot, spanFinish, spanReading, spansOf } from "./spans.ts";

export interface SpansEdit {
  /** Edge, limit, ...: one more than the most lines the player lets the
   * edge's span carry, 0 to lift it. */
  readonly limit?: readonly number[];
}

/** The edges of the line edge `c` is on, which is played as one. An edge on
 * no line takes none: a move that writes it was not built by the engine. */
function lineOf(module: FillModule, board: FillBoard, c: number): readonly number[] {
  const spans = spansOf(module, board);
  const span = spans.list[spans.of[c]];
  if (span === undefined) throw new Error(`edit: no line runs along edge ${c}`);
  return span.edges;
}

/** A span with more lines than the answer draws there or a limit under it,
 * taken back by emptying it and lifting the limit. */
const value: MarkRecord<"value"> = {
  kind: "value",
  judge: wrongSpans,
  clear(module, board, at) {
    const edges = lineOf(module, board, at);
    const limits = limitSlot.of(board);
    const limit = edges.flatMap((e) => (limits[e] ? [e, 0] : []));
    return {
      set: edges.flatMap((e) => [e, 0]),
      ...(limit.length > 0 ? { limit } : {}),
    };
  },
};

/** An island marked done short of its number, `at` its clue. */
const done: MarkRecord<"done"> = {
  kind: "done",
  judge: shortDone,
  clear: (module, _board, at) => ({
    type: "done",
    kind: module.play?.spans?.clue ?? "",
    k: at,
  }),
};

export const spansState = {
  name: "spans",
  claims: (module) => hasModeKey("spans", module),
  fresh: (_module, sp) => new Uint8Array(sp.edges.length),
  asDealt: (limits) => new Uint8Array(limits.length),
  played: layerPlayed("limits"),
  fields: ["limit"],
  apply: (_module, was, edit: SpansEdit) =>
    edited(was, edit.limit ?? [], "keeps no limits"),
  writes: lineOf,
  ruled: (module, board) => spanReading(module, board).values,
  cands: (module, board) => spanReading(module, board).cands,
  fill: (_module, board, answer) => fillSpans(board, answer),
  marks: [value, done],
  ladder(module, board, values) {
    return { narrow: holdSpans(module, board, values) };
  },
  decided: spanFinish,
} satisfies BoardState<Uint8Array>;
