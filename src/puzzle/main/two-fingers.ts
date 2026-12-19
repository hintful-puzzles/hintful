/**
 * Which touches are the view's: two fingers that move zoom and pan the board
 * together, and everything else is the game's.
 *
 * Positions in, what to do out, so it is tested without a DOM.
 * `view-interactive.ts` feeds it every touch, and cancels the game's stroke
 * when it takes them. Two fingers for the view, and a stroke they interrupt
 * being dropped, are as in Chris Boyle's Android port.
 */

import type { Point } from "../../engine/contract/types.ts";

/** One step of a pinch: scale by `factor` about `at`, then move by `by`. */
export interface PinchStep {
  readonly factor: number;
  readonly at: Point;
  readonly by: Point;
}

interface Finger {
  /** Where it was when the latest finger landed. */
  from: Point;
  /** Where it was at the last frame, which the view has caught up with. */
  shown: Point;
  at: Point;
}

function between(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function middle(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * The view steps once a frame (`frame`), never once a finger. A browser
 * reports the fingers of one touch as a pointer event each, so between two of
 * them one finger has moved and the other not, and a pan read finger by finger
 * is a pinch half the time. The halves cancel only in pairs: a gesture taken
 * on the first of a pair keeps the zoom of the half it skipped, a tenth of the
 * board for a quick pan.
 */
export class TwoFingers {
  private readonly fingers = new Map<number, Finger>();
  private taken = false;
  /** Taken since the last frame, which the view does not catch up on. */
  private justTaken = false;

  /** `threshold`: how far a finger moves, in pixels, before two that are down
   * are a pinch and not a two-finger tap. */
  constructor(private readonly threshold: number) {}

  /** Whether the touches are the view's, until every finger is up. */
  get isViews(): boolean {
    return this.taken;
  }

  /** Whether any finger is down. */
  get isTouched(): boolean {
    return this.fingers.size > 0;
  }

  /** A finger landed. `first` says none was down before it, so that one whose
   * lift was never heard of is forgotten. */
  down(id: number, at: Point, first = false): void {
    if (first) {
      this.fingers.clear();
      this.taken = false;
    }
    this.fingers.set(id, { from: at, shown: at, at });
    for (const finger of this.fingers.values()) {
      finger.from = finger.at;
      finger.shown = finger.at;
    }
  }

  /** A finger moved. Two that are down become the view's once either has
   * moved past the threshold. */
  move(id: number, at: Point): void {
    const finger = this.fingers.get(id);
    if (!finger) return;
    finger.at = at;
    if (
      !this.taken &&
      this.fingers.size >= 2 &&
      between(finger.from, at) > this.threshold
    ) {
      this.taken = true;
      this.justTaken = true;
    }
  }

  /** The step the first two fingers made since the last frame: `null` while
   * the touches are the game's, and for the frame they are taken in, whose
   * moves are not made up for, so that the board does not jump by the
   * threshold as the pinch begins. */
  frame(): PinchStep | null {
    const [a, b] = this.fingers.values();
    const step = this.taken && !this.justTaken && a && b ? pinched(a, b) : null;
    this.justTaken = false;
    for (const finger of this.fingers.values()) finger.shown = finger.at;
    return step;
  }

  /** A finger lifted or was canceled. */
  up(id: number): void {
    this.fingers.delete(id);
    if (this.fingers.size === 0) this.taken = false;
  }
}

function pinched(a: Finger, b: Finger): PinchStep {
  const mid = middle(a.at, b.at);
  const was = middle(a.shown, b.shown);
  const apart = between(a.at, b.at);
  const wasApart = between(a.shown, b.shown);
  return {
    // Two fingers at one point have no scale between them.
    factor: wasApart > 0 && apart > 0 ? apart / wasApart : 1,
    at: was,
    by: { x: mid.x - was.x, y: mid.y - was.y },
  };
}
