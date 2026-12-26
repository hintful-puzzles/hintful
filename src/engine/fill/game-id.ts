/**
 * A fill game's params, from its description: `WxH`, `d<letter>` and the
 * settings the deal reads, and what `FillDeal` says of a deal. The desc is
 * `desc.ts`'s.
 */

import { PENTOMINO_LETTERS } from "../board/pentominoes.ts";
import { DIFFICULTY_KW, difficultyItem, noSuchTier } from "../contract/difficulty.ts";
import type { ParamConfigItem } from "../contract/game.ts";
import { offeredChoices, putOnByRuleset } from "../game-id/only.ts";
import {
  dimensionParamConfig,
  parseConfigInt,
  transposeDimensions,
} from "../game-id/params.ts";
import {
  choice,
  dims,
  num,
  type ParamsSegment,
  paramsCodec,
  size,
  unusedLetter,
} from "../game-id/params-codec.ts";
import {
  type BoardBounds,
  beyond,
  type SizeBounds,
} from "../game-id/settings/bounds.ts";
import { choiceOf, leastWords } from "../game-id/settings/choice.ts";
import { dealOn, isFlag, noBoardWith, variationsOf } from "../game-id/settings/flag.ts";
import {
  givesWidth,
  isNumber,
  noBoardAt,
  numberOf,
} from "../game-id/settings/number.ts";
import {
  type BoardParams,
  gridSize,
  puzzleWords,
  type SettingContext,
  type SettingDeal,
} from "../game-id/settings/setting.ts";
import { rulesetChoices } from "../game-id/settings/settings.ts";
import {
  type TierAliases,
  type TierFlag,
  tierAliasSegment,
  tierFlagSegment,
} from "../game-id/settings/tiers.ts";
import { isUnder, type Under } from "../game-id/settings/under.ts";
import type { Symmetry } from "../generate/symmetry.ts";
import {
  type Outline,
  outlineOn,
  outlineRefusal,
  turnsOver,
} from "../solve/describe-runtime/outline.ts";
import {
  type ClueList,
  type GridSpace,
  type Partition,
  perPlace,
} from "../solve/describe-runtime.ts";
import type { ClueKind, Clues } from "./board.ts";
import type { IdSegment } from "./desc.ts";
import { equalSize } from "./divide.ts";
import type { Lettered } from "./glyphs.ts";
import type { FillGrow } from "./grow.ts";
import {
  type FillSetting,
  fillSettingRefusal,
  kindOf,
  sizesGrid,
} from "./params/settings.ts";
import { piecesOf, type TallyPreset, tallyClue, tallyIn } from "./params/tally.ts";
import type { PartsSpace } from "./parts/parts.ts";
import type { Sample } from "./sample.ts";
import { samplePieces } from "./sample-pieces.ts";
import { tilingChoice } from "./tessellation.ts";

/** The elements of the space a clue kind sits at. */
export type Universe =
  "cells" | "lines" | "edges" | "slots" | "corners" | "points" | "centers" | "faces";

/** The elements a clue kind sits at: the space's, the parts of the deal's
 * one partition, or a clue at the board's records. */
export type ClueUniverse = Universe | "parts" | "board";

/** The clue kinds at universe `u`. */
export const kindsAt = (u: ClueUniverse, deal?: FillDeal): string[] =>
  Object.entries(deal?.universes ?? {})
    .filter(([, at]) => at === u)
    .map(([k]) => k);

/** The clue kind a cell's mark names where it sits at a center, so that the
 * player's link (`play.links`) is an arrow aimed at it; `null` where none
 * does. */
export const aimedKind = (module: {
  readonly play?: { readonly links?: { readonly clue: string } };
  readonly deal?: FillDeal;
}): string | null => {
  const clue = module.play?.links?.clue;
  return clue !== undefined && kindsAt("centers", module.deal).includes(clue)
    ? clue
    : null;
};

/** The clue kinds at the dealt partition's parts. */
export const partKindsOf = (deal?: FillDeal): string[] => kindsAt("parts", deal);

/** The values kind `kind`, one a value, is dealt for on a board whose
 * domain tops at `top`: its own list, or each from 1. */
export const valuesOfKind = (
  deal: FillDeal,
  kind: string,
  top: number,
): readonly number[] =>
  deal.perOf?.[kind] ?? Array.from({ length: top }, (_, d) => d + 1);

