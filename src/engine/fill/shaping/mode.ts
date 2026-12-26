/** A board of shapes (`play.shapes`): a board of borders, over which the player
 * also writes the shapes' letters and lays the shapes themselves. */

import { key } from "../../input/hint-gesture.ts";
import type { FillBoard } from "../board.ts";
import { buttons } from "../buttons/mode.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import { finishedShapes } from "../render/layers/tints.ts";
import {
  BORDERS_KEY,
  shapeKey,
  shapeKeys,
  shapeStatus,
  shapingInput,
} from "./input.ts";
import { newShapingUi, shapingUi } from "./ui.ts";

/** The shapes board `b` has no more of: where each is on it once, those of its
 * finished regions. */
function usedShapes({ module }: ModeContext, b: FillBoard): ReadonlySet<number> {
  const { sample } = module.deal;
  const division = sample !== null && "walls" in sample ? sample.walls.division : null;
  const once =
    division !== null && "pentominoes" in division ? division.once : undefined;
  return new Set(
    once !== undefined && b.variations.includes(once)
      ? finishedShapes(module, b)?.map(({ shape }) => shape)
      : [],
  );
}

export const shaping: FillMode = {
  name: "shaping",
  claims: (module) => hasModeKey("shaping", module),
  build(cx: ModeContext): ModeBoard {
    const board = buttons.build(cx);
    const { render, inputs } = board;
    const { tintSwatch } = render;
    if (tintSwatch === undefined) throw new Error("play shapes: no shape has a color");
    return {
      ...board,
      inputs: {
        ...inputs,
        interpretMove: shapingInput(cx.module, render.origin, inputs.interpretMove),
        input: {
          requestKeys: () => shapeKeys(tintSwatch),
          keyStatus: (b, ui) => shapeStatus(ui, usedShapes(cx, b)),
        },
      },
      start(ui, b) {
        board.start?.(ui, b);
        shapingUi.put(ui, newShapingUi());
      },
      changed(ui, won) {
        const s = shapingUi.of(ui);
        s.stroke = null;
        s.held = null;
        // The finished board shows its shapes, and lights no letter.
        if (s.picked >= 0 && won()) s.picked = -1;
      },
      gesture(b, ui, ds, move, step) {
        const { picked } = shapingUi.of(ui);
        const made = board.gesture(b, ui, ds, move, step);
        // A step is of borders, which a press draws with no shape picked. The
        // player's shape is picked again after it.
        return picked < 0 ? made : [key(BORDERS_KEY), ...made, key(shapeKey(picked))];
      },
    };
  },
};
