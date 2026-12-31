/**
 * The hide: of a board dealt with every clue shown, the clues of the hidden
 * kinds that may go, tried in units (a clue, or its orbit under the deal's
 * symmetry) in the order the deal hides them. The runners of `deal.ts` and
 * the search tier's (`search-tier.ts`) call it.
 */

import { shuffle } from "../../board/shuffle.ts";
import { orbitOf } from "../../board/symmetry.ts";
import { need } from "../../contract/need.ts";
import type { ClueList } from "../../solve/describe-runtime.ts";
import { type Clues, listOf } from "../clues.ts";
import { cluesRead } from "./clues-read.ts";
import type { DealContext } from "./context.ts";
import { byIndex, keepingAll, offsetsOf } from "./keeping.ts";

/**
 * Draws in a row the lowest tier does not finish with every clue before a
 * deal keeps one a higher tier finishes and hides from it there. Mosaic's
 * narrow boards (40x5, 3x50 at Normal) are seldom finished by Easy and gave
 * up after 10,000 draws without this; at 64 no menu board of Mosaic, Light
 * Up or Boats deals with a different count of instructions than with none,
 * where 32 cost Mosaic's 8x10 Normal 37% (2026-11-23).
 */
const SHORT_OF_LOWEST_RUN = 64;

export interface Hide {
  /** The clues with only `shown` of the hidden kinds, by their index in one
   * numbering of them all (`offsetsOf`). */
  keeping(clues: Clues, shown: readonly number[]): Clues;
  /** Every hidden clue's index in that numbering, but those of a kind hidden
   * whole: a board that does not finish without them is drawn again. */
  allShown(clues: Clues): number[];
  /** Those a deal starts from: where the clues are symmetric, no clue of the
   * first kind a square of whose orbit has none, which cannot be shown so. */
  dealtShown(clues: Clues): number[];
  /** The indices of the clues at the squares of clue `i`'s orbit under the
   * deal's symmetry, its own first, or `null` where a square has none. */
  orbitClues(list: ClueList, i: number): number[] | null;
  /** The indices of the clues never taken (a hidden kind's `keep`). */
  keptOf(clues: Clues): Set<number>;
  /** The clues `shown` in the units they are hidden in. */
  unitsOf(clues: Clues, shown: readonly number[]): number[][];
  /** The sets of clues in `units` tried together before them. */
  groupsOf(clues: Clues, units: readonly number[][]): number[][];
  /** `units`, shuffled, in the order the deal hides them. */
  hideOrder(clues: Clues, units: number[][]): number[][];
  /** Whether a board may show only `shown` of the hidden kinds: each kind
   * hidden `last` shows a clue of every value it deals. */
  holds(clues: Clues, shown: readonly number[]): boolean;
  /** The clues with each of the hidden kinds' that may go hidden; `null`
   * where the lowest tier does not finish the board with every clue. On a
   * tiling it is hidden from at `tier` alone, and `null` where that does not
   * finish it. */
  hideUpTo(clues: Clues, tier: number, forSearch?: boolean): Clues | null;
}

/** What a deal's hide reads: the deal's context, and what its settings say of
 * the order the kinds are hidden in. */
interface HideCx {
  readonly cx: DealContext;
  /** Each kind hidden `last`, by its index among the hidden kinds. */
  readonly lasts: readonly number[];
  /** Each kind's index among the hidden kinds of the kind it is hidden
   * `after`, or -1: one this board does not hide leaves it free. */
  readonly afterOf: readonly number[];
  /** Whether any kind is hidden `after` another. */
  readonly follows: boolean;
}

