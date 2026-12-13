/**
 * Tracks generator, after `new_game_desc` and `add_clues` in `tracks.c`. The
 * clue-laying is solver-gated (it keeps a clue only while the board stays
 * soluble at exactly the target difficulty). It deals other boards than
 * upstream does for a seed: the path is laid another way (`layPath`), and
 * `addClues` grades a bare board differently (see there).
 */

import { shuffle } from "../../engine/board/shuffle.ts";
import { D, L, R, U } from "../../engine/board/square-edges.ts";
import { retryLimit } from "../../engine/contract/retry-limit.ts";
import { rimWalk } from "../../engine/generate/rim-walk.ts";
import type { RandomState } from "../../engine/random/index.ts";
import { copyAndStrip, tracksSolve } from "./solver.ts";
import {
  type Board,
  blankBoard,
  E_NOTRACK,
  E_TRACK,
  encodeDesc,
  S_CLUE,
  S_NOTRACK,
  S_TRACK,
  sECount,
  sEDirs,
  sESet,
  type TracksParams,
} from "./state.ts";

function clearBoard(b: Board): void {
  b.sflags.fill(0);
  b.numbers.fill(0);
  b.rowS = -1;
  b.colS = -1;
}

function solveProgress(b: Board): number {
  const { w, h } = b;
  let progress = 0;
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = Math.floor(i / w);
    if (b.sflags[i] & S_TRACK) progress++;
    if (b.sflags[i] & S_NOTRACK) progress++;
    progress += sECount(b, x, y, E_TRACK) + sECount(b, x, y, E_NOTRACK);
  }
  return progress;
}

/** Squares (non-clue) that would show a phantom piece of track at game start
 * (upstream `check_phantom_moves`). */
function checkPhantomMoves(b: Board): boolean {
  const { w, h } = b;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (b.sflags[i] & S_CLUE) continue;
      if (sECount(b, x, y, E_TRACK) > 1) return true;
    }
  }
  return false;
}

/** Lay a track on `b` from the left edge to the bottom edge, through every row
 * and column, and under `singleOnes` with no clue of 1 where that forbids one. */
function layPath(b: Board, rs: RandomState, singleOnes: boolean): void {
  const { w } = b;
  const { path } = rimWalk(w, b.h, rs, singleOnes);
  clearBoard(b);
  b.rowS = Math.floor(path[0] / w);
  b.colS = path[path.length - 1] % w;
  sESet(b, 0, b.rowS, L, E_TRACK);
  path.forEach((cell, k) => {
    const step = k + 1 < path.length ? path[k + 1] - cell : w;
    const d = step === 1 ? R : step === -1 ? L : step === w ? D : U;
    sESet(b, cell % w, Math.floor(cell / w), d, E_TRACK);
  });
}

/** Lay clues to solubility at the target difficulty, then strip redundant
 * ones (upstream `add_clues`). Returns 1 (soluble at target) or −1 (need a
 * new board / already too easy). */
function addClues(b: Board, rs: RandomState, diff: number): number {
  const { w, h } = b;
  const positions: number[] = [];
  const nedgesPreviousSolve = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (sEDirs(b, i % w, Math.floor(i / w), E_TRACK) !== 0) positions.push(i);
  }

  // Already too easy, or already soluble without any added clues? Only a solve
  // that finishes is graded: a bare board that stalls before the target tier's
  // rungs fire has not shown it is too easy, only that it needs clues, and the
  // laying loop below refuses any clue that finishes it too easily. Upstream's
  // f8027fb also rejected the stalled board, which doubles the time a 15x15
  // takes at the top tier (276 ms against 146, 2026-10-09).
  let scratch = copyAndStrip(b, -1);
  const first = tracksSolve(scratch, diff);
  if (first.ret < 0) throw new Error("Generator produced impossible puzzle");
  if (first.ret > 0) return first.maxDiff < diff ? -1 : 1;
  let progress = solveProgress(scratch);

  // Lay clues until soluble.
  shuffle(positions, rs);
  let laid = false;
  for (const i of positions) {
    if (b.sflags[i] & S_CLUE) continue; // already a clue (entrance/exit)
    if (nedgesPreviousSolve[i] === 2) continue; // wouldn't help
    scratch = copyAndStrip(b, i);
    if (checkPhantomMoves(scratch)) continue;
    const solved = tracksSolve(scratch, diff);
    if (solved.ret > 0) {
      if (solved.maxDiff < diff) continue; // too easy
      b.sflags[i] |= S_CLUE;
      laid = true;
      break;
    }
    if (solveProgress(scratch) > progress) {
      progress = solveProgress(scratch);
      b.sflags[i] |= S_CLUE;
      for (let j = 0; j < w * h; j++) {
        nedgesPreviousSolve[j] = sECount(scratch, j % w, Math.floor(j / w), E_TRACK);
      }
    }
  }
  if (!laid) return -1; // never made it soluble

  // Strip redundant clues.
  shuffle(positions, rs);
  for (const i of positions) {
    if (!(b.sflags[i] & S_CLUE)) continue;
    if (
      (i % w === 0 && Math.floor(i / w) === b.rowS) ||
      (Math.floor(i / w) === h - 1 && i % w === b.colS)
    ) {
      continue; // never strip entrance/exit
    }
    scratch = copyAndStrip(b, i);
    if (checkPhantomMoves(scratch)) continue;
    if (tracksSolve(scratch, diff).ret > 0) b.sflags[i] &= ~S_CLUE; // still soluble
  }
  return 1;
}

export function newDesc(
  p: TracksParams,
  rs: RandomState,
): { desc: string; aux?: string } {
  const { w, h } = p;
  const diff = p.diff;

  const b = blankBoard(w, h);
  // The rarest cell counted is a 5x4 at the top tier, one try in 770
  // (2026-10-09), which the house bound runs out once in 400,000 deals.
  const attempt = retryLimit("tracks: generation");
  for (;;) {
    attempt();

    layPath(b, rs, p.singleOnes);
    // Mark the laid track, clue the entrance and exit, and count the clues.
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        if (sECount(b, x, y, E_TRACK) > 0) {
          b.sflags[y * w + x] |= S_TRACK;
          b.numbers[x]++;
          b.numbers[y + w]++;
        }
        if ((x === 0 && y === b.rowS) || (y === h - 1 && x === b.colS)) {
          b.sflags[y * w + x] |= S_CLUE;
        }
      }
    }

    if (addClues(b, rs, diff) !== 1) continue; // couldn't make soluble / too easy

    return { desc: encodeDesc(b) };
  }
}
