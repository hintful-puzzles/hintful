/**
 * An extra's input on a board of buttons (`buttons/buttons.ts`), whose verbs
 * act on what is pressed: what it takes of a press or a key before the verbs
 * do, and the drag it has in place of theirs. What `typed-extra.ts` is to a
 * board of numbers.
 */

import type { UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import type { Sweep, TargetGeometry, TargetVerbs } from "../input/target-verb.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillPlay, FillUi, TwoValued } from "./play.ts";
import type { Button } from "./square-click.ts";

/** What a fill game's input reads of its draw state. */
export interface Tiled {
  readonly tileSize: number;
}

/** What an extra's input is built on: the board's module, its verbs, which
 * a click is, and how far in from the canvas's top and left it is drawn. */
export interface ButtonsOn<D> {
  readonly module: FillModule;
  readonly play: TwoValued;
  readonly verbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>;
  readonly origin: (tileSize: number, board: FillBoard) => number;
}

export interface ButtonInput<D> {
  /** What the button does: an edit, `UI_UPDATE`, `null` where it takes the
   * button and nothing happens, or `"pass"` where it is not its own, which
   * the verbs then take. */
  interpret(
    b: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null | "pass";
  /** The edit releasing its drag where it is now would make, `null` where it
   * would make none. */
  pending?(b: FillBoard, ui: FillUi): Edit | null;
  /** The hint's gesture for the step `move`, or `null` where its own input
   * does not make the step's board. */
  gesture?(b: FillBoard, ui: FillUi, ds: D, move: Edit): PointerAction[] | null;
}

/** The targets an extra adds to an answer on the edges, each holding a mark of
 * its own: a press, the cursor and the verbs take one as they take an edge. */
export interface ButtonTargets {
  /** The edges and its own, on a board drawn `origin` in. */
  geometry<D extends Tiled>(
    origin: (tileSize: number, board: FillBoard) => number,
  ): TargetGeometry<FillBoard, FillUi, D, Point>;
  /** What target `t` of its own holds, `null` where `t` is an edge. */
  held(b: FillBoard, t: Point): number | null;
  /** Its target `t` set to `v`, `null` where that changes nothing or the board
   * refuses it. */
  set(module: FillModule, b: FillBoard, t: Point, v: number): Edit | null;
  /** What `button` does at one, as its verb's words end. */
  does(play: FillPlay, button: Button): string;
  /** What the sweep along the edges is where they are not all there is;
   * `edges` is how it takes an edge. */
  sweep<D extends Tiled>(
    module: FillModule,
    origin: (tileSize: number, board: FillBoard) => number,
    edges: Required<Pick<Sweep<FillBoard, D, Point>, "within" | "middle">>,
  ): Partial<Sweep<FillBoard, D, Point>>;
  /** Those of its own a hint's step `move` clicks. */
  clicks(b: FillBoard, move: Edit): readonly Point[];
}

export interface ButtonExtra {
  /** The Controls paragraph's sentences about its drag, which a board has in
   * place of the verbs' own. */
  readonly drags?: string;
  readonly targets?: ButtonTargets;
  input<D extends Tiled>(on: ButtonsOn<D>): ButtonInput<D>;
}
