import { consume } from "@lit/context";
import { ResizeController } from "@lit-labs/observers/resize-controller.js";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { currentColorScheme } from "../../color-scheme.ts";
import type { Scheme } from "../../engine/contract/color-word.ts";
import type { FontInfo, Point, Size } from "../../engine/contract/types.ts";
import {
  colorToOKLCH,
  cssColorToOKLCH,
  isGrayChroma,
  oklchToColor,
  oklchToCSSColor,
  tintGrays,
} from "../../utils/color.ts";
import { throttle } from "../../utils/timing.ts";
import {
  AT_REST,
  type BoardView,
  clampZoom,
  drawnPart,
  gestured,
  MIN_ZOOM,
  middleOf,
  outrunsDrawn,
  type Preview,
  panToShow,
  previewed,
  remaining,
  resizedAbout,
  togetherOrFirst,
  viewAt,
} from "../main/board-view.ts";
import { computeAvailableCanvasSize } from "../main/canvas-sizing.ts";
import { puzzleContext } from "../main/contexts.ts";
import { darkModePalette } from "../main/dark-palette.ts";
import { HINT_FLASH_MS } from "../main/hint-presentation.ts";
import type { Puzzle } from "../main/puzzle.ts";
import { tinted } from "../mark-flash.ts";
import type { HintReferenceMarks } from "../worker/engine-surface.ts";

/** How much of the board to show past what it is panned to, in CSS pixels. */
const SHOWN_MARGIN_PX = 24;

/**
 * The `<puzzle-view>` component renders a puzzle using the drawing API.
 * It must be used within a puzzle-context component, and handles no input:
 * `<puzzle-view-interactive>` adds that.
 */
@customElement("puzzle-view")
export class PuzzleView extends SignalWatcher(LitElement) {
  /**
   * Maximum scale to stretch the puzzle beyond its preferred size.
   * Set to "1" to limit puzzle to preferred size or smaller.
   * Default: no limit (will fill available space).
   */
  @property({ type: Number, attribute: "max-scale" })
  maxScale: number = Number.POSITIVE_INFINITY;

  @consume({ context: puzzleContext, subscribe: true })
  @state()
  protected puzzle?: Puzzle;

  @state()
  protected renderedPuzzleGameId: string | null = null;

  @state()
  protected renderedPuzzleParams: string | null = null;

  @state()
  protected renderedColorScheme?: Scheme;

  @state()
  protected renderedHintFlashing: number | null = null;

  @state()
  protected renderedHintMarks: HintReferenceMarks | null = null;

  @state()
  protected renderedHintShown: number | null = null;

  @state()
  protected renderedKeysTaken = 0;

  @state()
  protected renderedHintMoved: readonly number[] = [];

  /** The marks of a flashing reference of the hint's words, over the board. */
  private flashCanvas: HTMLCanvasElement | null = null;
  /** Every reference's marks in its own color (`hintReferenceColorsIn`). */
  private colorCanvas: HTMLCanvasElement | null = null;

  @query("[part=content]")
  protected contentPart?: HTMLElement;

  @query("[part=puzzle]")
  protected puzzlePart?: HTMLElement;

  @query("#canvasPlaceholder")
  protected canvasPlaceholder?: HTMLElement;

  protected resizeController = new ResizeController(this, {
    // Throttle to at least the canvas size transition time,
    // to avoid multiple resizes while resizing.
    callback: throttle(() => this.resize(), 100),
  });

  protected override willUpdate(_changedProperties: Map<string, unknown>) {
    // Since lit signals doesn't yet support effects on reactive properties, copy the
    // puzzle's reactive currentGameId and currentParams into local reactive state.
    // If they have changed, this will cause "effects" via updated().
    this.renderedPuzzleGameId = this.puzzle?.currentGameId ?? null;
    this.renderedPuzzleParams = this.puzzle?.currentParams ?? null;
    this.renderedColorScheme = currentColorScheme.get();
    this.renderedHintFlashing = this.puzzle?.hintFlashing ?? null;
    this.renderedHintMarks = this.puzzle?.hintMarks ?? null;
    this.renderedHintShown = this.puzzle?.hintShown ?? null;
    this.renderedKeysTaken = this.puzzle?.keysTaken ?? 0;
    this.renderedHintMoved = this.puzzle?.hintMovedMarks ?? [];
  }

