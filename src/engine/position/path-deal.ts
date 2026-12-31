/**
 * The start a deal lays on a board of paths, one path at a time. A path waits
 * on each path that is on its way out. No path is laid, or made longer, where
 * that would have paths wait on each other in a circle or put one on its own
 * way out, so some path can always leave.
 */

import { shuffle } from "../board/shuffle.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import {
  leavingLine,
  nextCell,
  type PathLayers,
  pathsLeft,
  WAY_STEPS,
} from "./paths.ts";
import type { StartKind } from "./start.ts";

/** The start a deal lays. */
export interface Lay<P extends Layers, B> {
  readonly lay: PathLayers;
  /** The most cells a path has. */
  readonly longest: number;
  /** The move that takes a path off. */
  readonly leaves: string;
  /** The layers beside the paths', which start at 0. */
  readonly blank: readonly string[];
  /** The way out of the path whose head is on `head`. Of the position it
   * reads the way that head points, and nothing else. */
  out(p: P, sp: GridSpace, dealt: B, head: number): readonly number[];
}

/** A path laid: its cells from its head to its tail, the way its head points
 * and the cells of its way out. */
interface LaidPath {
  readonly cells: number[];
  readonly way: number;
  readonly out: readonly number[];
}

/** Paths of up to `longest` cells, laid at random on a board `w` wide of
 * `size` cells until no other fits. `outOf` is the way out of a head on a cell
 * that points a way. */
function layPaths(
  w: number,
  size: number,
  outOf: (head: number, way: number) => readonly number[],
  longest: number,
  rng: RandomState,
): LaidPath[] {
  const paths: LaidPath[] = [];
  /** The path on each cell. */
  const on: (LaidPath | null)[] = new Array(size).fill(null);

  /** The cells a path with this way out may not cover: those on it, and those
   * on the way out of each path it waits on, at however many removes. */
  const barred = (out: readonly number[]): ReadonlySet<number> => {
    const cells = new Set(out);
    const waitedOn = new Set<LaidPath>();
    // A set's iteration goes on to what is added during it, so this reaches
    // every path waited on.
    for (const c of cells) {
      const path = on[c];
      if (path === null || waitedOn.has(path)) continue;
      // A cell is here for being on a way out, so the path on it is waited on.
      waitedOn.add(path);
      for (const d of path.out) cells.add(d);
    }
    return cells;
  };

  /** Adds random cells at the tail of `cells`, up to `most` in all. */
  const grow = (cells: number[], bars: ReadonlySet<number>, most: number): void => {
    while (cells.length < most) {
      const tail = cells[cells.length - 1];
      const free: number[] = [];
      for (let way = 1; way < WAY_STEPS.length; way++) {
        const c = nextCell(tail, way, w, size);
        if (c !== null && on[c] === null && !bars.has(c) && !cells.includes(c))
          free.push(c);
      }
      if (free.length === 0) return;
      cells.push(free[randomUpto(rng, free.length)]);
    }
  };

  const heads = Array.from({ length: size }, (_, c) => c);
  shuffle(heads, rng);
  for (const head of heads) {
    const ways = WAY_STEPS.map((_, way) => way).slice(1);
    shuffle(ways, rng);
    for (const way of ways) {
      if (on[head] !== null) break;
      const out = outOf(head, way);
      const bars = barred(out);
      if (bars.has(head)) continue;
      const cells = [head];
      grow(cells, bars, 2 + randomUpto(rng, longest - 1));
      if (cells.length < 2) continue;
      const path = { cells, way, out };
      paths.push(path);
      for (const c of cells) on[c] = path;
    }
  }

  // A path takes the empty cells at its tail, where most of those left are
  // too few for a path of their own.
  for (const path of paths) {
    grow(path.cells, barred(path.out), longest);
    for (const c of path.cells) on[c] = path;
  }
  return paths;
}

/** The layers of `paths` on a board `w` wide of `size` cells. */
function layersOf(
  { paths: numbers, way: ways, head: heads }: PathLayers,
  paths: readonly LaidPath[],
  w: number,
  size: number,
): Record<string, Int32Array> {
  const layers = {
    [numbers]: new Int32Array(size),
    [ways]: new Int32Array(size),
    [heads]: new Int32Array(size),
  };
  for (const [i, { cells, way }] of paths.entries())
    for (const [k, c] of cells.entries()) {
      layers[numbers][c] = i + 1;
      layers[heads][c] = k === 0 ? 1 : 0;
      layers[ways][c] =
        k === 0
          ? way
          : WAY_STEPS.findIndex(
              (_, v) => v > 0 && nextCell(c, v, w, size) === cells[k - 1],
            );
    }
  return layers;
}

/** A start laid on a board of `rules`. It throws where they cannot empty the
 * board, as they cannot where `out` is not the way out they have. */
export function laidStart<P extends Layers, M extends { readonly move: string }, B>(
  start: Lay<P, B>,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  dealt: B,
  rng: RandomState,
): P {
  const size = sp.cells.length;
  const blank = Object.fromEntries(start.blank.map((l) => [l, new Int32Array(size)]));
  // The compiler holds `blank` to be every layer but the paths'.
  const withPaths = (paths: readonly LaidPath[]): P =>
    ({ ...blank, ...layersOf(start.lay, paths, sp.w, size) }) as unknown as P;
  const outs = WAY_STEPS.map((_, way) =>
    way === 0
      ? []
      : sp.cells.map((head) =>
          start.out(withPaths([{ cells: [head], way, out: [] }]), sp, dealt, head),
        ),
  );
  const outOf = (head: number, way: number) => outs[way][head];
  const position = withPaths(layPaths(sp.w, size, outOf, start.longest, rng));
  const left = (p: Layers) => pathsLeft(start.lay, p);
  if (leavingLine(start.leaves, left, rules, position) === null)
    throw new Error("position: the paths laid cannot all leave");
  return position;
}

export const layKind: StartKind<Lay<Layers, object>> = {
  deal: (start, { sp, dealt, rng, rulesWith }) => ({
    position: laidStart(start, rulesWith(), sp, dealt, rng),
  }),
  room: null,
  tiers: null,
  finish: null,
};
