/** The boards whose shapes are laid: a board of borders, over which the player
 * also writes the shapes' letters (`play.shapes`), and a shaded board whose parts
 * hold a piece each (`play.pieces`). */

import type { HintStep } from "../../contract/game.ts";
import { click, drag, key, type PointerAction } from "../../input/hint-gesture.ts";
import type { FillBoard } from "../board.ts";
import { buttons } from "../buttons/mode.ts";
import { squareAtPoint, targetsOf } from "../edge-target.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import { spaceOf } from "../space.ts";
import { finishedShapes, shapesDrawing } from "./draw.ts";
import { lettersShown, shapingHint } from "./hint.ts";
import { BACK_KEY, shapeKey, shapeKeys, shapeStatus, shapingInput } from "./input.ts";
import type { Laying } from "./laying.ts";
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

/** The squares a step asks a letter on, and its shape; `null` where it asks for
 * the answer itself: edges, or squares on a shaded board. */
function lettersAsked(
  module: ModeContext["module"],
  b: FillBoard,
  step: Pick<HintStep<unknown, unknown, string>, "highlights">,
): { readonly shape: number; readonly squares: readonly number[] } | null {
  if (module.answerSort !== "edge") return null;
  const targets = targetsOf(step);
  const squares = targets.map((t) => squareAtPoint(b.w, t));
  return targets.length === 0 || squares.some((c) => c < 0)
    ? null
    : { shape: targets[0].value - 1, squares };
}

/** Ways over the squares `asked`, each side by side all along: one may go back
 * over them, and over the squares already of their letter (`held`), since a
 * stroke changes neither. A tap each would not do, as one joined to another by
 * the player's own marks is lettered with it. Squares nothing joins yet (two
 * corners of a U) are on ways of their own. */
function waysOver(
  module: ModeContext["module"],
  b: FillBoard,
  asked: readonly number[],
  held: (c: number) => boolean,
): number[][] {
  const { adj4 } = spaceOf(module, b);
  const left = new Set(asked);
  const ways: number[][] = [];
  for (const from of asked) {
    if (!left.has(from)) continue;
    const seen = new Set<number>();
    const way: number[] = [];
    let end = 0;
    const visit = (c: number): void => {
      seen.add(c);
      way.push(c);
      if (left.delete(c)) end = way.length;
      for (const next of adj4[c]) {
        if (seen.has(next) || !(asked.includes(next) || held(next))) continue;
        visit(next);
        way.push(c);
      }
    };
    visit(from);
    ways.push(way.slice(0, end));
  }
  return ways;
}

/** The strokes that pencil a shape's letter on `squares`, of a board drawn from
 * `origin`: a tap where one is on a single square. */
function strokesOver(
  module: ModeContext["module"],
  b: FillBoard,
  { shape, squares }: { readonly shape: number; readonly squares: readonly number[] },
  [origin, tileSize]: readonly [number, number],
): PointerAction[] {
  const middle = (c: number): number => Math.floor(origin + tileSize * (c + 0.5));
  const at = (c: number) => ({ x: middle(c % b.w), y: middle(Math.floor(c / b.w)) });
  const shown = lettersShown(module, b);
  return waysOver(module, b, squares, (c) => shown[c] === shape + 1).map((way) =>
    way.length === 1
      ? click(at(way[0]))
      : drag(at(way[0]), at(way[way.length - 1]), {
          through: way.slice(1, -1).map(at),
        }),
  );
}

/** `made` with `shape` picked, none for -1, and what the player had picked
 * picked again after it. */
function withShape(
  laying: Laying,
  picked: number,
  shape: number,
  made: readonly PointerAction[],
): readonly PointerAction[] {
  const pick = (s: number) => key(s < 0 ? BACK_KEY : shapeKey(laying, s));
  return picked === shape ? made : [pick(shape), ...made, pick(picked)];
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
    const { grid, inputs } = board;
    if (grid === undefined) throw new Error(`${name}: not on the shared grid`);
    return {
      ...board,
      inputs: {
        ...inputs,
        interpretMove: shapingInput(cx.module, grid.origin, inputs.interpretMove),
        input: {
          requestKeys: () => shapeKeys(laying, grid.tintSwatch),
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
        const letters = lettersAsked(cx.module, b, step);
        if (letters !== null) {
          const from = [grid.origin(ds.tileSize, b), ds.tileSize] as const;
          const made = strokesOver(cx.module, b, letters, from);
          return withShape(laying, picked, letters.shape, made);
        }
        const made = board.gesture(b, ui, ds, move, step);
        // A step is of the board of buttons, pressed with no shape picked. The
        // player's shape is picked again after it.
        return withShape(laying, picked, -1, made);
      },
    };
  },
});

export const shaping: FillMode = { ...laidBy("shaping"), ladderHint: shapingHint };
export const pieces = laidBy("pieces");
