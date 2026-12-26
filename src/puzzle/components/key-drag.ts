/** A key dragged from the Game controls onto the board (`KeyLabel.drag`): what
 * the keys tell the view, and the picture that goes with the pointer. */

import { html, svg, type TemplateResult } from "lit";
import type { Point } from "../../engine/contract/types.ts";

export type KeyDragPhase = "press" | "move" | "release" | "cancel";

/** The detail of the event the keys send of a drag. */
export interface KeyDrag {
  readonly phase: KeyDragPhase;
  /** Where on the page the shape is, which is above a finger. */
  readonly at: Point;
  /** The button the board is given. */
  readonly button: number;
  /** Set by the view as it hears the event: whether the shape is over the
   * board, which then draws it. */
  onBoard: boolean;
}

/** How far above a finger its shape is, in CSS pixels, so that the finger
 * covers none of it. */
export const LIFT = 72;

/** A square of a lifted shape, in CSS pixels; one of a key's is smaller. */
const LIFTED_PX = 28;
const KEY_PX = 8;

/** The squares `cells` as a picture filled with `fill`, sized for a key or
 * as `lifted` off it. */
export function svgOfCells(
  cells: readonly (readonly [number, number])[],
  fill: string,
  lifted = false,
): TemplateResult {
  const wide = 1 + Math.max(...cells.map(([x]) => x));
  const high = 1 + Math.max(...cells.map(([, y]) => y));
  const px = lifted ? LIFTED_PX : KEY_PX;
  // Room for half the line round the outermost squares.
  const box = `-0.1 -0.1 ${wide + 0.2} ${high + 0.2}`;
  return html`<svg
      aria-hidden="true"
      viewBox=${box}
      width=${(wide + 0.2) * px}
      height=${(high + 0.2) * px}
    >${cells.map(
      ([x, y]) =>
        svg`<rect x=${x} y=${y} width="1" height="1" fill=${fill} stroke-width=${lifted ? 0.06 : 0.14}></rect>`,
    )}</svg>`;
}
