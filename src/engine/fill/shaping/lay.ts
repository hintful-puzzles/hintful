/**
 * How a piece comes onto a board of borders and off it, each as one edit:
 * laid whole, closed round five squares penciled with its letter, or taken up.
 * None of it asks whether the piece is right.
 */

import { PENTOMINOES, pentominoOf } from "../../board/pentominoes.ts";
import type { Point } from "../../contract/types.ts";
import { clueAt, type GridSpace } from "../../solve/describe-runtime.ts";
import { wallGroups } from "../../solve/described-rules.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { listOf } from "../clues.ts";
import type { Edit } from "../edit.ts";
import { offSquares } from "../off-squares.ts";
import { spaceOf } from "../space.ts";
import { type Laying, offGrid, waysOf } from "./laying.ts";
import { letterSlot, wallOf } from "./state.ts";

/** The squares of a piece. */
const PIECE = 5;

const WAYS = waysOf(PENTOMINOES, PENTOMINOES.letters);

/** How far from the pointer, in squares, a piece goes to fit the outline of a
 * board that is no whole grid. It is drawn where it would lie, and by touch it is
 * held clear of the finger, so it may go some way. */
const NUDGE = 2.5;

/** The squares way `way` of `shape` covers on board `b` with its middle as near
 * `at`, in squares from the grid's corner, as it fits; `null` where `at` is off
 * the grid, or the squares off the board leave it no room near there. */
export function placedAt(
  module: FillModule,
  b: FillBoard,
  shape: number,
  way: number,
  at: Point,
): number[] | null {
  const { w, h } = b;
  if (offGrid(b, at)) return null;
  const cells = WAYS[shape][way];
  const wide = 1 + Math.max(...cells.map(([x]) => x));
  const high = 1 + Math.max(...cells.map(([, y]) => y));
  const start = (middle: number, size: number, room: number): number =>
    Math.max(0, Math.min(room - size, Math.round(middle - size / 2)));
  const from = { x: start(at.x, wide, w), y: start(at.y, high, h) };
  const on = (x0: number, y0: number): number[] =>
    cells.map(([x, y]) => (y0 + y) * w + x0 + x);
  const off = offSquares(module, b);
  if (off === null) return on(from.x, from.y);
  let best: number[] | null = null;
  let least = NUDGE;
  for (let y0 = Math.max(0, from.y - 3); y0 <= Math.min(h - high, from.y + 3); y0++)
    for (let x0 = Math.max(0, from.x - 3); x0 <= Math.min(w - wide, from.x + 3); x0++) {
      const G = on(x0, y0);
      const away = Math.hypot(x0 + wide / 2 - at.x, y0 + high / 2 - at.y);
      if (away >= least || G.some((c) => off[c] === 1)) continue;
      best = G;
      least = away;
    }
  return best;
}

/** A board's walls and penciled letters as a gesture is changing them. */
interface Draft {
  readonly b: FillBoard;
  readonly sp: GridSpace;
  readonly wall: number;
  readonly values: Int16Array;
  readonly letters: Uint8Array;
}

function draftOf(module: FillModule, b: FillBoard): Draft {
  return {
    b,
    sp: spaceOf(module, b),
    wall: wallOf(module),
    values: b.values.slice(),
    letters: letterSlot.of(b).slice(),
  };
}

/** What `d` changes of its board, `null` where nothing. */
function editOf({ b, values, letters }: Draft): Edit | null {
  const pairs = (next: ArrayLike<number>, was: ArrayLike<number>): number[] =>
    Array.from(next).flatMap((v, i) => (v === was[i] ? [] : [i, v]));
  const set = pairs(values, b.values);
  const letter = pairs(letters, letterSlot.of(b));
  if (set.length === 0 && letter.length === 0) return null;
  return {
    ...(set.length > 0 ? { set } : {}),
    ...(letter.length > 0 ? { letter } : {}),
  };
}

/** The piece each square is in, `null` where the walls close off no five
 * squares round it. */
function piecesOf({ values, sp, wall }: Draft): (readonly number[] | null)[] {
  const { of, cells } = wallGroups(values, sp, wall);
  return Array.from(of, (g) => {
    const G = cells.get(g) ?? [];
    return G.length === PIECE ? G : null;
  });
}

