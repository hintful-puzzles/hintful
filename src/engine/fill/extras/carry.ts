/**
 * How a board of numbers whose values are carried (`play.carry`) is played
 * with the pointer, as upstream map.c is: a press picks up the value of the
 * cell under it, or its notes where it holds none, which follow the pointer;
 * the release puts them on the cell under it, or with the right button, or
 * while notes are typed, toggles the value carried as a note there. A release
 * that changes nothing is a tap, and selects as a press selects on any other
 * board (the select-or-drag gesture, `mechanics/note-taking-cell.ts`).
 * Upstream map.c's `drag_dropped`.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { CandidateMove } from "../../hint/candidate-hint.ts";
import {
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import {
  dragEnteredNoteTakingCell,
  tapNoteTakingCell,
} from "../../mechanics/note-taking-cell.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import type { Edit } from "../edit.ts";
import { extraSlot, type FillExtra } from "../extra.ts";
import type { Carried } from "../render/carried.ts";
import { noteTaking, PASS, type TypedAnswer, type TypedPress } from "../typed-extra.ts";

/** What the carry keeps in the `Ui`: what the pointer holds, a cell's value or
 * where it holds none its notes; `null` where it holds nothing. */
export const carryUi = extraSlot<{ held: Carried | null }>("carry");

/** What a press at `p` on cell `c` picks up. */
function pickedUp(b: FillBoard, c: number, p: Point): Carried {
  const value = b.values[c];
  return {
    value,
    notes: value === 0 ? (b.pencil?.[c] ?? 0) : 0,
    at: { x: p.x, y: p.y },
  };
}

/** What putting `held` on cell `c` does: the value written there, or a cell
 * holding none given the notes carried; as a note, the value carried toggled
 * there, on an open cell alone; `UI_UPDATE` where it changes nothing. */
function dropped(
  module: FillModule,
  { b, ui }: TypedPress,
  { value, notes: carried }: Carried,
  c: number,
  note: boolean,
): CandidateMove | Edit | UiUpdate {
  const holds = (v: number): boolean =>
    (module.domainOf(spaceOf(module, b), b.dealt, c) & (1 << v)) !== 0;
  if (b.fixed[c] || (value > 0 && !holds(value))) return UI_UPDATE;
  const at = { x: c % b.w, y: Math.floor(c / b.w) };
  if (note && b.values[c] !== 0) return UI_UPDATE;
  // An empty cell's carry puts its notes down either way, as upstream's.
  if (note && value > 0) return { type: "set", ...at, n: value, pencil: true };
  const noted = b.pencil?.[c] ?? 0;
  if (b.values[c] === value && (value > 0 || noted === carried)) return UI_UPDATE;
  if (value > 0 || carried === 0)
    return {
      type: "set",
      ...at,
      n: value,
      pencil: false,
      autoElim: ui.autoPencil ?? false,
    };
  return { ...(b.values[c] === 0 ? {} : { set: [c, 0] }), notes: [c, carried] };
}

/** What a release of `held` makes: its drop, or the tap it was. */
function released(module: FillModule, press: TypedPress, held: Carried): TypedAnswer {
  const { b, ui: fillUi, button } = press;
  const ui = noteTaking(fillUi);
  const notes = module.play?.notes === true;
  const at = press.at();
  if (at === null) return UI_UPDATE;
  const c = at.y * b.w + at.x;
  const note = notes && (button === RIGHT_RELEASE || ui.pencilMode);
  const made = dropped(module, press, held, c, note);
  if (made !== UI_UPDATE) {
    dragEnteredNoteTakingCell(ui, at.x, at.y);
    press.selected();
    return made;
  }
  const open = b.fixed[c] === 0;
  const tapped = tapNoteTakingCell(ui, button, at, {
    canEnter: open,
    canMark: notes && open && b.values[c] === 0,
  });
  if (tapped === "moved") press.selected();
  return UI_UPDATE;
}

function interpret(module: FillModule, press: TypedPress): TypedAnswer {
  const { b, ui, p, button } = press;
  const kept = carryUi.of(ui);
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const at = press.at();
    if (at === null) return PASS;
    // The selection is left alone until the gesture resolves
    // (`note-taking-cell.ts` § "the select-or-drag gesture").
    kept.held = pickedUp(b, at.y * b.w + at.x, p);
    return UI_UPDATE;
  }
  const { held } = kept;
  if (held === null) return PASS;
  if (isMouseDrag(button)) {
    held.at = { x: p.x, y: p.y };
    return UI_UPDATE;
  }
  if (!isMouseRelease(button)) return PASS;
  kept.held = null;
  return released(module, press, held);
}

export const carry: FillExtra = {
  has: (play) => play.carry === true,
  start: (ui) => {
    carryUi.put(ui, { held: null });
  },
  held: (ui) => carryUi.peek(ui).held ?? null,
  typed: (module) => ({ interpret: (press) => interpret(module, press) }),
};
