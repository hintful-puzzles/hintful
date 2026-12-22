/**
 * A drawing whose motion starts from what the screen shows, not from the board
 * a move left: a frame of it depends on the frames before, which no fresh draw
 * state knows.
 */

/** A draw state that keeps such a motion apart, a new value each frame, so
 * another draw state can take it over (`testing/repaint-differential.ts`).
 * Nothing else a frame depends on belongs in it: a cache kept here is one the
 * comparison with a fresh frame cannot convict. */
export interface MovingDrawState<Motion = unknown> {
  motion: Readonly<Motion>;
}
