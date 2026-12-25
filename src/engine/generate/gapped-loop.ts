/**
 * One loop through the middles of a grid's squares that leaves a share of them
 * out, few of those side by side: a small loop annealed by folding the lines
 * of two-by-two blocks over (`foldBlock`), which keeps it one loop throughout.
 * A loop grown round random faces leaves its gaps wherever they fall, most of
 * them touching (`loopgen.ts`).
 */

import { type RandomState, randomUpto } from "../random/index.ts";

/** Each square's lines, a bit a side: 1 up, 2 right, 4 down, 8 left; 0 where
 * the loop leaves it out. */
export interface GappedLoop {
  readonly w: number;
  readonly h: number;
  readonly lines: Uint8Array;
}

const UP = 1;
const RIGHT = 2;
const DOWN = 4;
const LEFT = 8;

/** Whether a square's lines are two, or none. */
const wholeAt = (m: number): boolean => {
  if (m === 0) return true;
  const rest = m & (m - 1);
  return rest !== 0 && (rest & (rest - 1)) === 0;
};

/** The first squares of the two-by-two blocks. */
export const blocksOf = (w: number, h: number): number[] =>
  Array.from({ length: (w - 1) * (h - 1) }, (_, i) => {
    const y = Math.floor(i / (w - 1));
    return y * w + (i - y * (w - 1));
  });

/**
 * Turns each of the four sides inside the block at `a` over, where that leaves
 * one loop: a side of the loop pushed out or in, or a corner of it folded
 * over. Whether it did; a second fold of the block undoes the first.
 */
export function foldBlock({ w, lines }: GappedLoop, a: number): boolean {
  const p = lines[a];
  const q = lines[a + 1];
  const r = lines[a + w];
  const s = lines[a + w + 1];
  const top = (p & RIGHT) !== 0;
  const bottom = (s & LEFT) !== 0;
  const drawn =
    Number(top) + Number(bottom) + Number((p & DOWN) !== 0) + Number((s & UP) !== 0);
  // Two sides across from each other would part the loop, or join two.
  if (drawn === 0 || drawn === 4 || (drawn === 2 && top === bottom)) return false;
  const [p2, q2, r2, s2] = [
    p ^ (RIGHT | DOWN),
    q ^ (DOWN | LEFT),
    r ^ (UP | RIGHT),
    s ^ (UP | LEFT),
  ];
  if (!wholeAt(p2) || !wholeAt(q2) || !wholeAt(r2) || !wholeAt(s2)) return false;
  lines[a] = p2;
  lines[a + 1] = q2;
  lines[a + w] = r2;
  lines[a + w + 1] = s2;
  return true;
}

/** What a pair of gaps side by side weighs beside one gap too many. */
const PAIR_WEIGHT = 1.5;
/** The squares to each pair of gaps side by side that weighs nothing. */
const SQUARES_A_PAIR = 25;

/** How far the loop is from leaving `share` of the squares out: the gaps too
 * many or too few, and those side by side. */
export function misfit({ w, h, lines }: GappedLoop, share: number): number {
  let gaps = 0;
  let pairs = 0;
  for (let c = 0; c < lines.length; c++) {
    if (lines[c] !== 0) continue;
    gaps++;
    if (c % w < w - 1 && lines[c + 1] === 0) pairs++;
    if (c + w < w * h && lines[c + w] === 0) pairs++;
  }
  return (
    Math.abs(gaps - Math.round(lines.length * share)) +
    PAIR_WEIGHT * Math.max(0, pairs - lines.length / SQUARES_A_PAIR)
  );
}

/** The folds tried, by the board's squares. */
const FOLDS_A_SQUARE = 80;

/** A loop drawn at random that leaves about `share` of the squares out. */
export function growGappedLoop(
  w: number,
  h: number,
  share: number,
  rs: RandomState,
): GappedLoop {
  if (w < 2 || h < 2) throw new Error("gapped loop: a grid of at least 2 by 2");
  const loop: GappedLoop = { w, h, lines: new Uint8Array(w * h) };
  const blocks = blocksOf(w, h);
  const start = blocks[randomUpto(rs, blocks.length)];
  loop.lines[start] = RIGHT | DOWN;
  loop.lines[start + 1] = DOWN | LEFT;
  loop.lines[start + w] = UP | RIGHT;
  loop.lines[start + w + 1] = UP | LEFT;
  const steps = FOLDS_A_SQUARE * w * h;
  let fit = misfit(loop, share);
  for (let i = 0; i < steps; i++) {
    const a = blocks[randomUpto(rs, blocks.length)];
    if (!foldBlock(loop, a)) continue;
    const now = misfit(loop, share);
    const heat = 2 * Math.exp((-3 * i) / steps);
    const odds = now <= fit ? 1 : Math.exp((fit - now) / heat);
    if (odds === 1 || randomUpto(rs, 1 << 20) < odds * (1 << 20)) fit = now;
    else foldBlock(loop, a);
  }
  return loop;
}