export function hideOf(cx: DealContext): Hide {
  const { deal } = cx;
  const { kinds } = cx.hide;
  const afterOf = kinds.map((k) => {
    const a = deal.hide?.find((h) => h.kind === k)?.after;
    return a === undefined ? -1 : kinds.indexOf(a);
  });
  const h: HideCx = {
    cx,
    lasts: kinds.flatMap((k, n) =>
      deal.hide?.find((d) => d.kind === k)?.last === true ? [n] : [],
    ),
    afterOf,
    follows: afterOf.some((a) => a >= 0),
  };
  return {
    keeping: (clues, shown) => keeping(cx, clues, shown),
    keptOf: (clues) => keptOf(cx, clues),
    allShown: (clues) => allShown(cx, clues),
    dealtShown: (clues) => dealtShown(cx, clues),
    orbitClues: (list, i) => orbitClues(cx, list, i),
    unitsOf: (clues, shown) => unitsOf(cx, clues, shown),
    groupsOf: (clues, units) => groupsOf(cx, clues, units),
    hideOrder: (clues, units) => hideOrder(h, clues, units),
    holds: (clues, shown) => holds(h, clues, shown),
    hideUpTo: (clues, tier, forSearch = false) => hideUpTo(h, clues, tier, forSearch),
  };
}

function keeping(
  { deal, hide, sp }: DealContext,
  clues: Clues,
  shown: readonly number[],
): Clues {
  return keepingAll(clues, deal, hide.kinds, sp, shown);
}

function allShown({ hide }: DealContext, clues: Clues): number[] {
  const { kinds, whole } = hide;
  const offsets = offsetsOf(clues, kinds);
  const hiddenWhole = (i: number): boolean =>
    whole.includes(kinds[offsets.findLastIndex((o) => o <= i)]);
  return Array.from({ length: offsets[offsets.length - 1] }, (_, i) => i).filter(
    (i) => !hiddenWhole(i),
  );
}

function dealtShown(cx: DealContext, clues: Clues): number[] {
  const all = allShown(cx, clues);
  if (cx.hide.symmetry === "none") return all;
  const list = listOf(
    clues,
    need(cx.hide.kind, "the clue kind a symmetric hide is of"),
  );
  return all.filter((i) => i >= list.at.length || orbitClues(cx, list, i) !== null);
}

function orbitClues(
  { deal, hide, sp }: DealContext,
  list: ClueList,
  i: number,
): number[] | null {
  if (
    deal.universes[need(hide.kind, "the clue kind a symmetric hide is of")] !== "cells"
  )
    throw new Error("deal: a symmetric hide is of clues at cells");
  const out: number[] = [];
  for (const c of orbitOf(hide.symmetry, sp.w, sp.h, list.at[i])) {
    const j = list.byAt[c];
    if (j < 0) return null;
    out.push(j);
  }
  return out;
}

function holds({ cx, lasts }: HideCx, clues: Clues, shown: readonly number[]): boolean {
  const { kinds } = cx.hide;
  if (lasts.length === 0) return true;
  const offsets = offsetsOf(clues, kinds);
  return lasts.every((n) => {
    const list = listOf(clues, kinds[n]);
    const unseen = new Set(list.v);
    for (const i of shown)
      if (i >= offsets[n] && i < offsets[n + 1]) unseen.delete(list.v[i - offsets[n]]);
    return unseen.size === 0;
  });
}

/** Whether a board showing only `shown` of the hidden kinds holds and tier `t`
 * finishes it. */
function finishesWith(
  h: HideCx,
  clues: Clues,
  shown: readonly number[],
  t: number,
): boolean {
  return holds(h, clues, shown) && h.cx.finishes(keeping(h.cx, clues, shown), t);
}

/** What the hide's formulas read: the clues, and the board's sizes. */
function withSizes(cx: DealContext, clues: Clues): Clues {
  return { ...clues, ...cx.sizes };
}

/** The clues shown in `units` as the sets the hide tries first (a kind's
 * `together`): each set's once, where its first unit lies, but a set of one,
 * which its own try covers. */
