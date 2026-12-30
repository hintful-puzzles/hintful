/**
 * Worker-side adapter: presents an `EngineCore` (a `Midend`) through the
 * Comlink surface the app's `Puzzle` consumes. A `puzzleId` the registry does
 * not know is unplayable; `catalog-registry.test.ts` guards that in both
 * directions.
 *
 * It lives on the **app** side of the seam, not inside the engine, because an
 * adapter belongs with the thing being adapted *to*: it is the only module that
 * knows both the engine's `EngineCore` and the app's `Drawing` /
 * `PuzzleEngineSurface`, and under the engine it would make the engine import
 * the shell.
 *
 * Custom params and preferences forward to the midend, which builds each config
 * dialog from the game's declarative `paramConfig` / `prefs` and parses the
 * submitted values back. A game that declares neither yields an empty-but-valid
 * config, which is correct for a preset-only game like Flip.
 */

import { transfer } from "comlink";
import type { Scheme } from "../../engine/contract/color-word.ts";
import type { GameDrawing } from "../../engine/contract/game.ts";
import type { WayForward } from "../../engine/contract/hint-refusal.ts";
import type { Played } from "../../engine/contract/played.ts";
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
import type { EngineCore } from "../../engine/midend/midend.ts";
import {
  coveredMarks,
  markAlpha,
  markBox,
  type ReferenceMarks,
  referenceAlpha,
} from "../mark-flash.ts";
import { referenceColors } from "../reference-colors.ts";
import { Drawing } from "./drawing.ts";
import type {
  BoardImage,
  HintReferenceMarks,
  PuzzleEngineSurface,
} from "./engine-surface.ts";
import { TintedDrawing } from "./tinted-drawing.ts";

/** The longer side of the canvas the whole board is drawn on to find what it
 * draws where, at any zoom: fine enough to tell a cursor's thin outline. */
const MINIATURE_PX = 512;

/** The most of an animation, in seconds, that one frame runs it on by, however
 * long the frame before it stood. Applying a hint computes for longer than its
 * move takes to show on a slow phone, and the move was over before a frame of
 * it was painted. */
const MOST_SHOWN_S = 0.05;

/** How long a board is on screen before its target is looked for. */
const TARGET_WAIT_MS = 100;

export class TsWorkerPuzzle implements PuzzleEngineSurface {
  private drawing?: Drawing;
  /** The canvas `Drawing` throws if asked to paint before a palette is
   * installed, and the midend repaints on every transition, the initial one
   * included, which can fire before `setDrawingPalette`. So `redraw()` waits
   * for the palette, which the app sets as part of canvas setup. */
  private paletteReady = false;
  /** The scheme the palette was made for. */
  private scheme: Scheme = "light";
  /** Set while a hint's marks are measured with the inks in other colors,
   * which a repaint the engine asks for then must leave alone. */
  private measuring = false;
  private timerActive = false;
  private lastTimeMs = 0;
  private notifyTimerStateRemote?: (isActive: boolean) => void;

  constructor(
    public readonly puzzleId: string,
    private readonly engine: EngineCore,
  ) {}

  // --- callbacks / lifecycle --------------------------------------

  setCallbacks(
    notifyChange: (message: ChangeNotification) => void,
    notifyTimerState: (isActive: boolean) => void,
  ): void {
    this.notifyTimerStateRemote = notifyTimerState;
    this.engine.setCallbacks(
      (message) => {
        notifyChange(message);
        if (message.type === "game-id-change") this.boardDealt = true;
        this.sendSaveSoon(notifyChange);
        this.findTargetSoon();
      },
      (active) => {
        if (active) this.activateTimer();
        else this.deactivateTimer();
      },
      // Repaint into the canvas this adapter owns; the engine has no Drawing.
      () => this.redraw(),
    );
  }

  /** Whether there is a board to save. */
  private boardDealt = false;
  private saveDue = false;
  private targetWait: ReturnType<typeof setTimeout> | null = null;

