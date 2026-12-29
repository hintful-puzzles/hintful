/**
 * The Comlink surface a worker-side puzzle presents to the app.
 *
 * `TsWorkerPuzzle` is its only implementer, and it is a stated interface
 * anyway: the app types the worker as `Remote<PuzzleEngineSurface>`, and
 * `Remote<TsWorkerPuzzle>` would drag the concrete class's whole surface across
 * the worker boundary, so every internal method would read as part of the
 * contract. What the adapter only passes on is picked from `EngineCore`, which
 * documents it; what it does itself is declared here.
 */

import type { Scheme } from "../../engine/contract/color-word.ts";
import type { MarkRole } from "../../engine/contract/hint-words.ts";
import type {
  ChangeNotification,
  FontInfo,
  Point,
  PuzzleStaticAttributes,
  Rect,
  Size,
} from "../../engine/contract/types.ts";
import type { EngineCore } from "../../engine/midend/midend.ts";
import type { ReferenceMarks } from "../mark-flash.ts";

/** Each reference's marks on a canvas of `width` by `height` pixels, which
 * may show only some of them or none; the role each reference names them in
 * and which marks it names (`EngineCore.hintReferenceNames`), wherever they
 * are; and how much of each pixel the game's content covers of them
 * (`coveredMarks`). */
export interface HintReferenceMarks {
  readonly width: number;
  readonly height: number;
  readonly refs: readonly ReferenceMarks[];
  readonly roles: readonly MarkRole[];
  readonly names: readonly string[];
  readonly covered: Uint8ClampedArray<ArrayBuffer>;
}

/** A picture of the whole board, and the hint's marks measured on it. */
export interface BoardImage {
  readonly image: Blob;
  readonly marks: HintReferenceMarks | null;
}

/**
 * The methods that read or act on **the board in play**, and so have nothing
 * to answer before the first board exists: the midend holds no state then, and
 * a game handed none throws from inside its own code.
 *
 * Apart from the rest of the surface so that the app holds the two as two
 * types (`Puzzle.board`): a method declared here cannot be called without
 * waiting for the first board, and the compiler says so.
 */
export interface BoardSurface
  extends Pick<
    EngineCore,
    | "restartGame"
    | "undo"
    | "redo"
    | "solve"
    | "playOut"
    | "callouts"
    | "showCallout"
    | "hint"
    | "hintLooking"
    | "hintShown"
    | "explainHint"
    | "executeHint"
    | "hintWayForward"
    | "currentAnimationMs"
    | "check"
    | "getReference"
    | "selectReference"
    | "cancelPress"
    | "dragAddsNothing"
    | "processHover"
    | "formatAsText"
    | "playedOn"
    | "saveGame"
  > {
  /** The marks of each of the first `count` references of the displayed
   * hint's words on the canvas (`markAlpha`), the canvas left as it was;
   * `null` with no canvas. */
  hintReferenceMarks(count: number): HintReferenceMarks | null;
  /** Where the keys act on the whole board as it is drawn, in or out of
   * sight; `null` while that is nowhere. The canvas is left as it was. */
  keysBox(): Rect | null;
  /** Where each reference of the hint shown has its marks, as
   * {@link keysBox}, leaving out those with none drawn. */
  hintBoxes(): Rect[];

  processKey(key: number): boolean;
  processMouse(point: Point, button: number): boolean;
}

export interface PuzzleEngineSurface
  extends BoardSurface,
    Pick<
      EngineCore,
      | "newGame"
      | "dealParams"
      | "dealFoundNone"
      | "returnToBoardType"
      | "newGameFromId"
      | "requestKeys"
      | "getParams"
      | "setParams"
      | "turnParams"
      | "describeParams"
      | "getPresets"
      | "getCustomParamsConfig"
      | "getCustomParams"
      | "setCustomParams"
      | "encodeCustomParams"
      | "getPreferencesConfig"
      | "getPreferences"
      // No binary preferences form (upstream's `midend_serialize_prefs`): the
      // app persists `ConfigValues` per puzzle through get/setPreferences. A
      // preferences import/export feature should choose its own wire format,
      // not inherit the C's.
      | "setPreferences"
      | "replacePreferences"
      | "getColorPalette"
      | "darkPalette"
      | "size"
      | "preferredSize"
      | "setTimerPaused"
      | "setReducedMotion"
      | "delete"
    > {
  readonly puzzleId: string;

  setCallbacks(
    notifyChange: (message: ChangeNotification) => void,
    notifyTimerState: (isActive: boolean) => void,
  ): void;
  getStaticProperties(): PuzzleStaticAttributes;

  /** Whether the running game tracks the pointer between presses
   * (`Game.hover`). Asked once per game so the app can send no hovers at
   * all for a game that has none. A method rather than a property because
   * this surface crosses Comlink, where a getter would not survive. */
  tracksHover(): boolean;

  redraw(): void;

  loadGame(data: Uint8Array<ArrayBuffer>): string | null;

  attachCanvas(canvas: OffscreenCanvas, fontInfo: FontInfo): void;
  deleteDrawing(): void;
  detachCanvas(): void;
  /** Size the canvas to show the `size` part of the board at `origin`, and
   * repaint it in the same task, so no frame shows it cleared. */
  resizeDrawing(size: Size, dpr: number, origin: Point): void;
  /** Draw in `colors`, the palette made for `scheme`, and in the colors a
   * hint's references have in that scheme. */
  setDrawingPalette(colors: string[], scheme: Scheme): void;
  /** The whole board drawn to fit `space`, whatever part of it the canvas
   * shows at whatever size, with the marks of the displayed hint's first
   * `count` references measured on it. */
  getImage(
    space: Size,
    dpr: number,
    count: number,
    options?: ImageEncodeOptions,
  ): Promise<BoardImage>;
}
