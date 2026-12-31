/**
 * What a button press means on a board of buttons (`buttons.ts`): the element or square it lands on, and the verb that sets it as the button's click goes.
 */

import type { Point } from "../../contract/types.ts";
import type { TargetVerb } from "../../input/target-verb.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import type { Tiled } from "../button-extra.ts";
import { besideAlone } from "../edge-alone.ts";
import { elementAtPoint, squareAtPoint } from "../edge-target.ts";
import type { Edit } from "../edit.ts";
import { holdsLine, lineFits } from "../line-room.ts";
import type { FillUi } from "../play.ts";
import { chord } from "../probe.ts";
import type { Button, Click } from "../square-click.ts";
import type { VerbBase } from "./buttons.ts";

/** The square whose mark target `t` is, `-1` where it is not one. */
export function markedAt(squares: unknown, b: FillBoard, t: Point): number {
  return squares === undefined ? -1 : squareAtPoint(b.w, t);
}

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
    const s = markedAt(base.squares, b, t);
    if (s >= 0) return squareSet(base, b, s, to(b.squares?.[s] ?? 0));
    const c = elementAt(base, b, t);
    return c < 0 ? null : elementSet(base, b, c, to(b.values[c]));
  };
}

/** Square `s`'s mark set to `v`, or nothing where it is so already or holds a
 * line. */
function squareSet<D extends Tiled>(
  { module, play }: VerbBase<D>,
  b: FillBoard,
  s: number,
  v: number,
): Edit | null {
  if (v === (b.squares?.[s] ?? 0)) return null;
  // A square a line runs to or leaves by holds one.
  if (v === play.secondary && play.lines !== undefined && holdsLine(module, b, s))
    return null;
  return { square: [s, v] };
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
  const { module, play, opens, squares } = base;
  const other = button === "primary" ? "secondary" : "primary";
  // The button that opens squares empties no filled one.
  const clicks = (by: Button) =>
    setting(base, (v) =>
      by === "primary" && opens !== undefined ? play.primary : click.next(by, v),
    );
  const own = clicks(button);
  const theirs = clicks(other);
  const held =
    squares === undefined
      ? ""
      : ` on an edge, or ${button === "primary" ? squares.line : squares.none}`;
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
