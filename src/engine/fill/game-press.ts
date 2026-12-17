/**
 * The presses on what a fill board draws beside its squares, which every mode
 * takes the same way before its own input.
 */

import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON, stripModifiers } from "../input/pointer.ts";
import { bandKey, pressBadge, pressBand } from "./band.ts";
import { type Clues, type FillBoard, spaceOf } from "./board.ts";
import { countedOf } from "./counts.ts";
import type { BornModule } from "./game.ts";
import { boardGlyphs } from "./glyphs.ts";
import type { ModeBoard, ModeInputs } from "./mode.ts";
import type { FillUi } from "./play.ts";
import type { FillDrawState, FillRender } from "./render.ts";

/** The key that places value `v` on board `b`: a button board's own key for
 * it, a typed board's glyph's. */
function keyOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  b: FillBoard<C>,
  v: number,
): number {
  const key = module.play.values?.[v]?.key;
  if (key !== undefined) return (typeof key === "string" ? key : key[0]).charCodeAt(0);
  return boardGlyphs(module, spaceOf(module, b), b.dealt).keyCode(v);
}

/** `input`, a left press on a record of the row of counts typing its value's
 * key (`counts.ts`), one on a record of the list taking it where typing goes
 * along the list's sites (`along.ts`), one on a value of the band striking it
 * from the square in focus or spotlighting its squares, and one on a badge
 * putting its square in focus (`band.ts`), whose keys the band takes while the
 * keyboard is in it; a right one is the right button's anywhere, which under
 * the sticky preference switches notes on and off. */
export function pressReads<C extends Clues<C> & object>(
  module: BornModule<C>,
  render: FillRender<C>,
  along: ModeBoard<C>["along"] | null,
  input: ModeInputs<C>["interpretMove"],
): ModeInputs<C>["interpretMove"] {
  const take = along?.take ?? null;
  if (countedOf(module.play) === null && take === null && module.play.band !== true)
    return input;
  return (b: FillBoard<C>, ui: FillUi, ds: FillDrawState, p: Point, button: number) => {
    const grid = render.bandGrid(b);
    const keyed = grid === null ? "pass" : bandKey(b, ui, stripModifiers(button), grid);
    if (keyed !== "pass") return keyed;
    const left = stripModifiers(button) === LEFT_BUTTON;
    const spot = left ? render.bandPressed(b, ds, p) : null;
    if (spot !== null) return pressBand(b, ui, spot);
    const badge = left ? render.badgePressed(b, ds, p) : null;
    if (badge !== null) return pressBadge(ui, badge);
    const k = left && take !== null ? render.recordPressed(b, ds, p) : null;
    if (k !== null && take !== null) return take(b, ui, k);
    const v = left ? render.countPressed(b, ds, p) : null;
    return input(b, ui, ds, p, v === null ? button : keyOf(module, b, v));
  };
}