  /** Send the board's save once the call that changed it has finished, since
   * what a save holds may change after the notification does. */
  private sendSaveSoon(notifyChange: (message: ChangeNotification) => void): void {
    if (this.saveDue || !this.boardDealt) return;
    this.saveDue = true;
    queueMicrotask(() => {
      this.saveDue = false;
      notifyChange({ type: "save-change", save: this.engine.saveGame() });
    });
  }

  /** Work the board's target out where it came with none, in a task of its own:
   * a search may take a second, and the board is drawn first. */
  private findTargetSoon(wait = TARGET_WAIT_MS): void {
    if (this.targetWait !== null || !this.engine.targetDue()) return;
    this.targetWait = setTimeout(() => {
      this.targetWait = null;
      this.engine.findTarget();
      // Worked on a little at a time, so that a press is answered between.
      this.findTargetSoon(0);
    }, wait);
  }

  getStaticProperties(): PuzzleStaticAttributes {
    return this.engine.getStaticProperties();
  }

  newGame(fitTo?: Size, kept?: DealtBoard | null): string | null {
    return this.engine.newGame(fitTo, kept);
  }
  dealParams(fitTo?: Size): EncodedParams {
    return this.engine.dealParams(fitTo);
  }
  dealFoundNone(fitTo?: Size): string {
    return this.engine.dealFoundNone(fitTo);
  }
  returnToBoardType(): void {
    this.engine.returnToBoardType();
  }
  newGameFromId(id: string, position: Played | null = null): string | null {
    return this.engine.newGameFromId(id, position);
  }
  playedOn(): Played {
    return this.engine.playedOn();
  }
  restartGame(): void {
    this.engine.restartGame();
  }
  undo(): void {
    this.engine.undo();
  }
  redo(): void {
    this.engine.redo();
  }
  solve(): string | null {
    return this.engine.solve();
  }
  playOut(): string | null {
    return this.engine.playOut();
  }
  callouts(): readonly (string | null)[] {
    return this.engine.callouts();
  }
  showCallout(index: number | null): void {
    this.engine.showCallout(index);
  }
  hint(look = false): string | null {
    return this.engine.hint(look);
  }
  hintLooking(): boolean {
    return this.engine.hintLooking();
  }
  hintShown(): number | null {
    return this.engine.hintShown();
  }
  explainHint(): void {
    this.engine.explainHint();
  }
  executeHint(hideAfter = false): string | null {
    return this.engine.executeHint(hideAfter);
  }
  hintWayForward(): WayForward | null {
    return this.engine.hintWayForward();
  }
  hintReferenceMarks(count: number): HintReferenceMarks | null {
    const drawing = this.drawing;
    if (!drawing || !this.paletteReady) return null;
    this.measuring = true;
    try {
      return this.measureMarks(drawing, count);
    } finally {
      this.measuring = false;
    }
  }
  private measureMarks(drawing: Drawing, count: number): HintReferenceMarks {
    // One task, so no frame without a reference's marks is ever shown: an
    // OffscreenCanvas presents what it holds when the worker yields.
    /** The board drawn with each reference's marks hidden in turn, and
     * with all of them. */
    const frames = () => {
      const shown = drawing.pixels();
      const hidden = Array.from({ length: count }, (_, i) => {
        this.engine.hideHintReference(i);
        // A full repaint: a game's cache need not be keyed on every mark it
        // draws, and a skipped frame would read as a reference with none.
        this.engine.forceRedraw(drawing);
        return drawing.pixels().data;
      });
      this.engine.hideHintReference(null);
      return { shown, hidden };
    };
    // A full repaint, as each frame it is compared with is: a game paints its
    // marks, and what it lays over them, every frame, on tiles it may not
    // repaint, so the board as it stands has them drawn over themselves.
    this.engine.forceRedraw(drawing);
    const drawn = frames();
    // A mark in an ink is measured by its coverage, from the inks drawn in
    // white and in black: by its difference it measures faint on content of
    // its own color, and a translucent one, the stripes, heavier than it is
    // drawn. A mark in any other color is measured by its difference. The
    // game's cache is keyed on what it draws, not on the colors, so a full
    // repaint puts each ink on every mark, and the last one restores them.
    const inks = this.engine.hintInkIndices();
    const inInk = (color: string) => {
      drawing.overrideColors(inks, color);
      this.engine.forceRedraw(drawing);
      return frames();
    };
    const white = inInk("#fff");
    const black = inInk("#000");
    // The inks alone, where the board's content covers none of them.
    drawing.showOnly(inks);
    this.engine.forceRedraw(drawing);
    const bare = drawing.pixels().data;
    drawing.overrideColors(inks, null);
    this.engine.forceRedraw(drawing);
    const covered = coveredMarks(bare, white.shown.data, black.shown.data);
    const { width, height } = drawn.shown;
    const refs: ReferenceMarks[] = drawn.hidden.map((hidden, i) => {
      const marks = referenceAlpha(
        { shown: drawn.shown.data, hidden },
        { shown: white.shown.data, hidden: white.hidden[i] },
        { shown: black.shown.data, hidden: black.hidden[i] },
        width,
      );
      return { alpha: marks, box: markBox(marks, width) };
    });
    return transfer(
      {
        width,
        height,
        refs,
        roles: this.engine.hintReferenceRoles(),
        names: this.engine.hintReferenceNames(),
        covered,
      },
      [...refs.map((r) => r.alpha.buffer), covered.buffer],
    );
  }
  keysBox(): Rect | null {
    const at = this.engine.keysActIn();
    return at === "cursor" ? (this.drawnWhere(["cursor"])[0] ?? null) : at;
  }
  hintBoxes(): Rect[] {
    return this.drawnWhere(
      Array.from({ length: this.engine.drawnReferences() }, (_, i) => i),
    );
  }

