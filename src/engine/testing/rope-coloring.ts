/**
 * What no move of ropes over a board can change, their ends kept in place:
 * which colors the ends of the ropes may have together, under the coloring of
 * a knot's drawing that gives Alexander's polynomial (J. W. Alexander, 1928;
 * D. Joyce, 1982), seen from the board up. Each stretch of a rope has a color,
 * a number, which changes where it lies over another rope: with `y` the
 * other's color there, `T x + (1 - T) y` on that rope's left for `x` on its
 * right. A rope can go over another's peg and not beneath it, so a line is
 * drawn from each peg off the board, on from its rope, and any rope that
 * passes it changes by the color at that peg the same way: over the rope on
 * one side of its peg is then as past the line on the other. The combinations
 * the ends allow are the same for any two drawings of one tangle. It knows
 * nothing of how the engine pulls a rope straight, so it says whether one ever
 * went through another.
 */

import { turn } from "../board/plane.ts";
import type { Point } from "../contract/types.ts";
import { type HookedBoard, lineOf } from "../position/hooked-ropes/board.ts";
import { crossedAt } from "../position/hooked-ropes/geometry.ts";

/** A prime, for counting in. */
const P = 1_000_003;
/** The number the coloring turns on: any but 0 and 1. */
const T = 7;
const mod = (x: number) => ((x % P) + P) % P;

function inverse(x: number): number {
  let [a, b, u, v] = [mod(x), P, 1, 0];
  while (a > 1) {
    const q = Math.floor(b / a);
    [a, b, u, v] = [b - q * a, a, v - q * u, u];
  }
  return mod(u);
}

/** Where a rope's color changes: how far along it, by what (a place on a rope
 * under it, or a peg, by its number among the ends), and whether it goes to
 * that one's left there. */
interface Change {
  readonly at: number;
  readonly by:
    | { readonly rope: number; readonly at: number }
    | { readonly end: number };
  readonly toLeft: boolean;
}

type Lines = readonly (readonly Point[])[];

/** The changes each rope's crossings over others make in it. */
function changesOver(board: HookedBoard, lines: Lines): Change[][] {
  const out = lines.map((): Change[] => []);
  for (const { a, i, b, j, over } of board.crossings) {
    const [p, q, y, z] = [lines[a][i], lines[a][i + 1], lines[b][j], lines[b][j + 1]];
    const s = i + (crossedAt(p, q, y, z) as number);
    const t = j + (crossedAt(y, z, p, q) as number);
    if (over) out[a].push({ at: s, by: { rope: b, at: t }, toLeft: isLeft(y, z, q) });
    else out[b].push({ at: t, by: { rope: a, at: s }, toLeft: isLeft(p, q, z) });
  }
  return out;
}

/** The changes passing the line drawn off the board from `peg`, the end
 * numbered `end`, makes in the rope along `line`. */
function changesPast(line: readonly Point[], peg: Point, end: number): Change[] {
  const off = { x: peg.x + 0.6173, y: peg.y + 41.77 };
  return line.slice(1).flatMap((q, i) => {
    const p = line[i];
    const t = p === peg || q === peg ? null : crossedAt(p, q, peg, off);
    if (t === null) return [];
    // On from a rope's last end, or up to its first.
    return [
      { at: i + t, by: { end }, toLeft: isLeft(peg, off, q) === (end % 2 === 1) },
    ];
  });
}

/** `rows`, equations each a number for every unknown, solved for the unknowns
 * in turn, as far as they go. */
function solved(rows: number[][]): number[][] {
  let top = 0;
  for (let k = 0; k < (rows[0]?.length ?? 0) && top < rows.length; k++) {
    const at = rows.findIndex((x, i) => i >= top && x[k] !== 0);
    if (at < 0) continue;
    [rows[top], rows[at]] = [rows[at], rows[top]];
    const f = inverse(rows[top][k]);
    const row = rows[top].map((x) => mulMod(x, f));
    for (const [i, x] of rows.entries())
      rows[i] = i === top ? row : x.map((v, m) => mod(v - mulMod(x[k], row[m])));
    top++;
  }
  return rows;
}

/** What `rows` say of the unknowns after the first `n` alone, written one
 * way. */
const bindingAfter = (rows: number[][], n: number): string =>
  solved(rows)
    .filter((x) => x.slice(0, n).every((v) => v === 0) && x.some((v) => v !== 0))
    .map((x) => x.slice(n).join())
    .join("|");

/** The combinations of the ends' colors `board` allows, written one way. */
export function endColors(board: HookedBoard): string {
  const lines = board.ropes.map((_, a) => lineOf(board, a));
  const on = board.ropes.flatMap((r, a) => (r === null ? [] : [a]));
  const pegs = on.flatMap((r) => [lines[r][0], lines[r][lines[r].length - 1]]);
  const changes = changesOver(board, lines).map((c, r) =>
    [...c, ...pegs.flatMap((peg, end) => changesPast(lines[r], peg, end))].sort(
      (x, y) => x.at - y.at,
    ),
  );
  // The stretches numbered, then the ends, which are what is left.
  let n = 0;
  const first = changes.map((c) => {
    const at = n;
    n += c.length + 1;
    return at;
  });
  const row = (entries: readonly (readonly [number, number])[]): number[] => {
    const out = new Array<number>(n + pegs.length).fill(0);
    for (const [k, v] of entries) out[k] = mod(out[k] + v);
    return out;
  };
  const colorOf = (by: Change["by"]) =>
    "end" in by
      ? n + by.end
      : first[by.rope] + changes[by.rope].filter((c) => c.at < by.at).length;
  const rows = on.flatMap((r, i) => [
    ...changes[r].map(({ by, toLeft }, k) =>
      row([
        [first[r] + k + (toLeft ? 0 : 1), T],
        [first[r] + k + (toLeft ? 1 : 0), -1],
        [colorOf(by), 1 - T],
      ]),
    ),
    row([
      [first[r], 1],
      [n + 2 * i, -1],
    ]),
    row([
      [first[r] + changes[r].length, 1],
      [n + 2 * i + 1, -1],
    ]),
  ]);
  return bindingAfter(rows, n);
}

/** Whether `v` lies left of the way from `p` to `q`. */
const isLeft = (p: Point, q: Point, v: Point): boolean => turn(p, q, v) > 0;

/** `x` times `y`, whose product of whole numbers is exact. */
const mulMod = (x: number, y: number): number => (x * y) % P;
