/**
 * The Comlink surface a worker-side puzzle presents to the app.
 *
 * `TsWorkerPuzzle` is its only implementer, and it is a hand-stated interface
 * anyway: the app types the worker as `Remote<PuzzleEngineSurface>`, and
 * `Remote<TsWorkerPuzzle>` would drag the concrete class's whole surface across
 * the worker boundary, so every internal method would read as part of the
 * contract.
 */

import type { Scheme } from "../../engine/contract/color-word.ts";
import type { WayForward } from "../../engine/contract/hint-refusal.ts";
import type { MarkRole } from "../../engine/contract/hint-words.ts";
import type {
  ChangeNotification,
  CheckVerdict,
  Color,
  ConfigDescription,
  ConfigValues,
  CustomParamsEncoding,
  DealtBoard,
  EncodedParams,
  FontInfo,
  KeyLabel,
  Point,
  PresetMenuEntry,
  PuzzleStaticAttributes,
  Rect,
  ReferenceModel,
  Size,
} from "../../engine/contract/types.ts";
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
export interface BoardSurface {
  restartGame(): void;
  undo(): void;
  redo(): void;
  solve(): string | null;
  /** See `EngineCore.playOut`. */
  playOut(): string | null;
  /** See `EngineCore.callouts`. */
  callouts(): readonly (string | null)[];
  /** See `EngineCore.showCallout`. */
  showCallout(index: number | null): void;
  /** Show the current step; with `look`, at first only where to look for it. */
  hint(look?: boolean): string | null;
  /** Whether the displayed step shows only where to look. */
  hintLooking(): boolean;
  /** What the hint shows: the same number while the same step is on display
   * as it was, `null` with none. */
  hintShown(): number | null;
  /** Show the whole of a step shown at where to look. */
  explainHint(): void;
  /** Apply one step of the stored plan in slow motion. `hideAfter` (the
   * Hint-button stepper) hides the plan once the step settles instead of
   * previewing the next step; auto-play leaves it false. */
  executeHint(hideAfter?: boolean): string | null;
  /** What applying the hint does after the refusal `hint` just gave, or `null`
   * where it does nothing. */
  hintWayForward(): WayForward | null;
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
  /** Milliseconds of the animation currently armed (e.g. the slow-motion
   * move `executeHint` just played), or 0 when nothing is animating. The
   * auto-hint loop paces each step by this. */
  currentAnimationMs(): number;
  /** Check the board as Check & save does (`EngineCore.check`), displaying
   * what the check finds. */
  check(): CheckVerdict;

  /** The active game's reference-aid model (inventory checklist with found
   * status), or null when the game has no reference aid. */
  getReference(): ReferenceModel | null;
  /** Spotlight a reference item on the board (or clear it with null). A
   * `UI_UPDATE`-shaped change: repaints but adds no move/history/save. No-op
   * for a game without a reference aid. */
  selectReference(key: string | null): void;

  processKey(key: number): boolean;
  processMouse(point: Point, button: number): boolean;
  /** The open pointer press was canceled (`EngineCore.cancelPress`). */
  cancelPress(): boolean;
  /** Pointer moved over the board with no button down, or left it
   * (`null`). Repaints at most; never a move, never history. */
  processHover(point: Point | null): boolean;

  formatAsText(): string | null;
  saveGame(): Uint8Array<ArrayBuffer>;
}

export interface PuzzleEngineSurface extends BoardSurface {
  readonly puzzleId: string;

  setCallbacks(
    notifyChange: (message: ChangeNotification) => void,
    notifyTimerState: (isActive: boolean) => void,
  ): void;
  getStaticProperties(): PuzzleStaticAttributes;

  /** `fitTo` is the board area and `kept` a board dealt ahead; see
   * `EngineCore.newGame`. */
  newGame(fitTo?: Size, kept?: DealtBoard | null): string | null;
  /** See `EngineCore.dealParams`. */
  dealParams(fitTo?: Size): EncodedParams;
  /** See `EngineCore.dealFoundNone`. */
  dealFoundNone(fitTo?: Size): string;
  /** See `EngineCore.returnToBoardType`. */
  returnToBoardType(): void;
  newGameFromId(id: string): string | null;

  /** Whether the running game tracks the pointer between presses
   * (`Game.hover`). Asked once per game so the app can send no hovers at
   * all for a game that has none. A method rather than a property because
   * this surface crosses Comlink, where a getter would not survive. */
  tracksHover(): boolean;
  requestKeys(): KeyLabel[];

  getParams(): string;
  setParams(params: string): string | null;
  turnParams(params: string): string | null;
  /** The label of an encoded params set; throws when it does not decode. */
  describeParams(params: string): string;
  getPresets(): PresetMenuEntry[];

  getCustomParamsConfig(): ConfigDescription;
  getCustomParams(): ConfigValues;
  setCustomParams(values: ConfigValues): string | null;
  encodeCustomParams(values: ConfigValues): CustomParamsEncoding;

  getPreferencesConfig(): ConfigDescription;
  getPreferences(): ConfigValues;
  setPreferences(values: ConfigValues): void;
  /** As `setPreferences`, with every preference not in `values` put back to its
   * default. */
  replacePreferences(values: ConfigValues): void;
  // No binary preferences form (upstream's `midend_serialize_prefs`): the app
  // persists `ConfigValues` per puzzle through get/setPreferences. A preferences
  // import/export feature should choose its own wire format, not inherit the C's.

  redraw(): void;
  getColorPalette(defaultBackground: Color): Color[];
  /**
   * The authored dark-mode value of each palette index whose token states one.
   * Empty when the palette states nothing of its own.
   */
  darkPalette(defaultBackground: Color): Record<number, Color>;
  size(maxSize: Size): Size;
  preferredSize(): Size;

  loadGame(data: Uint8Array<ArrayBuffer>): string | null;
  /** Hold the solve timer while the page is hidden; see `EngineCore`. */
  setTimerPaused(paused: boolean): void;
  /** Whether the player's system asks for reduced motion; see `EngineCore`. */
  setReducedMotion(reduced: boolean): void;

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

  delete(): void;
}
