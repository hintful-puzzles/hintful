/** The gesture that slides a line (`slide-input.ts`). */

import { click } from "../../input/hint-gesture.ts";
import { arrowOf, asLineSlide, type SlidingMove } from "../line-slide.ts";
import { arrowBorder, middleAt } from "../render.ts";
import { allowedSlides, slideInput } from "../slide-input.ts";
import { COMPILED_ALONE, type GestureKind, SHOWS_NOTHING } from "./gesture.ts";

export const slidesGesture: GestureKind<SlidingMove> = {
  moves: (sliding) => ({ ...COMPILED_ALONE, sliding }),
  make: (gesture, game) => ({
    shown: {
      ...SHOWS_NOTHING,
      // An arrow fills it.
      inset: arrowBorder,
      sliding: { ...allowedSlides(gesture, game), spaceOf: game.spaceOf },
    },
    input: () => slideInput(gesture, game),
    // Each click of the arrow the step fills is one square.
    step: () => (s, _ui, tileSize, m) => {
      const slide = asLineSlide(m);
      if (slide === null) throw new Error("position: a hint slides one line");
      const at = middleAt(arrowBorder, tileSize, arrowOf(slide, s.board));
      return Array.from({ length: Math.abs(slide.by) }, () => click(at));
    },
    press: null,
    // It slides the line the other way.
    secondary: true,
  }),
};
