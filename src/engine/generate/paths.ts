/**
 * Paths through the squares of a board, laid at random: many filling a grid
 * with each square on one, or a single path through every square.
 *
 * The many are grown as upstream's path.c sketched: every square starts as a
 * path of its own, and paths are joined end to end. A single path is shaken
 * or grown by backbites.
 */

import { shuffle } from "../board/shuffle.ts";
import { across, type SquareEdges } from "../board/square-edges.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomBits, randomUpto } from "../random/index.ts";

/** The fewest squares a path may have: two numbers side by side would leave
 * the player nothing to find. */
export const MIN_PATH_LENGTH = 3;

/** The longest straight run a path may be. Upstream found its boards full
 * of "really boring and obvious paths", a whole edge row as one path, and a
 * straight line between two numbers in a row is the shape of them. */
const LONGEST_STRAIGHT = 3;

/** A path's squares, end to end. */
export type Path = readonly number[];

/** Whether `path` is a straight line too long to be worth finding. */
export function boring(g: SquareEdges, path: Path): boolean {
  if (path.length <= LONGEST_STRAIGHT) return false;
  const row = (i: number): number => Math.floor(i / g.w);
  const col = (i: number): number => i % g.w;
  return (
    path.every((i) => row(i) === row(path[0])) ||
    path.every((i) => col(i) === col(path[0]))
  );
}

/** Whether `p` and `q` touch anywhere but at `u` beside `v`. A path never
 * touches itself except along its own line, as in `path.c`: one that did
 * would leave a corner a line could cut. */
function touches(g: SquareEdges, p: Path, q: Path, u: number, v: number): boolean {
  const inQ = new Set(q);
  for (const i of p)
    for (let k = 0; k < 4; k++) {
      const e = g.around[i * 4 + k];
      if (e >= 0 && inQ.has(across(g, e, i)) && !(i === u && across(g, e, i) === v))
        return true;
    }
  return false;
}

/** `p` and `q` as one path, through `u`, an end of `p`, beside `v`, an end of
 * `q`. */
function joined(p: Path, q: Path, u: number, v: number): Path {
  const head = p[0] === u ? [...p].reverse() : p;
  const tail = q[0] === v ? q : [...q].reverse();
  return [...head, ...tail];
}

/** Two paths whose ends sit side by side, as a join would take them. */
export interface Join {
  p: number;
  q: number;
  u: number;
  v: number;
}

/** Every join of two of `paths` whose ends touch, the joined path touching
 * itself nowhere else and not {@link boring}. */
export function joins(g: SquareEdges, paths: readonly Path[]): Join[] {
  const owner = new Int32Array(g.cells).fill(-1);
  paths.forEach((path, k) => {
    owner[path[0]] = k;
    owner[path[path.length - 1]] = k;
  });
  const out: Join[] = [];
  for (let e = 0; e < g.edgeCount; e++) {
    const [u, v] = [g.a[e], g.b[e]];
    const [p, q] = [owner[u], owner[v]];
    if (p < 0 || q < 0 || p === q) continue;
    if (touches(g, paths[p], paths[q], u, v)) continue;
    if (!boring(g, joined(paths[p], paths[q], u, v))) out.push({ p, q, u, v });
  }
  return out;
}

/** `paths` with join `j` made. */
export function withJoin(paths: readonly Path[], j: Join): Path[] {
  const out = paths.filter((_, k) => k !== j.p && k !== j.q);
  out.push(joined(paths[j.p], paths[j.q], j.u, j.v));
  return out;
}

/** Paths filling the board, or `null` where the joining left a path too
 * short to stand. Every square starts as a path of its own, and paths are
 * joined at random until no two can be. A path too short to stand is joined
 * first, the one with the fewest joins left soonest: joined at random among
 * the rest, one is soon walled in by long paths' middles, and the chance that
 * none is falls away with the board's area. */
