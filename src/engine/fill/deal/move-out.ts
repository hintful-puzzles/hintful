/**
 * Clues moved off their squares (`deal.move`): each clue of a kind goes to a
 * square that may hold it, as a clue of another kind, no two to one square,
 * and as many as can go. The matching is random among those of the most
 * (upstream ascent.c's `ascent_add_edges`, Ascent's numbers moved out to
 * arrows round the board). A clue with nowhere to go, and one the hide would
 * keep, stays.
 */

import { isUnder } from "../../game-id/settings/under.ts";
import { type ClueList, clueList } from "../../solve/describe-runtime.ts";
import { matching } from "../../solve/latin.ts";
import type { Clues } from "../board.ts";
import type { DealContext } from "./context.ts";
import type { Hide } from "./hide.ts";
import { offsetsOf } from "./keeping.ts";

/**
 * The matchings tried on one answer before another is drawn. Upstream tries
 * 1,000. Its Ascent boards that took any mostly took under 100 (2 of 424
 * answers took more, measured 2026-12-14 on 5x5 and 7x7), and an answer no
 * matching of which finishes costs every try, where another answer costs one
 * draw.
 */
const MATCHINGS = 100;

/** Whether this board's clues are moved out. */
export function movesOut<C extends Clues<C>>(cx: DealContext<C>): boolean {
  const { move } = cx.deal;
  return move !== undefined && isUnder(cx.deal, cx.p, cx.variations, move.under);
}

/** `list` of `n` elements with the value `change` gives each it names, -1
 * taking that clue off. */
function changed(
  list: ClueList,
  change: ReadonlyMap<number, number>,
  n: number,
): ClueList {
  const at: number[] = [];
  const v: number[] = [];
  for (let c = 0; c < n; c++) {
    const value = change.get(c) ?? list.valueAt[c];
    if (value < 0) continue;
    at.push(c);
    v.push(value);
  }
  return clueList(at, v, n);
}

/**
 * `clues` with its `from` clues moved out, in the first of the matchings
 * tried that leaves a board tier `tier` finishes; `null` where none does. A
 * square a clue is moved onto keeps the off clue it holds.
 */
export function movedOut<C extends Clues<C>>(
  cx: DealContext<C>,
  hide: Hide<C>,
  clues: C,
  tier: number,
): C | null {
  const { module, deal, rs, sp, finishes } = cx;
  const { move } = deal;
  const { moveOnto } = module;
  if (move === undefined || moveOnto === undefined)
    throw new Error("deal move: nothing says where a clue may go");
  const from = clues[move.from as keyof C] as ClueList;
  const offsets = offsetsOf(clues, cx.hide.kinds);
  const k = cx.hide.kinds.indexOf(move.from);
  const kept = hide.keptOf(clues);
  const read = { ...clues, ...cx.sizes };
  const sources = [...from.at].filter((_, i) => !kept.has(offsets[k] + i));
  const onto = sources.map((at) => [...moveOnto(sp, read, at)]);
  const sizes = onto.map((list) => list.length);
  const n = sp.cells.length;
  for (let tries = 0; tries < MATCHINGS; tries++) {
    const match = matching(sources.length, n, onto, sizes, rs);
    const taken = new Map<number, number>();
    const laid = new Map<number, number>();
    for (const [i, at] of sources.entries()) {
      if (match[i] < 0) continue;
      taken.set(at, -1);
      laid.set(match[i], from.valueAt[at]);
    }
    const out = {
      ...clues,
      [move.from]: changed(from, taken, n),
      [move.to]: changed(clueList([], [], n), laid, n),
    };
    if (finishes(out, tier)) return out;
  }
  return null;
}
