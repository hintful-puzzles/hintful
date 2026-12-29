/** A setting that is a number from `min` to `max`: a size the rules read, or
 * one the deal reads. */

import { noSuchTier } from "../../contract/difficulty.ts";
import {
  atof,
  formatG,
  MAX_BOARD_AREA,
  parseConfigInt,
  parseLeadingFloat,
} from "../params.ts";
import { num, type ParamsSegment } from "../params-codec.ts";
import { isFlag, variationsOf } from "./flag.ts";
import {
  type AnySetting,
  type BoardParams,
  dealValue,
  gridSize,
  puzzleWords,
  type SettingBase,
  type SettingContext,
  type SettingField,
  type SettingKind,
  setDealValue,
} from "./setting.ts";

/** A number, written as its letter and the number. Where it `gives` a size,
 * the size of its id, written in a brief ID; else only the deal reads it, a
 * full ID alone writes it, and absent it is read as its default. The size `w`
 * is the grid's width itself, of a board of one row: the params write no
 * `WxH`, and a board is named by it. */
export interface NumberSetting extends SettingBase, SettingField {
  readonly kind: "number";
  readonly letter: string;
  readonly gives?: "size";
  readonly min: number;
  /** Absent where there is no most, as beside `none`. A fill game's size has
   * one. */
  readonly max?: number;
  readonly default: number;
  /** What a board's name says of it, `{n}` the number, `{s}` and `{es}`
   * those letters unless it is 1, `{percent}` a hundred times it, rounded,
   * and `{id}` the size of that name. */
  readonly words?: string;
  /** It may be any number in its range, not a whole one alone, written as C's
   * `%g` writes it and read as `atof` does (upstream net.c's share of
   * barriers). Only the deal reads it. */
  readonly decimal?: true;
  /** It may be no number at all, {@link NONE}: written as this letter in
   * place of its own and the number, typed as any negative number, and what
   * a board's name then says. */
  readonly none?: { readonly letter: string; readonly words: string };
  /** Written in a brief ID too, though only the deal reads it (upstream
   * slide.c's limit). */
  readonly brief?: true;
  /** Left out of every ID where it is its default, which an ID without it
   * is read as (upstream sixteen.c's number of shuffles). */
  readonly omitted?: true;
  /** By a variation's id, the least it may be with the variation on: a
   * number, or the grid's width (upstream guess.c, whose colors are at least
   * its pegs where none repeats). */
  readonly least?: Readonly<Record<string, number | "w">>;
  /** The number setting this times which may be at most the most squares any
   * board has, where the two are what the board is drawn at. */
  readonly times?: string;
  /** A full ID's count of `what`, this times the number setting `by`, is at
   * most `most[v]` where the number setting `with` is `v` (Ball Sort's balls:
   * the colors times the tube's height, at most 48 with one empty tube). */
  readonly crowded?: {
    readonly with: string;
    readonly by: string;
    readonly what: string;
    readonly most: Readonly<Record<string, number>>;
  };
  /** The side of the grid it is less than (Salad's symbols, fewer than a
   * line's squares), or the board's squares (Palisade's region size). */
  readonly under?: "w" | "h" | "area";
  /** Never more than the board's squares (Map's regions), or than its shorter
   * side (a block that fits the grid). */
  readonly atMost?: "area" | "side";
  /** An ID's 0, or its letter with no number after it, is the default
   * (upstream twiddle.c's block). */
  readonly zero?: "default";
  /** Of a size, a board's name leaves it out where it is its default; or,
   * of any number, where it is this value, and says its default (upstream
   * flood.c's extra moves, unsaid at 0); or never left out, so a menu's
   * boards each say it (Numgame's large numbers). */
  readonly unsaid?: "default" | "never" | number;
  /** Where an ID leaves it out, one for every this many squares, rounded
   * down, in place of `default` (upstream map.c's regions, one in 8). */
  readonly onePer?: number;
  /** Where an ID leaves it out, the board's width, in place of `default`
   * (upstream palisade.c's region size). */
  readonly absent?: "w";
  /** Read with a `.` and digits after it, which are dropped (upstream
   * map.c's old IDs, which wrote the regions as a decimal). */
  readonly fraction?: boolean;
  /** The squares a board always has beyond it: more than the board's squares
   * less this many is refused (the mines round a safe first opening). */
  readonly spare?: number;
  /** Typed as `N%`, it is that share of the board's squares, rounded down. */
  readonly percent?: "area";
  /** Written in a full ID alone though it gives a size: the desc says it too,
   * and a brief ID's is read off that. */
  readonly counted?: true;
  /** By a tier, by its index, the least it may be on a board of that tier,
   * and whether it is fewer than the board's squares there; a board past
   * them has no such tier (Map's few regions above Easy). */
  readonly tiers?: readonly {
    readonly tier: number;
    readonly min?: number;
    readonly under?: "area";
  }[];
}