  protected override updated(changedProperties: Map<string, unknown>) {
    if (
      changedProperties.has("renderedHintMarks") ||
      changedProperties.has("renderedHintMoved") ||
      changedProperties.has("renderedColorScheme")
    )
      this.showHintColors();
    if (
      changedProperties.has("renderedHintFlashing") ||
      (changedProperties.has("renderedHintMarks") && this.renderedHintFlashing !== null)
    )
      this.showHintFlash();
    if (this.flashCanvas)
      this.flashCanvas.style.visibility = this.flashMoved() ? "hidden" : "";
    if (changedProperties.has("renderedKeysTaken")) void this.bringIntoView("keys");
    if (changedProperties.has("renderedHintShown") && this.renderedHintShown !== null)
      void this.bringIntoView("hint");
    if (changedProperties.has("puzzle") && this.canvas) {
      // Changing Puzzle: any existing canvas belongs to another (probably deleted) worker.
      this.destroyCanvas();
    }
    if (changedProperties.has("puzzle") && this.puzzlePart) {
      // A new Puzzle deals its first board before any resize reaches it.
      this.puzzle?.setBoardArea(this.getAvailableCanvasSize());
    }

    void this.updateBoard(changedProperties);
  }

  /** Make, size or repaint the canvas for what changed: each a round trip to
   * the worker. */
  private async updateBoard(changedProperties: Map<string, unknown>) {
    if (!this.canvas && this.puzzle && this.puzzle.currentGameId) {
      await this.createCanvas();
    } else if (this.puzzle && this.canvasReady) {
      let needsResize = false;
      let needsRedraw = false;
      // Another board starts fitted. (Start over keeps the id, and the zoom.)
      const fit = changedProperties.has("renderedPuzzleGameId");

      if (changedProperties.has("renderedColorScheme")) {
        await this.updateColorPalette(); // forces redraw
      }

      if (
        changedProperties.has("maxScale") ||
        changedProperties.has("renderedPuzzleParams")
      ) {
        // Changing game params may alter desired canvas size.
        // (Since game id has probably also changed, we'll redraw either way.)
        needsResize = true;
      }

      if (changedProperties.has("renderedPuzzleGameId")) {
        if (changedProperties.get("renderedPuzzleGameId") === null) {
          // First game rendered; need resize before redraw.
          needsResize = true;
        }
        // Else current size should be fine, once fitted. Need to draw the new
        // game either way.
        needsRedraw = true;
      }

      if (needsResize || fit) {
        if (await this.resize(fit)) {
          needsRedraw = false;
        }
      }
      if (needsRedraw) {
        await this.puzzle.redraw();
      }
    }
  }