/** How many elements kind `kind` may sit at on a board dealt `clues`. */
export function elementCount(
  deal: FillDeal,
  sp: GridSpace,
  clues: Clues,
  kind: string,
): number {
  const u = deal.universes[kind];
  if (u === undefined) throw new Error(`deal: no clue kind ${kind}`);
  if (u === "board") return recordsOf(deal, kind).keys.length;
  if (u !== "parts")
    // A kind one a value sits at an element and a value.
    return deal.perValue?.includes(kind) === true
      ? perPlace(sp[u].length, 0)
      : sp[u].length;
  // A board its partition is not dealt on has no part for it (Solo's
  // cages, Killer's alone).
  return (
    (clues[partitionOfKind(deal, kind)] as Partition | undefined)?.parts.length ?? 0
  );
}

/** The records a clue at the board the deal derives may hold. */
export function recordsOf(deal: FillDeal, kind: string): FillRecords {
  const r = deal.records?.[kind];
  if (r === undefined)
    throw new Error(`deal: ${kind} is no clue at the board it derives`);
  return r;
}

/** The partition kind `kind` sits at the parts of. */
export function partitionOfKind(deal: FillDeal, kind: string): string {
  const partition = deal.partsOf?.[kind];
  if (partition === undefined) throw new Error(`deal: ${kind} sits at parts of none`);
  return partition;
}

/** A kind the deal hides (`FillDeal.hide`). */
export interface HiddenKind {
  readonly kind: string;
  /** Its clues are each tried before those of a kind without (upstream's
   * givens before its clues). */
  readonly first?: true;
  /** Kept whole on a board below this tier, by its index. */
  readonly from?: number;
  /** Hidden whole on a board below a tier, by the tier's index, with
   * variation `with` on or of `ruleset`, a choice of a size's setting by
   * its index, where given, and within bounds: the answer is drawn again
   * until the board finishes without it. */
  readonly whole?: {
    readonly below: number;
    readonly bounds: SizeBounds;
    readonly with?: string;
    readonly ruleset?: { readonly setting: string; readonly choice: number };
  };
  /** Hidden only where this flag is on, and then a board hiding none of it
   * is drawn again. */
  readonly when?: string;
  /** Hidden only on a board of this ruleset, or with this variation on
   * (Patches' sizes and shapes). */
  readonly under?: Under;
  /** The value a hidden clue is turned to, rather than taken off: one the
   * deal never derives (Patches' `?`, 0). */
  readonly to?: number;
  /** The hidden kind whose clue at the same place goes first: this kind's
   * clue there is tried straight after that one goes, and kept while it is
   * shown (Salad's ball, left where its number was). */
  readonly after?: string;
  /** A clue goes only while another of its value stays shown, so each value
   * the kind deals keeps a clue (upstream map.c's colors). */
  readonly last?: true;
  /** Added rather than hidden: the board starts with only the clues `keep`
   * keeps, and clues are added until the ladder finishes it (`deal/add.ts`). */
  readonly added?: true;
}

