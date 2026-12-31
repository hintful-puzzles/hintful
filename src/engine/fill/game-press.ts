/**
 * The presses on what a fill board draws beside its squares, which every mode
 * takes the same way before its own input.
 */

import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { LEFT_BUTTON, stripModifiers } from "../input/pointer.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import type { ExtraAnswer, ExtraOn, ExtraPress } from "./extra.ts";
import type { BornModule } from "./game.ts";
import { boardGlyphs } from "./glyphs.ts";
import type { ModeBoard, ModeInputs } from "./mode.ts";
import { type FillUi, putOutSpot } from "./play.ts";
import type { FillDrawState, GridRender } from "./render.ts";

/** The key that places value `v` on board `b`: a button board's own key for
 * it, a typed board's glyph's. */
function keyOf(module: BornModule, b: FillBoard, v: number): number {
  const key = module.play.values?.[v]?.key;
  if (key !== undefined) return (typeof key === "string" ? key : key[0]).charCodeAt(0);
  return boardGlyphs(module, spaceOf(module, b), b.dealt).keyCode(v);
}

/** What the first of `extras` to take `press` makes of it. */
function pressed(extras: readonly ExtraOn[], press: ExtraPress): ExtraAnswer {
  for (const { drawn } of extras) {
    if (drawn.press === undefined) continue;
    const got = drawn.press(press);
    if (got !== "pass") return got;
  }
  return "pass";
}

/** `input`, after the board's extras have been offered the press, and a left
 * press on a record of the list has taken it where typing goes along the
 * list's sites (`along.ts`); a right one there is the right button's anywhere,
 * which under the sticky preference switches notes on and off. */
export function pressReads(
  module: BornModule,
  /** Where the board is drawn on the shared grid, its renderer. */
  grid: GridRender | null,
  along: ModeBoard["along"] | null,
  input: ModeInputs["interpretMove"],
): ModeInputs["interpretMove"] {
  const take = along?.take ?? null;
  const extras = (grid?.extras ?? []).filter(({ drawn }) => drawn.press !== undefined);
  if (extras.length === 0 && take === null) return input;
  return (b: FillBoard, ui: FillUi, ds: FillDrawState, p: Point, button: number) => {
    const got = pressed(extras, { b, ui, ts: ds.tileSize, p, button });
    if (got !== null && typeof got === "object" && "types" in got)
      return input(b, ui, ds, p, keyOf(module, b, got.types));
    if (got !== "pass") {
      // A press the board's input does not see puts a lit item out here.
      const lit = putOutSpot(ui, button);
      return lit ? (got ?? UI_UPDATE) : got;
    }
    if (take !== null && stripModifiers(button) === LEFT_BUTTON) {
      const k = grid?.recordPressed(b, ds, p) ?? null;
      if (k !== null) return take(b, ui, k);
    }
    return input(b, ui, ds, p, button);
  };
}