  /** Where on the whole board each of `parts` is drawn, leaving out those
   * that are not: where a miniature of it differs without the part. */
  private drawnWhere(parts: readonly ("cursor" | number)[]): Rect[] {
    if (!this.drawing || !this.paletteReady || parts.length === 0) return [];
    const size = this.engine.drawnSize();
    const scale = Math.min(1, MINIATURE_PX / Math.max(size.w, size.h));
    const small = this.drawing.miniature(size, scale);
    const frame = (hidden: "cursor" | number | null) => {
      this.engine.drawApart(small, hidden);
      return small.pixels();
    };
    const { data: shown, width } = frame(null);
    return parts.flatMap((part) => {
      const box = markBox(markAlpha(shown, frame(part).data), width);
      return box
        ? [{ x: box.x / scale, y: box.y / scale, w: box.w / scale, h: box.h / scale }]
        : [];
    });
  }
  currentAnimationMs(): number {
    return this.engine.currentAnimationMs();
  }
  check(): CheckVerdict {
    return this.engine.check();
  }
  getReference(): ReferenceModel | null {
    return this.engine.getReference();
  }
  selectReference(key: string | null): void {
    this.engine.selectReference(key);
  }

  // --- input ------------------------------------------------------

  processKey(key: number): boolean {
    return this.engine.processInput(0, 0, key);
  }
  processMouse({ x, y }: Point, button: number): boolean {
    return this.engine.processInput(x, y, button);
  }
  cancelPress(): boolean {
    return this.engine.cancelPress();
  }
  dragAddsNothing(from: Point, to: Point, button: number): boolean {
    return this.engine.dragAddsNothing(from, to, button);
  }
  tracksHover(): boolean {
    return this.engine.tracksHover;
  }
  processHover(point: Point | null): boolean {
    return this.engine.processHover(point);
  }
  requestKeys(): KeyLabel[] {
    return this.engine.requestKeys();
  }

  // --- params / presets -------------------------------------------

  getParams(): string {
    return this.engine.getParams();
  }
  setParams(params: string): string | null {
    return this.engine.setParams(params);
  }
  turnParams(params: string): string | null {
    return this.engine.turnParams(params);
  }
  getPresets(): PresetMenuEntry[] {
    return this.engine.getPresets();
  }