/** What a compiled fill module says of its deal (`deal`). */
export interface FillDeal extends SettingDeal {
  /** Which squares of the stored grid the board is played on
   * (`describe-runtime/outline.ts`); the desc writes the kind the others
   * hold only where `id` names it. */
  readonly outline?: Outline;
  /** Where the board is a tiling (`tessellation.ts`): the size choice saying
   * which. */
  readonly tiling?: { readonly by: string };
  /** Where the board's cells are a partition's parts (`parts.ts`): the
   * partition of the params' squares, the size counting its parts, and the
   * relations read off it, the parts sharing a side. */
  readonly parts?: PartsSpace;
  /** The settings the params give, in their order (`params/settings.ts`). */
  readonly settings: readonly FillSetting[];
  readonly sample: Sample | null;
  /** The kinds the deal hides while the board still finishes, in one random
   * order, each as `HiddenKind` says. */
  readonly hide?: readonly HiddenKind[];
  /** Under a ruleset or a variation, the clues of one kind are moved off
   * their squares onto the squares a formula names, as a kind of their own
   * (`deal/move-out.ts`), and that board's deal hides none (`deal.move`). */
  readonly move?: {
    readonly from: string;
    readonly to: string;
    readonly under: Under;
  };
  /** The techniques, by id, that may not alone place every square of the
   * answer holding the module's `refusePlaces`: a board they finish so is
   * drawn again. */
  readonly refuse?: { readonly by: readonly string[] };
  /** Where the hide starts from any draw the asked tier finishes, not from
   * one the lowest tier does (Pearl's). */
  readonly hideFrom?: "askedTier";
  /** Where a search tier's strip starts every draw: from every clue, not
   * from a board of the lowest tier one draw in eight (Sticks'). */
  readonly stripFrom?: "everyClue";
  /** The boards the deal has none of at a tier (`deal.unreached`), each
   * refused as having no such tier where its formula and its variations
   * hold. */
  readonly unreached?: readonly {
    readonly tiers: readonly number[];
    readonly with?: string;
    readonly without?: readonly string[];
    /** What the refusal says has no board; unsaid, the board's size and
     * ruleset. */
    readonly of?: string;
  }[];
  /** The letters the grid's width and height are each written after, where
   * the params are not `WxH` (`w8h8`). */
  readonly sizeLetters?: readonly [string, string];
  /** The params' fields are read in any order, one given again as its last
   * (upstream guess.c): on a board whose width a setting gives. */
  readonly anyOrder?: true;
  /** A bare letter older IDs write for a tier, by its index: read, never
   * written. */
  readonly tierFlag?: TierFlag;
  /** Bare letters older IDs write after the size or the tier: read, never
   * written, and changing nothing. */
  readonly unusedLetters?: Readonly<Record<string, "size" | "tier">>;
  /** The tier a params string naming none reads as, by its index, where it
   * is not the default board's. */
  readonly unnamedTier?: number;
  /** Retired tier letters a `d` may carry, each read as a tier's index. */
  readonly tierAliases?: TierAliases;
  /** The clue kind at a cell of which two side by side and alike are both
   * taken off, so the answer is the ladder's and not the sample. */
  readonly unpair?: string;
  /** The kind on every cell numbered as a Latin square, and the value under
   * which a cell is renumbered to repeat a number of its row or column
   * (`latin-numbers.ts`). */
  readonly latin?: { readonly kind: string; readonly under: number };
  /** The kind at every cell each part of the answer's walls holds each of
   * its values once, swapped inside a part until the lowest tier finishes
   * the board (`deal/once-each.ts`); its search tier swaps them while the
   * search proves one answer. */
  readonly onceEach?: string;
  /** The kind at every cell each part of the answer's walls holds a set of
   * values of that no other part holds, exchanged between parts until the
   * ladder finishes the board (`deal/every-set.ts`); its search tier
   * exchanges them while the search proves one answer. */
  readonly everySet?: string;
  /** The symmetry the clues it leaves keep, or the setting that chooses it:
   * the clues at the squares of one orbit are hidden together. */
  readonly symmetric?: Symmetry | { readonly option: string };
  /** The flag under which the hide tries every clue, and as many as the
   * board's shorter side where it is off; absent, it tries every one. */
  readonly thorough?: string;
  /** How it grows a dealt partition round the answer. */
  readonly grow?: FillGrow;
  /** How it divides each dealt partition it divides, apart from the answer
   * and in this order (`divide.ts`). */
  readonly divide?: readonly FillDivide[];
  /** The dealt partition merged on the answer: a cell a part while the
   * answer is drawn, then neighbors joined while it keeps its rules
   * (`deal/partition.ts`' `merged`). */
  readonly merge?: { readonly partition: string };
  /** The kinds at the divided partition's parts dealt one a part. */
  readonly oneKind?: {
    readonly kinds: readonly string[];
    readonly partition: string;
    /** Some of `kinds` it deals alone where the flag `when` is on. */
    readonly alone?: { readonly kinds: readonly string[]; readonly when: string };
  };
  /** Kinds at one place of which an element holds one clue: the first in
   * this order the answer makes there (`deal.oneKind`'s `pick: first`). */
  readonly firstKind?: readonly string[];
  /** Kinds at one place of which an element holds one clue, any the answer
   * makes there (`deal.oneKind`'s `pick: any`). */
  readonly anyKind?: readonly string[];
  readonly id: readonly IdSegment[];
  /** Each of `id`'s segments' clue kinds, by its index, where a ruleset
   * deals a kind (`Choice.deals`) or a modifier does (`variationKinds`): a segment whose every kind the board is
   * not dealt is neither written nor read. */
  readonly idKinds?: readonly (readonly string[])[];
  /** Each clue kind a modifier adds, to the modifier: a board without it is
   * dealt none (Ascent's links). */
  readonly variationKinds?: Readonly<Record<string, string>>;
  /** Where each clue kind sits. */
  readonly universes: Readonly<Record<string, ClueUniverse>>;
  /** The kinds dealt one a value at each element (`per: value`), each clue
   * at its element and value's place (`perPlace`). */
  readonly perValue?: readonly string[];
  /** The kinds whose values, from 0, are letters, each kind's alphabet
   * (`letters`). */
  readonly lettered?: Lettered;
  /** The kinds whose clues are each a number and an arrow (`arrowed`,
   * `arrow-clue.ts`). */
  readonly arrowed?: readonly string[];
  /** The clues read off a board's letters as it loads (`deal.spelled`), by
   * kind, with the clue kinds it reads: the letters, 1 for a, and the
   * lengths listed. */
  readonly spelled?: Readonly<
    Record<string, { readonly letters: string; readonly lengths: string }>
  >;
  /** By kind, what a hint calls a value of it where not its numeral
   * (`said`): Patches' shapes, and its `?`. */
  readonly said?: Readonly<Record<string, Readonly<Record<number, string>>>>;
  /** The values a kind of `perValue` is dealt for, by kind, where those are
   * some of the domain's alone (Magnets' + and −); else each from 1. */
  readonly perOf?: Readonly<Record<string, readonly number[]>>;
  /** The partition each kind at parts sits at, by kind. */
  readonly partsOf?: Readonly<Record<string, string>>;
  /** The records each clue at the board the deal derives may hold, by kind
   * (Undead's totals). */
  readonly records?: Readonly<Record<string, FillRecords>>;
  /** The dealt partitions, by name: Norinori's regions. */
  readonly partitions?: readonly string[];
  readonly tierLetters: string;
  /** Each clue kind's smallest value, which a desc may not go below. */
  readonly least?: Readonly<Record<string, number>>;
  readonly sizes: Readonly<
    Record<
      string,
      { readonly min: number; readonly max?: number; readonly step?: number }
    >
  >;
}

