/**
 * A row scored place by place (`probed.places`): each place of a guessed row
 * is marked against the hidden one. Places in place first; then, left to
 * right, a value is marked elsewhere while the answer still has a copy of it
 * that is neither in place nor already claimed, so a row repeating a value the
 * answer has once is told so.
 */

/** A place whose value is nowhere the answer has one to spare. */
export const ABSENT = 0;
/** A place whose value the answer has, somewhere else. */
export const ELSEWHERE = 1;
/** A place whose value is the answer's there. */
export const IN_PLACE = 2;

/** Copies of each value of the answer not yet claimed, reused by every score:
 * values are below 32, as a square's mask of them is. */
const spare = new Int32Array(32);

/** The mark of each place of `row` against the answer at `cells` of `g`. */
export function placedMarks(
  g: ArrayLike<number>,
  cells: ArrayLike<number>,
  row: ArrayLike<number>,
): number[] {
  const marks: number[] = [];
  spare.fill(0);
  for (let i = 0; i < cells.length; i++) {
    const v = g[cells[i]];
    marks.push(row[i] === v ? IN_PLACE : ABSENT);
    if (row[i] !== v) spare[v]++;
  }
  for (let i = 0; i < cells.length; i++) {
    const v = row[i];
    if (marks[i] === IN_PLACE || spare[v] === 0) continue;
    marks[i] = ELSEWHERE;
    spare[v]--;
  }
  return marks;
}

/**
 * {@link placedMarks} of the row at `G[go..]` against the one at `A[ao..]`,
 * as one number, each place's mark a base-3 digit. Choosing a row scores
 * millions of pairs, so it makes no array.
 */
export function placedKey(
  G: ArrayLike<number>,
  go: number,
  A: ArrayLike<number>,
  ao: number,
  len: number,
): number {
  spare.fill(0);
  let key = 0;
  let digit = 1;
  for (let i = 0; i < len; i++, digit *= 3) {
    if (G[go + i] === A[ao + i]) key += IN_PLACE * digit;
    else spare[A[ao + i]]++;
  }
  digit = 1;
  for (let i = 0; i < len; i++, digit *= 3) {
    const v = G[go + i];
    if (v === A[ao + i] || spare[v] === 0) continue;
    key += digit;
    spare[v]--;
  }
  return key;
}
