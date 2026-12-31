/**
 * How a piece comes onto a board whose parts hold one each (`play.pieces`) and
 * off it, each as one edit of the squares' own marks, so the board keeps
 * nothing of a piece but its shaded squares. None of it asks whether the piece
 * is right.
 */

import { polyominoOf } from "../../board/polyominoes.ts";
import { TETROMINOES } from "../../board/tetrominoes.ts";
import type { Partition } from "../../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { partitionIn } from "../clues.ts";
import type { FillPlay } from "../play.ts";
import { type Laying, offGrid, type Way, waysOf } from "./laying.ts";

type Pieces = NonNullable<FillPlay["pieces"]>;

const partsOf = (b: FillBoard, { in: part }: Pieces): Partition =>
  partitionIn(b.dealt, part);

/** The squares of `G`, a part, that hold `shaded`, where they are a whole
 * piece; else `null`. */
function pieceIn(b: FillBoard, G: readonly number[], shaded: number): number[] | null {
  const on = G.filter((c) => b.values[c] === shaded);
  return polyominoOf(TETROMINOES, b.w, on) < 0 ? null : on;
}

/** The finished pieces of board `b`, each its shape, by its place in the
 * letters of `play.pieces`, and its squares. */
export function finishedPieces(
  b: FillBoard,
  pieces: Pieces,
  shaded: number,
): { shape: number; cells: readonly number[] }[] {
  return partsOf(b, pieces).cells.flatMap((G) => {
    const cells = pieceIn(b, G, shaded);
    if (cells === null) return [];
    const letter = TETROMINOES.letters[polyominoOf(TETROMINOES, b.w, cells)];
    const shape = pieces.letters.indexOf(letter);
    return shape < 0 ? [] : [{ shape, cells }];
  });
}

/** Way `cells` of a shape within the squares `G`, its middle as near `at` as it
 * can be; `null` where it does not fit in them. */
function nearest(
  { w }: FillBoard,
  G: readonly number[],
  cells: Way,
  at: { readonly x: number; readonly y: number },
): number[] | null {
  const inside = new Set(G);
  const wide = 1 + Math.max(...cells.map(([x]) => x));
  const high = 1 + Math.max(...cells.map(([, y]) => y));
  const [[ax, ay]] = cells;
  let best: number[] | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const c of G) {
    const [x0, y0] = [(c % w) - ax, Math.floor(c / w) - ay];
    if (x0 < 0 || x0 + wide > w) continue;
    const on = cells.map(([x, y]) => (y0 + y) * w + x0 + x);
    const away = Math.hypot(x0 + wide / 2 - at.x, y0 + high / 2 - at.y);
    if (away >= least || !on.every((d) => inside.has(d))) continue;
    best = on;
    least = away;
  }
  return best;
}

/** The pieces of `module`'s board, laid by shading their squares. */
export function shadeLaying(module: FillModule, pieces: Pieces): Laying {
  const shaded = module.play?.primary;
  if (shaded === undefined) throw new Error("play pieces: no value to shade");
  const ways = waysOf(TETROMINOES, pieces.letters);
  const partAt = (b: FillBoard, c: number): readonly number[] => {
    const { of, cells } = partsOf(b, pieces);
    return cells[of[c]];
  };
  return {
    letters: pieces.letters,
    ways,
    back: "Shade",
    halfGrid: false,
    // Never over the edge of a part, which no answer crosses: it goes to the
    // part under it, turned where it can't lie there as it is held.
    placedAt(b, shape, way, at) {
      if (offGrid(b, at)) return null;
      const on = (v: number, size: number): number =>
        Math.max(0, Math.min(size - 1, Math.floor(v)));
      const G = partAt(b, on(at.y, b.h) * b.w + on(at.x, b.w));
      const turned = ways[shape];
      for (let k = 0; k < turned.length; k++) {
        const got = nearest(b, G, turned[(way + k) % turned.length], at);
        if (got !== null) return got;
      }
      return null;
    },
    layEdit(b, G) {
      const set = partAt(b, G[0]).flatMap((c) => {
        const lies = G.includes(c);
        if (lies === (b.values[c] === shaded)) return [];
        return [c, lies ? shaded : 0];
      });
      return set.length === 0 ? null : { set };
    },
    takeUp(b, c) {
      const piece = pieceIn(b, partAt(b, c), shaded);
      return piece?.includes(c) ? { set: piece.flatMap((d) => [d, 0]) } : null;
    },
  };
}
