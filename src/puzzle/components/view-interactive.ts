import { css, html } from "lit";
import { customElement, eventOptions, property } from "lit/decorators.js";
import { when } from "lit/directives/when.js";
import { clamp } from "../../engine/board/clamp.ts";
import { type Point, PuzzleButton } from "../../engine/contract/types.ts";
import { puzzleKeyMap } from "../../engine/input/key-map.ts";
import { digitOf } from "../../engine/input/pointer.ts";
import { audioClick } from "../../utils/audio.ts";
import {
  DOMMouseButton,
  hasCtrlKey,
  isAppleDevice,
  swapButtons,
} from "../../utils/events.ts";
import { detectSecondaryButton } from "../../utils/touch.ts";
import { lineToViewEdge, pressPoint } from "../main/board-view.ts";
import { TwoFingers } from "../main/two-fingers.ts";
import type { KeyDrag } from "./key-drag.ts";
import { PuzzleView } from "./view.ts";

/**
 * Whether the user has a non-empty text selection on the page (e.g. across the
 * hint explanation), so a native text copy can win over the puzzle's
 * copy-as-image shortcut.
 *
 * Read from the selected text alone, never from `isCollapsed`. Chrome retargets
 * a selection inside a shadow root to the host, so its anchor and focus land on
 * the same node and offset and `isCollapsed` is `true` while `toString()` still
 * returns the text — and the hint explanation sits two shadow roots deep. A
 * caret has no text, so the text alone decides.
 */
function hasTextSelection(): boolean {
  const sel = typeof window !== "undefined" ? window.getSelection?.() : null;
  return !!sel && sel.toString().trim().length > 0;
}

/** How far a finger moves, in CSS pixels, before two are a pinch. The same as
 * a long press allows (`secondaryButtonDragThreshold`), but not a preference. */
const TWO_FINGER_THRESHOLD = 8;

/** How long a gesture with no end of its own, a wheel's, pauses before it is
 * over and the board is redrawn as it left it. */
const GESTURE_PAUSE_MS = 150;

/** Whether the pointer that pressed is already up: its release was parked
 * while the press was answered, or came while the long press was watched. */
function pressEnded(deferred?: PointerEvent, seen?: PointerEvent) {
  return (
    deferred !== undefined ||
    seen?.type === "pointerup" ||
    seen?.type === "pointercancel"
  );
}

/** A pointer event held while the game is asked whether a drag pans: where
 * it was on the page, and on the board. */
interface HeldPointer {
  readonly kind: "move" | "up" | "cancel";
  readonly at: Point;
  readonly location: Point;
}

/** What a wheel that counts in lines moves by for each. */
const WHEEL_LINE_PX = 16;

/** The most one wheel event zooms by, in hundredths of a natural logarithm:
 * a notch is about a third. */
const WHEEL_ZOOM_MAX = 30;

/** Safari's `GestureEvent`, which the DOM's types leave out. */
interface SafariGestureEvent extends UIEvent {
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
}

/** The modifier bits of a key that types `button`. */
function keyModifiers(event: KeyboardEvent, button: number): number {
  let mods = 0;
  if (event.shiftKey) {
    mods |= PuzzleButton.MOD_SHFT;
  }
  if (hasCtrlKey(event)) {
    mods |= PuzzleButton.MOD_CTRL;
  }
  // The bit says a digit came from the number pad, which some games read as
  // a direction. With Num Lock off the pad sends arrows, and its Enter is
  // Enter: those are the keys they name, and a game comparing a button
  // against `CURSOR_UP` must find one.
  if (
    event instanceof KeyboardEvent &&
    event.location === 3 /* DOM_KEY_LOCATION_NUMPAD */ &&
    digitOf(button) !== null
  ) {
    mods |= PuzzleButton.MOD_NUM_KEYPAD;
  }
  return mods;
}

/**
 * The `<puzzle-view-interactive>` component subclasses `<puzzle-view>`
 * to add handling for mouse and keyboard events directed at the puzzle.
 * (It does not provide any other UI for the game.)
 */
@customElement("puzzle-view-interactive")
export class PuzzleViewInteractive extends PuzzleView {
  /**
   * Whether to swap the primary and secondary pointer buttons.
   */
  @property({ type: Boolean })
  swapMouseButtons = false;

  /**
   * Whether to detect long-press as right button on touch devices
   */
  @property({ type: Boolean })
  longPress = true;

  /**
   * Whether to detect two-finger-tap as right button on touch devices
   */
  @property({ type: Boolean })
  twoFingerTap = true;

  /**
   * Timeout for detecting long presses and two-finger taps
   */
  @property({ type: Number })
  secondaryButtonHoldTime = 350;

  /**
   * Radius for detecting long presses and two-finger taps
   */
  @property({ type: Number })
  secondaryButtonDragThreshold = 8;

