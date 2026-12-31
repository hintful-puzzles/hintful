import type { CandidateMove } from "../candidates/candidate-hint.ts";

/** The empty square's keys (upstream Salad's), and the ball's. */
export const EMPTY_KEYS = ["X", "x", "-", "_"].map((k) => k.charCodeAt(0));
export const BALL_KEYS = ["O", "o", "+", "="].map((k) => k.charCodeAt(0));

/** The note move `O` makes on open cell `c` of a board `w` wide, whose notes
 * are `noted`, empty square `empty` and domain `all`: the empty square
 * struck, from every value where the cell has no notes; or, where it is
 * struck already, put back, which leaves a cell noted every other value with
 * none. */
export function ballMove(
  c: number,
  w: number,
  noted: number,
  empty: number,
  all: number,
): CandidateMove {
  const at = (n: number) => ({ x: c % w, y: Math.floor(c / w), n });
  const values = (mask: number) => {
    const out = [];
    for (let n = 1; n < 32; n++) if (mask & (1 << n)) out.push(at(n));
    return out;
  };
  const bit = 1 << empty;
  const rest = all & ~bit;
  if (noted === 0) return { type: "pencilAdd", marks: values(rest) };
  if (noted & bit) return { type: "pencilStrike", marks: [at(empty)] };
  if (noted === rest) return { type: "pencilStrike", marks: values(rest) };
  return { type: "pencilAdd", marks: [at(empty)] };
}
