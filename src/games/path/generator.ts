/**
 * The Pairs ruleset's generator: lay paths that fill the board, number their
 * ends, and keep the board only where the ladder finishes it at exactly the
 * tier asked for. A Path board is dealt by
 * [`one-path-generator.ts`](./one-path-generator.ts).
 *
 * The paths are laid by `engine/generate/paths.ts`. Upstream found its boards had other answers than the one it laid, and had
 * no solver to tell. Here the ladder is that solver: where it stalls, a path
 * is cut in two at an edge the ladder could not decide, which puts two more
 * numbers on the board, until the ladder finishes it. Then paths are joined
 * again wherever the ladder still finishes the board without the two numbers
 * the join takes away, so the board keeps only the numbers it needs.
 */

import { shuffle } from "../../engine/board/shuffle.ts";
import {
  edgeBetween,
  type SquareEdges,
  squareEdges,
} from "../../engine/board/square-edges.ts";
import {
  type CappedSolve,
  solvableAtExactlyTier,
} from "../../engine/contract/difficulty.ts";
import { retryLimit } from "../../engine/contract/retry-limit.ts";
import {
  boring,
  joins,
  layPaths,
  MIN_PATH_LENGTH,
  type Path,
  withJoin,
} from "../../engine/generate/paths.ts";
import { OPEN } from "../../engine/mechanics/line-drawing.ts";
import { type RandomState, randomUpto } from "../../engine/random/index.ts";
import { dealUnreasonable } from "../../engine/solve/answer-search.ts";
import { newOnePathDesc } from "./one-path-generator.ts";
import { type PathSolve, searchAnswer, solvePath } from "./solver.ts";
import {
  DIFF_EASY,
  DIFF_TRICKY,
  DIFF_UNREASONABLE,
  encodeDesc,
  MODE_PATH,
  type PathParams,
  puzzleOf,
} from "./state.ts";

/** The numbers for `paths`: each path's two ends take one number, numbered in
 * reading order of the first square of either end. */
function numberEnds(g: SquareEdges, paths: readonly Path[]): Uint8Array {
  const order = paths
    .map((p) => [p[0], p[p.length - 1]] as const)
    .sort((x, y) => Math.min(...x) - Math.min(...y));
  const ends = new Uint8Array(g.cells);
  order.forEach(([s, t], k) => {
    ends[s] = ends[t] = k + 1;
  });
  return ends;
}

/** The ladder run on `ends` at `cap`, with the edges it decided. */
function attempt(p: PathParams, ends: Uint8Array, cap: number): PathSolve {
  return solvePath(puzzleOf(p, ends), cap);
}

/**
 * Cut paths in two at edges the ladder leaves open until it finishes the
 * board at `cap`, or return `null` where no path can be cut and keep both
 * halves long enough.
 */
function mend(
  p: PathParams,
  g: SquareEdges,
  start: readonly Path[],
  rng: RandomState,
  cap: number,
): Path[] | null {
  const paths = [...start];
  // Each cut makes one path more, and no board holds more paths than it has
  // squares.
  const cut = retryLimit("path: mend", g.cells);
  for (;;) {
    cut();
    const board = attempt(p, numberEnds(g, paths), cap);
    if (!board.unfinished) return paths;
    const cuts: { path: number; at: number }[] = [];
    paths.forEach((path, k) => {
      for (let at = MIN_PATH_LENGTH; at <= path.length - MIN_PATH_LENGTH; at++) {
        if (board.edges[edgeBetween(g, path[at - 1], path[at])] !== OPEN) continue;
        if (boring(g, path.slice(0, at)) || boring(g, path.slice(at))) continue;
        cuts.push({ path: k, at });
      }
    });
    if (cuts.length === 0) return null;
    const { path, at } = cuts[randomUpto(rng, cuts.length)];
    const whole = paths[path];
    paths.splice(path, 1, whole.slice(0, at), whole.slice(at));
  }
}

/** Whether the ladder at `cap` finishes the board `paths` number. */
const finishesAt =
  (p: PathParams, g: SquareEdges, cap: number) =>
  (paths: readonly Path[]): boolean =>
    !attempt(p, numberEnds(g, paths), cap).unfinished;