/** A clue at the board the deal derives: its fields in order, and each record
 * it may hold as the values of every field but the last, which the answer
 * gives and the ID writes. */
export interface FillRecords {
  readonly fields: readonly string[];
  readonly keys: readonly (readonly number[])[];
  /** Where the deal reads a record a binding (`deal.records`), as many
   * records as the board deals, each one list field, whose members run from
   * `least` to `most`: Crossing's numbers. `keys` is then empty. */
  readonly bound?: { readonly least: number; readonly most: number };
}

/** A dealt partition divided at random apart from the answer
 * (`deal.divide`), as `FillDivision` cuts it. One with a `variation` is
 * divided only on a board it is on (the blocks Solo's Jigsaw deals). */
export type FillDivide = FillDivision & {
  readonly partition: string;
  readonly variation?: string;
};

/** How a division cuts the board into parts: into small parts, each cell
 * joined at odds `pairs` to a neighbor alone, then each left alone to a
 * neighboring part under `most` cells; a part at a time grown to a size
 * drawn from one of `sizes`, the first, or with `by` the one at the
 * setting's value less its least; the board tiled by parts of `equal`
 * cells, a number, a size the params give, or `w`, the board's width, with
 * `trees` none holding a ring; tiled by `dominoes`, a square left alone
 * where the area is odd; into `pentominoes`, no two alike side by side,
 * or at all with the variation `once` on, or by taking every second one of a
 * shape off the board where it is `cut`; or
 * into `rectangles`, on a base grid stretched by the decimal setting
 * `stretch`. */
export type FillDivision =
  | { readonly dominoes: true }
  | { readonly symmetric: true }
  | {
      readonly pentominoes: "apart";
      readonly once?: string;
      readonly cut?: Under;
    }
  | { readonly rectangles: true; readonly stretch?: string }
  | { readonly pairs: number; readonly most: number }
  | {
      readonly sizes: readonly (readonly number[])[];
      readonly by?: { readonly size: string; readonly min: number };
    }
  | { readonly equal: number | string; readonly trees?: true }
  | { readonly seeds: string };