  getCustomParamsConfig(): ConfigDescription {
    return this.engine.getCustomParamsConfig();
  }
  getCustomParams(): ConfigValues {
    return this.engine.getCustomParams();
  }
  setCustomParams(values: ConfigValues): string | null {
    return this.engine.setCustomParams(values);
  }
  describeParams(params: string): string {
    return this.engine.describeParams(params);
  }
  encodeCustomParams(values: ConfigValues): CustomParamsEncoding {
    return this.engine.encodeCustomParams(values);
  }
  getPreferencesConfig(): ConfigDescription {
    return this.engine.getPreferencesConfig();
  }
  getPreferences(): ConfigValues {
    return this.engine.getPreferences();
  }
  setPreferences(values: ConfigValues): void {
    this.engine.setPreferences(values);
  }
  replacePreferences(values: ConfigValues): void {
    this.engine.replacePreferences(values);
  }

  // --- rendering --------------------------------------------------

  getColorPalette(): Color[] {
    return this.engine.getColorPalette();
  }

  darkPalette(): Record<number, Color> {
    return this.engine.darkPalette();
  }
  /** The space the board on the screen was last sized for. */
  private space: Size | null = null;

  size(maxSize: Size): Size {
    this.space = maxSize;
    return this.engine.size(maxSize);
  }
  preferredSize(): Size {
    return this.engine.preferredSize();
  }
  formatAsText(): string | null {
    return this.engine.formatAsText();
  }

  // --- save / load ------------------------------------------------

  loadGame(data: Uint8Array): string | null {
    return this.engine.loadGame(data);
  }
  saveGame(): Uint8Array<ArrayBuffer> {
    const data = this.engine.saveGame();
    return transfer(data, [data.buffer]);
  }

  setTimerPaused(paused: boolean): void {
    // A hidden page gets no animation frames, so a loop that stayed armed for
    // an animation would hand the whole hidden interval to the first frame
    // after resuming, and the clock would count it.
    if (!paused) this.lastTimeMs = self.performance.now();
    this.engine.setTimerPaused(paused);
  }

  setReducedMotion(reduced: boolean): void {
    this.engine.setReducedMotion(reduced);
  }

  // --- drawing ----------------------------------------------------

  attachCanvas(canvas: OffscreenCanvas, fontInfo: FontInfo): void {
    this.drawing = new Drawing(canvas, fontInfo);
    // A browser may drop the canvas's context, as a phone's does behind another
    // app, and give it back blank with its scale and origin gone, while the
    // drawstate still says every tile is painted. So it is sized anew.
    canvas.addEventListener("contextrestored", () => {
      if (this.sized !== null) this.resizeDrawing(...this.sized);
    });
  }
  /** What the canvas was last sized to, by {@link resizeDrawing}. */
  private sized: [size: Size, dpr: number, origin: Point] | null = null;
  deleteDrawing(): void {
    this.drawing = undefined;
  }
  detachCanvas(): void {
    this.sized = null;
    this.drawing?.resize(1, 1, 1);
  }
  resizeDrawing({ w, h }: Size, dpr: number, origin: Point): void {
    if (!this.drawing) throw new Error("resizeDrawing: no canvas attached");
    this.sized = [{ w, h }, dpr, origin];
    // `Drawing.resize` sets `canvas.width`/`height`, which under `{alpha:false}`
    // resets the backing store to opaque black, so every tile the game's
    // `redraw` has cached is gone. `canvasCleared` drops the drawstate, and the
    // `redraw` after it lays the ground and lets the game paint from scratch.
    // It is in this task, not the app's next message: the canvas presents what
    // it holds when the worker yields, and a pan would flash black.
    this.drawing.resize(w, h, dpr, origin);
    this.engine.canvasCleared();
    this.redraw();
  }
  setDrawingPalette(colors: string[], scheme: Scheme): void {
    if (!this.drawing) throw new Error("setDrawingPalette: no canvas attached");
    this.scheme = scheme;
    const firstInstall = !this.paletteReady && colors.length > 0;
    if (colors.length > 0) this.paletteReady = true;
    // `setPalette` returns true only when an already-installed palette was
    // replaced (light/dark toggle), which leaves any game's per-tile cache keyed
    // against the old palette: repaint from a fresh drawstate, as upstream's
    // `webapp.cpp` did (`setDrawingPalette → forceRedraw()`).
    if (this.drawing.setPalette(colors)) {
      this.forceRedraw();
      return;
    }
    // **The first install must also repaint.** `redraw()` drops every repaint
    // requested before the palette arrives, and the midend requests one on the
    // *initial* game transition, a race the game usually loses when generation
    // is fast. Nothing else re-issues it, so a deep link to a non-default type
    // (`/loopy?type=5x4t9dh`) left the canvas blank until some unrelated event
    // forced a repaint.
    if (firstInstall) this.forceRedraw();
  }
  async getImage(
    space: Size,
    dpr: number,
    count: number,
    options?: ImageEncodeOptions,
  ): Promise<BoardImage> {
    const onScreen = this.drawing;
    if (!onScreen) throw new Error("getImage: no canvas attached");
    // All of the drawing is one task, and only the encoding after it waits: the
    // engine is at the image's tile size until the screen's is put back.
    const shownIn = this.space;
    const whole = onScreen.offscreen(this.engine.size(space), dpr);
    let marks: HintReferenceMarks | null = null;
    // In place of the screen's, so that a repaint the engine asks for while
    // the marks are measured is not drawn on the screen at this tile size.
    this.drawing = whole;
    try {
      this.forceRedraw();
      if (count > 0) marks = this.hintReferenceMarks(count);
    } finally {
      this.drawing = onScreen;
      this.engine.size(shownIn ?? space);
      this.forceRedraw();
    }
    return { image: await whole.getImage(options), marks };
  }
  redraw(): void {
    if (this.drawing && this.paletteReady)
      this.engine.redraw(this.tinting(this.drawing));
  }

