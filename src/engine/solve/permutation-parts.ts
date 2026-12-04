/**
 * Each move's part in the technique of the staged plan's run it belongs to
 * (`permutation-planner.ts`), as a hint teaches it: read off the run's own
 * moves, so a part names only moves the player plays, with the roles the
 * library built a sequence by where the run holds it whole.
 */

import type { Move, Role, Segment } from "./permutation-planner.ts";

/** The technique a run's lining up serves. */
export const INNERS = ["tuck", "cycle", "small cycles", "twist", "swap"] as const;
export type Inner = (typeof INNERS)[number];

/** The kinds of part a move plays. */
export const PART_KINDS = [
  "lineUp",
  "lineBack",
  "tuckLift",
  "tuckMiddle",
  "tuckBack",
  "cycleFirst",
  "cycleSecond",
  "firstBack",
  "secondBack",
  "small",
  "twist",
  "again",
  "swapStart",
  "plain",
] as const;

/** A move's part in its run's technique; `plain` where the run has no
 * technique to name (a searched run, or the rest of one the player started,
 * whose first moves the hint did not see). */
export type Part =
  | { readonly kind: "lineUp"; readonly inner: Inner; readonly undone: boolean }
  | { readonly kind: "lineBack" }
  | { readonly kind: "tuckLift" }
  | { readonly kind: "tuckMiddle"; readonly bringsIn: boolean }
  | { readonly kind: "tuckBack" }
  | { readonly kind: "cycleFirst" }
  | { readonly kind: "cycleSecond" }
  | { readonly kind: "firstBack" }
  | { readonly kind: "secondBack" }
  | { readonly kind: "small"; readonly second: boolean; readonly back: boolean }
  | { readonly kind: "twist"; readonly back: boolean }
  /** The second quarter of a half turn: the same move as the one before. */
  | { readonly kind: "again" }
  /** A swap's single move, which the small sequences after it undo all but
   * two pieces of. */
  | { readonly kind: "swapStart" }
  | { readonly kind: "plain"; readonly searched: boolean };

/** A part, once it is known which of the run's moves land its piece (a tuck's
 * middle move says it brings the piece in only if the move back does). */
export type PartOf = (lands: readonly boolean[]) => Part;

/**
 * Each move's part in the technique of `seg`, which starts at `offset` in its
 * run.
 *
 * The parts are read off the segment's own moves (`bracketParts`), so a cut,
 * the canceling of a move by its inverse, or a remainder's missing start
 * cannot leave a "move back" with nothing to move back. The roles add what
 * pairing cannot see, where the segment holds them whole: the phases of a
 * cycle of small cycles, a twist's two routes, a swap's first move, and that a
 * searched sequence was searched.
 */
export function partsOf(seg: Segment, offset: number): PartOf[] {
  const { moves, roles } = seg;
  const has = (r: Role) => !seg.remainder && roles.includes(r);
  const inner: Inner | null = has("swap")
    ? "swap"
    : has("small1") && has("small2")
      ? "small cycles"
      : has("twist") && has("twistBack")
        ? "twist"
        : null;
  const parts = bracketParts(moves, offset, inner);
  if (seg.remainder) return parts;
  const mate = matesOf(moves);
  roles.forEach((role, i) => {
    if ((role === "small1" || role === "small1Back") && has("small1Back"))
      parts[i] = () => ({ kind: "small", second: false, back: role === "small1Back" });
    if ((role === "small2" || role === "small2Back") && has("small2Back"))
      parts[i] = () => ({ kind: "small", second: true, back: role === "small2Back" });
    if (inner === "twist" && (role === "twist" || role === "twistBack"))
      parts[i] = () => ({ kind: "twist", back: role === "twistBack" });
    if (role === "swap" && mate[i] < 0 && parts[i]([]).kind === "plain")
      parts[i] = () => ({ kind: "swapStart" });
    if (role === "learned") parts[i] = () => ({ kind: "plain", searched: true });
  });
  return parts;
}

/**
 * The parts of moves read off the moves alone. Each move is paired with the
 * nearest later move that undoes it, and the pairs say the technique: two
 * pairs that interleave are a cycle (`X Y X⁻¹ Y⁻¹`), a pair around moves left
 * unpaired is a tuck (`X Y X⁻¹`), a pair around only other pairs lines them
 * up. What pairs with nothing says only what it does.
 */
