/**
 * A fill game's deal: draw an answer, check it is one, derive its clues,
 * hide what `deal.hide` says may go, and keep the board the ladder finishes
 * at the asked tier and not at the tier below; or, at a search tier, the
 * board with one answer that the search proves and the ladder does not
 * reach. Its desc is the clues, and its `aux` the answer
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 7).
 *
 * This is the runner; each phase is a module of `deal/`. A draw runs them
 * in the order the deal's rng draws in, which a seed's board depends on:
 * the sampler (`samplers.ts`), the partition (`partition.ts`), the derive's
 * `pick`, the clue steps (`clue-steps.ts`), then the hide (`hide.ts`).
 */

import type { Grid } from "../board/grid/index.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import { clueList, type GridSpace } from "../solve/describe-runtime.ts";
import { encodeAnswer } from "./answer.ts";
import { dealLaid } from "./bands/deal.ts";
import { boardSizeOf, spaceOf } from "./board.ts";
import { type Clues, listOf } from "./clues.ts";
import { refusalOf } from "./deal/accept.ts";
import { addUpTo } from "./deal/add.ts";
import { climbBuild } from "./deal/build.ts";
import { climbFill } from "./deal/climb.ts";
import { CLUE_STEPS } from "./deal/clue-steps.ts";
import { type DealtFillModule, dealContext, type Grown } from "./deal/context.ts";
import { drawForTier } from "./deal/draw-for-tier.ts";
import { setExchanges } from "./deal/every-set.ts";
import { dealGaps } from "./deal/gaps.ts";
import { dealHeld } from "./deal/held.ts";
import { hideOf } from "./deal/hide.ts";
import { keepingOf, shownOf } from "./deal/keeping.ts";
import { movedOut, movesOut } from "./deal/move-out.ts";
import { insideExchanges } from "./deal/once-each.ts";
import { oneInMended } from "./deal/one-in.ts";
import { grownRound } from "./deal/partition.ts";
import { dealOnPatches } from "./deal/patches.ts";
import { dealPaths } from "./deal/paths.ts";
import { rulesHeld } from "./deal/rules-held.ts";
import { type Draw, dealEveryClue, dealStripped } from "./deal/search-tier.ts";
import { dealSwapped } from "./deal/swapped.ts";
import { dealThinned } from "./deal/thinned.ts";
import { encodeDesc, holdsAnswer } from "./desc.ts";
import { elementCount, type FillDeal, type FillParams } from "./game-id.ts";
import { dealLamps } from "./lamps/deal.ts";
import type { DrawnSample } from "./sample.ts";
import { searches } from "./search.ts";
import { placeCount } from "./segments/segment.ts";
import { stateOf } from "./states.ts";
import { tilingType } from "./tessellation.ts";

/** The clues of each modifier a board has off: none (`FillDeal.variationKinds`). */
const noneOff = (deal: FillDeal, sp: GridSpace, on: readonly string[]) =>
  Object.fromEntries(
    Object.entries(deal.variationKinds ?? {})
      .filter(([, by]) => !on.includes(by))
      .map(([k]) => [k, clueList([], [], placeCount(deal, sp, k))]),
  );

/** The sample of a deal that draws its answer first. */
function drawnSample({ sample }: FillDeal): DrawnSample {
  if (sample === null || "bands" in sample || "lamps" in sample)
    throw new Error("deal: the description samples no answer by itself");
  return sample;
}

/**
 * A deal's draws: each a board with its answer and every clue it shows,
 * before anything asks whether that answer is its only one. `sample` is the
 * description's, which the caller has found to draw an answer and not to
 * climb to one.
 */
export function fillDraws(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
  tiling?: Grid,
) {
  const sample = drawnSample(deal);
  const cx = dealContext(module, deal, p, rs, tiling);
  const { sp, sizes, variations, given } = cx;
  const { kind } = cx.hide;
  const hide = hideOf(cx);
  const holds = rulesHeld(module, "fill: deal");
  /** `clues` with none of a hidden kind at a cell of `blank`. */
  const blanked = (clues: Clues, blank: readonly number[]): Clues => {
    const out = new Set(blank);
    let kept = clues;
    for (const k of cx.hide.kinds) {
      if (deal.universes[k] !== "cells") continue;
      const list = listOf(kept, k);
      const shown = shownOf(list).filter((i) => !out.has(list.at[i]));
      kept = keepingOf(kept, k, shown, elementCount(deal, sp, kept, k));
    }
    return kept;
  };
  /** Answer `g`'s clues on the partitions `grown`, every one shown but those
   * of a kind hidden whole and a hidden kind's at the cells `blank`; `null`
   * where they are no board. */
  const dealt = (
    g: Int16Array,
    grown: Grown,
    tier: number,
    blank: readonly number[],
    own?: object,
  ): { g: Int16Array; clues: Clues } | null => {
    // The board's units, where it deals the partition among them.
    // Nor has a tiling's or a turned board's any units to deal.
    const on =
      cx.tiling === undefined && stateOf(module)?.noUnits !== true
        ? spaceOf(module, {
            w: sp.w,
            h: sp.h,
            dealt: { ...sizes, ...grown },
            variations,
          })
        : sp;
    let derived = {
      ...module.deriveClues(g, on, grown, given, (n) => randomUpto(rs, n)),
      ...noneOff(deal, sp, variations),
      ...own,
    };
    derived = { ...derived, ...module.spelled?.(on, derived) };
    for (const step of CLUE_STEPS) {
      const next = step(derived, cx, { g, on, tier });
      if (next === null) return null;
      derived = next;
    }
    if (!holds(g, on, derived, variations))
      return "build" in sample
        ? climbBuild(cx, "fill: the answer built breaks a rule")
        : drawRejected("fill: the answer drawn breaks a rule");
    if (module.dealKeeps?.(on, { ...derived, ...sizes }, tier) === false)
      return drawRejected("fill: the deal's keep refuses the board");
    if (kind === null) return { g, clues: derived };
    if (blank.length > 0) derived = blanked(derived, blank);
    return { g, clues: hide.keeping(derived, hide.dealtShown(derived)) };
  };
  const draw: Draw = (tier) => {
    const got = drawForTier(sample, cx, tier);
    if (got === null) return null;
    const grown = got.grown ?? grownRound(cx, got.g, tier);
    return grown === null ? null : dealt(got.g, grown, tier, got.blank ?? [], got.own);
  };

  return { cx, hide, draw, dealt, sample };
}

