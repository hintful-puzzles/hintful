/** What a board of rubber bands (`play.bands`) keeps: each line's color, which
 * its pairs are read off (`bands.ts`). */

import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, layerPlayed, type MarkRecord } from "../state.ts";
import {
  JOINED,
  judgedPairs,
  type Painted,
  paintAnswer,
  painted,
  settleBands,
  spaceOfBands,
  wholePairs,
  wrongPaint,
} from "./bands.ts";

export interface BandsEdit {
  /** Line, color, ...: a line painted, 0 for none. */
  readonly paint?: readonly number[];
}

const colorsPlayed = layerPlayed<Uint8Array>("colors");

/** A line painted like one of another band. */
const paint: MarkRecord<"paint"> = {
  kind: "paint",
  judge: (_module, board, answer) => wrongPaint(board, answer),
  clear: (_module, _board, at) => ({ paint: [at, 0] }),
};

/** A pair is read off the paint, which is judged in its place. */
const value: MarkRecord<"value"> = {
  kind: "value",
  judge: () => [],
  clear: () => ({}),
};

export const bandsState = {
  name: "bands",
  claims: (module) => hasModeKey("bands", module),
  fresh: (_module, sp) => ({ colors: new Uint8Array(sp.cells.length) }),
  asDealt: ({ colors }) => ({ colors: new Uint8Array(colors.length) }),
  played: {
    write: (dealt, now) => colorsPlayed.write(dealt.colors, now.colors),
    read: (dealt, layer) => ({ colors: colorsPlayed.read(dealt.colors, layer) }),
  },
  valued: settleBands,
  fields: ["paint"],
  apply: (_module, _was, edit: BandsEdit, board) => painted(board, edit),
  settle: (_module, _before, after) => settleBands(after),
  judged: (_module, board) => judgedPairs(board),
  fill: (_module, board, answer) => paintAnswer(board, answer),
  marks: [paint, value],
  decided: (_module, board, cands) =>
    wholePairs(
      spaceOfBands(board),
      Uint8Array.from(cands, (m) => (m === 1 << JOINED ? JOINED : 0)),
    ),
  noUnits: true,
  noSquares: true,
} satisfies BoardState<Painted>;