function groupsOf(
  cx: DealContext,
  clues: Clues,
  units: readonly number[][],
): number[][] {
  const { kinds } = cx.hide;
  const { hideTogether } = cx.module;
  if (hideTogether === undefined) return [];
  const offsets = offsetsOf(clues, kinds);
  const read = withSizes(cx, clues);
  const unitOf = new Map<number, number[]>();
  for (const u of units) for (const i of u) unitOf.set(i, u);
  const grouped = new Set<number>();
  const out: number[][] = [];
  for (const u of units) {
    const k = offsets.findLastIndex((o) => o <= u[0]);
    const list = listOf(clues, kinds[k]);
    if (grouped.has(u[0])) continue;
    const group = new Set<number>();
    for (const c of hideTogether(cx.sp, read, kinds[k], list.at[u[0] - offsets[k]])) {
      const j = list.byAt[c];
      for (const i of j < 0 ? [] : (unitOf.get(offsets[k] + j) ?? [])) group.add(i);
    }
    for (const i of group) grouped.add(i);
    if (group.size > u.length) out.push([...group].sort(byIndex));
  }
  return out;
}

/** The indices of the clues the hide never takes (a hidden kind's `keep`), but
 * of a kind this board hides whole. */
function keptOf(cx: DealContext, clues: Clues): Set<number> {
  const { kinds, whole, symmetry } = cx.hide;
  const out = new Set<number>();
  const { hideKeep } = cx.module;
  if (hideKeep === undefined) return out;
  const offsets = offsetsOf(clues, kinds);
  const read = withSizes(cx, clues);
  for (const [n, k] of kinds.entries()) {
    if (whole.includes(k)) continue;
    const list = listOf(clues, k);
    for (const [i, at] of list.at.entries())
      if (hideKeep(cx.sp, read, k, at)) {
        out.add(offsets[n] + i);
        // Where the clues left are symmetric, its orbit is kept with it.
        if (symmetry !== "none" && n === 0)
          for (const j of orbitClues(cx, list, i) ?? []) out.add(j);
      }
  }
  return out;
}

/** The clues of `run`, and every clue the hide keeps. */
function withKept(cx: DealContext, clues: Clues, run: readonly number[]): number[] {
  const kept = keptOf(cx, clues);
  if (kept.size === 0) return [...run].sort(byIndex);
  for (const i of run) kept.add(i);
  return [...kept].sort(byIndex);
}

/** Each with those of its orbit still shown where the deal is symmetric, alone
 * otherwise; none the hide keeps. */
function unitsOf(
  cx: DealContext,
  clues: Clues,
  allShown: readonly number[],
): number[][] {
  const { kind, symmetry } = cx.hide;
  const kept = keptOf(cx, clues);
  const shown = kept.size === 0 ? allShown : allShown.filter((i) => !kept.has(i));
  if (symmetry === "none") return shown.map((i) => [i]);
  const list = listOf(clues, need(kind, "the clue kind a symmetric hide is of"));
  const of = new Set(shown);
  const out: number[][] = [];
  for (const i of shown) {
    // The first kind's clues are the symmetric ones, and come first.
    const orbit = i < list.at.length ? orbitClues(cx, list, i) : null;
    const unit = (orbit ?? [i]).filter((j) => of.has(j));
    // Once, at the orbit's first clue still shown.
    if (Math.min(...unit) === i) out.push(unit);
  }
  return out;
}

/** For clue `i` of a kind hidden `after` another, the index of that kind's
 * clue at its place; -1 where it has none. */
function leaderOf(
  { cx, afterOf, follows }: HideCx,
  clues: Clues,
): (i: number) => number {
  const { kinds } = cx.hide;
  if (!follows) return () => -1;
  const offsets = offsetsOf(clues, kinds);
  return (i) => {
    const k = offsets.findLastIndex((o) => o <= i);
    const a = afterOf[k];
    if (a < 0) return -1;
    const at = listOf(clues, kinds[k]).at[i - offsets[k]];
    const j = listOf(clues, kinds[a]).byAt[at];
    return j < 0 ? -1 : offsets[a] + j;
  };
}

