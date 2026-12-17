/** The `pieces` segment: the numbered pieces of a layer, as upstream's
 * `slide.c` writes them. */

import {
  DESC_MALFORMED,
  DESC_TOO_LONG,
  descNeedsOne,
} from "../../contract/desc-error.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import { readRunEnd, writeCounted } from "./counted.ts";
import { after, type SegmentKind } from "./segment.ts";

/**
 * The numbered pieces of layer `pieces`: a letter a cell in reading order, `a`
 * a piece's first cell, `e` an empty cell and `w` one of layer `wall`, a run
 * of one letter being the letter and its length, or `d` and how far back its
 * piece's cell before it is. With `main`, piece 1's first cell is `m`, and
 * there is one. `f` before a letter puts its cells in layer `gate`; a `d`
 * takes none, so a gate under a piece's later cell is not written. The other
 * pieces are numbered as they come.
 */
export interface PiecesSegment {
  readonly pieces: string;
  readonly main?: 1;
  readonly wall?: string;
  readonly gate?: string;
  readonly before?: string;
}

/** The cell `d` puts in the piece of a cell before `c`: that cell, which is
 * one of the `latest` cells of its pieces and is so no longer. */
function followed(r: DescReader, c: number, latest: Set<number>): number {
  const before = c - r.int(1, Math.max(1, c));
  if (!latest.delete(before)) r.fail(DESC_MALFORMED);
  latest.add(c);
  return before;
}

/** The `size` cells of a board, a run's letters read written out or counted,
 * and how many are a main piece's first. */
function readCells(
  r: DescReader,
  { main, gate }: PiecesSegment,
  letters: string,
  size: number,
) {
  const piece = new Int32Array(size);
  const walls = new Int32Array(size);
  const gates = new Int32Array(size);
  // Each piece's latest cell, the one its next can follow.
  const latest = new Set<number>();
  let mains = 0;
  let next = main === undefined ? 1 : 2;
  for (let c = 0; c < size; ) {
    if (r.accept("d")) {
      piece[c] = piece[followed(r, c, latest)];
      c++;
      continue;
    }
    const gated = gate !== undefined && r.accept("f") ? 1 : 0;
    const letter = r.char((l) => letters.includes(l));
    const end = readRunEnd(r, c, size);
    gates.fill(gated, c, end);
    walls.fill(letter === "w" ? 1 : 0, c, end);
    for (; c < end; c++) {
      if (letter !== "m" && letter !== "a") continue;
      if (letter === "m") mains++;
      piece[c] = letter === "m" ? 1 : next++;
      latest.add(c);
    }
  }
  return { piece, walls, gates, mains };
}

export const pieces: SegmentKind<PiecesSegment> = after({
  encode({ pieces, main, wall, gate }, { position }) {
    const last = new Map<number, number>();
    const cells = Array.from(position[pieces], (piece, c) => {
      const before = last.get(piece);
      if (piece !== 0) last.set(piece, c);
      if (piece !== 0 && before !== undefined) return `d${c - before}`;
      const f = gate !== undefined && position[gate][c] === 1 ? "f" : "";
      if (piece !== 0) return `${f}${piece === main ? "m" : "a"}`;
      return `${f}${wall !== undefined && position[wall][c] === 1 ? "w" : "e"}`;
    });
    return writeCounted(cells, (cell) => cell.startsWith("d"));
  },
  decode(seg, { r, size, position }) {
    const { pieces, main, wall, gate } = seg;
    const letters = `ae${main === undefined ? "" : "m"}${wall === undefined ? "" : "w"}`;
    const read = readCells(r, seg, letters, size);
    if (r.peekIs((l) => `${letters}df`.includes(l))) r.fail(DESC_TOO_LONG);
    if (main !== undefined && read.mains !== 1)
      r.fail(descNeedsOne("main piece", read.mains));
    position[pieces] = read.piece;
    if (wall !== undefined) position[wall] = read.walls;
    if (gate !== undefined) position[gate] = read.gates;
  },
});