/** The divides of `deal` a board with `variations` on is dealt. */
export const dividesOn = (
  deal: FillDeal,
  variations: readonly string[],
): readonly FillDivide[] =>
  (deal.divide ?? []).filter(
    (d) => d.variation === undefined || variations.includes(d.variation),
  );

/** A fill game's params: any born game's, and its tally. */
export interface FillParams extends BoardParams {
  /** The tally's count of each length from 1, in a game whose params give
   * one; absent in any other. */
  tally?: readonly number[];
}

/** The sizes beyond the grid's that `p` gives. */
export const sizesOf = (p: FillParams): Readonly<Record<string, number>> =>
  p.sizes ?? {};

/** What a board is handed as it is dealt, beside its partitions: the sizes
 * and the tally the params give, and the clues of the squares off its
 * outline. */
export type Given = Readonly<
  Record<
    string,
    number | ClueList | Readonly<Record<string, number | readonly number[]>>
  >
>;

/** The clues the params give a board of `p`: its sizes beyond the grid's,
 * and its tally. */
export const givenOf = (deal: FillDeal, p: FillParams): Given => {
  const t = tallyIn(deal);
  return t === null ? sizesOf(p) : { ...sizesOf(p), [t.id]: tallyClue(t, p) };
};

/** Each clue kind's largest value at an element (`clueMax`); a partition has
 * none. A kind at a partition's parts reads the part's cells off `cl`, the
 * clues read so far, which hold the partition. */
export type ClueMax = {
  readonly [K in ClueKind]?: {
    max(sp: GridSpace, at: number, cl: Clues): number;
  }["max"];
};

/** Each setting of `deal` set on `p`, a preset board's params, as `board`
 * names it or at its default. */
export function startSettings(
  deal: FillDeal,
  p: FillParams,
  board: TallyPreset,
): FillParams {
  const out = { ...p };
  for (const s of deal.settings) kindOf(s).start(s, out, board);
  return out;
}

/** The tier of params being read, until a segment names one. */
const UNNAMED = -1;

/** The grid's width and height as the params write them: `WxH`, or each
 * after its letter. */
const gridSegments = (
  config: readonly ParamConfigItem<FillParams>[],
  letters: FillDeal["sizeLetters"],
): ParamsSegment<FillParams>[] =>
  letters === undefined
    ? [dims(config)]
    : [num(config, letters[0], "width"), num(config, letters[1], "height")];

/** The segments that write the grid's size: a setting's that sizes it, none
 * where a setting gives the width where it stands, else the size itself. */
function sizeSegments<H>(
  deal: FillDeal,
  config: readonly ParamConfigItem<FillParams>[],
  segmentsOf: readonly {
    readonly s: FillDeal["settings"][number];
    readonly here: readonly H[];
  }[],
): readonly (H | ParamsSegment<FillParams>)[] {
  const grid = deal.settings.find(sizesGrid) ?? null;
  if (grid !== null)
    return segmentsOf.filter(({ s }) => s === grid).flatMap((x) => x.here);
  if (deal.settings.some(givesWidth)) return [];
  return deal.square === true
    ? [size(config, "grid-size")]
    : gridSegments(config, deal.sizeLetters);
}

/** The params string's segments, in the order they are written. */
function paramSegments(
  deal: FillDeal,
  cx: SettingContext,
  config: readonly ParamConfigItem<FillParams>[],
): ParamsSegment<FillParams>[] {
  const { tiers } = cx;
  const unused = (after: "size" | "tier") =>
    Object.entries(deal.unusedLetters ?? {})
      .filter(([, at]) => at === after)
      .map(([letter]) => unusedLetter<FillParams>(letter));
  // A size the desc counts is a brief ID's to leave out.
  const counted = new Set(
    deal.id.flatMap((seg) =>
      "held" in seg && seg.held === "bitmap" ? [seg.count] : [],
    ),
  );
  const segmentsOf = deal.settings.map((s) => {
    const read =
      isNumber(s) && counted.has(s.id) ? { ...s, counted: true as const } : s;
    return { s, ...kindOf(s).segments(read, config, cx) };
  });
  const here = (after: "size" | "tier") =>
    segmentsOf
      .filter(({ s }) => !sizesGrid(s) && (s.after === "tier") === (after === "tier"))
      .flatMap((x) => x.here);
  return [
    ...sizeSegments(deal, config, segmentsOf),
    ...here("size"),
    // After the settings written with the size: upstream's Rectangles
    // writes its `a` after its `e`.
    ...unused("size"),
    ...(deal.tierFlag === undefined ? [] : [tierFlagSegment(deal.tierFlag)]),
    ...(deal.tierAliases === undefined ? [] : [tierAliasSegment(deal.tierAliases)]),
    tiers.length > 1
      ? choice(config, "d", "difficulty", deal.tierLetters, { full: true })
      : unusedLetter<FillParams>(`d${deal.tierLetters}`),
    ...unused("tier"),
    ...here("tier"),
    ...segmentsOf.flatMap((x) => (x.last === undefined ? [] : [x.last])),
  ];
}