/** `order` with each unit of a kind hidden `after` another moved to straight
 * after the unit its leader is in, where one is. */
function following(h: HideCx, clues: Clues, order: number[][]): number[][] {
  if (!h.follows) return order;
  const lead = leaderOf(h, clues);
  const unitOf = new Map<number, number[]>();
  for (const u of order) for (const i of u) unitOf.set(i, u);
  const behind = new Map<number[], number[][]>();
  const out: number[][] = [];
  for (const u of order) {
    const leader = unitOf.get(lead(u[0]));
    if (leader === undefined) out.push(u);
    else behind.set(leader, [...(behind.get(leader) ?? []), u]);
  }
  return out.flatMap((u) => [u, ...(behind.get(u) ?? [])]);
}

/** Every unit of the kinds hidden `first` before any of the rest, each side in
 * a random order, and a kind's units ranked by its `by` taking its places in
 * that order higher first, so the kinds stay mixed as they fell. A unit is of
 * its first clue's kind and ranks as it does. */
function ranked(cx: DealContext, clues: Clues, units: number[][]): number[][] {
  const { kinds } = cx.hide;
  shuffle(units, cx.rs);
  const firsts = (cx.deal.hide ?? [])
    .filter((d) => d.first === true)
    .map((d) => d.kind);
  const { hideRank } = cx.module;
  if (firsts.length === 0 && hideRank === undefined) return units;
  const offsets = offsetsOf(clues, kinds);
  const kindOf = (u: readonly number[]): number =>
    offsets.findLastIndex((o) => o <= u[0]);
  let order = units;
  if (hideRank !== undefined) {
    const read = withSizes(cx, clues);
    const rank = (u: readonly number[]): number => {
      const k = kindOf(u);
      const list = listOf(clues, kinds[k]);
      // By the tier asked for, at each tier the hide goes through.
      return hideRank(cx.sp, read, kinds[k], list.at[u[0] - offsets[k]], cx.p.diff);
    };
    // Each kind's units, higher first, a stable sort keeping those ranked
    // alike in their random order; then dealt back into the kind's places.
    const byKind = kinds.map((_, k) =>
      units
        .filter((u) => kindOf(u) === k)
        .map((u) => ({ u, rank: rank(u) }))
        .sort((a, b) => b.rank - a.rank)
        .map(({ u }) => u),
    );
    const next = kinds.map(() => 0);
    order = units.map((u) => {
      const k = kindOf(u);
      return byKind[k][next[k]++];
    });
  }
  if (firsts.length === 0) return order;
  const later = (u: readonly number[]): number =>
    firsts.includes(kinds[kindOf(u)]) ? 0 : 1;
  // A stable sort keeps each side's units in their order.
  return order.sort((a, b) => later(a) - later(b));
}

/** The units ranked, each of a kind hidden `after` another then straight after
 * its leader's. */
function hideOrder(h: HideCx, clues: Clues, units: number[][]): number[][] {
  return following(h, clues, ranked(h.cx, clues, units));
}

/**
 * The shortest run from the end of `units` whose clues alone of the hidden
 * kinds tier `t` finishes the board with, found by halving: the whole of them
 * finishes it. A thorough hide tries each of the run after it, as it would
 * each of the whole: a board of 100 clues of which 15 stay is some 7 solves
 * and 15, not 100 (Boats' 10x10, 2026-11-23).
 *
 * The end, since a hide in order drops the units it tries first: kept from the
 * start, the givens hidden `first` alone stayed, and a Mathrax Easy board
 * showed no clue.
 */
function shortestRun(
  h: HideCx,
  clues: Clues,
  units: readonly number[][],
  t: number,
): number[] {
  let lo = 0;
  let hi = units.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (
      finishesWith(
        h,
        clues,
        withKept(h.cx, clues, units.slice(units.length - mid).flat()),
        t,
      )
    )
      hi = mid;
    else lo = mid + 1;
  }
  return withKept(h.cx, clues, units.slice(units.length - hi).flat());
}

