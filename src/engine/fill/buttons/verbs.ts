/**
 * What a button press means on a board of buttons (`buttons.ts`): the element or square it lands on, and the verb that sets it as the button's click goes.
 */

import type { Point } from "../../contract/types.ts";
import type { TargetVerb } from "../../input/target-verb.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import type { Tiled } from "../button-extra.ts";
import { besideAlone } from "../edge-alone.ts";
import { elementAtPoint } from "../edge-target.ts";
import type { Edit } from "../edit.ts";
import { lineFits } from "../line-room.ts";
import type { FillUi } from "../play.ts";
import { chord } from "../probe/probe.ts";
import type { Button, Click } from "../square-click.ts";
import type { VerbBase } from "./buttons.ts";

/** The element target `t` is, `-1` where it is none. */
export function elementAt<D extends Tiled>(
  { onEdges, module }: VerbBase<D>,
  b: FillBoard,
  t: Point,
): number {
  return onEdges ? elementAtPoint(spaceOf(module, b), t) : t.y * b.w + t.x;
}

/** Whether edge `e` is at a square holding the value held alone. */
export function taken<D extends Tiled>(
  { play, module }: VerbBase<D>,
  b: FillBoard,
  e: number,
): boolean {
  return (
    play.alone !== undefined && besideAlone(spaceOf(module, b), b.values, play.alone, e)
  );
}

/** A verb that sets an element to `to(v)` from `v`, or means nothing on a
 * fixed one or where it would leave the element as it is. */
export function setting<D extends Tiled>(
  base: VerbBase<D>,
  to: (v: number) => number,
): (b: FillBoard, t: Point) => Edit | null {
  return (b, t) => {
    const { module, targets } = base;
    const own = targets?.held(b, t) ?? null;
    if (own !== null) return targets?.set(module, b, t, to(own)) ?? null;
    const c = elementAt(base, b, t);
    return c < 0 ? null : elementSet(base, b, c, to(b.values[c]));
  };
}

/** Element `c` set to `v`: opened, where `v` opens it, and nothing where the
 * board refuses it. */
function elementSet<D extends Tiled>(
  base: VerbBase<D>,
  b: FillBoard,
  c: number,
  v: number,
): Edit | null {
  const { module, play, opens } = base;
  // Opening an opened square opens what is left around it (`probe.ts`).
  if (v === opens && b.values[c] === opens) return chord(module, b, c);
  if (b.fixed[c] || v === b.values[c]) return null;
  // Placing the opened value is opening the square, and only an empty one.
  if (v === opens) return b.values[c] === 0 ? { probe: [c] } : null;
  if (v === play.primary && play.lines !== undefined && !lineFits(module, b, c))
    return null;
  // Beside a value held alone, nothing else goes.
  if (v !== 0 && v !== play.alone && taken(base, b, c)) return null;
  return { set: [c, v] };
}

/** A button's verb, as its click goes (`fill/square-click.ts`), or the other's where the
 * player has swapped them. */
export function clicking<D extends Tiled>(
  base: VerbBase<D>,
  click: Click,
  button: Button,
): TargetVerb<FillBoard, FillUi, Point, Edit> {
  const { module, play, opens, targets } = base;
  const other = button === "primary" ? "secondary" : "primary";
  // The button that opens squares empties no filled one.
  const clicks = (by: Button) =>
    setting(base, (v) =>
      by === "primary" && opens !== undefined ? play.primary : click.next(by, v),
    );
  const own = clicks(button);
  const theirs = clicks(other);
  const held = targets === null ? "" : ` on an edge, or ${targets.does(play, button)}`;
  const probes =
    module.probed === undefined || opens !== undefined
      ? ""
      : `, or, on a square round the edge, ${
          button === "primary"
            ? module.probed.does
            : "mark the whole row or column it looks into"
        }`;
  return {
    does:
      button === "primary" && opens !== undefined
        ? [play.values[play.primary].does, module.probed?.chords]
            .filter((s) => s !== undefined)
            .join(", or, ")
        : `${click.does(button, held)}${probes}`,
    apply: (b, t, ui) => (ui.buttonsSwapped === true ? theirs : own)(b, t),
  };
}
