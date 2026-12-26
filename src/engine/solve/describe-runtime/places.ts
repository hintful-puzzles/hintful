/** The places a shape of a few squares can lie on the grid as elements, each
 * numbered by its place in one list of its set's, and its cells, inner edges
 * and rim (`describe-runtime.ts`). */

import { PENTOMINOES } from "../../board/pentominoes.ts";
import { type Polyominoes, polyominoOf } from "../../board/polyominoes.ts";
import { TETROMINOES } from "../../board/tetrominoes.ts";
import type { GridSpace } from "./space.ts";

/** Every place on a space of one set's shapes, built at its first read. */
export interface Places {
  readonly cells: readonly (readonly number[])[];
  readonly shape: readonly number[];
  readonly inner: readonly (readonly number[])[];
  readonly rim: readonly (readonly number[])[];
  /** The places over a cell of a shape, by the cell and then the shape. */
  readonly over: readonly (readonly (readonly number[])[])[];
  /** The places whose first cell in reading order a cell is. */
  readonly from: readonly (readonly number[])[];
}

/** The cells of each way a shape of `set` can lie on the grid, by its shape. */
function lyingsOn(
  sp: GridSpace,
  set: Polyominoes,
): { shape: number; cells: number[] }[] {
  return set.lyings.flatMap(({ shape, cells }) =>
    sp.cells.flatMap((c) => {
      const x = c % sp.w;
      const y = Math.floor(c / sp.w);
      const on = cells.every(([dx, dy]) => x + dx < sp.w && y + dy < sp.h);
      return on ? [{ shape, cells: cells.map(([dx, dy]) => c + dy * sp.w + dx) }] : [];
    }),
  );
}

function placesOn(sp: GridSpace, set: Polyominoes): Places {
  const over = sp.cells.map(() =>
    Array.from({ length: set.letters.length }, (): number[] => []),
  );
  const from = sp.cells.map((): number[] => []);
  const lyings = lyingsOn(sp, set);
  lyings.forEach(({ shape, cells }, p) => {
    from[cells[0]].push(p);
    for (const c of cells) over[c][shape].push(p);
  });
  /** Each place's edges to the cells beside its own that `take` takes. */
  const edges = (take: (own: readonly number[], c: number, o: number) => boolean) =>
    lyings.map(({ cells }) =>
      cells.flatMap((c) =>
        sp.adj4[c].filter((o) => take(cells, c, o)).map((o) => sp.edgeOf(c, o)),
      ),
    );
  return {
    cells: lyings.map((l) => l.cells),
    shape: lyings.map((l) => l.shape),
    inner: edges((own, c, o) => c < o && own.includes(o)),
    rim: edges((own, _, o) => !own.includes(o)),
    over,
    from,
  };
}

const pentominoPlaces = (sp: GridSpace): Places => {
  sp.kept.pentominoes ??= placesOn(sp, PENTOMINOES);
  return sp.kept.pentominoes;
};

const tetrominoPlaces = (sp: GridSpace): Places => {
  sp.kept.tetrominoes ??= placesOn(sp, TETROMINOES);
  return sp.kept.tetrominoes;
};

/** `pentominoes(c, n)`: the places on the grid pentomino `n` can lie over cell
 * `c`, none where `n` is no pentomino. */
export function pentominoesOver(
  sp: GridSpace,
  c: number,
  n: number,
): readonly number[] {
  return pentominoPlaces(sp).over[c][n] ?? [];
}

/** `tetrominoes_in(S)`: the places a tetromino can lie within the cells `S`,
 * by its first cell in the order of `S`. */
export function tetrominoesIn(sp: GridSpace, S: readonly number[]): readonly number[] {
  const { cells, from } = tetrominoPlaces(sp);
  const out: number[] = [];
  for (const c of S)
    for (const p of from[c]) if (cells[p].every((d) => S.includes(d))) out.push(p);
  return out;
}

/** `pentomino(S)`: which pentomino the cells `S` are, -1 where none. */
export function pentomino(sp: GridSpace, cells: readonly number[]): number {
  return polyominoOf(PENTOMINOES, sp.w, cells);
}

/** `tetromino(S)`: which tetromino the cells `S` are, -1 where none. */
export function tetromino(sp: GridSpace, cells: readonly number[]): number {
  return polyominoOf(TETROMINOES, sp.w, cells);
}

/** `tetromino(p)`: which tetromino a place is of. */
export const tetrominoShape = (sp: GridSpace, p: number): number =>
  tetrominoPlaces(sp).shape[p];

/** `cells(p)`, in reading order. */
export const pentominoCells = (sp: GridSpace, p: number): readonly number[] =>
  pentominoPlaces(sp).cells[p];
export const tetrominoCells = (sp: GridSpace, p: number): readonly number[] =>
  tetrominoPlaces(sp).cells[p];

/** `inner(p)`: the edges between two of the place's cells. */
export const pentominoInner = (sp: GridSpace, p: number): readonly number[] =>
  pentominoPlaces(sp).inner[p];

/** `rim(p)`: the edges between one of the place's cells and a cell outside
 * it. */
export const pentominoRim = (sp: GridSpace, p: number): readonly number[] =>
  pentominoPlaces(sp).rim[p];
