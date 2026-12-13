/**
 * Common words laid at random as trails on a grid, the squares none covers
 * left dark: what a board of words hidden as trails is dealt from. Whether
 * the letters then divide into words one way only is the caller's to check.
 */

import { shuffle } from "../../board/shuffle.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { drawAnswer, isCommon } from "./index.ts";
import { neighbors, type Trail } from "./trails.ts";

/** The words asked for: `count` of them, each `shortest` to `longest`
 * letters, together covering `cover[0]` to `cover[1]` of the grid. */
export interface Laying {
  readonly count: number;
  readonly shortest: number;
  readonly longest: number;
  readonly cover: readonly [number, number];
}

export interface LaidWords {
  /** A square's letter, 1 for a to 26 for z, and 0 on a dark square. */
  readonly letters: Uint8Array;
  /** Each word's trail, its squares in reading order, longest first. */
  readonly trails: readonly Trail[];
}

/** The lengths, adding up to a letter count the cover takes, spread as evenly
 * as chance allows; `null` where no count does. */
function drawLengths(area: number, want: Laying, rng: RandomState): number[] | null {
  const { count, shortest, longest, cover } = want;
  const least = Math.max(Math.ceil(area * cover[0]), shortest * count);
  const most = Math.min(Math.floor(area * cover[1]), longest * count);
  if (least > most) return null;
  const total = least + randomUpto(rng, most - least + 1);
  const lengths = new Array<number>(count).fill(shortest);
  for (let left = total - shortest * count; left > 0; left--) {
    const room = lengths.flatMap((n, i) => (n < longest ? [i] : []));
    lengths[room[randomUpto(rng, room.length)]]++;
  }
  return lengths.sort((a, b) => b - a);
}

/** A trail of `length` squares through the free squares, from a random
 * one, each step a random free neighbor, backing up out of a dead end; or
 * `null` where a few starts all fail. */
function layTrail(
  w: number,
  h: number,
  used: Uint8Array,
  length: number,
  rng: RandomState,
): number[] | null {
  const free = [...used.keys()].filter((i) => !used[i]);
  for (let tries = 0; tries < 8 && free.length >= length; tries++) {
    const path = [free[randomUpto(rng, free.length)]];
    used[path[0]] = 1;
    const grow = (): boolean => {
      if (path.length === length) return true;
      const next = neighbors(w, h, path[path.length - 1]).filter((j) => !used[j]);
      shuffle(next, rng);
      for (const j of next) {
        used[j] = 1;
        path.push(j);
        if (grow()) return true;
        path.pop();
        used[j] = 0;
      }
      return false;
    };
    if (grow()) return path;
    used[path[0]] = 0;
  }
  return null;
}

/** One draw of words on a `w` × `h` grid, or why it was thrown away. */
export function layWords(
  w: number,
  h: number,
  want: Laying,
  rng: RandomState,
): LaidWords | string {
  const lengths = drawLengths(w * h, want, rng);
  if (lengths === null) return "no words of these lengths cover such a grid";
  const used = new Uint8Array(w * h);
  const trails: Trail[] = [];
  for (const length of lengths) {
    const trail = layTrail(w, h, used, length, rng);
    if (trail === null) return "no room for a word's trail";
    trails.push(trail);
  }
  const words = trails.map((trail) => drawAnswer(trail.length, rng));
  if (new Set(words).size < words.length) return "a word drawn twice";
  // Such a word's trail reads as a word either way round, so no deduction
  // could say which way its lines run.
  if (words.some((word) => isCommon([...word].reverse().join(""))))
    return "a word that is a word read backwards";
  const letters = new Uint8Array(w * h);
  for (const [j, trail] of trails.entries())
    for (const [k, i] of trail.entries()) letters[i] = words[j].charCodeAt(k) - 96;
  return { letters, trails };
}