  /** `drawing`, or one that draws on it the marks a move is carrying off in
   * the colors of their references. The frames that tell those marks apart
   * are drawn only where a color is not the ink's own. */
  private tinting(drawing: Drawing): GameDrawing {
    const moved = this.measuring ? [] : this.engine.movedMarks();
    if (moved.length === 0) return drawing;
    const colors = referenceColors(
      this.engine.hintReferenceNames(),
      this.engine.hintReferenceRoles(),
      this.scheme,
    );
    const tinted = moved.filter((i) => colors[i]?.inkOwn === false);
    if (tinted.length === 0) return drawing;
    const inks = this.engine.hintInkIndices();
    return new TintedDrawing(
      drawing,
      this.engine.markCalls(tinted),
      colors.map((c) => c?.hex ?? null),
      (color) => drawing.overrideColors(inks, color),
    );
  }

  /** A full repaint with the per-game drawstate dropped, for a palette's first
   * install or its replacement: a plain `engine.redraw` would honor a cache
   * keyed against the old palette, or one built before any palette. Not on
   * `PuzzleEngineSurface`: the app's own redraw path is `redraw()`. */
  private forceRedraw(): void {
    if (this.drawing && this.paletteReady)
      this.engine.forceRedraw(this.tinting(this.drawing));
  }

  // --- timer ------------------------------------------------------

  private onAnimationFrame = (timestampMs: number): void => {
    if (this.timerActive) {
      const passed = (timestampMs - this.lastTimeMs) / 1000;
      this.engine.timer(passed, Math.min(passed, MOST_SHOWN_S));
      this.lastTimeMs = timestampMs;
      self.requestAnimationFrame(this.onAnimationFrame);
    }
  };

  private activateTimer(): void {
    if (!this.timerActive) {
      this.timerActive = true;
      this.lastTimeMs = self.performance.now();
      this.notifyTimerStateRemote?.(true);
      self.requestAnimationFrame(this.onAnimationFrame);
    }
  }
  private deactivateTimer(): void {
    if (this.timerActive) {
      this.timerActive = false;
      this.notifyTimerStateRemote?.(false);
    }
  }

  delete(): void {
    if (this.targetWait !== null) clearTimeout(this.targetWait);
    this.engine.delete();
    this.deleteDrawing();
  }
}
