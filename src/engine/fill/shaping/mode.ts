/** The boards whose shapes are laid: a board of borders, over which the player
 * also writes the shapes' letters (`play.shapes`), and a shaded board whose parts
 * hold a piece each (`play.pieces`). */

import { key } from "../../input/hint-gesture.ts";
import type { FillBoard } from "../board.ts";
import { buttons } from "../buttons/mode.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import { finishedShapes, shapesDrawing } from "./draw.ts";
import { BACK_KEY, shapeKey, shapeKeys, shapeStatus, shapingInput } from "./input.ts";
import { layingOf } from "./layings.ts";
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

/** The mode that reads the key `name` is of, its shapes laid as
 * {@link layingOf} says. */
const laidBy = (name: "shaping" | "pieces"): FillMode => ({
  name,
  claims: (module) => hasModeKey(name, module),
  build(cx: ModeContext): ModeBoard {
    const own = shapesDrawing(cx.module);
    const board = buttons.build({ ...cx, look: { ...cx.look, own } });
    const laying = layingOf(cx.module);
    const { render, inputs } = board;
    const { tintSwatch } = render;
    if (tintSwatch === undefined) throw new Error(`${name}: no shape has a color`);
    return {
      ...board,
      inputs: {
        ...inputs,
        interpretMove: shapingInput(cx.module, render.origin, inputs.interpretMove),
        input: {
          requestKeys: () => shapeKeys(laying, tintSwatch),
          keyStatus: (b, ui) => shapeStatus(laying, ui, usedShapes(cx, b)),
        },
      },
      start(ui, b) {
        board.start?.(ui, b);
        shapingUi.put(ui, newShapingUi(laying));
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
        // A step is of the board of buttons, pressed with no shape picked. The
        // player's shape is picked again after it.
        return picked < 0
          ? made
          : [key(BACK_KEY), ...made, key(shapeKey(laying, picked))];
      },
    };
  },
});

export const shaping = laidBy("shaping");
export const pieces = laidBy("pieces");