/** The value of a number setting that is no number. */
export const NONE = -1;

export const isNumber = (s: AnySetting): s is NumberSetting => s.kind === "number";

/** What a board's name says of `s` at `v`, or `null` where it says nothing. */
const wordsOf = (s: NumberSetting, v: number, p: BoardParams): string | null =>
  (v === NONE
    ? s.none?.words
    : s.words
        ?.replaceAll("{n}", String(v))
        .replaceAll("{s}", v === 1 ? "" : "s")
        .replaceAll("{es}", v === 1 ? "" : "es")
        .replace("{percent}", String(Math.round(v * 100)))
        .replace(/\{([a-z]+)\}/g, (m, id) => String(p.sizes?.[id] ?? m))) ?? null;

/** Whether `s` gives the grid's width, on a board of one row. */
export const givesWidth = (s: AnySetting): boolean =>
  isNumber(s) && s.gives === "size" && s.id === "w";

/** What a refusal calls a board's size: `6x6` on a grid, and on a board of one
 * row its length by the setting's words ("8 switches"). */
export function boardSize(settings: readonly AnySetting[]): (p: BoardParams) => string {
  const width = settings.filter(isNumber).find(givesWidth);
  return (p) => (width && wordsOf(width, p.w, p)) ?? gridSize(p);
}

/** The value `s` has on board `p`. */
export const numberOf = (s: NumberSetting, p: BoardParams): number => {
  if (givesWidth(s)) return p.w;
  return s.gives === "size"
    ? (p.sizes?.[s.id] ?? s.default)
    : dealValue(p, s.id, s.default);
};

/** Sets `s` to `v` on `p`. */
function setNumber(s: NumberSetting, p: BoardParams, v: number): void {
  if (givesWidth(s)) p.w = v;
  else if (s.gives === "size") p.sizes = { ...p.sizes, [s.id]: v };
  else setDealValue(p, s.id, v);
}

/** Why board `p` cannot have number `s` as it is: past its range, or below
 * its least under a variation on, named by the variation's setting. One only
 * the deal reads is held to it in a full ID alone, which names it. */
export function numberRefusal(
  s: NumberSetting,
  p: BoardParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  if (!full && s.gives !== "size" && s.brief !== true) return null;
  const v = numberOf(s, p);
  if (s.none !== undefined && v === NONE) return null;
  return (
    boundRefusal(s, v, p, cx) ??
    (full ? crowdedRefusal(s, v, p, cx) : null) ??
    leastRefusal(s, v, p, cx) ??
    // A tier's bounds hold of the board a deal makes, which only a full ID's
    // tier names.
    (full ? tierRefusal(s, v, p, cx) : null)
  );
}

/** Why number `s` cannot be `v` on board `p` whatever else it holds: past its
 * range, or past what the board's size leaves room for. */