/**
 * The params' custom form and codec: the grid's size, or its blocks; the
 * settings written after it; the tier by its letter, which only a full ID
 * carries; the settings written after the tier; and what the form's bounds
 * cannot say, a size off its step or past the bounds. Each kind of setting
 * is a module of `params/`, and the settings' order is the params' grammar
 * and the dialog's.
 */
export function fillParams(
  deal: FillDeal,
  tiers: readonly string[],
  defaults: () => FillParams,
  bounds: BoardBounds = { all: {}, tiers: [] },
  holds: BoardHolds = {},
  usual: SettingContext["usual"] = (_p, id) => {
    const s = deal.settings.find((x) => x.id === id);
    return s !== undefined && "default" in s ? s.default : 0;
  },
): {
  paramConfig: ParamConfigItem<FillParams>[];
  encodeParams(p: FillParams, full: boolean): string;
  decodeParams(s: string): FillParams;
  validateParams(p: FillParams, full: boolean): string | null;
} {
  const cx: SettingContext = { deal, tiers, usual, size: gridSize };
  const grid = deal.settings.find(sizesGrid) ?? null;
  const placed = (after: "size" | "tier") =>
    deal.settings.filter(
      (s) => !sizesGrid(s) && (s.after === "tier") === (after === "tier"),
    );
  /** A board as a refusal names it, its size and ruleset. */
  const boardWords = (p: FillParams): string =>
    puzzleWords(
      cx,
      p,
      [
        ...(deal.tiling === undefined ? [] : [tilingChoice(deal, p).name]),
        ...rulesetChoices(deal).map((s) => s.choices[choiceOf(s, p)]?.name ?? ""),
      ].join(" "),
    );
  const itemsOf = (after: "size" | "tier") =>
    placed(after).flatMap((s) => kindOf(s).items(s, cx));
  // A setting that gives the width writes it where it stands, and the params
  // and the dialog have no grid size of their own.
  const rowed = deal.settings.some(givesWidth);
  const paramConfig: ParamConfigItem<FillParams>[] = [
    ...(grid !== null ? kindOf(grid).items(grid, cx) : rowed ? [] : sizeConfig(deal)),
    ...itemsOf("size"),
    // A game of one tier has no tier to choose, or to write.
    ...(tiers.length > 1 ? [difficultyItem<FillParams>(tiers, "diff")] : []),
    ...itemsOf("tier"),
  ];
  // What a params string is read over, its segments setting what it names.
  const unread = (): FillParams => ({ ...defaults(), diff: UNNAMED });
  // The tier a string naming none reads as: the deal's, or the default
  // board's, and where the settings it names do not take that one, the next
  // they do.
  const unnamed = (p: FillParams): number => {
    const wanted = deal.unnamedTier ?? defaults().diff;
    const offered = offeredChoices(paramConfig, DIFFICULTY_KW, (i) => i.get(p));
    if (offered === null || offered.includes(wanted)) return wanted;
    return offered.find((t) => t > wanted) ?? offered.at(-1) ?? wanted;
  };
  const segments = paramSegments(deal, cx, paramConfig);
  const codec =
    deal.anyOrder === true
      ? paramsCodec(unread, [], segments)
      : paramsCodec(unread, segments);
  return {
    paramConfig,
    encodeParams: codec.encodeParams,
    decodeParams(s) {
      const p = putOnByRuleset(paramConfig, codec.decodeParams(s));
      if (p.diff === UNNAMED) p.diff = unnamed(p);
      return p;
    },
    validateParams: (p, full) =>
      fillRefusal({ deal, tiers, cx, holds, bounds, boardWords }, p, full),
  };
}

