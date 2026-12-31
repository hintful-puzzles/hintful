/**
 * The hint's gesture on a board of buttons: the clicks and drags that play a
 * step through the board's own input, as the midend plays Hint.
 */

import type { HintStep } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, drag, key, type PointerAction } from "../../input/hint-gesture.ts";
import { PENCIL_MODE_BUTTON } from "../../input/pointer.ts";
import { verbClicks } from "../../input/target-verb.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import { pointOfElement, pointOfSquare } from "../edge-target.ts";
import type { Edit } from "../edit.ts";
import type { BornModule } from "../game.ts";
import {
  type FillHint,
  type FiringFillHint,
  type fillHint,
  linkedCell,
} from "../hint.ts";
import { applyMove, type FillMove } from "../notes.ts";
import type { FillUi } from "../play.ts";
import { opensCells } from "../probe.ts";
import type { FillDrawState } from "../render.ts";
import { slotPoint } from "../slots.ts";
import type { FillInput } from "./buttons.ts";

/** The hint's gesture on a board of buttons: a square is clicked with the
 * button whose verb the step keeps, and a link is dragged from its square
 * to its clue, which places the square's value too. */
export function buttonGesture(
  module: BornModule,
  hint: ReturnType<typeof fillHint>["hint"],
  input: FillInput<FillDrawState>,
  {
    b,
    ui,
    ds,
  }: { readonly b: FillBoard; readonly ui: FillUi; readonly ds: FillDrawState },
  move: Edit,
  step: HintStep<FillMove, FillHint, string>,
): PointerAction[] {
  const { play } = module;
  const { geometry } = input.targetVerbs;
  const at = (c: number) =>
    geometry.pointAt(b, ds, { x: c % b.w, y: Math.floor(c / b.w) }, ui);
  // A probe is a press on its slot, or on its square, and the check on the
  // button in the rim's corner.
  if (move.probe !== undefined) {
    if (!opensCells(module.probed))
      return move.probe.map((s) =>
        click(geometry.pointAt(b, ds, slotPoint(b.w, b.h, s), ui)),
      );
    return probePresses(module, b, move.probe, at);
  }
  if (move.check !== undefined)
    return [click(geometry.pointAt(b, ds, { x: -1, y: -1 }, ui))];
  const marks = move.mark ?? [];
  // A link drag places its square's value; an arrow is a square's and
  // places none, so names no element of an answer on the edges.
  const aim = input.aim;
  const linked = new Set(aim !== null ? [] : marks.filter((_, i) => i % 2 === 0));
  const made = input.extraGesture(b, ui, ds, move);
  if (made !== null) return made;
  const clicks = clickTargets(module, b, move, linked);
  // An arrow is dragged from its clue, a link to the clue's square beside
  // it.
  const drags: PointerAction[] = aim !== null ? aim.gesture(b, ds, marks) : [];
  if (play.links !== undefined && aim === null)
    for (let i = 0; i < marks.length; i += 2)
      drags.push(drag(at(marks[i]), at(linkedCell(b, play.links, marks[i + 1]))));
  const actions = [
    ...verbClicks(
      input.targetVerbs,
      {
        executeMove: (s, m) => applyMove(module, s, m),
        keepTrack: hint.keepTrack,
      },
      { state: b, ui, ds },
      // A board of buttons keeps no notes, so its steps are the fill walk's.
      step as HintStep<FillMove, FiringFillHint, string>,
      clicks,
    ),
    ...drags,
  ];
  // In notes mode a press is an extra's, so the step is played out of it.
  return ui.pencilMode === true
    ? [key(PENCIL_MODE_BUTTON), ...actions, key(PENCIL_MODE_BUTTON)]
    : actions;
}

/** The targets a step clicks: the squares it places, then the values it sets
 * that no link drag places. A value the board already holds is no click, since
 * a second would take it off (a wall the hint reads as none is one).
 * The squares the secondary value rules out go first: a placement may bring
 * that value onto them (`rulesOut`), and a click after would take it off
 * again. */
function clickTargets(
  module: BornModule,
  b: FillBoard,
  move: Edit,
  linked: ReadonlySet<number>,
): Point[] {
  // An edge is clicked at its half-grid point, the target its input aims.
  const targetOf = (e: number): Point =>
    module.answerSort === "edge"
      ? pointOfElement(spaceOf(module, b), e)
      : { x: e % b.w, y: Math.floor(e / b.w) };
  const clicks: Point[] = [];
  const placed = move.square ?? [];
  for (let i = 0; i < placed.length; i += 2)
    if ((b.squares?.[placed[i]] ?? 0) !== placed[i + 1])
      clicks.push(pointOfSquare(b.w, placed[i]));
  const set = move.set ?? [];
  for (const ruling of [true, false])
    for (let i = 0; i < set.length; i += 2)
      if (
        !linked.has(set[i]) &&
        b.values[set[i]] !== set[i + 1] &&
        (set[i + 1] === module.play.secondary) === ruling
      )
        clicks.push(targetOf(set[i]));
  return clicks;
}

/** A press on each square a probe opens, but one an earlier press's flood
 * opened, where a press would chord. */
function probePresses(
  module: BornModule,
  b: FillBoard,
  probe: readonly number[],
  at: (c: number) => Point,
): PointerAction[] {
  const presses: PointerAction[] = [];
  let now = b;
  for (const c of probe) {
    if (now.values[c] === module.probed?.opens) continue;
    presses.push(click(at(c)));
    // The first press of a board with no answer yet deals it.
    if (now.undealt !== null) break;
    now = applyMove(module, now, { probe: [c] });
  }
  return presses;
}
