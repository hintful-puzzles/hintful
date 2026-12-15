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
  if (rows === null) return (b) => textFormat(reading, b);
  const { places } = rows;
  // Each row written above the grid, its values and then its score: a `#`
  // for each value in its place and a `+` for each other the answer holds;
  // or, scored by place, a mark under each value, `#` in its place, `+`
  // elsewhere and `-` neither.
  return (b) => {
    const glyphs = reading.glyphs(b);
    const records = (b.dealt as Readonly<Record<string, unknown>>)[
      rows.kind
    ] as Readonly<Record<string, readonly number[]>>;
    const scoreOf = (r: number): string => {
      if (places !== undefined) {
        const marks = records[places][r] as unknown as readonly number[];
        return marks.map((m) => "-+#"[m]).join("");
      }
      if (pegs === undefined) throw new Error("play: a board of rows with no pegs");
      const exact = records[pegs.exact][r];
      return "#".repeat(exact) + "+".repeat(records[pegs.total][r] - exact);
    };
    const lines = writtenRows(rows, b).map((row, r) =>
      // A word is read as one; numbers each keep their column.
      `${row
        .map((v) => (places === undefined ? glyphs[v] : glyphs[v]?.trim()))
        .join("")} ${scoreOf(r)}`.trimEnd(),
    );
    return [...lines, ...(play.notes === true ? [textFormat(reading, b)] : [])].join(
      "\n",
    );
  };
}
