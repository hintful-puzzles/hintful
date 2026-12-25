/** The places a pentomino can lie on the grid as elements, each numbered by
 * its place in one list of them all, and its cells, inner edges and rim
 * (`describe-runtime.ts`). */

import {
  PENTOMINO_LETTERS,
  PENTOMINO_LYINGS,
  pentominoOf,
} from "../../board/pentominoes.ts";
import type { GridSpace } from "./space.ts";

/** Every place on a space, built at its first read. */
interface Places {
  readonly cells: readonly (readonly number[])[];
  readonly inner: readonly (readonly number[])[];
  readonly rim: readonly (readonly number[])[];
  /** The places over a cell of a shape, by the cell and then the shape. */
  readonly over: readonly (readonly (readonly number[])[])[];
}

const SHAPES = PENTOMINO_LETTERS.length;

/** The cells of each way a pentomino can lie on the grid, by its shape. */
function lyingsOn(sp: GridSpace): { shape: number; cells: number[] }[] {
  return PENTOMINO_LYINGS.flatMap(({ shape, cells }) =>
    sp.cells.flatMap((c) => {
      const x = c % sp.w;
      const y = Math.floor(c / sp.w);
      const on = cells.every(([dx, dy]) => x + dx < sp.w && y + dy < sp.h);
      return on ? [{ shape, cells: cells.map(([dx, dy]) => c + dy * sp.w + dx) }] : [];
    }),
  );
}

function placesOn(sp: GridSpace): Places {
  if (sp.kept.pentominoes !== null) return sp.kept.pentominoes;
  const over = sp.cells.map(() => Array.from({ length: SHAPES }, (): number[] => []));
  const lyings = lyingsOn(sp);
  lyings.forEach(({ shape, cells }, p) => {
    for (const c of cells) over[c][shape].push(p);
  });
  /** Each place's edges to the cells beside its own that `take` takes. */
  const edges = (take: (own: readonly number[], c: number, o: number) => boolean) =>
    lyings.map(({ cells }) =>
      cells.flatMap((c) =>
        sp.adj4[c].filter((o) => take(cells, c, o)).map((o) => sp.edgeOf(c, o)),
      ),
    );
  sp.kept.pentominoes = {
    cells: lyings.map((l) => l.cells),
    inner: edges((own, c, o) => c < o && own.includes(o)),
    rim: edges((own, _, o) => !own.includes(o)),
    over,
  };
  return sp.kept.pentominoes;
}

/** `pentominoes(c, n)`: the places on the grid pentomino `n` can lie over cell
 * `c`, none where `n` is no pentomino. */
export function pentominoesOver(
  sp: GridSpace,
  c: number,
  n: number,
): readonly number[] {
  return placesOn(sp).over[c][n] ?? [];
}

/** `pentomino(S)`: which pentomino the cells `S` are, -1 where none. */
export function pentomino(sp: GridSpace, cells: readonly number[]): number {
  return pentominoOf(sp.w, cells);
}

/** `cells(p)`, in reading order. */
export const pentominoCells = (sp: GridSpace, p: number): readonly number[] =>
  placesOn(sp).cells[p];

/** `inner(p)`: the edges between two of the place's cells. */
export const pentominoInner = (sp: GridSpace, p: number): readonly number[] =>
  placesOn(sp).inner[p];

/** `rim(p)`: the edges between one of the place's cells and a cell outside
 * it. */
export const pentominoRim = (sp: GridSpace, p: number): readonly number[] =>
  placesOn(sp).rim[p];

export type { Places as PentominoPlaces };
