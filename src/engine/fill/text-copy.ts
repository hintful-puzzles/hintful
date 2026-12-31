/**
 * The text copy of a board drawn on the grid: its squares (`text-format.ts`),
 * and on a board of rows the rows written above them. A mode with a shape of
 * its own prints itself (`mode.ts`).
 */

import type { AnswerReading } from "./answer.ts";
import type { FillBoard } from "./board.ts";
import type { BornModule } from "./game.ts";
import type { FillPlay } from "./play.ts";
import { rowsOf, writtenRows } from "./probe/row-probe.ts";
import { textFormat } from "./text-format.ts";

/** The text copy of a board on the grid. */
export function gridText(
  module: BornModule,
  play: FillPlay,
  reading: AnswerReading,
): (b: FillBoard) => string | null {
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
