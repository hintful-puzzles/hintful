/**
 * The numbers the player picks (`play.picks`, Dominosa's), two at once, each
 * drawn in its pick's color on every square holding it: by a digit key, or a
 * right press on the middle of a square. A press off a middle is an edge's,
 * so the pick takes its buttons before the verbs see them.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { digitOf, RIGHT_BUTTON, stripModifiers } from "../input/pointer.ts";
import { type Clues, type FillBoard, listOf } from "./board.ts";
import type { FillUi } from "./play.ts";

/** A press this near a square's center, as a share of its side, each way, is
 * on its number (upstream dominosa.c). */
const MIDDLE = 1 / 5;

/** Picks `n`, or drops it where it is picked; with both picks holding others,
 * neither. */
function toggle(ui: FillUi, n: number): void {
  const picks = ui.picks ?? [null, null];
  const at = picks.indexOf(n);
  const slot = at >= 0 ? at : picks.indexOf(null);
  if (slot >= 0) picks[slot] = at >= 0 ? null : n;
  ui.picks = picks;
}

/** The number of kind `kind` on the square whose middle `p` is on, or `null`. */
function numberUnder<C extends Clues<C>>(
  b: FillBoard<C>,
  kind: keyof C,
  ts: number,
  border: number,
  p: Point,
): number | null {
  const x = fromCoord(p.x, ts, border);
  const y = fromCoord(p.y, ts, border);
  if (x < 0 || x >= b.w || y < 0 || y >= b.h) return null;
  const off = (v: number, i: number) => Math.abs(v - border - (i + 0.5) * ts);
  if (Math.max(off(p.x, x), off(p.y, y)) >= ts * MIDDLE) return null;
  const v = listOf(b.dealt, kind).valueAt[y * b.w + x];
  return v < 0 ? null : v;
}

/** A button on a board whose numbers the player picks, drawn `border` in at
 * tile size `ts`: a digit some square shows, or a right press on a square's
 * number. `"pass"` for any other, which is the board's. */
export function pickArm<C extends Clues<C>>(
  b: FillBoard<C>,
  kind: keyof C,
  ui: FillUi,
  drawn: { readonly ts: number; readonly border: number },
  p: Point,
  button: number,
): UiUpdate | null | "pass" {
  const bare = stripModifiers(button);
  const typed = digitOf(bare);
  if (typed !== null) {
    if (!listOf(b.dealt, kind).v.includes(typed)) return null;
    toggle(ui, typed);
    return UI_UPDATE;
  }
  if (bare !== RIGHT_BUTTON) return "pass";
  const n = numberUnder(b, kind, drawn.ts, drawn.border, p);
  if (n === null) return "pass";
  ui.cursor.visible = false;
  toggle(ui, n);
  return UI_UPDATE;
}