export function layPaths(g: SquareEdges, rng: RandomState): Path[] | null {
  let paths: Path[] = Array.from({ length: g.cells }, (_, i) => [i]);
  // Each join leaves one path fewer.
  const join = retryLimit("paths: lay", g.cells);
  for (;;) {
    join();
    const candidates = joins(g, paths);
    if (candidates.length === 0) break;
    shuffle(candidates, rng);
    const short = (k: number): boolean => paths[k].length < MIN_PATH_LENGTH;
    const ways = new Map<number, number>();
    for (const j of candidates)
      for (const k of [j.p, j.q]) if (short(k)) ways.set(k, (ways.get(k) ?? 0) + 1);
    let pick = candidates[0];
    if (ways.size > 0) {
      const fewest = Math.min(...ways.values());
      const k = [...ways].find(([, n]) => n === fewest)?.[0];
      pick = candidates.find((j) => j.p === k || j.q === k) ?? pick;
    }
    paths = withJoin(paths, pick);
  }
  return paths.every((p) => p.length >= MIN_PATH_LENGTH) ? paths : null;
}

/**
 * A backbite: `square`, beside the path's first, joins it there. Where the
 * square is on the path that closes a loop, broken just behind the square by
 * turning round the stretch before it; where it is not, the path grows by it.
 * `at` holds each square's place on `line`, -1 off it.
 */
function bite(line: number[], at: Int32Array, square: number): void {
  const k = at[square];
  const head = line.slice(0, Math.max(k, 0)).reverse();
  line.splice(0, head.length, ...(k < 0 ? [square] : head));
  for (let i = 0; i < (k < 0 ? line.length : k); i++) at[line[i]] = i;
}

/** How many backbites per square shake the first path loose: past about
 * this, more changed nothing measurable. */
const BACKBITES = 20;

/**
 * A path through every square, picked at random: a snake along the rows,
 * then shaken by backbites.
 */
export function layLine(g: SquareEdges, rng: RandomState): number[] {
  const line: number[] = [];
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) line.push(y * g.w + (y % 2 ? g.w - 1 - x : x));
  const at = new Int32Array(g.cells);
  const place = (): void => {
    for (let k = 0; k < line.length; k++) at[line[k]] = k;
  };
  place();
  for (let n = g.cells * BACKBITES; n > 0; n--) {
    if (randomBits(rng, 1)) {
      line.reverse();
      place();
    }
    const e = g.around[line[0] * 4 + randomUpto(rng, 4)];
    if (e >= 0) bite(line, at, g.a[e] === line[0] ? g.b[e] : g.a[e]);
  }
  return line;
}

/** How many backbites in a row may fail to lengthen a growing path before
 * it is given up (upstream ascent.c's). */
const STALL = 1000;

/**
 * A path through every one of the squares `open` of a board whose squares lie
 * beside one another as `steps` says, grown from one square by backbites at either end;
 * `null` where this draw stalled short of one. The snake `layLine` starts
 * from needs rows that run through, which a shaped board has none of
 * (upstream ascent.c's `generate_hamiltonian_path`).
 */
export function growTour(
  steps: readonly (readonly number[])[],
  open: readonly number[],
  rng: RandomState,
): number[] | null {
  const n = open.length;
  const on = new Uint8Array(steps.length);
  for (const c of open) on[c] = 1;
  const line = [open[randomUpto(rng, n)]];
  const at = new Int32Array(steps.length).fill(-1);
  at[line[0]] = 0;
  for (let stalled = 0; line.length < n && stalled < STALL; ) {
    const was = line.length;
    if (randomBits(rng, 1)) {
      line.reverse();
      for (let k = 0; k < line.length; k++) at[line[k]] = k;
    }
    const near = steps[line[0]];
    if (near.length > 0) {
      const to = near[randomUpto(rng, near.length)];
      if (on[to] === 1) bite(line, at, to);
    }
    stalled = line.length === was ? stalled + 1 : 0;
  }
  return line.length === n ? line : null;
}
