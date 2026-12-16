/**
 * Symmetric black-square placement: upstream `set_blacks`, which `sticks.c`
 * copied verbatim from `lightup.c` (its own comment says so).
 *
 * The x-outer/y-inner symmetry copy reads the *current* board, so
 * overlapping regions behave as C's in-place assignment does.
 *
 * The caller clears its board first (C's `set_blacks` memsets; the TS
 * callers own their board representation, so clearing stays with them).
 */

import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

// The shared symmetry enum (identical values in lightup.c and sticks.c).
export const SYMM_NONE = 0;
export const SYMM_REF2 = 1;
export const SYMM_ROT2 = 2;
export const SYMM_REF4 = 3;
export const SYMM_ROT4 = 4;
export const SYMM_MAX = 5;

/** The Custom-dialog labels, in `SYMM_*` order (upstream `game_configure`'s
 * ":None:2-way mirror:2-way rotational:4-way mirror:4-way rotational"). */
export const SYMMETRY_CHOICES = [
  "None",
  "2-way mirror",
  "2-way rotational",
  "4-way mirror",
  "4-way rotational",
];

const MAX_BLACK_PICKS = 1_000_000;

export interface SymmetricBlacksOptions {
  w: number;
  h: number;
  /** Percentage of black squares (5..100). */
  blackpc: number;
  /** One of the `SYMM_*` constants. */
  symm: number;
  rs: RandomState;
  /** Whether the cell is currently black. */
  isBlack(x: number, y: number): boolean;
  /** Set or clear the cell's blackness (the symmetry copy *assigns*). */
  setBlack(x: number, y: number, black: boolean): void;
}

/** A symmetry: how many images each square of the region has, and whether
 * they are turned rather than mirrored. */
interface Symmetry {
  readonly degree: number;
  readonly rotate: boolean;
}

const SYMMETRIES: Readonly<Record<number, Symmetry>> = {
  [SYMM_NONE]: { degree: 1, rotate: false },
  [SYMM_ROT2]: { degree: 2, rotate: true },
  [SYMM_REF2]: { degree: 2, rotate: false },
  [SYMM_ROT4]: { degree: 4, rotate: true },
  [SYMM_REF4]: { degree: 4, rotate: false },
};

/** The size of the region of a `w` by `h` board that `s` copies over the
 * rest. */
function regionOf(w: number, h: number, s: Symmetry): { rw: number; rh: number } {
  const wodd = w % 2 ? 1 : 0;
  const hodd = h % 2 ? 1 : 0;
  if (s.degree === 4)
    return {
      // Rotation's odd center is filled in at the end.
      rw: Math.floor(w / 2) + (s.rotate ? 0 : wodd),
      rh: Math.floor(h / 2) + hodd,
    };
  if (s.degree === 2) return { rw: w, rh: Math.floor(h / 2) + hodd };
  return { rw: w, rh: h };
}

/** Square `(x, y)` and its images under `s`, itself first. */
function imagesOf(
  x: number,
  y: number,
  w: number,
  h: number,
  s: Symmetry,
): { xs: number[]; ys: number[] } {
  const { rotate } = s;
  if (s.degree === 4)
    return {
      xs: [x, w - 1 - (rotate ? y : x), rotate ? w - 1 - x : x, rotate ? y : w - 1 - x],
      ys: [y, rotate ? x : y, h - 1 - y, h - 1 - (rotate ? x : y)],
    };
  return { xs: [x, rotate ? w - 1 - x : x], ys: [y, h - 1 - y] };
}

/**
 * Randomize black squares over the symmetry-reduced region, then
 * mirror/rotate the region over the whole board (upstream `set_blacks`).
 */
export function placeSymmetricBlacks(opts: SymmetricBlacksOptions): void {
  const { w, h, blackpc, symm, rs, isBlack, setBlack } = opts;
  const wodd = w % 2 ? 1 : 0;
  const hodd = h % 2 ? 1 : 0;
  const shape = SYMMETRIES[symm];
  if (shape === undefined) throw new Error(`Unknown symmetry type ${symm}`);
  const { degree, rotate } = shape;
  if (symm === SYMM_ROT4 && h !== w)
    throw new Error("4-fold symmetry unavailable without square grid");
  const { rw, rh } = regionOf(w, h, shape);

  // Randomize the required region by rejection sampling.
  const nblack = Math.floor((rw * rh * blackpc) / 100);
  const pick = retryLimit("placeSymmetricBlacks", MAX_BLACK_PICKS);
  for (let i = 0; i < nblack; i++) {
    let x: number;
    let y: number;
    do {
      pick();
      x = randomUpto(rs, rw);
      y = randomUpto(rs, rh);
    } while (isBlack(x, y));
    setBlack(x, y, true);
  }

  // Copy the required region per the symmetry. The copy reads the current
  // board cell-by-cell, exactly as C's in-place assignment, so overlapping
  // source/target regions (odd dimensions) behave identically.
  if (symm === SYMM_NONE) return;
  for (let x = 0; x < rw; x++) {
    for (let y = 0; y < rh; y++) {
      const { xs, ys } = imagesOf(x, y, w, h, shape);
      for (let i = 1; i < degree; i++) {
        setBlack(xs[i], ys[i], isBlack(xs[0], ys[0]));
      }
    }
  }
  // SYMM_ROT4 misses the middle square above; fix that here.
  if (degree === 4 && rotate && wodd && randomUpto(rs, 100) <= blackpc) {
    setBlack(Math.floor(w / 2) + wodd - 1, Math.floor(h / 2) + hodd - 1, true);
  }
}
