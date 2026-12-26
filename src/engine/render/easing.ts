/**
 * The curve a move's animation takes its time through: the midend eases the
 * `animTime` it hands `redraw`, so every game that moves a piece in answer to
 * the player moves it the same way.
 *
 * Motion that answers an input starts fast and settles gently into place;
 * a constant speed reads as mechanical, and one that starts slowly reads as
 * lag (Material Design 3, "Easing and duration": emphasized decelerate).
 */

/** Share `t` of an animation's time, as the share of its way covered: cubic
 * ease-out, `t` clamped to [0, 1]. */
export function easeOut(t: number): number {
  const u = 1 - Math.min(1, Math.max(0, t));
  return 1 - u * u * u;
}

/** The share of an animation's time at which `easeOut` has covered share `e` of
 * its way: the plain clock, for one of several parts that play in turn. Eased as
 * one, the later parts are the slow tail of the curve and the earlier its rush. */
export const uneased = (e: number): number =>
  1 - Math.cbrt(1 - Math.min(1, Math.max(0, e)));
