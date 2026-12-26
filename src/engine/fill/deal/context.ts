/**
 * What every step of a fill deal reads: the module, the description's deal
 * and the params, the board's space, and the state the draws of one deal
 * share. `deal.ts` builds one a deal and hands it to each step.
 */

import type { Grid } from "../../board/grid/index.ts";
import { dealOn, isFlag, variationsOf } from "../../game-id/settings/flag.ts";
import { isOn } from "../../game-id/settings/settings.ts";
import type { layWords } from "../../generate/word-list/lay.ts";
import type { RandomState } from "../../random/index.ts";
import {
  offByParams,
  offOutline,
  outlineOn,
} from "../../solve/describe-runtime/outline.ts";
import type { GridSpace, Partition } from "../../solve/describe-runtime.ts";
import { clueList, tilingSpace } from "../../solve/describe-runtime.ts";
import {
  boardSizeOf,
  type Clues,
  type FillBoard,
  newBoard,
  paramSpaceOf,
} from "../board.ts";
import {
  type ClueMax,
  type FillDeal,
  type FillParams,
  type Given,
  givenOf,
  sizesOf,
} from "../game-id.ts";
import type { GrowSizes } from "../grow.ts";
import type { LoopSites } from "../loop-sample.ts";
import type { SearchedFillModule } from "../search.ts";
import { solveBoard } from "../solving.ts";
import { type HideSettings, hideSettingsOf } from "./hide-settings.ts";
import type { BesideKind, OneInKind } from "./one-in.ts";
import type { OneKindModule } from "./one-kind.ts";

/** The partitions a deal grew round its answer, by name: none where it grows
 * none. */
export type Grown = Readonly<Record<string, Partition>>;

/** A fill module whose deal samples its answer: its clues derived from it,
 * beside the partitions grown round it and the clues the params give
 * (`givenOf`); and where it grows a partition, what the parts hold on a
 * board. */
export type DealtFillModule = SearchedFillModule &
  OneKindModule & {
    deriveClues(
      g: ArrayLike<number>,
      sp: GridSpace,
      grown: Grown,
      given: Given,
      /** A random one of `n`, which a kind dealt one in each group is put at
       * (`deal.oneIn`). */
      pick?: (n: number) => number,
    ): Clues;
    /** The words a sample lays (`deal.sample.words`), which brings the word
     * list with it. */
    layWords?: typeof layWords;
    /** The most each kind's clue may be. */
    readonly clueMax: ClueMax;
    /** The sites a sampled loop is grown toward (`deal.sample.loop.toward`). */
    loopSites?: LoopSites;
    /** Whether a clue at `at` valued `v`, in one of a sampled loop's gaps
     * (`deal.sample.loop.gaps`), holds of the answer `g` beside the others,
     * `cl`. */
    gapHolds?(
      g: ArrayLike<number>,
      sp: GridSpace,
      cl: Clues,
      at: number,
      v: number,
    ): boolean;
    growBy?(sp: GridSpace, sizes: Readonly<Record<string, number>>): GrowSizes;
    /** By kind dealt one in a group (`deal.oneIn`), a clue's group and its
     * value there. */
    readonly oneIn?: Readonly<Record<string, OneInKind>>;
    /** By kind dealt beside one of those (`deal.beside`), that kind and its
     * value at a square. */
    readonly besideKinds?: Readonly<Record<string, BesideKind>>;
    /** Where a hidden clue of `kind` at `at` goes in the hide, read on the
     * clues as dealt and the sizes (a hidden kind's `by`, or the one for the
     * tier asked for, `tier`): a higher one is hidden first. */
    hideRank?(sp: GridSpace, cl: Clues, kind: string, at: number, tier: number): number;
    /** The squares whose clues of `kind` the hide tries together with the one
     * at `at`, before any by itself (a hidden kind's `together`). */
    hideTogether?(
      sp: GridSpace,
      cl: Clues,
      kind: string,
      at: number,
    ): readonly number[];
    /** Whether the hide keeps a clue of `kind` at `at`, read on the clues as
     * dealt and the sizes (a hidden kind's `keep`). `cl` holds both, so a
     * module's own may take the sizes it reads beside its clues. */
    hideKeep?(sp: GridSpace, cl: Clues, kind: string, at: number): boolean;
    /** The squares a clue at `at` may be moved onto (`deal.move.onto`), read
     * on the clues as dealt and the sizes. */
    moveOnto?(sp: GridSpace, cl: Clues, at: number): readonly number[];
    /** The value whose squares `deal.refuse`'s techniques may not place
     * alone, on a board of these sizes. */
    refusePlaces?(sp: GridSpace, sizes: Readonly<Record<string, number>>): number;
    /** Whether the deal keeps a board of these clues at `tier`, read on the
     * clues as the answer derives them and the sizes (`deal.keep`). */
    dealKeeps?(sp: GridSpace, cl: Clues, tier: number): boolean;
    /** Whether a build keeps first cells dealing these clues at `tier`, read
     * with the sizes (`sample.first.keep`). */
    firstKeeps?(sp: GridSpace, cl: Clues, tier: number): boolean;
    /** The value a clue of `sample.sightlines.ends` at slot `at` derives
     * from board `g`. */
    sightClue?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, at: number): number;
    /** The most cells the sightlines leave the build at `tier`, `n` those
     * the first cells leave, read with the sizes. */
    sightlinesOpen?(sp: GridSpace, cl: Clues, tier: number, n: number): number;
    /** The most cells a build gives its fallback value, read with the sizes
     * (`sample.fallback.most`). */
    fallbackMost?(sp: GridSpace, sizes: Readonly<Record<string, number>>): number;
    /** How many cells, the first in a build's order, take its value, read
     * with the sizes (`sample.build.count`). */
    buildCount?(sp: GridSpace, sizes: Readonly<Record<string, number>>): number;
  };