export function dealFill(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
): { desc: string; aux: string } {
  const { sample } = deal;
  if (sample !== null && "bands" in sample)
    return dealLaid(module, deal, p, rs, sample);
  if (sample !== null && "lamps" in sample) return dealLamps(module, deal, p, rs);
  if (sample !== null && "loop" in sample && sample.loop.gaps !== undefined)
    return dealGaps(dealContext(module, deal, p, rs), sample, sample.loop.gaps);
  if (deal.tiling === undefined) return dealBoard(module, deal, p, rs);
  return dealOnPatches(tilingType(deal, p), p.w, p.h, rs, (grid, boards) =>
    dealBoard(module, deal, p, rs, grid, boards),
  );
}

/** The deal of a searching game's top tier, the one its search finishes. */
function dealSearchTier(draws: ReturnType<typeof fillDraws>): {
  desc: string;
  aux: string;
} {
  const { cx, hide, draw, sample: sampled } = draws;
  const { module, deal, p } = cx;
  const { kind } = cx.hide;
  const { onceEach, everySet } = deal;
  if (onceEach !== undefined && "walls" in sampled)
    return dealSwapped(cx, draw, 0, onceEach, (g) => insideExchanges(cx, sampled, g));
  if (everySet !== undefined && "walls" in sampled)
    return dealSwapped(cx, draw, p.diff - 1, everySet, (g) =>
      setExchanges(cx, sampled, g),
    );
  // A deal that hides strips a board of every clue, unmended: Framed's
  // draws, every shape shown, had one answer 60 times in 60 at 12x12
  // (2026-12-11), and mending Sticks' first would change its deal.
  if (kind !== null) return dealStripped(cx, hide, draw);
  const { oneIn, besideKinds = {} } = module;
  if (oneIn === undefined) return dealEveryClue(cx, draw);
  return dealEveryClue(cx, (tier) => {
    const drawn = draw(tier);
    if (drawn === null) return null;
    const clues = oneInMended(cx, oneIn, besideKinds, drawn.g, drawn.clues);
    return clues === null
      ? drawRejected("fill: one-in mend found no board of one answer")
      : { g: drawn.g, clues };
  });
}

/** The deal of one board: on a tiling, of its patch `tiling`, in at most
 * `boards` draws where given. */
function dealBoard(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
  tiling?: Grid,
  boards?: number,
): { desc: string; aux: string } {
  const { sample } = deal;
  if (sample !== null && "scatter" in sample && sample.climb === true)
    return climbFill(module, deal, sample, p, rs);
  if (sample !== null && "paths" in sample)
    return dealPaths(dealContext(module, deal, p, rs), sample);
  const draws = fillDraws(module, deal, p, rs, tiling);
  const { cx, hide, draw, sample: sampled } = draws;
  const { sp } = cx;
  if (holdsAnswer(deal)) return dealHeld(cx, draw);
  if ("thinned" in sampled) return dealThinned(cx, sampled, draw);
  if (searches(module) && p.diff === module.tiers.length - 1)
    return dealSearchTier(draws);

  const refusal = refusalOf(cx);
  const moved = movesOut(cx);
  const attempt = retryLimit("fill: deal", boards);
  // A patch's boards are the draws whose every clue the tier finishes, which
  // is what a patch that cannot carry the tier runs out of; the draws between
  // two of them have a bound of their own (`deal/patches.ts`).
  const unfinished = () =>
    boards === undefined ? null : retryLimit("fill: deal, every clue", boards);
  let short = unfinished();
  for (;;) {
    if (short === null) attempt();
    const drawn = draw(p.diff);
    if (drawn === null) {
      short?.();
      continue;
    }
    const clues = moved
      ? movedOut(cx, hide, drawn.clues, p.diff)
      : cx.hide.added
        ? addUpTo(cx, hide, drawn.clues, drawn.g, p.diff)
        : hide.hideUpTo(drawn.clues, p.diff);
    if (clues === null) {
      drawRejected(
        moved
          ? "fill: no clues moved out leave a board the tier finishes"
          : cx.hide.added
            ? "fill: no clues added leave a board of the tier"
            : "fill: the lowest tier stops short of every clue",
      );
      short?.();
      continue;
    }
    if (short !== null) {
      attempt();
      short = unfinished();
    }
    const refused = refusal(clues, drawn.g);
    if (refused !== null) {
      drawRejected(refused);
      continue;
    }
    return {
      desc: encodeDesc(module, deal, sp, clues, { squares: boardSizeOf(module, p) }),
      aux: encodeAnswer(drawn.g),
    };
  }
}
