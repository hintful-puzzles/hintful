/**
 * Shared helpers for decoding upstream-format param strings
 * (`"10x7"`, `"7x7dn"`, ...). Upstream's `decode_params` walks the
 * string with `atoi` + manual pointer advances; the TS ports walk it
 * with `decimal.ts`'s `parseLeadingInt`, which returns both the parsed
 * value and the index to continue from.
 */

import type {
  AreaBound,
  ParamBounds,
  ParamConfigItem,
  ParamLabel,
} from "../contract/game.ts";
import { parseLeadingInt } from "./decimal.ts";
import { onlyError } from "./only.ts";

/**
 * Parse an upstream `WxH`-or-square dimension prefix starting at
 * `start`: a width, then an optional `"x"` followed by a height, with a
 * **square** fallback (`h = w`) when no `"x"` is present. `next` is the
 * index of the first character after the consumed dimensions, so a
 * caller can continue parsing a trailing suffix (a difficulty letter,
 * `m<movetarget>`, ...).
 */
export function parseDimensions(
  s: string,
  start = 0,
): { w: number; h: number; next: number } {
  const wParse = parseLeadingInt(s, start);
  const w = wParse.value;
  if (s[wParse.next] === "x") {
    const hParse = parseLeadingInt(s, wParse.next + 1);
    return { w, h: hParse.value, next: hParse.next };
  }
  return { w, h: w, next: wParse.next };
}

/**
 * A params string a game cannot read whole. Its message is the sentence a
 * player is shown, so the midend passes it on as it comes.
 */
export class UnreadableParams extends Error {}

/**
 * Refuse the params string `s` for the character at `i`, which no piece of the
 * game's grammar reads there; `i` at the end of the string means a tag was
 * written with nothing after it.
 *
 * A params string is read whole or refused, and this is the one refusal: a
 * letter read as a default opens a board the sender did not send, under a
 * label that hides it.
 */
export function unreadParams(s: string, i: number): never {
  throw new UnreadableParams(
    i < s.length
      ? `The parameters ${s} have a "${s[i]}" where this puzzle reads none.`
      : `The parameters ${s} stop where this puzzle reads another character.`,
  );
}

/**
 * The letter a tag asks for, as its index into the tag's `letters`: the
 * character of `s` at `i`, the one after the tag. A letter the tag does not
 * list, and a string that ends at the tag, are refused.
 */
export function paramsLetter(s: string, i: number, letters: string): number {
  const found = i < s.length ? letters.indexOf(s[i]) : -1;
  if (found < 0) unreadParams(s, i);
  return found;
}

/** Refuse `s` unless a decoder that has read up to `i` has read all of it. */
export function endParams(s: string, i: number): void {
  if (i < s.length) unreadParams(s, i);
}

/**
 * Parse a custom-params **text field** to an integer with `atoi`
 * semantics: the leading digit run, with an empty or non-numeric field
 * becoming 0. This is the right coercion for a `paramConfig` `set` on a
 * numeric field — 0 (or any out-of-range value) is then rejected by the
 * game's own `validateParams` with its message, whereas `Number.parseInt`
 * would yield `NaN`, which slips past every `<`/`>` bound check.
 */
export function parseConfigInt(v: string): number {
  return parseLeadingInt(v, 0).value;
}

/** C `atof`: parse a leading float, yielding 0 for garbage — never `NaN`,
 * which would slip past every `<`/`>` bound check in `validateParams`. Used
 * by any game with a `float` param (Netslide/Net's barrier probability,
 * Rectangles' expansion factor). */
export function atof(s: string): number {
  const value = Number.parseFloat(s);
  return Number.isNaN(value) ? 0 : value;
}

/**
 * Read the float a `%g` wrote, from `start`: digits, a point, and the exponent
 * `%g` turns to below 1e-4 (`1e-05`), with {@link atof}'s value and the index
 * of the first character after it. A reader that stops at the `e` takes
 * `1e-05` for 1.
 */
export function parseLeadingFloat(
  s: string,
  start: number,
): { value: number; next: number } {
  const run = /^[0-9]*\.?[0-9]*(?:e[+-]?[0-9]+)?/.exec(s.slice(start))?.[0] ?? "";
  return { value: atof(run), next: start + run.length };
}

/**
 * Render a number the way C's `%g` does (`encode_params` writes floats with
 * it): six significant digits, trailing zeros stripped, switching to
 * exponential notation below 1e-4 or at/above 1e6. This is emphatically *not*
 * `String(x)` — that renders 1/3 as `0.3333333333333333`, which C would read
 * back (via {@link atof}) as a slightly different number than it wrote, so a
 * float param that round-trips through `String` can silently generate a
 * different board. Any game encoding a `float` param uses this. */