/** What a deal's board is, and how the ladder does on one. */
export interface DealBase {
  readonly module: DealtFillModule;
  readonly deal: FillDeal;
  readonly p: FillParams;
  readonly rs: RandomState;
  readonly sp: GridSpace;
  /** The patch a board on a tiling is dealt on (`patches.ts`), whose space
   * `sp` is; absent on a board of squares. */
  readonly tiling?: Grid;
  readonly variations: readonly string[];
  readonly given: Given;
  board(clues: Clues): FillBoard;
  /** Whether the ladder up to `cap` finishes the board of `clues`. */
  finishes(clues: Clues, cap: number | Parameters<typeof solveBoard>[2]): boolean;
}

/** A deal's base, and what its draws share. */
export interface DealContext extends DealBase {
  readonly sizes: Readonly<Record<string, number>>;
  readonly thorough: boolean;
  readonly hide: HideSettings;
  /** The moves a grown partition's mend has spent, over every draw. */
  readonly spent: { moves: number };
  /** The draws so far, which a ramp of the `first` cells' share counts. */
  layouts: number;
  /**
   * The tier a build ladders at, which climbs a tier at each build that met
   * a dead end or built an answer that breaks a rule. A higher tier steers
   * some builds clear of both (Unruly's 12x16 built at the lowest took 1,169
   * draws a deal and 3 at its whole ladder, Singles' 12x12 Tricky 259 and 1)
   * and decides nothing in others, where it is only paid for (Light Up's
   * 12x16 built the same answers at the lowest, a third of the cost;
   * 2026-11-23).
   */
  buildTier: number;
  /** Draws in a row the lowest tier did not finish with every clue
   * (`hide.ts`, `SHORT_OF_LOWEST_RUN`). */
  shortOfLowest: number;
}

/** What the deal holds of a board of `p` before it draws: the sizes and tally
 * the params give, the clues of the squares off its outline, and the sizes
 * read off those. */
export function givenBy(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  sp: GridSpace,
): Given {
  let given: Record<string, unknown> = { ...givenOf(deal, p) };
  const { outline } = deal;
  if (outline !== undefined && offByParams(outline) !== null) {
    const on = outlineOn(outline, sizesOf(p), variationsOf(p));
    const off = offOutline(on, sp.w, sp.h);
    given[outline.off] = clueList(
      off,
      off.map(() => 0),
      sp.cells.length,
    );
  }
  if (module.readSizes !== undefined)
    given = { ...given, ...module.readSizes(sp, given as unknown as Clues) };
  return given as Given;
}

export function dealBase(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
  tiling?: Grid,
): DealBase {
  const sp = tiling === undefined ? paramSpaceOf(module, p) : tilingSpace(tiling);
  const variations = variationsOf(p);
  // A tiling's space counts no rows, so its board's size is the params'.
  const size = boardSizeOf(module, p);
  const board = (clues: Clues): FillBoard =>
    newBoard(module, size.w, size.h, clues, variations, tiling);
  return {
    module,
    deal,
    p,
    rs,
    sp,
    ...(tiling === undefined ? {} : { tiling }),
    variations,
    given: givenBy(module, deal, p, sp),
    board,
    finishes: (clues, cap) =>
      solveBoard(module, board(clues), cap).verdict === "solved",
  };
}

export function dealContext(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
  tiling?: Grid,
): DealContext {
  const base = dealBase(module, deal, p, rs, tiling);
  const sizes: Record<string, number> = { ...sizesOf(p) };
  // A flag of the deal's alone, which `deal.hide`'s formulas read.
  for (const s of deal.settings)
    if (isFlag(s) && s.gives === undefined) sizes[s.id] = dealOn(s, p) ? 1 : 0;
  // The sizes read off the board, which a sampler and `tourSteps` read too.
  for (const [k, v] of Object.entries(base.given))
    if (typeof v === "number") sizes[k] = v;
  return {
    ...base,
    sizes,
    thorough: deal.thorough === undefined || isOn(deal, p, deal.thorough),
    hide: hideSettingsOf(deal, p, base.variations),
    spent: { moves: 0 },
    layouts: 0,
    buildTier: 0,
    shortOfLowest: 0,
  };
}
