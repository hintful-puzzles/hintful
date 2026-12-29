/**
 * The input of a board of lamps (`play.lamps`): a press on one side of a switch
 * sets it that way, or lets go of it where it is so already, and a press on two
 * lamps pencils in what they say together. A press on a lamp that makes
 * nothing with the one picked picks it instead. A switch tied to others takes them
 * with it.
 *
 * What the player aims at is numbered: each switch's two sides, then each lamp.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, type PointerAction } from "../../input/hint-gesture.ts";
import { stepToNearest } from "../../input/nearest-step.ts";
import type { TargetVerbs } from "../../input/target-verb.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import { type LampsLayout, lampsLayout, middle, within } from "./geometry.ts";
import {
  combines,
  groupOf,
  isLive,
  noNote,
  saidBy,
  shownLamps,
  switchOf,
  wayOf,
  wireOf,
} from "./lamps.ts";
import { lampsOf, tiesOf } from "./state.ts";
import { lampsUi } from "./ui.ts";

interface Tiled {
  readonly tileSize: number;
}

export const layoutOf = (module: FillModule, b: FillBoard, ts: number): LampsLayout =>
  lampsLayout(b.values.length, shownLamps(lampsOf(module, b)), ts);

/** The number of the first lamp's target. */
export const lampsFrom = (b: FillBoard): number => 2 * b.values.length;

/** The middle of each target, by its number; a lamp not shown has none. */
function points(module: FillModule, b: FillBoard, ts: number): (Point | null)[] {
  const on = layoutOf(module, b, ts);
  const sides = Array.from({ length: lampsFrom(b) }, (_, s) => middle(on.side(s)));
  const bulbs = lampsOf(module, b).map((_, i) => {
    const box = on.bulb(i);
    return box === null ? null : middle(box);
  });
  return [...sides, ...bulbs];
}

/** The target at `p`: a side of a switch, or the lamp whose row it is in. */
function targetAt(module: FillModule, b: FillBoard, ts: number, p: Point): number {
  const on = layoutOf(module, b, ts);
  for (let s = 0; s < lampsFrom(b); s++) if (within(on.side(s), p)) return s;
  const i = lampsOf(module, b).findIndex((_, i) => {
    const box = on.bulb(i);
    return box !== null && within({ ...box, x: 0, w: on.size.w }, p);
  });
  return i < 0 ? -1 : lampsFrom(b) + i;
}

export function lampsVerbs<D extends Tiled>(
  module: FillModule,
): TargetVerbs<FillBoard, FillUi, D, Point, Edit> {
  return {
    geometry: {
      noun: "switch or lamp",
      pointerTarget(b, ds, p) {
        const x = targetAt(module, b, ds.tileSize, p);
        return x < 0 ? null : { x, y: 0 };
      },
      pointAt: (b, ds, { x }) => {
        const at = points(module, b, ds.tileSize)[x];
        if (at == null) throw new Error(`lamps: nothing to press at ${x}`);
        return at;
      },
      cursorTarget: (b, { cursor }) =>
        points(module, b, 100)[cursor.x] == null ? null : { x: cursor.x, y: 0 },
      parkCursor({ cursor }, { x }) {
        cursor.x = x;
        cursor.y = 0;
      },
      moveCursor: (b, { cursor }, button) =>
        stepToNearest(points(module, b, 100), cursor, button),
    },
    primary: {
      does: "flip a switch up or down, or combine two lamps",
      apply(b, { x }, ui): Edit | UiUpdate {
        const slot = lampsUi.of(ui);
        if (x < lampsFrom(b))
          return {
            set: groupOf(tiesOf(b), b.values.length, x).flatMap((s) => [
              switchOf(s),
              isLive(b.values, x) ? 0 : wayOf(s),
            ]),
          };
        const i = x - lampsFrom(b);
        const { picked } = slot;
        const lamps = lampsOf(module, b);
        const pair = picked >= 0 && picked !== i;
        if (pair && combines(lamps, b.values, picked, i))
          return { combine: [picked, i] };
        slot.said = pair ? noNote(lamps, picked, i) : "";
        slot.saidBy = pair ? saidBy(lamps, picked, i) : -1;
        slot.picked = picked === i ? -1 : i;
        return UI_UPDATE;
      },
    },
  };
}

/** The clicks that make `edit`: a lamp picked already is not pressed again, and
 * another is let go first. */
export function lampsGesture(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
  { tileSize }: Tiled,
  edit: Edit,
): PointerAction[] {
  const at = points(module, b, tileSize);
  const { picked } = lampsUi.of(ui);
  const targets = (): number[] => {
    if (edit.set !== undefined) {
      const [x, way] = edit.set;
      return [wireOf(x, way === 0 ? b.values[x] : way)];
    }
    if (edit.combine === undefined) throw new Error("lamps: no gesture for the move");
    const pair = edit.combine;
    const lamps =
      picked < 0
        ? pair
        : pair.includes(picked)
          ? pair.filter((i) => i !== picked)
          : [picked, ...pair];
    return lamps.map((i) => lampsFrom(b) + i);
  };
  return targets().map((x) => {
    const p = at[x];
    if (p == null) throw new Error(`lamps: nothing to press at ${x}`);
    return click(p);
  });
}