export function formatG(value: number): string {
  if (value === 0) return "0";
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  if (exponent < -4 || exponent >= 6) {
    const [mantissa, exp] = value.toExponential(5).split("e");
    return `${stripTrailingZeros(mantissa)}e${exp[0]}${exp.slice(1).padStart(2, "0")}`;
  }
  return stripTrailingZeros(value.toFixed(Math.max(0, 5 - exponent)));
}

function stripTrailingZeros(s: string): string {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/**
 * Keys of `P` holding a **plain** `number`. Deliberately narrower than
 * "numeric key": a field typed as a literal union (a difficulty index
 * `0 | 1 | 2`) is excluded, because a free-text integer box must not be
 * allowed to write an out-of-union value into it.
 */
type PlainNumberKey<P> = {
  [K in keyof P]-?: number extends P[K] ? (P[K] extends number ? K : never) : never;
}[keyof P];

/** Which fields of `P` hold the width and the height. */
export interface DimensionFields<P> {
  w: PlainNumberKey<P>;
  h: PlainNumberKey<P>;
}

const DEFAULT_DIMENSION_FIELDS = { w: "w", h: "h" };

/**
 * `Game.transposeParams` for a game whose board is its width × height grid and
 * whose rules have no direction: the same params with the two exchanged. Takes
 * the field pair exactly as `dimensionParamConfig` does, so the two are
 * declared alike: `transposeParams: transposeDimensions()`.
 */
export function transposeDimensions<P extends { w: number; h: number }>(): (p: P) => P;
export function transposeDimensions<P>(fields: DimensionFields<P>): (p: P) => P;
export function transposeDimensions<P>(
  fields: DimensionFields<P> = DEFAULT_DIMENSION_FIELDS as DimensionFields<P>,
): (p: P) => P {
  return (p) => ({ ...p, [fields.w]: p[fields.h], [fields.h]: p[fields.w] });
}

/** What a game says about its width and height. */
export interface DimensionOptions<P> {
  /** What the pair means, for the help: "Size of the grid in squares." */
  doc: string;
  /** The range each must fall in. */
  bounds?: ParamBounds;
  /** The height's range, where it is not the width's. */
  heightBounds?: ParamBounds;
  /** The most width times height may be, where the game's own logic needs
   * less than {@link MAX_BOARD_AREA}; the declaration says why. */
  maxArea?: number;
  /** The size's words in a params label, when `WxH` is not how this board is
   * sized: Ascent's hexagon is "Size 7". */
  size?: (p: P) => string | null;
}

/**
 * The two `width`/`height` `ParamConfigItem`s that virtually every grid
 * game's "Custom type…" dialog needs — the params analog of the shared
 * dimension *parser* above. A plain w/h game declares its whole custom
 * form as `paramConfig: dimensionParamConfig({ doc })`; a variant game
 * spreads these first and appends its own fields.
 *
 * A game whose params spell their dimensions differently (Mosaic's
 * `width`/`height`, Unruly's `w2`/`h2` — upstream names for the *full*
 * grid extent, not halves) passes the field pair rather than being
 * renamed to fit: `dimensionParamConfig<UnrulyParams>({ fields: { w: "w2",
 * h: "h2" }, doc })`.
 *
 * The labels (`"Width"`/`"Height"`) are upstream's, and the `kw`s are their
 * slugs. Each field renders as a text box (upstream's `C_STRING`) whose `set`
 * parses the leading integer exactly as upstream's `atoi` does (empty or
 * non-numeric → 0, which `bounds` or the game's `validateParams` then
 * rejects). The pair is one entry in the help, and labels a params set `WxH`.
 */
export function dimensionParamConfig<P extends { w: number; h: number }>(
  opts: DimensionOptions<P>,
): ParamConfigItem<P>[];
export function dimensionParamConfig<P>(
  opts: DimensionOptions<P> & { fields: DimensionFields<P> },
): ParamConfigItem<P>[];
export function dimensionParamConfig<P>(
  opts: DimensionOptions<P> & { fields?: DimensionFields<P> },
): ParamConfigItem<P>[] {
  const fields = opts.fields ?? (DEFAULT_DIMENSION_FIELDS as DimensionFields<P>);
  const bounds = opts.bounds ? { bounds: opts.bounds } : {};
  const height = opts.heightBounds ? { bounds: opts.heightBounds } : bounds;
  const max = opts.maxArea ?? MAX_BOARD_AREA;
  // A limit the two sides' own never let a board reach is not worth saying.
  const [most, tallest] = [opts.bounds?.max, (opts.heightBounds ?? opts.bounds)?.max];
  const reached = (most ?? Infinity) * (tallest ?? Infinity) > max;
  return [
    numberItem<P>("width", "Width", fields.w, {
      doc: opts.doc,
      ...bounds,
      ...(reached ? { area: { times: "height" as const, max } } : {}),
      label: {
        slot: "size",
        words: opts.size ?? ((p) => `${p[fields.w]}x${p[fields.h]}`),
      },
    }),
    numberItem<P>("height", "Height", fields.h, { doc: { with: "width" }, ...height }),
  ];
}

/**
 * A text field holding a plain integer: `get` renders it, `set` parses it the
 * way upstream's `atoi` does ({@link parseConfigInt}). The common shape of a
 * count — Mines' mines, Map's regions, Untangle's points.
 */
export function numberItem<P>(
  kw: string,
  name: string,
  field: PlainNumberKey<P>,
  opts: {
    doc: ParamConfigItem<P>["doc"];
    bounds?: ParamBounds;
    area?: AreaBound;
    label?: ParamLabel<P>;
  },
): ParamConfigItem<P> {
  if (opts.area && opts.area.max > MAX_BOARD_AREA)
    throw new Error(`${kw}: an area of ${opts.area.max} is past ${MAX_BOARD_AREA}`);
  return {
    kw,
    name,
    type: "string",
    ...opts,
    get: (p) => String(p[field]),
    set: (p, v) => {
      // `PlainNumberKey` guarantees this field holds a plain `number`, but TS
      // cannot narrow a write through a generic key, so the target is asserted.
      (p as Record<PlainNumberKey<P>, number>)[field] = parseConfigInt(v);
    },
  };
}

/**
 * The most squares any board may have, in every game: a 100x100 board. Where a
 * board has two sides, their fields declare it (`area`); a game sized by one
 * number derives that number's limit from it.
 *
 * Measured 2026-11-21, at each game's easiest tier: dealing does not set it,
 * since most generators find no board within the deal's deadline somewhere
 * between 30x30 and 60x60, and the deadline answers that. Drawing does: at
 * 200x200 a square is a few pixels on a desktop screen, and only the fastest
 * generators (Fifteen, Blackbox, Map, Mines) still deal there.
 */
export const MAX_BOARD_AREA = 10_000;

/** The sentence refusing, and stating, the most `a` times `b` may be. */
export function areaSentence(a: string, b: string, max: number): string {
  return `${a} times ${b.toLowerCase()} must be at most ${max}.`;
}

/** The field an `area` multiplies by, which must be a numeric field. */
export function areaPartner<P>(
  config: readonly ParamConfigItem<P>[],
  item: ParamConfigItem<P>,
): ParamConfigItem<P> & { type: "string" } {
  const kw = item.type === "string" ? item.area?.times : undefined;
  const partner = config.find((i) => i.kw === kw);
  if (partner?.type !== "string") throw new Error(`${item.kw}: area times no field`);
  return partner;
}

/**
 * Why these params cannot be played, or `null` — the one validity check the
 * midend and every test go through.
 *
 * It checks what the `paramConfig` items declare first: a numeric field inside
 * its `bounds`, a choice inside its list, and every field at a value the
 * chosen ruleset and modifiers leave of it (`only.ts`). Then the game's own
 * `validateParams`, for what else depends on more than one field. The messages here
 * name the field by the label the Custom dialog shows it with, so a refusal
 * always says which box to change.
 *
 * Every refusal is a sentence with its full stop, the generated ones here and
 * every one a `validateParams` returns, because the Custom dialog and the
 * Enter Game ID dialog both show it as it comes. The `params-refusal`
 * source rule reads the game's half.
 */
export function paramsError<P>(
  game: {
    paramConfig: readonly ParamConfigItem<P>[];
    validateParams?(p: P, full: boolean): string | null;
  },
  p: P,
  full: boolean,
): string | null {
  for (const item of game.paramConfig) {
    const error = itemError(item, p, full);
    if (error !== null) return error;
  }
  // Before the game's own check, which may size arrays by the area.
  for (const item of game.paramConfig) {
    if (item.type !== "string" || !item.area) continue;
    const partner = areaPartner(game.paramConfig, item);
    if (!(Number(item.get(p)) * Number(partner.get(p)) <= item.area.max))
      return areaSentence(item.name, partner.name, item.area.max);
  }
  // What a ruleset or a modifier leaves is what it deals: a board that arrives
  // already written is not held to it.
  const only = full ? onlyError(game.paramConfig, (item) => item.get(p)) : null;
  if (only !== null) return only;
  return game.validateParams?.(p, full) ?? null;
}

function itemError<P>(item: ParamConfigItem<P>, p: P, full: boolean): string | null {
  if (item.type === "string" && item.bounds) {
    const { min, max } = item.bounds;
    // Negated so that a value that is not a number at all fails both.
    const value = Number(item.get(p));
    if (min !== undefined && !(value >= min))
      return `${item.name} must be at least ${min}.`;
    if (max !== undefined && !(value <= max))
      return `${item.name} must be at most ${max}.`;
  }
  if (item.type === "choices") {
    const index = item.get(p);
    const accepted = item.choices.length + (full ? 0 : (item.retired ?? 0));
    if (!(Number.isInteger(index) && index >= 0 && index < accepted))
      return `${item.name} must be one of ${item.choices.join(", ")}.`;
  }
  return null;
}
