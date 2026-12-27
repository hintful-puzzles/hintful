/**
 * A board of ropes between sockets, lying over and under each other.
 *
 * A rope is the line it lies along, from peg to peg through its bends, and
 * the board says at each place two ropes cross which lies over. That is all
 * there is to know of it, so what is drawn is what is held. The rules are
 * `openspec/specs/described-position/spec.md`, "A rope goes nowhere a real one
 * could not" and the requirements beside it.
 */

import type { Point } from "../../contract/types.ts";
import { crossedAt } from "./geometry.ts";

/** A rope: its two sockets, and its bends in order from its first end. */
export interface Rope {
  readonly ends: readonly [number, number];
  readonly bends: readonly Point[];
}

/** A place two ropes cross, or one crosses itself: segment `i` of rope `a`
 * and segment `j` of rope `b`, and whether `a` lies over. */
export interface Crossing {
  readonly a: number;
  readonly i: number;
  readonly b: number;
  readonly j: number;
  readonly over: boolean;
}

/** A board: the sockets, the ropes (`null` once off), and every crossing, in
 * the order {@link crossed} gives them. */
export interface HookedBoard {
  readonly sockets: readonly Point[];
  readonly ropes: readonly (Rope | null)[];
  readonly crossings: readonly Crossing[];
}

/** The bends' grid, in parts of a hole: what an ID writes. */
export const GRAIN = 100;

/** A hair either way, scrambled from two whole numbers: evenly spaced ones
 * give no even spacing. */
function hair(m: number, n: number): number {
  let h = Math.imul(m + 0x9e37, 0x85ebca6b) ^ Math.imul(n + 0x79b9, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (((h ^ (h >>> 15)) >>> 0) / 2 ** 32 - 0.5) * 2e-3;
}

/** Where a bend of rope `a` is that lies nearest `p`: on the grid, but for a
 * hair, by the place and the rope, so that no three points are in line. */
export function bendPoint(a: number, p: Point): Point {
  const [x, y] = [Math.round(p.x * GRAIN), Math.round(p.y * GRAIN)];
  return {
    x: x / GRAIN + hair(x + 31 * a, y),
    y: y / GRAIN + hair(y, x * 3 + 17 * a + 5),
  };
}

/** Where the peg in socket `s` stands: a hair off the socket's middle, by its
 * number, so that no three pegs are in line, as three holes of a grid are, and
 * a rope always passes a peg on one side. */
export const pegPoint = (sockets: readonly Point[], s: number): Point => ({
  x: sockets[s].x + hair(s, 1),
  y: sockets[s].y + hair(3 * s + 1, 7 * s + 2),
});

/** Rope `a`'s points, peg to peg. */
export function lineOf(
  { sockets, ropes }: Pick<HookedBoard, "sockets" | "ropes">,
  a: number,
): Point[] {
  const rope = ropes[a];
  if (rope === null) return [];
  const [p, q] = rope.ends.map((s) => pegPoint(sockets, s));
  return [p, ...rope.bends, q];
}

/** Every place `ropes` cross, by rope, then segment, then the other's. */
export function crossed(
  sockets: readonly Point[],
  ropes: readonly (Rope | null)[],
): Omit<Crossing, "over">[] {
  const lines = ropes.map((_, a) => lineOf({ sockets, ropes }, a));
  const out: Omit<Crossing, "over">[] = [];
  for (const [a, s] of lines.entries())
    for (let b = a; b < lines.length; b++) {
      const t = lines[b];
      for (let i = 0; i + 1 < s.length; i++)
        for (let j = a === b ? i + 2 : 0; j + 1 < t.length; j++)
          if (crossedAt(s[i], s[i + 1], t[j], t[j + 1]) !== null)
            out.push({ a, i, b, j });
    }
  return out;
}

/** How many times two ropes cross. */
export function timesCrossed({ crossings }: HookedBoard, a: number, b: number): number {
  return crossings.filter((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a))
    .length;
}

/** Whether rope `a` lies over rope `b` wherever they cross. */
export const liesOn = ({ crossings }: HookedBoard, a: number, b: number): boolean =>
  crossings.every(
    (c) => !((c.a === a && c.b === b && !c.over) || (c.a === b && c.b === a && c.over)),
  );

/** Whether two ropes are hooked as the player sees it and the help says it: each
 * over the other somewhere. A rope can also hold a bend of one it crosses once
 * (`hookedOn`, `pull.ts`), which is not that. */
export const hooked = (board: HookedBoard, a: number, b: number): boolean =>
  !liesOn(board, a, b) && !liesOn(board, b, a);

/** The ropes that are free, which the player may take out, in order of their
 * numbers: on, and under no other anywhere. */
export function freeRopes(board: HookedBoard): number[] {
  const under = new Set(
    board.crossings.flatMap((c) => (c.a === c.b ? [] : [c.over ? c.b : c.a])),
  );
  return board.ropes.flatMap((r, a) => (r === null || under.has(a) ? [] : [a]));
}