/**
 * Hidden at the lowest tier, and then at `tier`.
 *
 * Hiding at a tier above the lowest is slow, each try asking the higher tier,
 * so a draw the lowest does not finish is drawn again, though it is a board of
 * a higher one, until {@link SHORT_OF_LOWEST_RUN} such draws in a row: then it
 * is hidden from at the lowest tier up to `tier` that finishes it. Hidden from
 * so at once, Mosaic's 12x15 Normal deal took 84 ms against 43, its
 * Unreasonable 240 against 131, and Light Up's 12x16 Normal 68 against 80,
 * bundled (2026-11-23). The tiers between the lowest and `tier` hide nothing
 * that `tier` would not and cost a pass each (Boats' 10x10 Hard, 507 solves a
 * deal against 404 without them). Thorough, each tier keeps its shortest run
 * and then tries every clue of it; otherwise none is tried at the lowest and
 * as many as the board's shorter side at `tier`.
 *
 * `forSearch` hides at that one tier, and skips the shortest run, for a hide a
 * search's strip follows: the shortest run there took Mosaic's 12x15
 * Unreasonable deal from 2.6 G instructions to 4.4 and Bricks' 8x10 from 0.51
 * to 0.46 (2026-11-23).
 */
function hideUpTo(
  h: HideCx,
  clues: Clues,
  tier: number,
  forSearch: boolean,
): Clues | null {
  if (h.cx.hide.kind === null) return clues;
  const from = hiddenFrom(h.cx, clues, tier);
  if (from === null) return null;
  const { shown, later } = readAt(h, clues, from, tier);
  return keeping(
    h.cx,
    clues,
    hideFromTo(h, clues, { shown, later }, { from, tier, forSearch }),
  );
}

/**
 * The tier a draw is hidden from on its way to `tier`, or `null` where the
 * draw is thrown away.
 */
function hiddenFrom(cx: DealContext, clues: Clues, tier: number): number | null {
  const { lowest } = cx.hide;
  // A draw the asked tier does not finish the lowest does not either, and the
  // lowest's solve is the cheaper; the deal holds the board to the asked tier
  // once its clues are hidden. Asking the asked tier first cost Mosaic's 8x10
  // Normal deal a third more (2026-11-23).
  // A small patch holds a handful of loops (three faces round a point,
  // seven), most of them finished by no lower tier: thrown away until
  // {@link SHORT_OF_LOWEST_RUN} in a row, a 3x3 Penrose (rhombs) Hard deal
  // drew 30,000 boards and a 4x3 kite/dart Normal one found none
  // (2026-12-14).
  // `deal.hideFrom` says the same of a puzzle: Pearl's full boards are
  // finished by Easy one time in a hundred, and waiting out the run drew a
  // 10x10 Normal deal 110 loops where 70 do (2026-12-14).
  const askedFirst = cx.tiling !== undefined || cx.deal.hideFrom === "askedTier";
  let from = askedFirst ? tier : lowest;
  if (cx.finishes(clues, from)) cx.shortOfLowest = 0;
  else if (askedFirst) return null;
  else {
    if (++cx.shortOfLowest < SHORT_OF_LOWEST_RUN) return null;
    from = lowest + 1;
    while (from <= tier && !cx.finishes(clues, from)) from++;
    if (from > tier) return null;
  }
  return from;
}

/**
 * The clues shown before any is tried at `from`: those the ladder at `from`
 * reads, where the board finishes without the rest, and whether clue `i` is of
 * a kind only a tier above `from` reads.
 */
