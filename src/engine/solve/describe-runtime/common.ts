/**
 * `common(t, u over B)`: how many values two terms share over the bindings,
 * each counted as often as both hold it. It is one pass rather than a sum over
 * the domain of the smaller of two counts, since a hint scores millions of
 * rows by it.
 */

/**
 * Takes one more value of each side and returns how many new pairs they make.
 * `left` holds, a value, how many of the first side's are still unpaired, or
 * less than none how many of the second's. A value outside it, -1 for none, is
 * neither kept nor found, so it is shared with nothing.
 */
export function pairOff(left: Int32Array, a: number, b: number): number {
  let paired = 0;
  if (left[a] < 0) paired++;
  left[a]++;
  if (left[b] > 0) paired++;
  left[b]--;
  return paired;
}