function bracketParts(
  moves: readonly Move[],
  offset: number,
  /** What a lining up serves, where the library's roles say. */
  named: Inner | null,
): PartOf[] {
  const mate = matesOf(moves);
  const parts: PartOf[] = moves.map(() => () => ({ kind: "plain", searched: false }));
  const pairs = moves.flatMap((_, i) => (mate[i] > i ? [[i, mate[i]] as const] : []));
  const interleaves = (a: readonly [number, number], b: readonly [number, number]) =>
    a[0] < b[0] && b[0] < a[1] && a[1] < b[1];
  const inCycle = new Set<number>();
  /** Unpaired moves a tuck holds between its move and its move back. */
  const paired = new Set<number>();
  for (const a of pairs)
    for (const b of pairs)
      if (interleaves(a, b) && !inCycle.has(a[0]) && !inCycle.has(b[0])) {
        parts[a[0]] = () => ({ kind: "cycleFirst" });
        parts[b[0]] = () => ({ kind: "cycleSecond" });
        parts[a[1]] = () => ({ kind: "firstBack" });
        parts[b[1]] = () => ({ kind: "secondBack" });
        for (const i of [...a, ...b]) inCycle.add(i);
      }
  for (const [i, j] of pairs) {
    if (inCycle.has(i)) continue;
    const between = moves.slice(i + 1, j).map((_, k) => i + 1 + k);
    if (between.length === 0) continue;
    if (between.every((k) => mate[k] > i && mate[k] < j)) {
      const inner: Inner =
        named ?? (between.some((k) => inCycle.has(k)) ? "cycle" : "tuck");
      parts[i] = () => ({ kind: "lineUp", inner, undone: true });
      parts[j] = () => ({ kind: "lineBack" });
    } else if (between.every((k) => mate[k] < 0)) {
      parts[i] = () => ({ kind: "tuckLift" });
      for (const k of between) {
        parts[k] = (lands) => ({ kind: "tuckMiddle", bringsIn: lands[offset + j] });
        paired.add(k);
      }
      parts[j] = () => ({ kind: "tuckBack" });
    }
  }
  // A half turn is a move made twice.
  const again = new Set<number>();
  moves.forEach((t, i) => {
    if (i > 0 && moves[i - 1] === t && mate[i] < 0 && mate[i - 1] < 0) {
      parts[i] = () => ({ kind: "again" });
      again.add(i);
    }
  });
  // A move paired with nothing, before a technique the segment then plays,
  // lines it up: the move back that would undo it was cut, the pieces it
  // moves being ones the stage no longer needs.
  const opens = new Map<number, Inner>();
  for (const [i, j] of pairs) {
    if (inCycle.has(i) && mate[i] === j) opens.set(i, named ?? "cycle");
    else if (j - i > 1 && moves.slice(i + 1, j).every((_, k) => mate[i + 1 + k] < 0))
      opens.set(i, named ?? "tuck");
  }
  moves.forEach((_, i) => {
    if (mate[i] >= 0 || again.has(i) || paired.has(i)) return;
    const next = [...opens.keys()].filter((k) => k > i).sort((a, b) => a - b)[0];
    const inner = next === undefined ? undefined : opens.get(next);
    if (inner) parts[i] = () => ({ kind: "lineUp", inner, undone: false });
  });
  return parts;
}

/**
 * A run's parts, with a move that has no technique and leaves the piece where
 * it is read as lining up the technique the run plays next: it moves the
 * pieces that technique works on into place, and the move that would undo it
 * was cut, those pieces being ones the stage no longer needs. `ats` is where
 * the served piece stands before each move and after the last.
 */
export function linedUp(parts: readonly Part[], ats: readonly number[]): Part[] {
  const out = [...parts];
  let next: Inner | null = null;
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k];
    if (p.kind === "cycleFirst") next = "cycle";
    else if (p.kind === "tuckLift") next = "tuck";
    else if (p.kind === "swapStart") next = "swap";
    else if (p.kind === "small") next = "small cycles";
    else if (p.kind === "lineUp") next = p.inner;
    else if (p.kind === "plain" && !p.searched && next && ats[k] === ats[k + 1])
      out[k] = { kind: "lineUp", inner: next, undone: false };
  }
  return out;
}

/** Each move's mate: the nearest later move that undoes it, or the move it
 * undoes, or -1. */
function matesOf(moves: readonly Move[]): number[] {
  const mate = new Array<number>(moves.length).fill(-1);
  const open: number[] = [];
  moves.forEach((t, j) => {
    for (let k = open.length - 1; k >= 0; k--)
      if (moves[open[k]] === (t ^ 1)) {
        mate[open[k]] = j;
        mate[j] = open[k];
        open.splice(k, 1);
        return;
      }
    open.push(j);
  });
  return mate;
}