/** Join paths, in a random order, wherever `keeps` still holds without the
 * two numbers a join takes away. A join refused is not tried again: joins
 * elsewhere seldom make it one that is kept, and trying every refused join on
 * every pass costs a solve each. */
function strip(
  g: SquareEdges,
  start: readonly Path[],
  rng: RandomState,
  keeps: (paths: readonly Path[]) => boolean,
): Path[] {
  let paths = [...start];
  // By the edge between the two ends a join meets at.
  const refused = new Set<number>();
  // Each pass but the last joins two paths into one.
  const pass = retryLimit("path: strip", g.cells);
  for (let again = true; again; ) {
    pass();
    again = false;
    const candidates = joins(g, paths);
    shuffle(candidates, rng);
    for (const j of candidates) {
      const at = edgeBetween(g, j.u, j.v);
      if (refused.has(at)) continue;
      const tried = withJoin(paths, j);
      if (!keeps(tried)) {
        refused.add(at);
        continue;
      }
      paths = tried;
      again = true;
      break;
    }
  }
  return paths;
}

/**
 * A board at exactly tier `p.diff`. The paths are mended until the Easy rung
 * finishes the board, then stripped at each tier in turn, up to the one asked
 * for. A board stripped as far as the tier below allows takes a join at the
 * next only where that join leaves the tier below unable to finish it, so
 * each tier's strip pushes the board past the last, and one that joins
 * nothing leaves the board too easy.
 */
export function newPathDesc(p: PathParams, rng: RandomState): { desc: string } {
  if (p.mode === MODE_PATH) return newOnePathDesc(p, rng);
  if (p.diff === DIFF_UNREASONABLE) return newPairsUnreasonable(p, rng);
  const g = squareEdges(p.w, p.h);
  const next = retryLimit("path: generation");
  for (;;) {
    next();
    const laid = layPaths(g, rng);
    if (laid === null) continue;
    let paths = mend(p, g, laid, rng, DIFF_EASY);
    if (paths === null) continue;
    let joined = true;
    for (let tier = DIFF_EASY; tier <= p.diff; tier++) {
      const before = paths.length;
      paths = strip(g, paths, rng, finishesAt(p, g, tier));
      joined = paths.length < before;
    }
    if (p.diff > DIFF_EASY && !joined) continue;
    const ends = numberEnds(g, paths);
    const capped: CappedSolve = (cap) =>
      attempt(p, ends, cap).unfinished ? "unsolved" : "solved";
    if (solvableAtExactlyTier(capped, p.diff)) return { desc: encodeDesc(ends) };
  }
}

/** A Pairs board on its way to Unreasonable: the paths a strip joins. */
interface PairsDeal {
  paths: Path[];
}

/**
 * An Unreasonable Pairs board: an Easy board, with every join made that the
 * search still proves one answer after, and kept where the ladder then stops
 * short. The laid paths stay an answer through every join, so the one the
 * search proves is theirs.
 */
function newPairsUnreasonable(p: PathParams, rng: RandomState): { desc: string } {
  const g = squareEdges(p.w, p.h);
  const dealt = dealUnreasonable<PairsDeal>({
    label: "path: Pairs Unreasonable",
    draw: () => {
      const laid = layPaths(g, rng);
      if (laid === null) return null;
      const paths = mend(p, g, laid, rng, DIFF_EASY);
      if (paths === null) return null;
      return { paths: strip(g, paths, rng, finishesAt(p, g, DIFF_EASY)) };
    },
    strip: (b, one) => {
      b.paths = strip(g, b.paths, rng, (paths) => {
        const was = b.paths;
        b.paths = [...paths];
        const kept = one();
        b.paths = was;
        return kept;
      });
    },
    deduced: (b) => finishesAt(p, g, DIFF_TRICKY)(b.paths),
    answer: (b, budget) => searchAnswer(puzzleOf(p, numberEnds(g, b.paths)), budget),
  });
  return { desc: encodeDesc(numberEnds(g, dealt.paths)) };
}