function boundRefusal(
  s: NumberSetting,
  v: number,
  p: BoardParams,
  cx: SettingContext,
): string | null {
  if (s.max === undefined) {
    if (v < s.min) return `${s.name} must be at least ${s.min}.`;
  } else if (v < s.min || v > s.max)
    return `${s.name} must be between ${s.min} and ${s.max}.`;
  const area = p.w * p.h;
  if (s.under === "area" && v >= area)
    return `${s.name} must be less than the number of squares, ${area}.`;
  if (s.under !== undefined && s.under !== "area" && v >= p[s.under])
    return cx.deal.square === true
      ? `${s.name} must be less than the grid size.`
      : `${s.name} must be less than the ${s.under === "w" ? "width" : "height"}.`;
  if (s.spare !== undefined && v > area - s.spare)
    return `There must be at least ${s.spare} more squares than ${s.name.toLowerCase()}.`;
  if (s.atMost === "area" && v > area)
    return `${s.name} must be at most the number of squares, ${area}.`;
  const side = Math.min(p.w, p.h);
  if (s.atMost === "side" && v > side)
    return `${s.name} must be at most the shorter side, ${side}.`;
  return null;
}

/** Why number `s` cannot be `v` on board `p` with the number it is crowded
 * against at its value there. */
function crowdedRefusal(
  s: NumberSetting,
  v: number,
  p: BoardParams,
  cx: SettingContext,
): string | null {
  const { crowded } = s;
  if (crowded === undefined) return null;
  const numbers = cx.deal.settings.filter(isNumber);
  const other = (id: string) => {
    const found = numbers.find((x) => x.id === id);
    if (found === undefined) throw new Error(`settings: no number ${id}`);
    return found;
  };
  const w = other(crowded.with);
  const at = numberOf(w, p);
  const most = crowded.most[String(at)];
  if (most !== undefined && v * numberOf(other(crowded.by), p) > most)
    return `With ${w.name.toLowerCase()} at ${at}, a board can have at most ${most} ${crowded.what}.`;
  return null;
}

/** Why number `s` cannot be `v` on board `p` under a variation it has on,
 * named by the variation's setting. */
function leastRefusal(
  s: NumberSetting,
  v: number,
  p: BoardParams,
  cx: SettingContext,
): string | null {
  for (const [variation, bound] of Object.entries(s.least ?? {})) {
    const least = bound === "w" ? p.w : bound;
    if (variationsOf(p).includes(variation) && v < least) {
      const by = cx.deal.settings.filter(isFlag).find((x) => x.id === variation);
      return `${s.name} must be at least ${least} with ${(by?.name ?? variation).toLowerCase()}.`;
    }
  }
  return null;
}

/** Why board `p`, with number `s` at `v`, has no such tier as it names. */
function tierRefusal(
  s: NumberSetting,
  v: number,
  p: BoardParams,
  cx: SettingContext,
): string | null {
  const area = p.w * p.h;
  for (const t of s.tiers ?? [])
    if (
      t.tier === p.diff &&
      ((t.min !== undefined && v < t.min) || (t.under === "area" && v >= area))
    )
      return noSuchTier(
        `${puzzleWords(cx, p)} with ${wordsOf(s, v, p) ?? `${s.name} ${v}`}`,
        cx.tiers[t.tier],
      );
  return null;
}

/** What board `p` is told where its sizes have no board at the value it
 * gives size `s` (the size's `noBoard`): "No 4x4 puzzle has regions of size
 * 2." */
export function noBoardAt(
  s: NumberSetting,
  p: BoardParams,
  cx: SettingContext,
): string {
  const v = numberOf(s, p);
  return `No ${puzzleWords(cx, p)} has ${wordsOf(s, v, p) ?? `${s.name.toLowerCase()} ${v}`}.`;
}

/** What `s` is on board `p` where its ID leaves it out. */
const absentOf = (s: NumberSetting, p: BoardParams): number =>
  s.absent === "w"
    ? p.w
    : s.onePer === undefined
      ? s.default
      : Math.floor((p.w * p.h) / s.onePer);

