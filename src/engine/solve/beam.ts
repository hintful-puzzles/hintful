/**
 * How many moves a good line from a board to its finish has, by a beam: every
 * board the best so far lead to, of which the nearest to finished are kept, and
 * so on until one is finished. It is what a par is read off where no search
 * reaches a shortest line, and nothing plays the line, so only its length is
 * kept.
 *
 * It is a function of the board alone, with no clock and no chance in it: the
 * same board has the same par on every device.
 */

/** A board one move on. `left` says how far from finished it looks, 0 where it
 * is, and `key` tells it from the others. */
export interface Reached<S> {
  readonly key: number;
  readonly left: number;
  board(): S;
}

export interface BeamSearch<S> {
  readonly start: { readonly board: S; readonly key: number };
  next(board: S): Iterable<Reached<S>>;
  /** How many boards are kept at each move. */
  readonly width: number;
  /** The most moves looked for. */
  readonly most: number;
  /** How many moves from finished some boards are, by their keys. */
  readonly near?: ReadonlyMap<number, number>;
  /** How many moves another search finishes `board` in, asked of the nearest
   * board every {@link REST_EVERY} moves: for a game whose beam may end on
   * boards nothing finishes. */
  rest?(board: S): number | null;
}

const REST_EVERY = 4;

/** The nearest to finished of `reached`, no board twice and none of `seen`,
 * which they are added to. Boards that look as near are taken by their keys,
 * which is no order the board has, so the beam does not lean to one side. */
function nearest<S>(
  reached: readonly Reached<S>[],
  width: number,
  seen: Set<number>,
): Reached<S>[] {
  // Sorting the numbers first leaves few of the boards to sort. A board may be
  // reached by several moves, so more are looked at than are kept.
  const lefts = Float64Array.from(reached, (r) => r.left).sort();
  const cut = lefts[Math.min(3 * width, lefts.length) - 1];
  const kept: Reached<S>[] = [];
  const near = reached.filter((r) => r.left <= cut);
  for (const r of near.sort((a, b) => a.left - b.left || a.key - b.key)) {
    if (kept.length === width) break;
    if (seen.has(r.key)) continue;
    seen.add(r.key);
    kept.push(r);
  }
  return kept;
}

/** The moves of the line found, or `null` where the beam finds none. */
export function beamLength<S>(search: BeamSearch<S>): number | null {
  const { start, next, width, most, near } = search;
  const seen = new Set([start.key]);
  let boards = [start.board];
  let best = Infinity;
  for (let made = 1; made <= most && made < best && boards.length > 0; made++) {
    const kept = nearest(
      boards.flatMap((b) => [...next(b)]),
      width,
      seen,
    );
    const home = kept.map((r) => (r.left === 0 ? 0 : (near?.get(r.key) ?? Infinity)));
    const fewest = Math.min(...home);
    if (fewest < Infinity) return Math.min(best, made + fewest);
    boards = kept.map((r) => r.board());
    if (made % REST_EVERY === 0 && boards.length > 0)
      best = Math.min(best, made + (search.rest?.(boards[0]) ?? Infinity));
  }
  return best < Infinity ? best : null;
}

/** Two hashes of 32 and 21 bits as one key, exact in a number. */
export const keyOf = (a: number, b: number): number =>
  (a >>> 0) * 0x200000 + (b & 0x1fffff);

/** `v` at place `at`, mixed into 32 bits. Boards that differ in some places
 * differ by the sums of these. */
export function mixed(v: number, at: number, salt: number): number {
  let x = Math.imul(v + 1, 0x9e3779b1) ^ Math.imul(at + salt, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 13), 0x27d4eb2f);
  return x ^ (x >>> 16);
}

/** The key of a board packed into `words`. */
export function keyOfWords(words: ArrayLike<number>): number {
  let [a, b] = [0, 0];
  for (let i = 0; i < words.length; i++) {
    a = (a + mixed(words[i], i, 1)) | 0;
    b = (b + mixed(words[i], i, 7919)) | 0;
  }
  return keyOf(a, b);
}