  /**
   * Volume 0-100 for audio feedback on detecting long press or two-finger tap.
   * Set to 0 to disable audio feedback.
   */
  @property({ type: Number })
  secondaryButtonAudioVolume = 40;

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener("keydown", this.handleKeyEvent);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this.handleKeyEvent);
  }

  // Safari will not render :focus-visible on a custom element itself, only on
  // native elements within it. So (manually) delegate focus to the contentPart.
  protected override contentTabIndex = "0";

  override focus(options?: FocusOptions) {
    this.contentPart?.focus(options);
  }

  override blur() {
    this.contentPart?.blur();
  }

  protected override renderPuzzle() {
    // Wrap the canvas with a div that handles pointer events and adds some
    // padding around it, so pointer events slightly outside the puzzle are
    // delivered to the puzzle. (Key events are handled on host to simplify
    // focus and tab order management in the container.)
    // The click and touchstart handlers are necessary only on iOS to disable
    // an intrusive magnifier bubble triggered by ordinary gameplay gestures.
    return html`
      <div part="puzzle"
        @contextmenu=${this.handleContextMenu}
        @pointerdown=${this.handlePointerDown}
        @pointermove=${this.handlePointerMove}
        @pointerleave=${this.handlePointerLeave}
        @pointerup=${this.handlePointerUp}
        @pointercancel=${this.handlePointerCancel}
        @wheel=${this.handleWheel}
        @mousedown=${this.handleMouseDown}
        @gesturestart=${this.handleGestureStart}
        @gesturechange=${this.handleGestureChange}
        @gestureend=${this.handleGestureEnd}
        @click=${when(isAppleDevice, () => this.handleClick)}
        @touchstart=${when(isAppleDevice, () => this.handleTouchStart)}
      >${this.renderCanvas()}</div>
    `;
  }

  private getPuzzleLocation(event: Pick<MouseEvent, "clientX" | "clientY">): Point {
    // Get board coordinates for a mouse event, at any zoom.
    // (Puzzle runs in standard pixels--devicePixelRatio is not relevant here.)
    if (!this.canvas) {
      throw new Error("getPuzzleLocation called before render (?!)");
    }
    // The canvas's box as it is shown, so moved and scaled by a gesture that
    // is not redrawn yet: the player presses what they see. The box holds the
    // margin drawn past what shows.
    const canvasRect = this.canvas.getBoundingClientRect();
    const at = {
      x: (event.clientX - canvasRect.left) / this.preview.scale - this.overdrawn.left,
      y: (event.clientY - canvasRect.top) / this.preview.scale - this.overdrawn.top,
    };
    // Floor to whole pixels: games do whole-pixel arithmetic with no slack for
    // a sub-pixel shift, and both terms are fractional in general (pointers
    // report sub-pixel positions; a centered canvas lands on half pixels).
    // Map's drag blob left a trail of unerased pixels without this. Flooring
    // leaves every hit test unchanged, since floor(floor(x)/ts) is floor(x/ts).
    return this.boardView
      ? pressPoint(this.boardView, at)
      : { x: Math.floor(at.x), y: Math.floor(at.y) };
  }

  /**
   * Generate (audio) feedback for secondary button detection
   */
  protected secondaryButtonFeedback() {
    if (this.secondaryButtonAudioVolume > 0) {
      const volume = clamp(this.secondaryButtonAudioVolume, 0, 100);
      void audioClick({ volume });
    }
  }

  //
  // Keyboard events
  //

  eventKeyToPuzzleKey(key: KeyboardEvent["key"]): number | null {
    const button = puzzleKeyMap[key];
    if (button !== undefined) return button;
    if (key.length === 1) {
      const code = key.charCodeAt(0);
      if (code <= 127) return code;
    }
    return null;
  }

  /**
   * Returns true if the puzzle is probably interested in this keyboard event.
   */
  wantsKeyEvent(event: KeyboardEvent): boolean {
    const isCtrl = hasCtrlKey(event);
    // Don't claim Ctrl/Cmd+C (copy-as-image) while the user has a text
    // selection — leave it to the browser's native copy so the redirect in
    // `handleBubbledKeyDown` doesn't steal focus and clear the selection.
    if ((event.key === "Copy" || (event.key === "c" && isCtrl)) && hasTextSelection()) {
      return false;
    }
    return (
      event.key === "Escape" ||
      event.key === "Copy" ||
      (event.key === "c" && isCtrl) ||
      // In general, avoid intercepting browser shortcuts (even if puzzle might handle it):
      (this.eventKeyToPuzzleKey(event.key) !== null && !isCtrl)
    );
  }

  handleKeyEvent = async (event: KeyboardEvent) => {
    if (!this.puzzle) {
      return;
    }
    if (event.key === "Escape" && this.pointerTracking) {
      // A pointer is down: Escape cancels *that* gesture, so it must not also
      // arrive as a keypress.
      event.preventDefault();
      await this.cancelPointerTracking();
      return;
    }
    // Otherwise Escape falls through to the game as button 27 (Pearl and
    // Rectangles abandon a keyboard drag on it), without `preventDefault`, so
    // it still composes with the reference spotlight and a dialog closing above.

    if (event.key === "Copy" || (event.key === "c" && hasCtrlKey(event))) {
      // A real text selection (e.g. the hint banner) takes precedence: let the
      // browser perform its native text copy instead of copying the board image.
      if (hasTextSelection()) {
        return;
      }
      event.preventDefault();
      await this.puzzle.copyImage(this.renderedColorScheme ?? "light");
      return;
    }

    // A letter with Ctrl held is a command of the app's or the browser's, and
    // never the letter: Ctrl+Z is no Z. Arrows and digits with it are a game's.
    if (hasCtrlKey(event) && /^[a-z]$/i.test(event.key)) {
      return;
    }

    const button = this.eventKeyToPuzzleKey(event.key);
    if (button === null) {
      return;
    }

    const consumed = await this.puzzle.processKey(button | keyModifiers(event, button));
    if (!consumed) {
      // The key was not claimed: the game had no use for it. This is the
      // signal the app's bare-letter shortcuts act on, rather than a per-game
      // declaration that a new or changed game could get wrong.
      // `puzzle-screen.ts` listens; see `src/puzzle/main/shortcuts.ts`.
      this.dispatchEvent(
        new CustomEvent<KeyboardEvent>("puzzle-key-unhandled", {
          bubbles: true,
          composed: true,
          detail: event,
        }),
      );
    }
  };

  //
  // Pointer (mouse, touch) events
  //

  private static domToPuzzleButtons: Record<
    DOMMouseButton.Main | DOMMouseButton.Secondary,
    {
      press: PuzzleButton;
      drag: PuzzleButton;
      release: PuzzleButton;
    }
  > = {
    [DOMMouseButton.Secondary]: {
      press: PuzzleButton.RIGHT_BUTTON,
      drag: PuzzleButton.RIGHT_DRAG,
      release: PuzzleButton.RIGHT_RELEASE,
    },
    [DOMMouseButton.Main]: {
      press: PuzzleButton.LEFT_BUTTON,
      drag: PuzzleButton.LEFT_DRAG,
      release: PuzzleButton.LEFT_RELEASE,
    },
  } as const;

  private static buttonToButtons: Record<number, number> = {
    // MouseEvent.button number -> MouseEvent.buttons bit mask
    0: 1, // main (left) button
    2: 2, // secondary (right) button
  } as const;

  private pointerTracking?: {
    readonly pointerId: PointerEvent["pointerId"];
    readonly drag: PuzzleButton;
    readonly release: PuzzleButton;
  };

  /** Whether the running game has a `Game.hover`, asked once per game. False
   * until answered, so hovers before the answer are simply not sent. */
  private hoverTracked = false;

  protected override updated(changed: Map<string, unknown>) {
    super.updated(changed);
    // Re-asked whenever the running game can have changed, because the answer
    // is a fact about *this* game. `renderedPuzzleParams` is the base class's
    // own signal that a different board is up.
    if (changed.has("puzzle") || changed.has("renderedPuzzleParams")) {
      void this.askWhetherHoverIsTracked();
    }
  }

  private async askWhetherHoverIsTracked(): Promise<void> {
    this.hoverTracked = (await this.puzzle?.tracksHover()) ?? false;
    if (!this.hoverTracked) this.hoverAt = null;
  }

  /** The latest hovered position this frame, or `null` for none. */
  private hoverAt: Point | null = null;
  /** The pending `requestAnimationFrame` handle, or `null`. */
  private hoverFrame: number | null = null;

  /**
   * A press whose `processMouse` round-trip to the engine has been sent but not
   * yet answered, so `pointerTracking` is not installed yet.
   *
   * Without this, a click faster than that round-trip loses its release: the
   * `pointerup` finds no `pointerTracking` and is dropped, and any state the
   * puzzle shows only while a press is held (a drag highlight, a lifted piece)
   * stays on screen until some later input. The midend's contract is one
   * release per press, so `deferred` parks the release until tracking exists,
   * and it is then replayed exactly once.
   *
   * This is the same shape as `detectSecondaryButton`'s `unhandledEvent`, which
   * covers the *other* await in `handlePointerDown`.
   */
  private pressInFlight?: {
    readonly pointerId: PointerEvent["pointerId"];
    deferred?: PointerEvent;
  };

  //
  // The view's own gestures: zooming and panning the board
  //

  private readonly touches = new TwoFingers(TWO_FINGER_THRESHOLD);

  /** How many times the view has taken the touches from the game. A press
   * that began before the latest is canceled, however far it had got. */
  private timesTaken = 0;

  /** A drag that pans: of the middle button, or of one pointer on a zoomed
   * board where the game reads nothing from the drag. */
  private panning: { readonly pointerId: number; at: Point } | null = null;

  /**
   * A press on a zoomed board whose drag may yet pan: the page point it began
   * at, the board point and button the game was given, and, once the pointer
   * has gone past the drag threshold and the game is asked whether the drag
   * means anything, the pointer's events while the answer is on its way.
   */
  private mayPan: {
    readonly pointerId: number;
    readonly start: Point;
    readonly from: Point;
    readonly press: PuzzleButton;
    held: HeldPointer[] | null;
  } | null = null;

  /** Where the latest pointer to move was, on the page. */
  private lastMove: { readonly pointerId: number; readonly at: Point } | null = null;

  /** The scale the last of Safari's gesture events gave, while one runs. */
  private gestureScale: number | null = null;

  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  /** The pending frame that steps the touches' gesture, or `null`. */
  private touchFrame: number | null = null;

  /** Whether the board is being redrawn as a gesture left it, and whether the
   * gesture has gone on since that began. */
  private settling = false;
  private settleAgain = false;

  /** Zoom by `factor` about `at`, a point of the page, and move by `by`.
   * The board is redrawn once the gesture nears the edge of what the canvas
   * holds, and once it ends or pauses. */
  private moveView(factor: number, at: Point, by?: Point) {
    if (!this.canvas) return;
    // Where what shows of the canvas lies at rest, which is what a gesture is
    // measured in: the box is scaled about that corner and then moved.
    const { left, top } = this.canvas.getBoundingClientRect();
    const { scale } = this.preview;
    const x = at.x - (left - this.preview.x + scale * this.overdrawn.left);
    const y = at.y - (top - this.preview.y + scale * this.overdrawn.top);
    this.gestureView(factor, { x, y }, by);
    if (this.outrunsDrawn) void this.settle();
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.endGesture(), GESTURE_PAUSE_MS);
  }

  private endGesture() {
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    this.settleTimer = null;
    void this.settle();
  }

  /**
   * Redraw the board as the gesture has left it. One redraw at a time, and
   * one more for whatever the gesture did meanwhile, so a game slow to draw is
   * redrawn as often as it can be.
   */
  private async settle(): Promise<void> {
    if (this.settling) {
      this.settleAgain = true;
      return;
    }
    this.settling = true;
    try {
      do {
        this.settleAgain = false;
        await this.settleView();
      } while (this.settleAgain);
    } finally {
      this.settling = false;
    }
  }

  /** Step the touches' gesture once a frame (`TwoFingers`). */
  private queueTouchFrame() {
    if (this.touchFrame === null)
      this.touchFrame = requestAnimationFrame(() => this.stepTouches());
  }

  private stepTouches() {
    if (this.touchFrame !== null) cancelAnimationFrame(this.touchFrame);
    this.touchFrame = null;
    const step = this.touches.frame();
    if (step) this.moveView(step.factor, step.at, step.by);
  }

  /** Whether `event` is the view's, which then acts on it. */
  private viewTakesMove(event: PointerEvent): boolean {
    const at = { x: event.clientX, y: event.clientY };
    if (event.pointerType === "touch") {
      const before = this.touches.isViews;
      this.touches.move(event.pointerId, at);
      if (this.touches.isViews) {
        this.queueTouchFrame();
        if (!before) {
          this.timesTaken++;
          // Two fingers take the board from one that was panning it.
          this.panning = null;
          this.mayPan = null;
          void this.cancelPointerTracking();
        }
        return true;
      }
    }
    if (this.panning?.pointerId !== event.pointerId) return false;
    this.panTo(at);
    return true;
  }

  private panTo(at: Point) {
    if (!this.panning) return;
    const from = this.panning.at;
    this.panning.at = at;
    this.moveView(1, at, { x: at.x - from.x, y: at.y - from.y });
  }

  /** Whether the pointer that went up or was canceled was the view's. */
  private viewTakesEnd(event: PointerEvent): boolean {
    const panned = this.panning?.pointerId === event.pointerId;
    if (event.pointerType === "touch") {
      const taken = this.touches.isViews;
      // What the fingers did since the last frame, before one of them is gone.
      if (taken) this.stepTouches();
      this.touches.up(event.pointerId);
      if (taken && !this.touches.isViews) this.endGesture();
      if (taken) return true;
    }
    if (!panned) return false;
    this.endPan();
    return true;
  }

  private endPan() {
    this.panning = null;
    this.endGesture();
  }

  /**
   * Whether the move of a press the game holds is the one-finger pan's to
   * decide: past the drag threshold on a zoomed board, the game is asked once
   * whether the drag means anything (`Puzzle.dragAddsNothing`), along the
   * line the pointer is going until it leaves the view, and the pointer's
   * events wait for the answer.
   */
  private holdsForPan(event: PointerEvent, kind: HeldPointer["kind"]): boolean {
    const asking = this.mayPan;
    if (asking?.pointerId !== event.pointerId) return false;
    const held: HeldPointer = {
      kind,
      at: { x: event.clientX, y: event.clientY },
      location: this.getPuzzleLocation(event),
    };
    if (asking.held) {
      asking.held.push(held);
      return true;
    }
    if (kind !== "move") {
      this.mayPan = null;
      return false;
    }
    const dx = held.at.x - asking.start.x;
    const dy = held.at.y - asking.start.y;
    const threshold = this.secondaryButtonDragThreshold;
    if (dx * dx + dy * dy <= threshold * threshold) return false;
    asking.held = [held];
    void this.askWhetherDragPans(asking);
    return true;
  }

  private async askWhetherDragPans(asking: NonNullable<typeof this.mayPan>) {
    const { timesTaken, boardView, puzzle } = this;
    const [first] = asking.held ?? [];
    let pans = false;
    if (boardView && puzzle && first) {
      const way = {
        x: first.location.x - asking.from.x,
        y: first.location.y - asking.from.y,
      };
      const to = lineToViewEdge(boardView, asking.from, way);
      pans = await puzzle.dragAddsNothing(asking.from, to, asking.press);
    }
    // A second finger, or the press's end being dealt with, has taken over.
    if (this.mayPan !== asking || timesTaken !== this.timesTaken) return;
    this.mayPan = null;
    const held = asking.held ?? [];
    const tracking = this.pointerTracking;
    // A press begun since has the game's attention.
    if (tracking?.pointerId !== asking.pointerId) return;
    if (!pans) {
      // Sent without waiting between, so that they reach the game in the
      // order they came and before any event that comes after them.
      const sent = held.map((h) => {
        if (h.kind === "move")
          return this.puzzle?.processMouse(h.location, tracking.drag);
        this.pointerTracking = undefined;
        return h.kind === "up"
          ? this.puzzle?.processMouse(h.location, tracking.release)
          : this.puzzle?.cancelPress();
      });
      await Promise.all(sent);
      return;
    }
    // The pointer keeps its capture, and the board follows it from where it
    // is: what was under it at the threshold stays there.
    this.pointerTracking = undefined;
    this.panning = { pointerId: asking.pointerId, at: first?.at ?? asking.start };
    for (const h of held.slice(1)) {
      if (h.kind === "move") this.panTo(h.at);
      else this.endPan();
    }
    await this.puzzle?.cancelPress();
  }

  /** Pan with a pointer still down whose press the game declined, on a
   * zoomed board: a press on nothing is no gesture of the game's. */
  private panDeclined(pointerId: number, start: Point) {
    if (!this.canvas) return;
    const at = this.lastMove?.pointerId === pointerId ? this.lastMove.at : start;
    this.panning = { pointerId, at };
    // A pointer already up has no release to end the pan.
    if (!this.capture(pointerId)) this.panning = null;
  }

  /** Capture the pointer, or answer false where it is already up: a tap
   * that has completed needs no capture. */
  private capture(pointerId: number): boolean {
    try {
      this.canvas?.setPointerCapture(pointerId);
      return true;
    } catch (_error) {
      return false;
    }
  }

  // Not passive, so that it can keep the page from zooming or scrolling.
  @eventOptions({ passive: false })
  private handleWheel(event: WheelEvent) {
    const zooms = hasCtrlKey(event);
    if (!zooms && !this.isZoomed) return;
    event.preventDefault();
    // Safari may send a trackpad's pinch both as this and as its own events.
    if (zooms && this.gestureScale !== null) return;
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
        ? 1
        : event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? WHEEL_LINE_PX
          : (this.boardView?.canvas.h ?? 0);
    const at = { x: event.clientX, y: event.clientY };
    if (zooms) {
      // A notch of a wheel is a hundred pixels or more, and a step of a
      // trackpad's pinch a few.
      const delta = clamp(event.deltaY * unit, -WHEEL_ZOOM_MAX, WHEEL_ZOOM_MAX);
      this.moveView(Math.exp(-delta / 100), at);
    } else {
      this.moveView(1, at, { x: -event.deltaX * unit, y: -event.deltaY * unit });
    }
  }

  /** Keep the middle button, which pans, from starting the browser's scroll. */
  private handleMouseDown(event: MouseEvent) {
    if (event.button === DOMMouseButton.Auxiliary) event.preventDefault();
  }

  // Safari's own pinch events, which no other browser sends. Canceled so that
  // the page does not zoom. On a trackpad they are also what zooms the board;
  // on a touch screen the fingers' pointer events do.
  private handleGestureStart(event: SafariGestureEvent) {
    event.preventDefault();
    this.gestureScale = this.touches.isTouched ? null : event.scale;
  }

  private handleGestureChange(event: SafariGestureEvent) {
    event.preventDefault();
    if (this.gestureScale === null || this.touches.isTouched) return;
    const factor = event.scale / this.gestureScale;
    this.gestureScale = event.scale;
    this.moveView(factor, { x: event.clientX, y: event.clientY });
  }

  private handleGestureEnd(event: SafariGestureEvent) {
    event.preventDefault();
    if (this.gestureScale === null) return;
    this.gestureScale = null;
    this.endGesture();
  }

  /**
   * Whether a pointer going down begins a press on the puzzle. One that is the
   * view's, or nobody's, is dealt with here.
   */
  private beginsPress(event: PointerEvent, canvas: HTMLElement): boolean {
    if (event.pointerType === "touch") {
      const at = { x: event.clientX, y: event.clientY };
      this.touches.down(event.pointerId, at, event.isPrimary);
      if (this.touches.isViews) return false;
    }
    if (event.button === DOMMouseButton.Auxiliary) {
      // No puzzle has a middle button: many touchpads cannot send one, and a
      // finger has nothing like it. Its drag pans the board.
      const { pointerId, clientX, clientY } = event;
      this.panning = { pointerId, at: { x: clientX, y: clientY } };
      canvas.setPointerCapture(pointerId);
      return false;
    }
    // Ignore multiple simultaneous touches (or pens).
    // (detectSecondaryButton() handles those on its own.)
    if (!event.isPrimary) return false;
    // Ignore simultaneous clicks on different buttons.
    if (event.buttons !== PuzzleViewInteractive.buttonToButtons[event.button]) {
      return false;
    }
    if (this.pointerTracking) {
      // PointerUp event for earlier tracking was somehow missed.
      // Start over with this PointerDown and let the midend sort it out.
      if (canvas.hasPointerCapture(this.pointerTracking.pointerId)) {
        canvas.releasePointerCapture(this.pointerTracking.pointerId);
      }
      this.pointerTracking = undefined;
    }
    return true;
  }

  /** Two buttons, whatever the pointer, and no key held with a press changes
   * either: a puzzle reads the same gestures from a mouse and a finger. An
   * extra button is the main one. */
  private buttonOf(
    event: PointerEvent,
  ): DOMMouseButton.Main | DOMMouseButton.Secondary {
    const button =
      event.button === DOMMouseButton.Secondary
        ? DOMMouseButton.Secondary
        : DOMMouseButton.Main;
    return this.swapMouseButtons ? swapButtons(button) : button;
  }

  /** Send a press, parking the releases that arrive while it is answered on
   * the returned `inFlight` rather than dropping them: they are replayed once
   * `pointerTracking` exists. */
  private async sendPress(location: Point, press: PuzzleButton, pointerId: number) {
    const inFlight: NonNullable<typeof this.pressInFlight> = { pointerId };
    this.pressInFlight = inFlight;
    try {
      const consumed = (await this.puzzle?.processMouse(location, press)) ?? false;
      return { consumed, inFlight };
    } finally {
      // Only retract our own registration: a newer press may have replaced it.
      if (this.pressInFlight === inFlight) this.pressInFlight = undefined;
    }
  }

  /** The button a press is, once the detector has watched it: a long press
   * or two fingers promote it to the other one. */
  private async pressedButton(
    event: PointerEvent,
    puzzle: { readonly ignoresSecondaryButton: boolean },
  ): Promise<{
    button: DOMMouseButton.Main | DOMMouseButton.Secondary;
    isSecondary: boolean;
    unhandledEvent?: PointerEvent;
  }> {
    const button = this.buttonOf(event);
    // A game with no secondary action has nothing for the detector to find.
    // It promotes a finger that stays within 8 px for 350 ms to
    // `RIGHT_BUTTON`, and holds every press for that window to see; skipping
    // it delivers the press at once.
    const secondary = !puzzle.ignoresSecondaryButton;
    const { isSecondary, unhandledEvent } = await detectSecondaryButton(event, {
      longPress: this.longPress && secondary,
      twoFingerTap: this.twoFingerTap && secondary,
      holdTime: this.secondaryButtonHoldTime,
      dragThreshold: this.secondaryButtonDragThreshold,
    });
    if (isSecondary) this.secondaryButtonFeedback();
    return {
      button: isSecondary ? swapButtons(button) : button,
      isSecondary,
      unhandledEvent,
    };
  }

  private async handlePointerDown(event: PointerEvent) {
    if (!this.puzzle || !this.canvas || !this.beginsPress(event, this.canvas)) {
      return;
    }

    const location = this.getPuzzleLocation(event);
    const pointerId = event.pointerId;
    const start = { x: event.clientX, y: event.clientY };
    const zoomed = this.isZoomed;

    const { timesTaken } = this;
    // event may be mutated after this await
    const { button, isSecondary, unhandledEvent } = await this.pressedButton(
      event,
      this.puzzle,
    );
    if (timesTaken !== this.timesTaken) return;

    const { press, drag, release } = PuzzleViewInteractive.domToPuzzleButtons[button];

    const { consumed, inFlight } = await this.sendPress(location, press, pointerId);

    if (timesTaken !== this.timesTaken) {
      // Two fingers became the view's while the press was being answered. A
      // release here could make a move.
      await this.puzzle.cancelPress();
      return;
    }

    const ended = pressEnded(inFlight.deferred, unhandledEvent);
    // Only the main button's drag may pan: a long press is held still on
    // purpose, and a mouse's right drag is never seen.
    const mayPan = zoomed && !isSecondary && press === PuzzleButton.LEFT_BUTTON;

    if (consumed) {
      this.pointerTracking = {
        drag,
        release,
        pointerId,
      };
      this.mayPan = mayPan
        ? { pointerId, start, from: location, press, held: null }
        : null;
      this.capture(pointerId);

      if (unhandledEvent?.pointerId === pointerId) {
        await {
          pointermove: this.handlePointerMove,
          pointerup: this.handlePointerUp,
          pointercancel: this.handlePointerCancel,
        }[unhandledEvent.type]?.call(this, unhandledEvent);
      }

      // Exactly once: the guard fails if `unhandledEvent` above already ended
      // this gesture (which clears `pointerTracking`), and a release parked
      // here can never also arrive again for the same pointer.
      if (inFlight.deferred && this.pointerTracking?.pointerId === pointerId) {
        const deferred = inFlight.deferred;
        await (deferred.type === "pointercancel"
          ? this.handlePointerCancel
          : this.handlePointerUp
        ).call(this, deferred);
      }
    } else {
      // Puzzle doesn't want this mouse button, so don't bother tracking.
      // But the midend requires a release event for every press.
      await this.puzzle.processMouse(location, release);
      if (mayPan && !ended && timesTaken === this.timesTaken)
        this.panDeclined(pointerId, start);
    }
  }

  /** A key dragged onto the board (`KeyLabel.drag`): the board is given the
   * drag of its button, from wherever on the page the pointer is, and the
   * event says whether that is over the board. */
  dragKey(drag: KeyDrag) {
    if (!this.puzzle || !this.canvas) return;
    const { phase, at, button } = drag;
    const box = this.canvas.getBoundingClientRect();
    drag.onBoard =
      at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom;
    if (phase === "cancel") {
      void this.puzzle.cancelPress();
      return;
    }
    const codes = Object.values(PuzzleViewInteractive.domToPuzzleButtons).find(
      ({ press }) => press === button,
    );
    if (codes === undefined) throw new Error(`a key dragged as button ${button}`);
    const code = { press: codes.press, move: codes.drag, release: codes.release }[
      phase
    ];
    const location = this.getPuzzleLocation({ clientX: at.x, clientY: at.y });
    void this.puzzle.processMouse(location, code);
  }

  private async handlePointerMove(event: PointerEvent) {
    this.lastMove = {
      pointerId: event.pointerId,
      at: { x: event.clientX, y: event.clientY },
    };
    if (this.viewTakesMove(event)) return;
    if (this.pointerTracking?.pointerId === event.pointerId) {
      if (this.holdsForPan(event, "move")) return;
      await this.puzzle?.processMouse(
        this.getPuzzleLocation(event),
        this.pointerTracking.drag,
      );
      return;
    }
    // No button down: a hover. Only a mouse produces these — a finger reports
    // `pointermove` only while it is down, so touch never reaches here without
    // tracking — and only for a game that tracks them (`Game.hover`), which is
    // why `hoverTracked` is asked once rather than paid per move.
    if (this.pointerTracking === undefined) this.queueHover(event);
  }

  /**
   * Coalesce hovers to one per animation frame.
   *
   * A pointer sweep fires `pointermove` far faster than a board can usefully
   * repaint, and each one would otherwise be a worker round trip. Only the
   * latest position matters, so the frame keeps the last and drops the rest;
   * `Puzzle.processHover` drops further while one is in flight.
   */
  private queueHover(event: PointerEvent) {
    if (!this.hoverTracked) return;
    this.hoverAt = this.getPuzzleLocation(event);
    if (this.hoverFrame !== null) return;
    this.hoverFrame = requestAnimationFrame(() => {
      this.hoverFrame = null;
      const at = this.hoverAt;
      if (at !== null) void this.puzzle?.processHover(at);
    });
  }

  /** The pointer left the board, so nothing is hovered. Sent unconditionally
   * rather than coalesced: a highlight that outlives the pointer is exactly
   * the bug this prevents, and dropping this one message is how it happens. */
  private handlePointerLeave() {
    if (!this.hoverTracked) return;
    if (this.hoverFrame !== null) {
      cancelAnimationFrame(this.hoverFrame);
      this.hoverFrame = null;
    }
    this.hoverAt = null;
    void this.puzzle?.processHover(null);
  }

  private async handlePointerUp(event: PointerEvent) {
    if (this.viewTakesEnd(event)) return;
    if (this.pointerTracking?.pointerId === event.pointerId) {
      if (this.holdsForPan(event, "up")) return;
      await this.puzzle?.processMouse(
        this.getPuzzleLocation(event),
        this.pointerTracking.release,
      );
      // pointerCapture is automatically released on pointerup.
      this.pointerTracking = undefined;
    } else if (this.pressInFlight?.pointerId === event.pointerId) {
      this.pressInFlight.deferred = event;
    }
  }

  private async handlePointerCancel(event: PointerEvent) {
    if (this.viewTakesEnd(event)) return;
    if (this.pointerTracking?.pointerId === event.pointerId) {
      if (this.holdsForPan(event, "cancel")) return;
      await this.cancelPointerTracking();
    } else if (this.pressInFlight?.pointerId === event.pointerId) {
      this.pressInFlight.deferred = event;
    }
  }

  private async cancelPointerTracking() {
    // The puzzle is told the press is canceled, and sent no drag or release:
    // a position to end the gesture at would be somewhere the player never
    // dragged to.
    this.mayPan = null;
    if (this.pointerTracking) {
      if (this.canvas?.hasPointerCapture(this.pointerTracking.pointerId)) {
        this.canvas.releasePointerCapture(this.pointerTracking.pointerId);
      }
      this.pointerTracking = undefined;
      await this.puzzle?.cancelPress();
    }
  }

  // Context menus: When a user right-clicks, the browser will delay pointer
  // events until the button is released:
  // - If the mouse didn't move between press and release, the browser will send
  //   in rapid succession pointerdown, then contextmenu, and then (only if
  //   preventDefault() was called on contextmenu) pointerup.
  // - If the mouse _did_ move, the browser won't deliver any events at all.
  // No pointermove events are sent for the right button, and there isn't
  // any way to track right-click dragging in a browser.
  private handleContextMenu(event: PointerEvent) {
    // Cancel the context menu unconditionally. Canceling only where the puzzle
    // wanted the right button would need the press's answer from the worker,
    // which arrives after this event. A game with no secondary action
    // (`Game.ignoresSecondaryButton`) wants it too, as its left button.
    event.preventDefault();
  }

  // Disable iOS Safari magnifier bubble popup: it gets mistakenly triggered
  // by several gestures that occur in ordinary gameplay. (And Apple does not
  // respect CSS touch-action or user-select for controlling this behavior.)
  //
  // That takes preventDefault on two events:
  //   - click (disables bubble on long-press)
  //   - the _second_ touchstart in a double tap (disables bubble on double-tap-hold)
  // https://discourse.threejs.org/t/iphone-how-to-remove-text-selection-magnifier/47812/11
  //
  // A second finger is not a second tap.
  //
  // Because other browsers handle CSS touch-action properly, these handlers
  // are only installed on Apple devices.
  private handleClick(event: MouseEvent) {
    event.preventDefault();
  }

  private lastTouchStart = 0; // timestamp milliseconds
  private doubleTapTime = 750; // milliseconds

  @eventOptions({ passive: false })
  private handleTouchStart(event: TouchEvent) {
    if (event.touches.length > 1) return;
    const now = Date.now();
    if (now - this.lastTouchStart < this.doubleTapTime) {
      event.preventDefault();
    }
    this.lastTouchStart = now;
  }

  //
  // Styles
  //

  static override styles = [
    ...PuzzleView.styles,
    css`
      [part="content"]:focus-visible {
        outline: var(--wa-focus-ring);
        outline-offset: var(--wa-focus-ring-offset);
      }

      [part="puzzle"] {
        /* No touch here is the browser's: puzzles want rapid taps and
         * one-finger drags, and two fingers zoom and pan the board, as one
         * does on a zoomed board where its drag means nothing. The page's
         * own pinch-zoom, for low vision, starts anywhere around it.
         * (Insufficient on iOS Safari; see @click and @touchstart handlers.)
         */
        touch-action: none;

        /* Disable long-press selection/magnifier bubble on iOS Safari.
         * If Safari gets a long-press on something that's not selectable
         * (like the puzzle), it looks for something--anything--nearby
         * to select instead. */
        -webkit-user-select: none;
        -moz-user-select: none;
        user-select: none;
        cursor: default;
      }
    `,
  ];
}

/** A key the board offered to the game and the game declined — carrying the
 * original event, so a listener can decide with the full modifier state. */
export type PuzzleKeyUnhandledEvent = CustomEvent<KeyboardEvent>;

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-view-interactive": PuzzleViewInteractive;
  }

  interface HTMLElementEventMap {
    "puzzle-key-unhandled": PuzzleKeyUnhandledEvent;
  }
}