/** Takes the walls round piece `G` down, but where another piece needs one. */
function loosen(d: Draft, G: readonly number[]): void {
  const pieces = piecesOf(d);
  const inside = new Set(G);
  for (const e of d.sp.edges) {
    const [a, z] = [d.sp.edgeEnds[2 * e], d.sp.edgeEnds[2 * e + 1]];
    if (inside.has(a) === inside.has(z) || d.b.fixed[e] !== 0) continue;
    if (pieces[inside.has(a) ? z : a] === null) d.values[e] = 0;
  }
}

/** Walls round the squares `G` and none among them, with no letter left on
 * them: the piece says its shape. */
function close(d: Draft, G: readonly number[]): void {
  const inside = new Set(G);
  for (const e of d.sp.edges) {
    const both =
      Number(inside.has(d.sp.edgeEnds[2 * e])) +
      Number(inside.has(d.sp.edgeEnds[2 * e + 1]));
    if (both === 1) d.values[e] = d.wall;
    else if (both === 2 && d.values[e] === d.wall) d.values[e] = 0;
  }
  for (const c of G) d.letters[c] = 0;
}

/** Laying a piece on the squares `G`: every piece it covers part of comes
 * up. `null` where it lies there already. */
function layEdit(module: FillModule, b: FillBoard, G: readonly number[]): Edit | null {
  const d = draftOf(module, b);
  const pieces = piecesOf(d);
  const covered = new Set(G.flatMap((c) => (pieces[c] === null ? [] : [pieces[c]])));
  const same = (P: readonly number[]): boolean => P.every((c) => G.includes(c));
  for (const P of covered) if (!same(P)) loosen(d, P);
  close(d, G);
  return editOf(d);
}

/** The five squares joined to `c` that all hold letter `v`, given or
 * penciled, where they are `v`'s shape and the player has marked no side of
 * them open; else `null`. */
function fiveAt(
  d: Draft,
  letterOf: (c: number) => number,
  c: number,
  v: number,
): readonly number[] | null {
  const { sp, b, values, wall } = d;
  const G = [c];
  for (const at of G)
    for (const next of sp.adj4[at])
      if (
        letterOf(next) === v &&
        !G.includes(next) &&
        values[sp.edgeOf(Math.min(at, next), Math.max(at, next))] !== wall
      )
        G.push(next);
  if (G.length !== PIECE || pentominoOf(b.w, G) !== v - 1) return null;
  const openSide = sp.edges.some(
    (e) =>
      values[e] !== 0 &&
      values[e] !== wall &&
      G.includes(sp.edgeEnds[2 * e]) !== G.includes(sp.edgeEnds[2 * e + 1]),
  );
  return openSide ? null : G;
}

/**
 * What passing over the squares `path` with letter `v` in hand makes, `v` one
 * more than its shape: a tap on a piece takes it up; otherwise the letter goes
 * on each square of no piece and with no given letter, or comes off them where
 * the first held it. With `closes`, five squares it completes become a piece,
 * whose border is then known: no two of one shape share a side.
 */
export function letterEdit(
  module: FillModule,
  b: FillBoard,
  v: number,
  path: readonly number[],
  closes: boolean,
): Edit | null {
  const d = draftOf(module, b);
  const pieces = piecesOf(d);
  const [first] = path;
  const tapped = path.length === 1 ? pieces[first] : null;
  if (tapped !== null) {
    loosen(d, tapped);
    return editOf(d);
  }
  const given = listOf(b.dealt, module.play?.shapes ?? "");
  const givenAt = (c: number): number => clueAt(given, c) + 1;
  const rubs = d.letters[first] === v;
  const off = offSquares(module, b);
  const written = path.filter(
    (c) => givenAt(c) === 0 && pieces[c] === null && off?.[c] !== 1,
  );
  for (const c of written)
    if (!rubs) d.letters[c] = v;
    else if (d.letters[c] === v) d.letters[c] = 0;
  if (closes && !rubs) {
    const letterOf = (c: number): number => givenAt(c) || d.letters[c];
    for (const c of written) {
      if (d.letters[c] !== v) continue;
      const five = fiveAt(d, letterOf, c, v);
      if (five !== null) close(d, five);
    }
  }
  return editOf(d);
}

/** The pentominoes laid on `module`'s board of borders. */
export const wallLaying = (module: FillModule): Laying => ({
  letters: PENTOMINOES.letters,
  ways: WAYS,
  back: "Borders",
  // The cursor walks the half grid (`edge-target.ts`).
  halfGrid: true,
  placedAt: (b, shape, way, at) => placedAt(module, b, shape, way, at),
  layEdit: (b, G) => layEdit(module, b, G),
  pencil: (b, shape, path, closes) => letterEdit(module, b, shape + 1, path, closes),
});