function readAt(
  h: HideCx,
  clues: Clues,
  from: number,
  tier: number,
): { shown: number[]; later: (i: number) => boolean } {
  const { cx } = h;
  const { kinds } = cx.hide;
  let shown = allShown(cx, clues);
  // A firing reads only the clues its bindings name, so the board finishes
  // without the clues the ladder never read; where a technique reads one its
  // bindings do not name, it does not, and every clue is tried. A unit goes
  // only where none of it was read.
  const read = cluesRead(cx.module, cx.board(clues), from, kinds);
  // A kind `from` reads none of is one only a higher tier reads (a sign above
  // a Latin square's singles): kept whole for `tier` to hide from, where
  // pruned at `from` no board of `tier` was left. It costs Boats' 10x10 Normal
  // and Tricky deals 20 to 24 ms against 11 to 14 (2026-11-23).
  const offsets = offsetsOf(clues, kinds);
  const unread = kinds.map((_, n) => {
    if (tier === from) return false;
    for (let j = offsets[n]; j < offsets[n + 1]; j++) if (read.has(j)) return false;
    return true;
  });
  const later = (i: number): boolean => unread[offsets.findLastIndex((o) => o <= i)];
  const pruned = withKept(
    cx,
    clues,
    unitsOf(cx, clues, shown)
      .filter((u) => u.some((i) => read.has(i) || later(i)))
      .flat(),
  );
  if (finishesWith(h, clues, pruned, from)) shown = pruned;
  return { shown, later };
}

/**
 * The clues of `shown` left after hiding at `from` and then at `tier`.
 */
function hideFromTo(
  h: HideCx,
  clues: Clues,
  start: { readonly shown: number[]; readonly later: (i: number) => boolean },
  {
    from,
    tier,
    forSearch,
  }: { readonly from: number; readonly tier: number; readonly forSearch: boolean },
): number[] {
  const { cx } = h;
  const { thorough, p } = cx;
  const { later } = start;
  let shown = start.shown;
  const lead = leaderOf(h, clues);
  const atFrom = (units: number[][]): number[][] => units.filter((u) => !u.some(later));
  // A kind tried in sets first has them whole: a shortest run would break them
  // up before they are tried.
  const together = cx.module.hideTogether !== undefined;
  if (thorough && !forSearch && !together) {
    const order = hideOrder(h, clues, atFrom(unitsOf(cx, clues, shown)));
    // `from` reads none of the kept, so finishes as well without them.
    const kept = shown.filter(later);
    shown = [...shortestRun(h, clues, order, from), ...kept].sort(byIndex);
  }
  for (const t of tier > from && !forSearch ? [from, tier] : [from]) {
    const units = unitsOf(cx, clues, shown);
    let order = hideOrder(h, clues, t === from ? atFrom(units) : units);
    // The asked tier halves first as well: a kind `from` reads none of comes
    // to it whole, and Adjacent's 5x5 Hard tried its 25 givens one at a time
    // there, 26 solves a draw against 7 (2026-11-23).
    if (thorough && t !== from && !together) {
      shown = shortestRun(h, clues, order, t);
      order = hideOrder(h, clues, unitsOf(cx, clues, shown));
    }
    const tries = thorough
      ? [...groupsOf(cx, clues, order), ...order]
      : order.slice(0, t === from ? 0 : Math.min(p.w, p.h));
    shown = tried(h, clues, { shown, lead, t }, tries);
  }
  return shown;
}

/** What is left of `shown` once each unit of `tries` is hidden in turn where
 * tier `t` still finishes the board without it. */
function tried(
  h: HideCx,
  clues: Clues,
  {
    shown: start,
    lead,
    t,
  }: {
    readonly shown: number[];
    readonly lead: (i: number) => number;
    readonly t: number;
  },
  tries: readonly (readonly number[])[],
): number[] {
  let shown = start;
  for (const unit of tries) {
    // Gone with its set.
    if (!unit.some((i) => shown.includes(i))) continue;
    // A clue hidden `after` another stays while that one is shown.
    if (h.follows && shown.includes(lead(unit[0]))) continue;
    const without = shown.filter((j) => !unit.includes(j));
    if (finishesWith(h, clues, without, t)) shown = without;
  }
  return shown;
}
