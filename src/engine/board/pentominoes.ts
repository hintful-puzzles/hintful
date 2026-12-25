/**
 * The twelve pentominoes, each numbered by its letter's place in
 * {@link PENTOMINO_LETTERS}, in every way it can lie: turned and mirrored.
 */

/** The letter each is known by (Golomb's), in the order they are numbered. */
export const PENTOMINO_LETTERS = "FILNPTUVWXYZ";

/** Each the way it looks most like its letter, a string a row, in the order of
 * the letters: the first way it lies in {@link PENTOMINO_LYINGS}. */
const DRAWN: readonly (readonly string[])[] = [
  [".##", "##.", ".#."],
  ["#", "#", "#", "#", "#"],
  ["#.", "#.", "#.", "##"],
  [".#", ".#", "##", "#."],
  ["##", "##", "#."],
  ["###", ".#.", ".#."],
  ["#.#", "###"],
  ["#..", "#..", "###"],
  ["#..", "##.", ".##"],
  [".#.", "###", ".#."],
  [".#", "##", ".#", ".#"],
  ["##.", ".#.", ".##"],
];

/** Squares as offsets across and down, from the least of each. */
type Offsets = readonly (readonly [number, number])[];

/** `cells` moved to start at 0 each way, in reading order. */
function settled(cells: Offsets): Offsets {
  const x0 = Math.min(...cells.map(([x]) => x));
  const y0 = Math.min(...cells.map(([, y]) => y));
  return cells
    .map(([x, y]) => [x - x0, y - y0] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** The offsets as one number, {@link settled} first: a bit a square of a five
 * by five box. */
const codeOf = (cells: Offsets): number =>
  cells.reduce((bits, [x, y]) => bits | (1 << (5 * y + x)), 0);

/** One way a pentomino lies. */
export interface Lying {
  readonly shape: number;
  readonly cells: Offsets;
}

/** Every way each pentomino lies, none twice, by the shape, each as it is
 * drawn first. */
export const PENTOMINO_LYINGS: readonly Lying[] = DRAWN.flatMap((rows, shape) => {
  let cells = settled(
    rows.flatMap((row, y) =>
      [...row].flatMap((ch, x) => (ch === "#" ? [[x, y] as const] : [])),
    ),
  );
  const ways = new Map<number, Offsets>();
  for (let i = 0; i < 8; i++) {
    ways.set(codeOf(cells), cells);
    cells = settled(cells.map(([x, y]) => (i === 3 ? [-x, y] : [-y, x])));
  }
  return [...ways.values()].map((way) => ({ shape, cells: way }));
});

const SHAPE_OF: ReadonlyMap<number, number> = new Map(
  PENTOMINO_LYINGS.map(({ shape, cells }) => [codeOf(cells), shape]),
);

/** Which pentomino `cells`, on a grid `w` wide, are; -1 where they are none. */
export function pentominoOf(w: number, cells: readonly number[]): number {
  if (cells.length !== 5) return -1;
  let x0 = w;
  let y0 = Number.POSITIVE_INFINITY;
  for (const c of cells) {
    x0 = Math.min(x0, c % w);
    y0 = Math.min(y0, Math.floor(c / w));
  }
  let bits = 0;
  for (const c of cells) {
    const x = (c % w) - x0;
    const y = Math.floor(c / w) - y0;
    if (x > 4 || y > 4) return -1;
    bits |= 1 << (5 * y + x);
  }
  return SHAPE_OF.get(bits) ?? -1;
}
