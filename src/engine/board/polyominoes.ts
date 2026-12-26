/**
 * The shapes of a few squares joined side by side, each numbered by its
 * letter's place in the letters of its set, in every way it can lie: turned
 * and mirrored. A set is one size of shape (`pentominoes.ts`,
 * `tetrominoes.ts`).
 */

/** Squares as offsets across and down, from the least of each. */
type Offsets = readonly (readonly [number, number])[];

/** One way a shape lies. */
export interface Lying {
  readonly shape: number;
  readonly cells: Offsets;
}

/** Every shape of `size` squares. */
export interface Polyominoes {
  readonly size: number;
  /** The letter each is known by, in the order they are numbered. */
  readonly letters: string;
  /** Every way each lies, none twice, by the shape, each as it is drawn
   * first. */
  readonly lyings: readonly Lying[];
  /** Each way's shape, by its offsets as one number. */
  readonly shapeOf: ReadonlyMap<number, number>;
}

/** The box a shape's offsets are numbered in, a side: the most squares a
 * shape has. */
const BOX = 5;

/** `cells` moved to start at 0 each way, in reading order. */
function settled(cells: Offsets): Offsets {
  const x0 = Math.min(...cells.map(([x]) => x));
  const y0 = Math.min(...cells.map(([, y]) => y));
  return cells
    .map(([x, y]) => [x - x0, y - y0] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** The offsets as one number, {@link settled} first: a bit a square of the
 * box. */
const codeOf = (cells: Offsets): number =>
  cells.reduce((bits, [x, y]) => bits | (1 << (BOX * y + x)), 0);

/** The set of the shapes `drawn`, each the way it looks most like its letter,
 * a string a row, in the order of `letters`. */
export function polyominoes(
  letters: string,
  drawn: readonly (readonly string[])[],
): Polyominoes {
  const lyings = drawn.flatMap((rows, shape) => {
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
  return {
    size: lyings[0].cells.length,
    letters,
    lyings,
    shapeOf: new Map(lyings.map(({ shape, cells }) => [codeOf(cells), shape])),
  };
}

/** Which shape of `set` the cells `cells`, on a grid `w` wide, are; -1 where
 * they are none. */
export function polyominoOf(
  set: Polyominoes,
  w: number,
  cells: readonly number[],
): number {
  if (cells.length !== set.size) return -1;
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
    if (x >= BOX || y >= BOX) return -1;
    bits |= 1 << (BOX * y + x);
  }
  return set.shapeOf.get(bits) ?? -1;
}
