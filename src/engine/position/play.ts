/**
 * How a planning game is played, as its compiled module exports it (`play`):
 * the compiler writes the object `satisfies PositionPlay`, so a key the engine
 * does not name is a type error where the module states it.
 */

import type { HintMarkLegend } from "../contract/game.ts";
import type { StatedMenu } from "../game-id/board-menu.ts";
import type { PositionSegment } from "./desc.ts";
import type { PositionDraw } from "./drawings/registry.ts";
import type { PositionGesture } from "./gestures/registry.ts";
import type { PositionParams } from "./params.ts";
import type { Rolls } from "./rolls.ts";

/** A planning game's `play:`, as its compiled module exports it. */
export interface PositionPlay extends PositionParams, StatedMenu {
  readonly boards: StatedMenu["boards"];
  readonly gesture: PositionGesture;
  readonly draw: PositionDraw;
  /** Why no move can be a mistake, in a game whose player marks nothing. */
  readonly noMistakes?: string;
  /** Why the board turned on its side would be another puzzle, in a game
   * whose moves read a direction. */
  readonly noTranspose?: string;
  /** In a game whose player marks that one piece waits on another, that is
   * blocked by it as `blockers` says, which Check compares the marks with:
   * what the controls call a piece, and on a board of places, the layer that
   * is not 0 on a place while its piece is there. */
  readonly waits?: { readonly noun: string; readonly present?: string };
  /** What the status bar calls the boards the player lost, in a game that
   * has a lost position. */
  readonly losses?: string;
  /** What the moves counted are called, one and several, in a game that
   * counts only some of its moves. */
  readonly counted?: readonly [one: string, many: string];
  /** The count of the board the moves score, which the status bar says
   * after the moves, in a game that scores them. */
  readonly score?: string;
  /** What the status bar calls the paths it counts in place of the moves,
   * in a game that counts them. */
  readonly left?: string;
  /** The number setting that says how many moves shuffle the start, in a
   * game whose deal shuffles it. */
  readonly shuffles?: string;
  /** The layer of the pieces that Solve places as the finished board has
   * them, in a game whose planner may find no line of moves. */
  readonly places?: string;
  /** Layers older saves hold and the position no longer has. */
  readonly unusedLayers?: readonly string[];
  /** Whether the cursor wraps round the board's edges. */
  readonly wrap?: true;
  readonly id: readonly PositionSegment[];
  /** The tables a solid's rolls over its tiling fill, in a game that rolls
   * one. */
  readonly rolls?: Rolls;
  /** What each mark of the hint means, in a game that has one. */
  readonly hintMarks?: HintMarkLegend["roles"];
}
