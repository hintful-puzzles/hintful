/**
 * A fill game's desc: the clues, by the segments the description's `id:`
 * lists, after cspuz's serializer combinators. Each segment kind is a module
 * of `segments/`, in {@link SEGMENT_KINDS} by each key that names it. Tents' `id:` keeps
 * upstream's grammar byte for byte, so its IDs and shared links do not change
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 8).
 */

import type { DescParse } from "../contract/desc-error.ts";
import { readDesc } from "../game-id/desc-reader.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
  type ListClues,
  type Partition,
} from "../solve/describe-runtime.ts";
import type { Clues, FillModule, Undealt } from "./board.ts";
import { perValuesOf } from "./domain.ts";
import type { ClueMax, FillDeal } from "./game-id.ts";
import { boardGlyphs, type ValueGlyphs } from "./glyphs.ts";
import type { GrowSizes } from "./grow.ts";
import { offKinds } from "./params/settings.ts";
import { blocks } from "./segments/blocks.ts";
import { borders } from "./segments/borders.ts";
import { cells } from "./segments/cells.ts";
import { dots } from "./segments/dots.ts";
import { each } from "./segments/each.ts";
import { held } from "./segments/held.ts";
import { lists } from "./segments/lists.ts";
import { numbers } from "./segments/numbers.ts";
import { pairs } from "./segments/pairs.ts";
import { parts } from "./segments/parts.ts";
import { records } from "./segments/records.ts";
import { runs } from "./segments/runs.ts";
import { placeCount, type SegmentKind } from "./segments/segment.ts";
import { spans } from "./segments/spans.ts";
import { stream } from "./segments/stream.ts";
import { turned } from "./segments/turned.ts";
import { wallRuns } from "./segments/wall-runs.ts";
import { walls } from "./segments/walls.ts";
import { letterRuns, repeated } from "./segments/words.ts";

/** Every segment kind, by the key an `id:` entry of it holds. The stream is
 * read by either of its two, since an entry of it may hold its own kind, its
 * codes, or both; they come last, as a `parts` entry holds `codes` too, and
 * a kind is read by the first of these keys its entry holds. */
const SEGMENT_KINDS = {
  blocks,
  borders,
  cells,
  dots,
  each,
  held,
  letterRuns,
  lists,
  numbers,
  pairs,
  parts,
  records,
  repeated,
  runs,
  spans,
  turned,
  wallRuns,
  walls,
  codes: stream,
  digits: stream,
} as const;

type Kinds = typeof SEGMENT_KINDS;

/** The key naming a segment kind, which its entries hold. */
export type SegmentKey = keyof Kinds;

/** The `id:` entry of the segment kind `K`. */
export type SegmentOf<K extends SegmentKey> =
  Kinds[K] extends SegmentKind<infer S> ? S : never;

/** A segment of the desc: an entry of the description's `id:`. */
export type IdSegment = { [K in SegmentKey]: SegmentOf<K> }[SegmentKey];

const KEYS = Object.keys(SEGMENT_KINDS) as SegmentKey[];

/** The kind of segment `seg` is. */
function kindOf(seg: IdSegment): SegmentKind<IdSegment> {
  const key = KEYS.find((k) => k in seg);
  if (key === undefined)
    throw new Error(`id: no segment kind for ${JSON.stringify(seg)}`);
  // `key` is in `seg`, so `seg` is the kind's own entry.
  return SEGMENT_KINDS[key] as SegmentKind<IdSegment>;
}

/** The segments of the deal's `id` a board not dealt the kinds `off` writes:
 * each but one whose every kind is off (`FillDeal.idKinds`). */
const segmentsOn = (deal: FillDeal, off: ReadonlySet<string>): readonly IdSegment[] =>
  off.size === 0
    ? deal.id
    : deal.id.filter((_, i) => !(deal.idKinds?.[i] ?? []).every((k) => off.has(k)));

/** How a board of `module` on `sp` dealt `dealt` draws its values, where it
 * is a board of numbers; `null` on any other. */
export const glyphsIn = <C>(module: FillModule<C>, sp: GridSpace, dealt: C) =>
  module.play?.numbers === undefined ? null : boardGlyphs(module, sp, dealt);

/** The desc of the clues `dealt` on the space `sp` of a board of `module`,
 * by the deal's `id`. The sizes a ruleset chooses its kinds and glyphs by
 * are `dealt`'s, which holds each size the deal reads. */
