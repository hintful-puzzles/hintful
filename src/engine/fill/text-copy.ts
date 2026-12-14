/**
 * A fill board's text copy, by the kind of board it is: a board of a shape of
 * its own prints itself, and any other is the grid's (`text-format.ts`).
 */

import type { AnswerReading } from "./answer.ts";
import type { Clues, FillBoard } from "./board.ts";
import { followText } from "./follow-render.ts";
import type { BornModule } from "./game.ts";
import { hubsText } from "./hubs-render.ts";
import type { FillPlay } from "./play.ts";
import { rowsOf, writtenRows } from "./row-probe.ts";
import { spansText } from "./spans-render.ts";
import { textFormat } from "./text-format.ts";
import { tilingText } from "./tiling-render.ts";

/** The board's text copy, by the kind of board it is. */
export function textOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  play: FillPlay,
  reading: AnswerReading<C>,
): (b: FillBoard<C>) => string | null {
  if (play.hubs !== undefined) return (b) => hubsText(module, b);
  if (play.follow !== undefined) return (b) => followText(module, b);
  if (play.spans !== undefined) return (b) => spansText(module, b);
  if (module.deal.tiling !== undefined) return (b) => tilingText(module, play, b);
  const rows = rowsOf(module);
  const { pegs } = play;
  if (rows === null || pegs === undefined) return (b) => textFormat(reading, b);
  // Each row written above the grid: its values, then a `#` for each in its
  // place and a `+` for each other the answer holds.
  return (b) => {
    const glyphs = reading.glyphs(b);
    const records = (b.dealt as Readonly<Record<string, unknown>>)[
      rows.kind
    ] as Readonly<Record<string, readonly number[]>>;
    const lines = writtenRows(rows, b).map((row, r) => {
      const exact = records[pegs.exact][r];
      const score = "#".repeat(exact) + "+".repeat(records[pegs.total][r] - exact);
      return `${row.map((v) => glyphs[v]).join("")} ${score}`.trimEnd();
    });
    return [...lines, textFormat(reading, b)].join("\n");
  };
}