/** The grid's size as the params' custom form asks it: one number where the
 * grid is square, else its width and height, within the deal's bounds. */
function sizeConfig(deal: FillDeal): ParamConfigItem<FillParams>[] {
  const w = deal.sizes["w"];
  const sizeBounds =
    w === undefined
      ? {}
      : { bounds: { min: w.min, ...(w.max === undefined ? {} : { max: w.max }) } };
  // A board of one row, which a probe by rows is played on, bounds its height
  // apart from its width.
  const h = deal.sizes["h"];
  const heightBounds =
    h === undefined
      ? {}
      : {
          heightBounds: {
            min: h.min,
            ...(h.max === undefined ? {} : { max: h.max }),
          },
        };
  const least = leastWords(rulesetChoices(deal));
  if (deal.square === true)
    return [
      {
        kw: "grid-size",
        name: "Grid size",
        type: "string" as const,
        doc: `Width and height of the grid, which is square.${least}`,
        ...sizeBounds,
        label: {
          slot: "size" as const,
          words: (p: FillParams) => `${p.w}x${p.w}`,
        },
        get: (p: FillParams) => String(p.w),
        set: (p: FillParams, v: string) => {
          p.w = p.h = parseConfigInt(v);
        },
      },
    ];
  return dimensionParamConfig<FillParams>({
    doc: `Size of the ${deal.sample !== null && "bands" in deal.sample ? "board in pegs" : "grid in squares"}.${w?.step === 2 ? " Both must be even." : ""}${least}`,
    ...sizeBounds,
    ...heightBounds,
  });
}

/** What the params' refusal reads: the deal and its tiers, the settings'
 * context, what the deal says of a board, its bounds, and a board's words. */
interface Refusing {
  readonly deal: FillDeal;
  readonly tiers: readonly string[];
  readonly cx: SettingContext;
  readonly holds: BoardHolds;
  readonly bounds: BoardBounds;
  readonly boardWords: (p: FillParams) => string;
}

/** Why params `p` are refused, a full ID's where `full`; `null` where they
 * are not. */
function fillRefusal(
  { deal, tiers, cx, holds, bounds, boardWords }: Refusing,
  p: FillParams,
  full: boolean,
): string | null {
  const step = deal.sizes["w"]?.step;
  // Returned as the call, so the refusal scan reads its sentences; the
  // second call is made only on a refusal.
  for (const s of deal.settings)
    if (fillSettingRefusal(s, p, full, cx) !== null)
      return fillSettingRefusal(s, p, full, cx);
  if (deal.outline !== undefined) {
    const on = outlineOn(deal.outline, sizesOf(p), variationsOf(p));
    if (outlineRefusal(on, p.w, p.h) !== null) return outlineRefusal(on, p.w, p.h);
  }
  if (sampleRefusal(deal, p) !== null) return sampleRefusal(deal, p);
  if (full && noBoardRefusal(holds, p, cx) !== null)
    return noBoardRefusal(holds, p, cx);
  const outside = beyond(bounds.all, p);
  if (outside !== null) return `${outside}.`;
  // A tier's own bounds hold of the board a deal makes, which only a full
  // ID's tier names.
  if (full)
    for (const { tier, ...b } of bounds.tiers)
      if (tier === p.diff && beyond(b, p) !== null)
        return noSuchTier(puzzleWords(cx, p), tiers[tier]);
  if (full && unreachedRefusal(holds, p, { deal, tiers }, boardWords) !== null)
    return unreachedRefusal(holds, p, { deal, tiers }, boardWords);
  if (step !== undefined && (p.w % step !== 0 || p.h % step !== 0))
    return step === 2
      ? "Width and height must both be even."
      : `Width and height must both be multiples of ${step}.`;
  return null;
}

/** What a deal says of a board past its params: whether a setting has no
 * board at the board's sizes, and whether an `unreached` entry holds. */
interface BoardHolds {
  noBoard?(p: FillParams, setting: string): boolean;
  /** Whether the deal's `unreached` entry `entry` holds, by `values`, the
   * board's sizes, number settings and deal flags. */
  unreached?(
    p: FillParams,
    values: Readonly<Record<string, number>>,
    entry: number,
  ): boolean;
}

