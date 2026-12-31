/** The wash (`play.wash`): which cells' surface takes it, and which of them
 * leave their secondary piece out; and the washes over whole squares that the
 * player asks to see. `surface.ts` paints them. */

import { type FillBoard, spaceOf } from "../../board.ts";
import type { FillUi } from "../../play.ts";
import { squaresOfSet } from "../../set-panel.ts";
import { squaresOfShape } from "../../shaping/letters.ts";
import { squaresOfWord } from "../../word-panel.ts";
import type { FillSetup } from "../setup.ts";
import { WASH_HIDES, WASHED } from "../tile-word.ts";

/** Each cell's wash bits: `WASHED` on a cell the board washes that was not
 * dealt, and `WASH_HIDES` too where it holds the secondary value and the
 * preference leaves that piece out. */
export function washesOf(
  { module, play }: FillSetup,
  b: FillBoard,
  ui: FillUi,
): Uint16Array {
  const out = new Uint16Array(b.values.length);
  const { washed } = module;
  if (washed === undefined) return out;
  const sp = spaceOf(module, b);
  for (const c of sp.cells) {
    if (b.fixed[c] || !washed(b.values, sp, b.dealt, c)) continue;
    out[c] = WASHED;
    if (!ui.washedMarks && b.values[c] === play.secondary) out[c] |= WASH_HIDES;
  }
  return out;
}

/** Each cell's place among the board's washes (`FillPalette.cellWashes`), from
 * 1, or 0 where none is laid: the extras' (`extra.ts`), then a lit set's
 * squares (`set-panel.ts`), the picked shape's (`shaping/letters.ts`) or a lit
 * word's (`word-panel.ts`), whose wash is the last. */
export function highlightsOf(
  { module, play, extras, pal }: FillSetup,
  b: FillBoard,
  ui: FillUi,
): Uint8Array {
  const out = new Uint8Array(b.values.length);
  for (const { drawn, firstWash } of extras)
    drawn.lit?.(b, ui, (c, k) => {
      out[c] = firstWash + k + 1;
    });
  const spot = pal.cellWashes.length;
  const item = ui.spotItem ?? null;
  if (item !== null && play.sets !== undefined)
    for (const c of squaresOfSet(module, b, play.sets.of, item)) out[c] = spot;
  if (play.shapes !== undefined)
    for (const c of squaresOfShape(b, play.shapes, ui)) out[c] = spot;
  if (item !== null && play.dictionary !== undefined)
    for (const c of squaresOfWord(module, b, play.dictionary.of, item)) out[c] = spot;
  return out;
}