/** The segment of `s`, a decimal. */
const decimalSegment = (s: NumberSetting): ParamsSegment<BoardParams> => ({
  encode(p, full) {
    const v = numberOf(s, p);
    if ((!full && s.brief !== true) || (s.omitted === true && v === s.default))
      return "";
    return `${s.letter}${formatG(v)}`;
  },
  decode(text, i, p) {
    if (text[i] !== s.letter) {
      setNumber(s, p, s.default);
      return i;
    }
    const { value, next } = parseLeadingFloat(text, i + s.letter.length);
    setNumber(s, p, value);
    return next;
  },
});

export const number: SettingKind<NumberSetting> = {
  items(s, cx) {
    const partner = cx.deal.settings.filter(isNumber).find((x) => x.id === s.times);
    if (s.times !== undefined && partner === undefined)
      throw new Error(`settings: no number ${s.times}`);
    return [
      {
        kw: s.kw,
        name: s.name,
        type: "string",
        doc: s.doc,
        // The dialog's bounds would refuse a negative number, which is `NONE`;
        // `numberRefusal` holds the others to the range.
        ...(s.none === undefined ? { bounds: { min: s.min, max: s.max } } : {}),
        ...(partner === undefined
          ? {}
          : { area: { times: partner.kw, max: MAX_BOARD_AREA } }),
        label: {
          slot: givesWidth(s) ? "size" : "tail",
          words(p) {
            const usual =
              typeof s.unsaid === "number"
                ? s.unsaid
                : s.unsaid === "never"
                  ? null
                  : s.gives !== "size"
                    ? cx.usual(p, s.id)
                    : s.unsaid === "default"
                      ? s.default
                      : null;
            const v = numberOf(s, p);
            return v === usual ? null : wordsOf(s, v, p);
          },
        },
        get: (p) =>
          s.decimal === true ? formatG(numberOf(s, p)) : String(numberOf(s, p)),
        set(p, v) {
          if (s.decimal === true) setNumber(s, p, atof(v));
          else if (s.none !== undefined && v.trim().startsWith("-"))
            setNumber(s, p, NONE);
          else if (s.percent === "area" && v.includes("%"))
            setNumber(s, p, Math.floor((parseConfigInt(v) * p.w * p.h) / 100));
          else setNumber(s, p, parseConfigInt(v));
        },
      },
    ];
  },
  segments(s, config) {
    if (s.decimal === true) return { here: [decimalSegment(s)] };
    const access = {
      get: (p: BoardParams) => numberOf(s, p),
      set: (p: BoardParams, v: number) =>
        setNumber(s, p, v === 0 && s.zero === "default" ? s.default : v),
    };
    const read = {
      whenAbsent: (p: BoardParams) => setNumber(s, p, absentOf(s, p)),
      ...(s.fraction === true ? { fraction: true } : {}),
      ...(s.omitted === true
        ? { omitWhen: (p: BoardParams) => numberOf(s, p) === s.default }
        : {}),
    };
    const numbered =
      (s.gives === "size" && s.counted !== true) || s.brief === true
        ? num(config, s.letter, access, read)
        : num(config, s.letter, access, { full: true, ...read });
    const { none } = s;
    if (none === undefined) return { here: [numbered] };
    return {
      here: [
        {
          encode(p, full) {
            const written = numbered.encode(p, full);
            return written !== "" && numberOf(s, p) === NONE ? none.letter : written;
          },
          decode(text, i, p) {
            if (text[i] !== none.letter) return numbered.decode(text, i, p);
            setNumber(s, p, NONE);
            return i + none.letter.length;
          },
        },
      ],
    };
  },
  start(s, p, board) {
    // The width is the preset board's own.
    if (givesWidth(s)) return;
    const v = s.gives === "size" ? board.sizes?.[s.id] : board.settings?.[s.id];
    setNumber(s, p, v ?? s.default);
  },
};