/** The squares that the twelve pentominoes cover, each once. */
const MOST_ONCE = 5 * PENTOMINO_LETTERS.length;

/** Whether board `p` is the whole grid in pieces of each shape once. */
const wholeOnce = (
  { once, cut }: Extract<FillDivision, { pentominoes: unknown }>,
  deal: FillDeal,
  p: FillParams,
): boolean =>
  once !== undefined &&
  variationsOf(p).includes(once) &&
  (cut === undefined || !isUnder(deal, p, variationsOf(p), cut));

/** A sample that cannot make the board: the pieces fit where they can be
 * laid on it, taken upright, and parts of one size tile it where that size
 * divides its area. */
function sampleRefusal(deal: FillDeal, p: FillParams): string | null {
  const { sample } = deal;
  if (sample === null) return null;
  if (
    "pieces" in sample &&
    samplePieces(
      sample,
      Math.min(p.w, p.h),
      Math.max(p.w, p.h),
      piecesOf(deal, p),
      null,
    ) === null
  )
    return `The ${tallyIn(deal)?.id ?? "pieces"} does not fit into the grid.`;
  if (
    "walls" in sample &&
    "equal" in sample.walls.division &&
    (p.w * p.h) % equalSize(sample.walls.division, p, sizesOf(p)) !== 0
  )
    return `The region size must divide the number of squares, ${p.w * p.h}.`;
  if (
    "walls" in sample &&
    "pentominoes" in sample.walls.division &&
    (p.w * p.h) % 5 !== 0
  )
    return `The number of squares, ${p.w * p.h}, must be a multiple of 5.`;
  if (
    "walls" in sample &&
    "pentominoes" in sample.walls.division &&
    p.w * p.h > MOST_ONCE &&
    wholeOnce(sample.walls.division, deal, p)
  )
    return `With each shape once, the grid can have at most ${MOST_ONCE} squares.`;
  return null;
}

/** A deal flag on, or a size, at sizes with no board, which only a board to
 * be dealt holds. */
function noBoardRefusal(
  holds: BoardHolds,
  p: FillParams,
  cx: SettingContext,
): string | null {
  for (const s of cx.deal.settings)
    if (isFlag(s) && s.gives === undefined && dealOn(s, p) && holds.noBoard?.(p, s.id))
      return noBoardWith(puzzleWords(cx, p), s.name);
    else if (isNumber(s) && s.gives === "size" && holds.noBoard?.(p, s.id))
      return noBoardAt(s, p, cx);
  return null;
}

/** A tier the deal's `unreached` entries say no board of these settings
 * reaches, which only a full ID's tier names. */
function unreachedRefusal(
  holds: BoardHolds,
  p: FillParams,
  { deal, tiers }: { readonly deal: FillDeal; readonly tiers: readonly string[] },
  boardWords: (p: FillParams) => string,
): string | null {
  if (deal.unreached === undefined) return null;
  const values = {
    ...sizesOf(p),
    ...Object.fromEntries(
      deal.settings.flatMap((s) => {
        if (isNumber(s)) return [[s.id, numberOf(s, p)]];
        return isFlag(s) && s.gives === undefined ? [[s.id, dealOn(s, p) ? 1 : 0]] : [];
      }),
    ),
  };
  const on = variationsOf(p);
  for (const [i, u] of deal.unreached.entries())
    if (
      u.tiers.includes(p.diff) &&
      (u.with === undefined || on.includes(u.with)) &&
      !u.without?.some((v) => on.includes(v)) &&
      holds.unreached?.(p, values, i)
    )
      return noSuchTier(u.of ?? boardWords(p), tiers[p.diff]);
  return null;
}

/** `transposeParams` of a board that turns: its width and height exchanged,
 * but not where a setting gives it an outline that is no square, a hexagon on
 * its side being another grid. */
export function turnedParams(deal: FillDeal): (p: FillParams) => FillParams | null {
  const turn = transposeDimensions<FillParams>();
  if (deal.tiling !== undefined)
    return (p) => (tilingChoice(deal, p).turns === true ? turn(p) : null);
  const { outline } = deal;
  if (outline === undefined) return turn;
  return (p) =>
    turnsOver(outlineOn(outline, sizesOf(p), variationsOf(p)).shape) ? turn(p) : null;
}
