import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  type GridCursor,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import {
  beginSweep,
  endSweep,
  sweepTo,
  type TargetGeometry,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { NoteTakingUi } from "../mechanics/note-taking-cell.ts";
import type { FillBoard } from "./board.ts";
import type { CyclesInput } from "./cycles.ts";
import type { Edit } from "./edit.ts";
import type { FillMove } from "./notes.ts";
import type { FillUi } from "./play.ts";

/** A board's presses round its cycles, with a drag on from one. */
export interface CycleDrag<C, D> {
  /** A press round the cycles at `at`, which opens a drag on from it; `null`
   * where the press is the selection's. */
  press(
    b: FillBoard<C>,
    ui: FillUi,
    at: Point | null,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** A drag's next press where a press opened one, and a release ending it;
   * `null` where the drag passes over nothing it takes. */
  drag(b: FillBoard<C>, ui: FillUi, ds: D, p: Point, button: number): FillMove | null;
}

/**
 * The drag over `cycles`: a drag on from a press goes on pressing each square
 * that held what the pressed one held, its notes with its value (upstream
 * Magnets' drag).
 */
export function cycleDrag<C, D>(
  cycles: CyclesInput<C>,
  geometry: TargetGeometry<FillBoard<C>, { cursor: GridCursor }, D, Point>,
  noteTaking: (ui: FillUi) => NoteTakingUi,
): CycleDrag<C, D> {
  const verbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, FillMove> = {
    geometry,
    sweep: {
      holds: (b, t) => {
        const c = t.y * b.w + t.x;
        return `${b.values[c]}/${b.pencil?.[c] ?? 0}`;
      },
    },
    primary: {
      does: "go round its cycle",
      apply: (b, t, ui) => cycles.press(b, noteTaking(ui), t, LEFT_BUTTON),
    },
    secondary: {
      does: "go round its cycle",
      apply: (b, t, ui) => cycles.press(b, noteTaking(ui), t, RIGHT_BUTTON),
    },
  };
  return {
    press(b, ui, at, p, button) {
      const made = cycles.press(b, noteTaking(ui), at, button);
      if (made !== null && made !== UI_UPDATE && at !== null)
        beginSweep(verbs, b, ui, at, { button, at: p, applied: true });
      return made;
    },
    drag(b, ui, ds, p, button) {
      if (isMouseDrag(button)) return sweepTo(verbs, b, ui, ds, p);
      if (isMouseRelease(button)) endSweep(ui);
      return null;
    },
  };
}
