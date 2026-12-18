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
  at: Point;
}

function between(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function middle(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export class TwoFingers {
  private readonly fingers = new Map<number, Finger>();
  private taken = false;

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
    this.fingers.set(id, { from: at, at });
    for (const finger of this.fingers.values()) finger.from = finger.at;
  }

  /** The step this move makes: `null` while the touches are the game's, and
   * for a finger that is not one of the first two. */
  move(id: number, at: Point): PinchStep | null {
    const finger = this.fingers.get(id);
    if (!finger) return null;
    const [a, b] = this.fingers.values();
    const before = b && { apart: between(a.at, b.at), mid: middle(a.at, b.at) };
    finger.at = at;
    if (!before) return null;
    if (!this.taken) {
      // The moves up to here are not made up for, so that the board does not
      // jump by the threshold as the pinch begins.
      this.taken = between(finger.from, at) > this.threshold;
      return null;
    }
    if (finger !== a && finger !== b) return null;
    const mid = middle(a.at, b.at);
    const apart = between(a.at, b.at);
    return {
      // Two fingers at one point have no scale between them.
      factor: before.apart > 0 && apart > 0 ? apart / before.apart : 1,
      at: before.mid,
      by: { x: mid.x - before.mid.x, y: mid.y - before.mid.y },
    };
  }

  /** A finger lifted or was canceled. */
  up(id: number): void {
    this.fingers.delete(id);
    if (this.fingers.size === 0) this.taken = false;
  }
}