export function encodeDesc<C extends Clues<C>>(
  module: FillModule<C>,
  deal: FillDeal,
  sp: GridSpace,
  dealt: C,
  beside: {
    /** As {@link DescBoard.squares}. */
    readonly squares?: DescBoard["squares"];
    /** The answer the desc holds, on a board whose clues do not give it. */
    readonly answer?: ArrayLike<number> | null;
    /** Of an answer dealt at the first probe, the cell probed. */
    readonly first?: number | null;
    /** Before that probe, what the answer is dealt from. */
    readonly undealt?: Undealt;
  } = {},
): string {
  const cx = {
    held: beside.answer ?? null,
    first: beside.first ?? null,
    undealt: beside.undealt ?? null,
    squares: beside.squares ?? null,
    deal,
    sp,
    dealt,
    listOf: (kind: string): ClueList => dealt[kind as keyof C] as ClueList,
    values: perValuesOf(module, sp, dealt),
    glyphs: glyphsIn(module, sp, dealt),
  };
  const off = offKinds(deal, dealt as unknown as Readonly<Record<string, number>>);
  return segmentsOn(deal, off)
    .map((seg) => kindOf(seg).encode(seg, cx))
    .join("");
}

/** Whether the deal's `id` holds the board's answer, which its clues do not
 * give. */
export const holdsAnswer = (deal: FillDeal): boolean =>
  deal.id.some((seg) => "held" in seg);

/** Whether the deal's answer is dealt at the first probe (`held: bitmap`),
 * and not with the board. */
export const dealsAtProbe = (deal: FillDeal): boolean =>
  deal.id.some((seg) => "held" in seg && seg.held === "bitmap");

/** What a desc deals: the clues, and the answer where it holds one. */
export interface DescRead<C> {
  readonly clues: C;
  readonly held: Int16Array | null;
  /** The cell the held answer was dealt round, where the desc names one. */
  readonly first: number | null;
  /** What the answer is dealt from at the first probe, where it is not yet. */
  readonly undealt: Undealt | null;
  /** The sizes the desc says, over the params'. */
  readonly counts: Readonly<Record<string, number>>;
}

/** What a desc is read against, beside its space. */
export interface DescBoard {
  /** What the grown partition's parts hold on this board, where the deal
   * grows one. */
  readonly grown?: GrowSizes | null;
  /** The variations the board has on, which say whether it deals a
   * partition a variation deals. */
  readonly variations?: readonly string[];
  /** The top of the board's domain, where a kind is one a value. */
  readonly values?: number;
  /** The sizes the params give, which choose the kinds a ruleset deals and
   * which a clue's most may read. */
  readonly sizes?: Readonly<Record<string, number>>;
  /** How the board draws its values, where it is a board of numbers. */
  readonly glyphs?: ValueGlyphs | null;
  /** The grid of squares a board of parts is divided on (`parts.ts`). */
  readonly squares?: { readonly w: number; readonly h: number } | null;
}

/** What `desc` deals, each number read within its kind's largest value at its
 * element. */
export function decodeDesc<C extends Clues<C>>(
  deal: FillDeal,
  sp: GridSpace,
  // Not read for `C`, which `ClueMax` cannot say: the caller's board says it.
  clueMax: ClueMax<NoInfer<C>>,
  desc: string,
  {
    grown = null,
    variations = [],
    values = 0,
    sizes = {},
    glyphs = null,
    squares = null,
  }: DescBoard = {},
): DescParse<DescRead<C>> {
  const off = offKinds(deal, sizes);
  // A kind's most reads the board's sizes beside the clues read before it
  // (Salad's letters, to `n`).
  const sized = Object.fromEntries(
    Object.entries(clueMax).map(([kind, max]) => [
      kind,
      (s: GridSpace, at: number, cl: C) =>
        (max as (s: GridSpace, at: number, cl: C) => number)(s, at, {
          ...sizes,
          ...cl,
        }),
    ]),
  ) as ClueMax<C>;
  return readDesc(desc, (r) => {
    const out: Partial<Record<keyof C, ClueList | ListClues | Partition>> = {};
    let held: Int16Array | null = null;
    let first: number | null = null;
    let undealt: Undealt | null = null;
    const counts: Record<string, number> = {};
    const cx = {
      hold: (answer: Int16Array, probed?: number | null) => {
        held = answer;
        first = probed ?? null;
      },
      deferred: (from: Undealt) => {
        undealt = from;
      },
      count: (name: string, n: number) => {
        counts[name] = n;
      },
      r,
      deal,
      sp,
      clueMax: sized,
      out,
      grown,
      variations,
      sizes,
      values,
      off,
      glyphs,
      squares,
    };
    for (const seg of segmentsOn(deal, off)) kindOf(seg).decode(seg, cx);
    // A kind the board is not dealt holds no clue.
    for (const k of off)
      out[k as keyof C] ??= clueList([], [], placeCount(deal, sp, k));
    r.end();
    // The compiler holds `id` to naming every kind once.
    return { clues: out as C, held, first, undealt, counts };
  });
}
