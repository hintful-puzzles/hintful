/**
 * The hint's gesture on a board of buttons: the clicks and drags that play a
 * step through the board's own input, as the midend plays Hint.
 */

import type { HintStep } from "../../contract/game.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { click, drag, key, type PointerAction } from "../../input/hint-gesture.ts";
import { PENCIL_MODE_BUTTON } from "../../input/pointer.ts";
import { verbClicks } from "../../input/target-verb.ts";
import { type Clues, type FillBoard, spaceOf } from "../board.ts";
import { claimBox, claimsOf } from "../claims.ts";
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
export function buttonGesture<C extends Clues<C>>(
  module: BornModule<C>,
  hint: ReturnType<typeof fillHint<C>>["hint"],
  input: FillInput<C, FillDrawState>,
  {
    b,
    ui,
    ds,
  }: { readonly b: FillBoard<C>; readonly ui: FillUi; readonly ds: FillDrawState },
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
  // A side is tied by a press on it in notes mode.
  const tie = input.tie;
  const ties: PointerAction[] = [];
  for (let i = 0; tie !== null && i < (move.tie ?? []).length; i += 2)
    ties.push(click(tie.pointAt(b, ds, (move.tie ?? [])[i])));
  // A step that leaves a part claimed is a drag across it, where that drag
  // makes the step's board.
  const claim = input.claim;
  if (claim !== null) {
    const dragged = claimDrag(module, claim, b, ui, ds, move);
    if (dragged !== null) return dragged;
  }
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
  // In notes mode a press on a square marks a side instead (`tie.ts`).
  const toggled = (of: PointerAction[]): PointerAction[] => [
    key(PENCIL_MODE_BUTTON),
    ...of,
    key(PENCIL_MODE_BUTTON),
  ];
  if (ties.length > 0) return ui.pencilMode === true ? ties : toggled(ties);
  return ui.pencilMode === true ? toggled(actions) : actions;
}

/** The targets a step clicks: the squares it places, then the values it sets
 * that no link drag places. A value the board already holds is no click, since
 * a second would take it off (a claim's wall the hint reads as none is one).
 * The squares the secondary value rules out go first: a placement may bring
 * that value onto them (`rulesOut`), and a click after would take it off
 * again. */
function clickTargets<C extends Clues<C>>(
  module: BornModule<C>,
  b: FillBoard<C>,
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
function probePresses<C extends Clues<C>>(
  module: BornModule<C>,
  b: FillBoard<C>,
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

/** A step that leaves a part claimed is a drag across it, where that drag
 * makes the step's board; `null` where none does. */
function claimDrag<C extends Clues<C>>(
  module: BornModule<C>,
  claim: NonNullable<FillInput<C, FillDrawState>["claim"]>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: FillDrawState,
  move: Edit,
): PointerAction[] | null {
  const set = move.set ?? [];
  const sp = spaceOf(module, b);
  /** Whether an edge the step sets has a square in box `r`. */
  const touches = (r: Rect): boolean => {
    for (let i = 0; i < set.length; i += 2)
      for (const c of [sp.edgeEnds[2 * set[i]], sp.edgeEnds[2 * set[i] + 1]]) {
        const [x, y] = [c % b.w, Math.floor(c / b.w)];
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true;
      }
    return false;
  };
  const after = applyMove(module, b, move);
  const claims = claimsOf(module, after, spaceOf(module, after));
  for (const q of new Set(claims?.owner ?? [])) {
    if (q < 0) continue;
    const box = claimBox(claims?.owner ?? new Int32Array(0), q, b.w);
    if (box === null || !touches(box)) continue;
    const dragged = claim.gesture(b, ui, ds, box, after);
    if (dragged !== null) return dragged;
  }
  return null;
}
