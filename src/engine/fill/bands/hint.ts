/** The walk of a board of rubber bands (`play.bands`), and how the player's
 * moves are read as its steps. */

import { CELL } from "../../contract/hint-words.ts";
import type { FillBoard, LadderedFillModule } from "../board.ts";
import type { FillHintHooks, FillHintModule, ModeHint, Walked } from "../hint.ts";
import { applyMove } from "../notes.ts";
import { tiledPoint } from "../tessellation.ts";
import {
  colorsOf,
  JOINED,
  pairOf,
  pairsPainted,
  piecesOf,
  spaceOfBands,
} from "./bands.ts";

/**
 * The walk places what the paint says for itself once a step is made, so no
 * step asks for it: two lines at a peg already of one piece, as a band's last
 * line painted closes it, and every other pair of a line joined at a peg.
 */
function walk(
  _module: FillHintModule,
  board: FillBoard,
  { marks, entries }: NonNullable<Walked>,
): Walked {
  const sp = spaceOfBands(board);
  return {
    marks,
    entries,
    // A step goes on from the lines the last one painted. What a firing's
    // formula reads is every line at the peg and in their bands, which would
    // call almost any step a continuation.
    reads: ({ facts }) => {
      const out: number[] = [];
      for (let i = 0; i < facts.length; i += 3) out.push(...pairOf(sp, facts[i + 1]));
      return out;
    },
    settle: (m) => {
      const pieces = piecesOf(sp, m.grid);
      const alike = Uint8Array.from(sp.cells, (c) => pieces.canonify(c) + 1);
      for (const [e, v] of pairsPainted(sp, alike).entries())
        if (v !== 0 && m.grid[e] === 0) m.place(e, v);
      return true;
    },
  };
}

/** The lines each pair `targets` names, as a step rings them. */
const linesOfPairs = (b: FillBoard, pairs: readonly { readonly x: number }[]) =>
  pairs.flatMap(({ x: e }) => pairOf(spaceOfBands(b), e));

export const bandsHint: ModeHint = {
  walk,
  ringSorts: () => ({
    kinds: { line: CELL },
    of: (targets, b) => ({ line: linesOfPairs(b, targets).map(tiledPoint) }),
  }),
};

/**
 * `hint`, a move judged by what it paints: it makes the step once the step's
 * two lines are alike, whatever other lines of their pieces it paints with
 * them, and keeps to it where it paints one of the two and neither was painted.
 */
export const judgedByPaint = (
  module: LadderedFillModule,
  hint: FillHintHooks,
): FillHintHooks => ({
  ...hint,
  keepTrack(move, step, before) {
    const [target] = step.highlights?.targets ?? [];
    if (target === undefined) return "off";
    const sp = spaceOfBands(before);
    const after = applyMove(module, before, move);
    const [was, now] = [before, after].map(colorsOf);
    const lines = pairOf(sp, target.x);
    const pieces = piecesOf(sp, after.values);
    const changed = sp.cells.filter((c) => was[c] !== now[c]);
    if (changed.length === 0) return "off";
    if (after.values[target.x] === JOINED)
      return changed.every((c) => pieces.equivalent(c, lines[0])) ? "completed" : "off";
    return changed.length === 1 &&
      lines.includes(changed[0]) &&
      lines.every((c) => was[c] === 0)
      ? "onTrack"
      : "off";
  },
});
