/**
 * The band of every value beneath the board (`play.band`, Subsets' tally of
 * the sets): each value a square can hold, laid as the list beneath a board
 * lays its records (`record-list.ts`), a value of features written as its
 * letters with `_` for each it lacks, as upstream subsets.c writes them.
 * What the band holds and what a press or a key on it does; where it lies is
 * `extra.ts`'s. A press on a value spotlights the squares that can still hold
 * it, washed as a highlight is (`render/layers/wash.ts`); with a square in
 * focus by its badge (`badges.ts`), it strikes the value from the square's
 * notes or gives it back.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  isEraseKey,
  isMouseDown,
} from "../../input/pointer.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { domainMask } from "../domain.ts";
import { extraSlot } from "../extra.ts";
import type { FillMove } from "../notes.ts";
import type { FillUi } from "../play.ts";

interface BandUi {
  /** The value whose squares are spotlit, 0 where none is. */
  spotlit: number;
  /** The square in focus, by its badge, whose notes the band strikes from,
   * -1 where none is. */
  focus: number;
  /** The value the keyboard cursor is on, by its index in the band, -1 where
   * the cursor is on the board. */
  at: number;
}

export const bandUi = extraSlot<BandUi>("band");

export const NO_BAND_UI: Readonly<BandUi> = { spotlit: 0, focus: -1, at: -1 };

/** The values of board `b`'s band, smallest first: every value a square of
 * it can hold. */
export function bandValues(module: FillModule, b: FillBoard): number[] {
  const mask = domainMask(module, spaceOf(module, b), b.dealt);
  const out: number[] = [];
  for (let v = 1; v < 32; v++) if (mask & (1 << v)) out.push(v);
  return out;
}

/** How value `v` is written in the band: a value of features `of` as each
 * feature's letter of `names`, or `_` where it lacks it; any other value as
 * its glyph. */
export function bandText(
  v: number,
  glyph: (v: number) => string,
  features: { readonly names: string; readonly of: (d: number) => number } | null,
): string {
  if (features === null) return glyph(v);
  const has = features.of(v);
  return Array.from(features.names, (name, k) => (has & (1 << k) ? name : "_")).join(
    "",
  );
}

/** Whether square `c` of board `b` can still hold `v`: it holds it, or it is
 * open and its notes hold it. */
export const canHold = (b: FillBoard, c: number, v: number): boolean =>
  b.values[c] === v || (b.values[c] === 0 && ((b.pencil?.[c] ?? 0) & (1 << v)) !== 0);

/** A press on value `v` of board `b`'s band. With an open square in focus,
 * `v` struck from its notes or given back, nothing where it is the last;
 * otherwise `v`'s squares spotlit, or the spotlight put out where it was on
 * them, and the focus with it. */
export function pressBand(
  b: FillBoard,
  ui: FillUi,
  v: number,
): FillMove | UiUpdate | null {
  const s = bandUi.of(ui);
  const c = s.focus;
  if (c >= 0 && b.values[c] === 0 && !b.fixed[c]) {
    const notes = b.pencil?.[c] ?? 0;
    const marks = [{ x: c % b.w, y: Math.floor(c / b.w), n: v }];
    if (!(notes & (1 << v))) return { type: "pencilAdd", marks };
    return notes === 1 << v ? null : { type: "pencilStrike", marks };
  }
  s.spotlit = s.spotlit === v ? 0 : v;
  s.focus = -1;
  return UI_UPDATE;
}

/** A press on square `c`'s badge: the square put in focus, or out of it
 * where it was, and the spotlight put out. */
export function pressBadge(ui: FillUi, c: number): UiUpdate {
  const s = bandUi.of(ui);
  s.focus = s.focus === c ? -1 : c;
  s.spotlit = 0;
  return UI_UPDATE;
}

/** How board `b`'s band is laid out for the keyboard: its values, and how
 * many rows deep it is, the values going down each column in turn. */
export interface BandGrid {
  readonly values: readonly number[];
  readonly rows: number;
}

/** The keyboard cursor enters the band from square `c` of the board's bottom
 * row: onto the top of the band's column under it, the square put in
 * focus, and the board's cursor put away until it comes back up. */
export function enterBand(b: FillBoard, ui: FillUi, c: number, grid: BandGrid): void {
  const cols = Math.ceil(grid.values.length / grid.rows);
  const col = Math.floor(((c % b.w) * cols) / b.w);
  bandUi.put(ui, {
    at: Math.min(grid.values.length - 1, col * grid.rows),
    focus: b.fixed[c] ? -1 : c,
    spotlit: 0,
  });
  ui.cursor.visible = false;
}

/** A key while the keyboard cursor is in the band: an arrow moves it, up
 * from the top row back onto the board; Enter and Space press the value,
 * as a click does; an erase key gives it back to the square in focus.
 * `pass` for any other button, a pointer's among them, which takes the
 * cursor out of the band. */
export function bandKey(
  b: FillBoard,
  ui: FillUi,
  button: number,
  grid: BandGrid,
): FillMove | UiUpdate | null | "pass" {
  const s = bandUi.of(ui);
  const { at } = s;
  if (at < 0) return "pass";
  const delta = cursorDelta(button);
  if (delta !== null) {
    const row = at % grid.rows;
    if (delta.dy < 0 && row === 0) {
      s.at = -1;
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
    const cols = Math.ceil(grid.values.length / grid.rows);
    const col = Math.max(0, Math.min(cols - 1, Math.floor(at / grid.rows) + delta.dx));
    const next = col * grid.rows + Math.max(0, Math.min(grid.rows - 1, row + delta.dy));
    s.at = Math.min(grid.values.length - 1, next);
    return UI_UPDATE;
  }
  const v = grid.values[at];
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2) return pressBand(b, ui, v);
  if (isEraseKey(button)) {
    const c = s.focus;
    if (c < 0 || b.values[c] !== 0 || canHold(b, c, v)) return null;
    return { type: "pencilAdd", marks: [{ x: c % b.w, y: Math.floor(c / b.w), n: v }] };
  }
  if (isMouseDown(button)) s.at = -1;
  return "pass";
}

/** The number of squares of board `b` that hold each value of `values`, by
 * its index there. */
export function placedCounts(b: FillBoard, values: readonly number[]): number[] {
  const at = new Map(values.map((v, i) => [v, i]));
  const out = values.map(() => 0);
  for (const v of b.values) {
    const i = at.get(v);
    if (i !== undefined) out[i]++;
  }
  return out;
}