  override connectedCallback() {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this.redrawWhenVisible);
    window.addEventListener("focus", this.redrawWhenVisible);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this.redrawWhenVisible);
    window.removeEventListener("focus", this.redrawWhenVisible);
  }

  protected contentTabIndex: string | typeof nothing = nothing;

  /*
   * The game's status line and the hint's explanation are not drawn here: the
   * rail (and, on a phone, the bar above it) gives each one home, beside the
   * control it belongs to. Nothing in `content` may reserve a width of its own:
   * a banner reserving `max(board, 34rem)` made it twice the width of a 390px
   * phone (and see `computeAvailableCanvasSize` for the sizing loop).
   */

  /** What the board is called, to a player who cannot see it. */
  private get boardName(): string | null {
    return this.puzzle ? `${this.puzzle.displayName} board` : null;
  }

  private newBoardCanvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", this.boardName ?? "Puzzle board");
    canvas.setAttribute("aria-describedby", "boardStatus");
    return canvas;
  }

  protected override render() {
    // The wrapper is named only where it takes focus.
    const focusable = this.contentTabIndex !== nothing;
    return html`
      <div
        part="content"
        tabindex=${this.contentTabIndex}
        role=${focusable ? "group" : nothing}
        aria-label=${(focusable && this.boardName) || nothing}
      >
        ${this.renderPuzzle()}
        ${this.renderLoadingIndicator()}
        <!-- The status line is drawn outside this shadow root, where the
             canvas cannot point at it, so the canvas is described by a copy. -->
        <span id="boardStatus" hidden>${this.puzzle?.statusbarText}</span>
      </div>
    `;
  }

  protected renderPuzzle() {
    return html`
      <div part="puzzle">
        ${this.renderCanvas()}
      </div>
    `;
  }

  protected renderCanvas() {
    return html`<div id="canvasPlaceholder"></div>`;
  }

  protected renderLoadingIndicator() {
    const classes = classMap({
      loading:
        !this.puzzle?.currentGameId || this.puzzle.generatingGame || !this.canvasReady,
    });
    return html`
      <div id="loadingIndicator" class=${classes}>
        <slot name="loading"></slot>
      </div>
    `;
  }

  protected redrawWhenVisible = async () => {
    // Try to work around a Safari issue (?) where the onscreen canvas
    // is randomly blank after the tab has been hidden/occluded or the app
    // is resuming. The offscreen canvas has the correct content, but it
    // isn't mirrored onscreen. (Although it seems Safari specific, redrawing
    // on activation doesn't hurt in other browsers.) A context lost
    // meanwhile is the worker's to mend, as it is restored (`attachCanvas`).
    if (document.visibilityState === "visible") {
      await this.redraw();
    }
  };

  async redraw() {
    if (this.canvas && this.canvasReady) {
      await this.puzzle?.redraw();
    }
  }

  protected minPuzzleDimension = 64;

  protected getAvailableCanvasSize(): Size {
    // Read the live layout (canvas/placeholder may not reflect boardView yet)
    // and delegate the arithmetic to a pure, unit-tested helper.
    const canvas = this.canvas ?? this.canvasPlaceholder;
    const { width: hostW, height: hostH } = this.getBoundingClientRect();
    return computeAvailableCanvasSize({
      host: { w: hostW, h: hostH },
      // The canvas's place in the layout, without the margin it draws past it.
      canvasW: (canvas?.offsetWidth ?? 0) - this.overdrawn.left - this.overdrawn.right,
      canvasH: (canvas?.offsetHeight ?? 0) - this.overdrawn.top - this.overdrawn.bottom,
      // Horizontal overhead from the puzzle wrapper, not `content`: see
      // computeAvailableCanvasSize.
      puzzleW: this.puzzlePart?.offsetWidth,
      contentW: this.contentPart?.offsetWidth,
      contentH: this.contentPart?.offsetHeight,
      minDimension: this.minPuzzleDimension,
    });
  }

  /** How many times its fitted size the board is asked to be drawn at. */
  private zoom = MIN_ZOOM;

  /** The part of the board the canvas is drawn with, which presses are mapped
   * through; `null` until the first size. */
  protected boardView: BoardView | null = null;

  /** How a gesture under way shows the canvas (`showPreview`). */
  protected preview: Preview = AT_REST;

  /** How far the canvas holds the board past what shows, on each side
   * (`drawnPart`), in CSS pixels. */
  protected overdrawn = { left: 0, top: 0, right: 0, bottom: 0 };

  /** Whether the gesture under way shows what the canvas does not hold well
   * enough, so the board should be redrawn before it ends. */
  protected get outrunsDrawn(): boolean {
    return this.boardView !== null && outrunsDrawn(this.boardView, this.preview);
  }

  private resizing: Promise<unknown> = Promise.resolve();

  // Returns true if the board's size, or the part of it shown, changed.
  // If changed and canvasReady, redraws puzzle.
  //
  // One at a time: each is several worker calls, and two at once would draw
  // the tile size of one at the origin of the other.
  protected resize(fit = false): Promise<boolean> {
    const run = this.resizing.then(() => {
      // In its turn, so a resize already under way cannot put the zoom back.
      if (fit) {
        this.zoom = MIN_ZOOM;
        this.preview = AT_REST;
        this.showPreview();
      }
      return this.resizeNow();
    });
    this.resizing = run.catch(() => {});
    return run;
  }

  /** Zoom by `factor` about `at`, and move by `by`, both in pixels of the
   * canvas. Shown at once by moving the canvas; `settleView` redraws it. */
  protected gestureView(factor: number, at: Point, by?: Point): void {
    const view = this.boardView;
    if (!view || !this.canvasReady) return;
    const scale = this.preview.scale * factor;
    const allowed = clampZoom(this.zoom * scale) / this.zoom;
    this.preview = gestured(view, this.preview, allowed / this.preview.scale, at, by);
    this.showPreview();
  }

  /** Redraw the board sharply as the gesture left it. */
  protected async settleView(): Promise<void> {
    if (this.preview !== AT_REST) await this.resize();
  }

  /** Whether the board is shown larger than fitted. Short of a rounding error,
   * which a zoom out to the fitted board can leave. */
  protected get isZoomed(): boolean {
    return this.zoom * this.preview.scale > MIN_ZOOM + 1e-3;
  }

  /** Zoom by `factor` about the middle of what shows. */
  async zoomView(factor: number): Promise<void> {
    if (!this.boardView) return;
    const { w, h } = this.boardView.canvas;
    this.gestureView(factor, { x: w / 2, y: h / 2 });
    await this.settleView();
  }

  /** Back to the whole board, fitted. */
  async fitView(): Promise<void> {
    await this.resize(true);
  }

  /** What is waiting its turn to be brought into view. A key held down asks
   * faster than the board is drawn, and one look finds where it got to. */
  private readonly toShow = new Set<"keys" | "hint">();

  /** Pan a zoomed board, as little as shows it, to where the keys act or to
   * the hint's marks. */
  private bringIntoView(what: "keys" | "hint"): Promise<void> {
    if (!this.isZoomed || this.toShow.has(what)) return Promise.resolve();
    this.toShow.add(what);
    const run = this.resizing.then(async () => {
      this.toShow.delete(what);
      const { puzzle } = this;
      // A gesture under way is the player's, and what it shows stays.
      const isStill = () => this.isZoomed && this.preview === AT_REST;
      if (!puzzle || !this.canvasReady || !isStill()) return;
      const found = what === "hint" ? await puzzle.hintBoxes() : await puzzle.keysBox();
      const view = this.boardView;
      if (!found || !view || puzzle !== this.puzzle || !isStill()) return;
      const box = Array.isArray(found)
        ? togetherOrFirst(found, view.canvas)
        : middleOf(found, view.canvas);
      const { origin } = box ? panToShow(view, box, SHOWN_MARGIN_PX) : view;
      if (origin.x === view.origin.x && origin.y === view.origin.y) return;
      // As a pan the player has made, so that a gesture begun while it is
      // drawn goes on from it.
      this.preview = {
        scale: 1,
        x: view.origin.x - origin.x,
        y: view.origin.y - origin.y,
      };
      await this.resizeNow();
    });
    this.resizing = run.catch(() => {});
    return run;
  }

  private showPreview(): void {
    for (const canvas of [this.canvas, this.flashCanvas, this.colorCanvas])
      if (canvas) this.placeAsBoard(canvas);
  }

  /**
   * Show `canvas`, the board's or one laid over it, as the gesture has moved
   * the board. It holds a margin past what shows (`overdrawn`), which a
   * gesture brings into sight and which is clipped at rest. Scaled about the
   * top left of what shows, which is what the gesture is measured from.
   */
  private placeAsBoard(canvas: HTMLCanvasElement): void {
    const { scale, x, y } = this.preview;
    const { left, top, right, bottom } = this.overdrawn;
    const atRest = this.preview === AT_REST;
    Object.assign(canvas.style, {
      transformOrigin: `${left}px ${top}px`,
      transform: atRest ? "" : `translate(${x}px, ${y}px) scale(${scale})`,
      clipPath: atRest ? `inset(${top}px ${right}px ${bottom}px ${left}px)` : "",
    });
  }

  private async resizeNow(): Promise<boolean> {
    // (Resize observer may call this before first render,
    // so avoid initializing cached @query props unless hasUpdated.)
    if (!this.hasUpdated || !this.puzzlePart) {
      return false;
    }

    const availableSize = this.getAvailableCanvasSize();
    // Before the maxScale cap below: which way round to deal a board depends on
    // the shape of the whole space, not on a cap sized from the current board.
    this.puzzle?.setBoardArea({ ...availableSize });

    // Puzzle.size() is only valid while there's a game; report the full
    // availableSize before that. (updated() resizes again for the first game.)
    const space = { ...availableSize };
    const settling = this.preview;
    const zoom = clampZoom(this.zoom * settling.scale);
    let size = availableSize;
    if (this.puzzle?.currentGameId) {
      if (this.maxScale > 0 && this.maxScale < Number.POSITIVE_INFINITY) {
        // Limit available size to maxScale * preferredSize
        const preferredSize = await this.puzzle.preferredSize();
        const scaledSize = {
          w: this.maxScale * preferredSize.w,
          h: this.maxScale * preferredSize.h,
        };
        availableSize.w = Math.min(scaledSize.w, availableSize.w);
        availableSize.h = Math.min(scaledSize.h, availableSize.h);
      }
      size = await this.puzzle.size(availableSize, zoom);
    }

    const last = this.boardView;
    const next = last
      ? this.settledView(last, settling, size, space)
      : viewAt(size, space, { x: 0, y: 0 });
    const changed =
      last === null ||
      next.board.w !== last.board.w ||
      next.board.h !== last.board.h ||
      next.canvas.w !== last.canvas.w ||
      next.canvas.h !== last.canvas.h ||
      next.origin.x !== last.origin.x ||
      next.origin.y !== last.origin.y;
    if (changed) await this.updateCanvasSize(next, settling !== AT_REST);
    // With the preview, which is relative to what is drawn, as the zoom is.
    this.zoom = zoom;
    if (settling !== AT_REST || this.preview !== AT_REST) {
      // What the gesture did while this was drawn is kept, over what it drew.
      this.preview =
        this.preview === settling
          ? AT_REST
          : remaining(this.preview, settling, {
              x: (next.canvas.w - (last ?? next).canvas.w) / 2,
              y: (next.canvas.h - (last ?? next).canvas.h) / 2,
            });
      this.showPreview();
    }
    this.snapToPixels();

    return changed;
  }

  /** `last`, as `preview` shows it, for a board now `size` in `space`: the
   * middle of the canvas stays where it is shown. */
  private settledView(
    last: BoardView,
    preview: Preview,
    size: Size,
    space: Size,
  ): BoardView {
    const { w, h } = last.canvas;
    const middle = { x: w / 2, y: h / 2 };
    const shown = previewed(preview, middle);
    // The canvas is centered, so a change of its size moves its top left.
    const canvas = viewAt(size, space, { x: 0, y: 0 }).canvas;
    return resizedAbout(last, size, space, middle, {
      x: shown.x + (canvas.w - w) / 2,
      y: shown.y + (canvas.h - h) / 2,
    });
  }

  /**
   * Shift the board onto whole device pixels. Centered in a box whose height
   * the words under it set, the canvas lands on fractions of a pixel (a long
   * hint put it at y=188.625), and the compositor then resamples it: every
   * line of the board shows a fringe. The shift is under a pixel, and the
   * pointer reads the canvas's own box, so a tap lands where it did.
   */
  private snapToPixels = (): void => {
    const part = this.puzzlePart;
    const canvas = this.canvas;
    if (!part || !canvas) return;
    part.style.translate = "";
    const dpr = window.devicePixelRatio || 1;
    const { left, top } = canvas.getBoundingClientRect();
    const dx = Math.round(left * dpr) / dpr - left;
    const dy = Math.round(top * dpr) / dpr - top;
    if (dx !== 0 || dy !== 0) part.style.translate = `${dx}px ${dy}px`;
  };

  //
  // Canvas
  //

  @state()
  protected canvasReady = false;

  protected canvas?: HTMLCanvasElement;
  protected canvasDpr = window.devicePixelRatio ?? 1;
  private inCreateCanvas = false;

  protected async createCanvas() {
    if (this.canvas) {
      throw new Error("PuzzleView.createCanvas called when canvas already exists");
    }
    if (!this.canvasPlaceholder?.parentElement) {
      throw new Error(
        "PuzzleView.createCanvas called before canvasPlaceholder rendered",
      );
    }
    if (!this.puzzle) {
      throw new Error("PuzzleView.createCanvas called before puzzle available");
    }
    if (!this.puzzle.currentGameId) {
      throw new Error("PuzzleView.createCanvas called before game set up");
    }

    if (this.inCreateCanvas) {
      return;
    }

    this.inCreateCanvas = true;
    this.canvasReady = false;
    this.canvas = this.newBoardCanvas();
    // Safari wants the canvas in the dom before transferring it offscreen.
    // (Else offscreen drawing doesn't always get mirrored onscreen.)
    this.canvasPlaceholder.parentElement.insertBefore(
      this.canvas,
      this.canvasPlaceholder,
    );
    const offscreenCanvas = this.canvas.transferControlToOffscreen();

    const { fontFamily, fontWeight, fontStyle } = window.getComputedStyle(this.canvas);
    const fontInfo: FontInfo = { fontFamily, fontWeight, fontStyle };
    await this.puzzle.attachCanvas(offscreenCanvas, fontInfo);
    await this.updateColorPalette();

    // resize() will updateCanvasSize() if changed, and if not, we must. It
    // _doesn't_ resizeDrawing (because not this.canvasReady).
    await this.resize();
    if (!this.boardView) {
      throw new Error("PuzzleView.createCanvas has no boardView");
    }
    await this.updateCanvasSize(this.boardView, false);
    const { x, y, w, h } = drawnPart(this.boardView);
    await this.puzzle.resizeDrawing({ w, h }, this.canvasDpr, { x, y });

    // Enable size transitions, after which the board is snapped again: it is
    // centered, so its place moves with its size.
    this.canvas.classList.add("attached");
    this.canvas.addEventListener("transitionend", this.snapToPixels);

    // (Wait to set canvasReady until after all async ops,
    // to avoid updated() attempting competing changes.)
    this.canvasReady = true;
    this.inCreateCanvas = false;
  }

  protected destroyCanvas() {
    if (this.canvas) {
      // Deliberately not calling `Puzzle.detachCanvas` (which releases the
      // offscreen canvas's backing store): it belongs to the Puzzle that
      // `createCanvas` attached to, which may no longer be `this.puzzle`.
      // `Puzzle.delete()` calls it on the right instance.
      this.canvas.remove();
      this.canvas = undefined;
    }
    // Of the other puzzle's board.
    this.zoom = MIN_ZOOM;
    this.preview = AT_REST;
    this.boardView = null;
  }

  /**
   * A canvas laid exactly over the board's, holding `pixels`, or none when
   * there are none. Before the board's canvas, so that the placeholder still
   * follows it; positioned, so it paints on top.
   */
  private overlay(
    existing: HTMLCanvasElement | null,
    className: string,
    width: number,
    pixels: Uint8ClampedArray<ArrayBuffer> | null,
  ): HTMLCanvasElement | null {
    const canvas = this.canvas;
    if (!pixels || !canvas) {
      existing?.remove();
      return null;
    }
    const overlay = existing ?? document.createElement("canvas");
    overlay.setAttribute("aria-hidden", "true");
    overlay.className = className;
    const image = new ImageData(pixels, width);
    overlay.width = image.width;
    overlay.height = image.height;
    Object.assign(overlay.style, {
      left: `${canvas.offsetLeft}px`,
      top: `${canvas.offsetTop}px`,
      width: canvas.style.width,
      height: canvas.style.height,
    });
    overlay.getContext("2d")?.putImageData(image, 0, 0);
    this.placeAsBoard(overlay);
    canvas.before(overlay);
    return overlay;
  }

  /** Whether a move is carrying the flashing reference's marks off. */
  private flashMoved(): boolean {
    const ref = this.renderedHintFlashing;
    return ref !== null && this.renderedHintMoved.includes(ref);
  }

  /** Lay the flashing reference's marks over the board, white or black, and
   * fade them back to the board's own over the flash. */
  private showHintFlash(): void {
    const marks = this.renderedHintMarks;
    const ref = this.renderedHintFlashing;
    const alpha = ref === null ? null : (marks?.refs[ref]?.alpha ?? null);
    this.flashCanvas = this.overlay(
      this.flashCanvas,
      "hint-flash",
      marks?.width ?? 0,
      alpha && tinted(alpha, [255, 255, 255]),
    );
    if (!this.flashCanvas) return;
    // White vanishes on the light board's pale tiles: there it flashes black,
    // the color farthest from them, as white is on the dark board.
    this.flashCanvas.style.filter =
      this.renderedColorScheme === "dark" ? "" : "invert(1)";
    this.flashCanvas.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }],
      { duration: HINT_FLASH_MS, easing: "ease-in", fill: "forwards" },
    );
  }

  /** Every reference's marks repainted in its own color for as long as the
   * hint shows, so its pill and its marks match (`Puzzle.hintRepaintIn`). */
  private showHintColors(): void {
    this.colorCanvas = this.overlay(
      this.colorCanvas,
      "hint-colors",
      this.renderedHintMarks?.width ?? 0,
      this.puzzle?.hintRepaintIn(this.renderedColorScheme ?? "light") ?? null,
    );
    // Its pixels are lost with its context, as the board's are.
    if (this.colorCanvas)
      this.colorCanvas.oncontextrestored = () => this.showHintColors();
  }

  /** Draw `view`, and only then have presses mapped through it. `atOnce`
   * skips the size's transition, which would stretch what a gesture shows. */
  private async updateCanvasSize(view: BoardView, atOnce: boolean) {
    const { w, h } = view.canvas;
    const drawn = drawnPart(view);
    if (this.puzzle && this.canvasReady) {
      const size = { w: drawn.w, h: drawn.h };
      await this.puzzle.resizeDrawing(size, this.canvasDpr, { x: drawn.x, y: drawn.y });
    }
    const was = this.overdrawn;
    this.overdrawn = {
      left: view.origin.x - drawn.x,
      top: view.origin.y - drawn.y,
      right: drawn.x + drawn.w - view.origin.x - w,
      bottom: drawn.y + drawn.h - view.origin.y - h,
    };
    // A margin is not transitioned, so a size with one is not either.
    const margined = [was, this.overdrawn].some(
      (m) => m.left + m.top + m.right + m.bottom > 0,
    );
    this.boardView = view;
    // Drawn for the old view, so no longer over their marks.
    this.flashCanvas?.remove();
    this.flashCanvas = null;
    this.colorCanvas?.remove();
    this.colorCanvas = null;
    if (this.canvasPlaceholder) {
      Object.assign(this.canvasPlaceholder.style, {
        width: `${w}px`,
        height: `${h}px`,
      });
    }
    if (this.canvas) {
      // Its margin laid past its place, which stays the size of what shows.
      const { left, top, right, bottom } = this.overdrawn;
      Object.assign(this.canvas.style, {
        transition: atOnce || margined ? "none" : "",
        width: `${drawn.w}px`,
        height: `${drawn.h}px`,
        margin: `${-top}px ${-right}px ${-bottom}px ${-left}px`,
      });
      this.placeAsBoard(this.canvas);
    }
  }

  //
  // Color palette
  //

  protected async updateColorPalette() {
    if (!this.puzzle || !this.contentPart || !this.canvas) {
      throw new Error("updateColorPalette called before puzzle ready");
    }

    // (Access reactive data before any async calls)
    const isDarkMode = currentColorScheme.get() === "dark";

    const scheme = this.puzzle.paletteScheme;

    // Get our content's (original) CSS background and foreground colors
    this.contentPart.style.removeProperty("--background-color");
    const computedStyle = window.getComputedStyle(this.contentPart);
    const bglch = cssColorToOKLCH(computedStyle.backgroundColor);

    // The puzzle will generate a palette from a default background color, but:
    // - It doesn't work well for dark background colors. Puzzles often generate
    //   colors by multiplying the background by a factor < 1.0. This works for
    //   light backgrounds, but generates near-blacks for dark ones. Instead,
    //   invert a dark background to generate a light palette, and reverse
    //   that later.
    // - Puzzles compute colors in RGB space, which can be ugly for non-gray
    //   backgrounds. Instead, give the puzzle a gray background of equivalent
    //   lightness (working in OKLCH space) and then colorize it later.
    const [bgl, bgc, bgh] = bglch;
    // In dark mode, generate from pure white; the engine shifts it off the
    // extreme before any game sees it (`resolvePalette`).
    const defaultBackgroundColor = isDarkMode
      ? oklchToColor([1, 0, 0])
      : oklchToColor([bgl, 0, 0]);
    const paletteRGB = await this.puzzle.getColorPalette(defaultBackgroundColor);
    let palette = paletteRGB.map(colorToOKLCH);

    // Apply dark mode adjustments and overrides — see `dark-palette.ts` for the
    // rule and for why it is a module rather than a block here.
    if (isDarkMode) {
      const authored = await this.puzzle.darkPalette(defaultBackgroundColor);
      palette = darkModePalette(palette, scheme, authored, bgl);
    }

    // Shift palette grays to the original background hue
    if (!isGrayChroma(bgc) && !Number.isNaN(bgh)) {
      palette = palette.map((lch) => tintGrays(lch, bglch));
    }

    // Pass the resulting palette to the drawing API.
    const cssPalette = palette.map(oklchToCSSColor);
    await this.puzzle.setDrawingPalette(cssPalette, isDarkMode ? "dark" : "light");

    // Update our own CSS background color to match (for any padding area).
    this.contentPart.style.setProperty("--background-color", cssPalette[scheme.board]);
  }

  //
  // Styles
  //

  static override styles = [
    css`
      :host {
        /* Padding around the puzzle */
        --spacing: var(--wa-space-s);

        display: flex;
        align-items: center;
        justify-content: center;

        /* A gesture scales the canvas past this box, and would cover the
         * app's controls. Not overflow: the focus ring is drawn outside the
         * board, and may reach past this box. */
        clip-path: inset(
          calc(-1 * (var(--wa-focus-ring-width) + var(--wa-focus-ring-offset)))
        );

        /* Content area properties, for parent overrides */
        --background-color: inherit;
        --border: none;
        --border-radius: none;
      }

      canvas {
        display: block;
        /* A gesture moves the canvas as its arithmetic does (gestured). */
        transform-origin: 0 0;
      }

      .hint-flash,
      .hint-colors {
        position: absolute;
        pointer-events: none;
      }
      .hint-colors {
        z-index: 1;
      }
      .hint-flash {
        z-index: 2;
      }

      canvas + #canvasPlaceholder {
        /* Hide the placeholder when the canvas is in the DOM */
        display: none;
      }
      
      @media (prefers-reduced-motion: no-preference) {
        canvas.attached, #canvasPlaceholder {
          transition:
              width 75ms ease-in-out,
              height 75ms ease-in-out;
        }
      }
      
      [part="content"] {
        background-color: var(--background-color);
        border: var(--border);
        border-radius: var(--border-radius);

        /* For sizing the loadingIndicator */
        position: relative;

        /* Center the board within the content box */
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      
      canvas, #canvasPlaceholder {
        /* Required for accurate sizing calculations */
        padding: 0 !important;
        border-width: 0 !important;
      }

      [part="puzzle"] {
        box-sizing: border-box;
        padding: var(--spacing);
        position: relative;
      }

      #loadingIndicator {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        bottom: 0;
        
        visibility: hidden;
        opacity: 0;
        transition: opacity 75ms ease-in-out;
        
        &.loading {
          visibility: visible;
          opacity: 1;
        }
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-view": PuzzleView;
  }
}
