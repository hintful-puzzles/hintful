/**
 * The preset menu of a fill game (`engine/fill/game.ts`'s presets): its boards, as
 * their params write them, the default and the tiers each stops at, the
 * variant boards, and the bounds the sizes alone cannot say.
 */

import { NONE } from "../../engine/game-id/settings/number.ts";
import { SOLID_TILINGS, tilingArea } from "../../engine/position/tiling.ts";
import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson, SettingJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { present } from "./emit.ts";
import { blocksOf } from "./partitions.ts";
import type { SettingsJson } from "./settings.ts";

/** The sizes a side of the grid is the sum of, or `null` where it is anything
 * else. */
export function sumTerms(src: Expr): string[] | null {
  const out: string[] = [];
  const walk = (e: Expr): boolean => {
    if (e.k === "name") {
      out.push(e.name);
      return true;
    }
    return e.k === "bin" && e.op === "+" && walk(e.a) && walk(e.b);
  };
  return walk(src) ? out : null;
}

/** A board of a grid that is a sum of sizes, as its params write it: the size
 * whose letter is `""` bare, then each other by its letter and number
 * (`7h4e2`). A size it does not name is at its least. */
function sumBoard(json: SettingsJson, b: string, w: string[], h: string[]) {
  const named = Object.entries(json.settings ?? {});
  const bare = named.find(([, s]) => s.letter === "");
  const m = /^(\d*)((?:[a-z]\d+)*)$/.exec(b);
  if (bare === undefined || m === null || m[1] === "")
    throw new CompileError(`play boards: ${b} is not a bare size and letters`);
  const sizes: Record<string, number> = Object.fromEntries(
    named
      .filter(([, s]) => s.gives === "size")
      .map(([n, s]) => [n, s.default ?? json.sizes[n]?.min ?? 0]),
  );
  sizes[bare[0]] = Number(m[1]);
  for (const [, letter, n] of m[2].matchAll(/([a-z])(\d+)/g)) {
    const found = named.find(([, s]) => s.letter === letter && s.gives === "size");
    if (found === undefined)
      throw new CompileError(`play boards: ${b}: ${letter} is no size's letter`);
    sizes[found[0]] = Number(n);
  }
  const side = (terms: string[]) => terms.reduce((n, t) => n + sizes[t], 0);
  return { w: side(w), h: side(h), sizes };
}

/** A board of a grid measured in one number (`span`), as its params write it:
 * the number, then the setting's letter where it lies on its side. */
function spanBoard(
  id: string,
  s: { readonly letter?: string },
  grid: { readonly w: Expr; readonly h: Expr },
  b: string,
): MenuBoard {
  const m = /^(\d+)([a-z]?)$/.exec(b);
  if (m === null || (m[2] !== "" && m[2] !== s.letter))
    throw new CompileError(`play boards: ${b} is not ${id} and its letter`);
  const n = Number(m[1]);
  const side = (e: Expr) => n + (e.k === "bin" && e.b.k === "num" ? e.b.v : 0);
  const [w, h] = [side(grid.w), side(grid.h)];
  return { ...(m[2] === "" ? { w, h } : { w: h, h: w }), sizes: { [id]: n } };
}

/** A menu's board: its sides, and the sizes, settings and variations it names. */
interface MenuBoard {
  w: number;
  h: number;
  sizes?: Record<string, number>;
  settings?: Record<string, number>;
  variations?: string[];
  tally?: number;
}

/** A board of a list of cells, as its params write it: the settings alone
 * where the list's length is fixed (`l1de`), or its length bare first where
 * a setting gives it (`10`); read as the strip it is, `length`x1. */
function listBoard(
  json: SettingsJson,
  cells: string,
  b: string,
  read: (b: string) => MenuBoard,
): MenuBoard {
  const range = json.sizes[cells];
  if (json.space.tiles !== undefined) return tiledBoard(json, cells, b, read);
  const bare = Object.entries(json.settings ?? {}).find(([, s]) => s.letter === "");
  const fixed = range !== undefined && range.min === range.max ? range.min : null;
  const lead = fixed === null ? /^\d+/.exec(b)?.[0] : "";
  if (lead === undefined || (fixed === null && bare?.[0] !== cells))
    throw new CompileError(`play boards: ${b} does not begin with the list's ${cells}`);
  if (fixed !== null && /^\d/.test(b))
    throw new CompileError(
      `play boards: ${b} writes the list's ${cells}, which is fixed`,
    );
  const board = read(`${fixed ?? lead}x1${b.slice(lead.length)}`);
  return { ...board, sizes: { ...board.sizes, [cells]: board.w } };
}

/** A board of a tiling's tiles, as its params write it: the code of the
 * tiling's choice, the default's where it writes none, then its sides as
 * `WxH` (`c4x4`) and the settings after them; read as the strip of its
 * tiles. */
function tiledBoard(
  json: SettingsJson,
  cells: string,
  b: string,
  read: (b: string) => MenuBoard,
): MenuBoard {
  const tiles = json.space.tiles;
  const by = tiles === undefined ? undefined : json.settings?.[tiles.by];
  if (tiles === undefined || by?.choices === undefined)
    throw new CompileError(`play boards: ${b}, and the tiling is by no choice`);
  const { choices } = by;
  const coded = choices
    .flatMap((c, i) =>
      c.code === undefined || c.code === "" ? [] : [[c.code, i] as const],
    )
    .sort(([x], [y]) => y.length - x.length)
    .find(([code]) => b.startsWith(code));
  const index = coded?.[1] ?? by.default ?? 0;
  const rest = b.slice(coded?.[0].length ?? 0);
  const m = /^(\d+)(?:x(\d+))?/.exec(rest);
  if (m === null)
    throw new CompileError(`play boards: ${b} writes no sides of a tiling`);
  const [d1, d2] = [Number(m[1]), Number(m[2] ?? m[1])];
  const tiling = SOLID_TILINGS[choices[index].name.toLowerCase()];
  const area = tiling === undefined ? 0 : tilingArea(tiling, d1, d2);
  const board = read(`${area}x1${rest.slice(m[0].length)}`);
  const from = json.sizes[tiles.by]?.min ?? 0;
  return {
    ...board,
    sizes: {
      ...board.sizes,
      [cells]: area,
      [tiles.by]: from + index,
      [tiles.w]: d1,
      [tiles.h]: d2,
    },
  };
}

/** A board named with the letter and code of a setting writing several as one
 * (`6x8mC`): the board its sides give, at the sizes the code names. `null`
 * where no such setting's code ends the name. */
function codedBoard(
  json: SettingsJson,
  b: string,
  read: (bare: string) => MenuBoard,
): MenuBoard | null {
  for (const s of Object.values(json.settings ?? {})) {
    if (s.kind !== "code") continue;
    const found = Object.entries(s.codes).find(([c]) => b.endsWith(s.letter + c));
    if (found === undefined) continue;
    const [code, values] = found;
    const board = read(b.slice(0, -s.letter.length - code.length));
    const sizes: Record<string, number> = { ...board.sizes };
    const variations = [...(board.variations ?? [])];
    for (const [id, value] of Object.entries(values)) {
      const coded = json.settings?.[id];
      if (coded?.gives === "variation") {
        if (value === true) variations.push(id);
      } else if (coded?.kind === "choice") {
        const index = coded.choices.findIndex((c) => c.name === value);
        sizes[id] = (json.sizes[id]?.min ?? 0) + index;
      }
    }
    return {
      ...board,
      sizes,
      ...(variations.length === 0 ? {} : { variations }),
    };
  }
  return null;
}

/** A board's `WxH` as its size, and each setting it names after it by its
 * letter and number (`8x8s2`, two stars), by a choice's code (`6x6T`) or,
 * where the menu `switches` variations, by a flag's letter; a size it does
 * not name at its least. A letter no setting's is refused. */
export const sizeOf =
  (json: SettingsJson, switches = false) =>
  (b: string): MenuBoard => {
    const { cells, ...space } = json.space;
    // Read as a strip, by the grid's reader.
    if (cells !== undefined)
      return listBoard(json, cells, b, sizeOf({ ...json, space }, switches));
    const { grid } = space;
    const wide = grid === undefined ? null : sumTerms(grid.w);
    const high = grid === undefined ? null : sumTerms(grid.h);
    if (
      wide !== null &&
      high !== null &&
      (wide.length > 1 || high.length > 1 || !(wide[0] in json.sizes))
    )
      return sumBoard(json, b, wide, high);
    const named = Object.entries(json.settings ?? {});
    const read = codedBoard(json, b, (bare) => sizeOf(json, switches)(bare));
    if (read !== null) return read;
    const spanned = named.find(([, s]) => s.kind === "span");
    if (spanned !== undefined && grid !== undefined)
      return spanBoard(spanned[0], spanned[1], grid, b);
    return letteredBoard(json, named, b, switches);
  };

/** A description's settings, by id. */
type Named = readonly (readonly [string, SettingJson])[];

/** What reading a board's letters fills in. */
interface LetterReading {
  readonly json: SettingsJson;
  readonly named: Named;
  /** The range settings, each of two sizes named by their own letters. */
  readonly ranges: readonly Extract<SettingJson, { kind: "range" }>[];
  /** The board's name, for a refusal. */
  readonly b: string;
  readonly switches: boolean;
  readonly sizes: Record<string, number>;
  readonly settings: Record<string, number>;
  readonly variations: string[];
}

/** A board named `WxH` and its settings' letters, after a choice's word. */
function letteredBoard(
  json: SettingsJson,
  named: Named,
  b: string,
  switches: boolean,
): MenuBoard {
  const { cut, written } = blocksWritten(json, named, b);
  const word = wordChoice(named, written);
  const m = /^(\d+)x(\d+)((?:[A-Za-z]\d+|[A-Za-z](?!\d))*)$/.exec(
    word === undefined ? written : written.slice(0, -word.code.length),
  );
  if (m === null) throw new CompileError(`play boards: ${b} is not WxH`);
  const sizes = defaultSizes(json, named);
  // A range's two sizes, each at its default and named by its own letter.
  const ranges = named.flatMap(([, s]) => (s.kind === "range" ? [s] : []));
  for (const r of ranges) for (const n of r.sizes) sizes[n] = r.default;
  if (cut !== null) {
    const [down, across] = cut;
    const side = Number(m[1]) * Number(m[2]);
    sizes[String(across)] = Number(m[1]);
    sizes[String(down)] = Number(m[2]);
    m[1] = String(side);
    m[2] = String(side);
  }
  const settings: Record<string, number> = {};
  if (word !== undefined) {
    if (word.s.gives === "size")
      sizes[word.id] = (json.sizes[word.id]?.min ?? 0) + word.index;
    else settings[word.id] = word.index;
  }
  const variations: string[] = [];
  const reading = { json, named, ranges, b, switches, sizes, settings, variations };
  let tally: number | null = null;
  for (const [, letter, n] of m[3].matchAll(/([A-Za-z])(\d*)/g)) {
    if (n === "") bareLetter(reading, letter);
    else tally = numberedLetter(reading, letter, n) ?? tally;
  }
  return {
    w: Number(m[1]),
    h: Number(m[2]),
    ...(Object.keys(sizes).length === 0 ? {} : { sizes }),
    ...(Object.keys(settings).length === 0 ? {} : { settings }),
    ...(variations.length === 0 ? {} : { variations }),
    ...present("tally", tally),
  };
}

/** A board sized by its blocks is written as its ID writes it: `{b}x{a}`
 * of `blocks(a, b)`, or `{b}` and the letter where they are dealt. The
 * blocks' two sizes, or `null` where no setting is blocks, and `b` written
 * as `WxH`. */
function blocksWritten(
  json: SettingsJson,
  named: Named,
  b: string,
): { cut: ReturnType<typeof blocksOf> | null; written: string } {
  const blocks = named.find(([, s]) => s.kind === "blocks")?.[1];
  if (blocks === undefined) return { cut: null, written: b };
  const cut = blocksOf(
    json,
    Object.keys(json.space.regions ?? {}).find((r) => json.space.units?.includes(r)) ??
      null,
  );
  const dealtAt = new RegExp(`^(\\d+)${blocks.letter}`).exec(b);
  const written = dealtAt === null ? b : `${dealtAt[1]}x1${b.slice(dealtAt[0].length)}`;
  return { cut, written };
}

/** A choice whose code is a word (Pegs' `octagon`) and ends the board's
 * name, or `undefined`. */
function wordChoice(named: Named, written: string) {
  return named.flatMap(([id, s]) =>
    (s.choices ?? []).flatMap((c, index) =>
      c.code !== undefined && c.code.length > 1 && written.endsWith(c.code)
        ? [{ id, s, index, code: c.code }]
        : [],
    ),
  )[0];
}

/** A size a board's name does not give is at its default, as an ID that
 * writes none reads it (Path's Pairs boards, whose code is empty and whose
 * choice is the second), and at its least where it states none. A choice's
 * default counts from its least. */
function defaultSizes(json: SettingsJson, named: Named): Record<string, number> {
  return Object.fromEntries(
    named
      // The width is the board's own, written as `WxH`.
      .filter(([n, s]) => s.gives === "size" && n !== "w")
      .map(([n, s]) => {
        const least = json.sizes[n]?.min ?? 0;
        if (s.kind === "choice") return [n, least + (s.default ?? 0)];
        return [n, s.default ?? least];
      }),
  );
}

/** A bare letter: a setting's none, a variation's flag where the menu
 * switches them, or a choice written by its code (`6x6T`, Tectonic). */
function bareLetter(r: LetterReading, letter: string): void {
  const { json, named } = r;
  const none = named.find(([, s]) => s.none?.letter === letter);
  if (none !== undefined) {
    r.settings[none[0]] = NONE;
    return;
  }
  const flag = named.find(([, s]) => s.gives === "variation" && s.letter === letter);
  if (r.switches && flag !== undefined) {
    r.variations.push(flag[0]);
    return;
  }
  const coded = named.find(([, s]) => s.choices?.some((c) => c.code === letter));
  // A deal flag's letter alone turns it on, as the ID writes it
  // (Magnets' `5x6S`, clues stripped).
  const on = named.find(
    ([, s]) => s.kind === "flag" && s.gives === undefined && s.letter === letter,
  );
  if (coded === undefined && on !== undefined) {
    r.settings[on[0]] = 1;
    return;
  }
  if (coded === undefined)
    throw new CompileError(`play boards: ${r.b}: ${letter} is no choice's code`);
  const [id, s] = coded;
  const index = (s.choices ?? []).findIndex((c) => c.code === letter);
  if (s.gives === "size") r.sizes[id] = (json.sizes[id]?.min ?? 0) + index;
  else r.settings[id] = index;
}

/** A letter and its number: one of a range's sizes, or a setting's; the
 * board's tally where the setting is one, else `null`. */
function numberedLetter(r: LetterReading, letter: string, n: string): number | null {
  const ranged = r.ranges.find((s) => s.letters.includes(letter));
  if (ranged !== undefined) {
    r.sizes[ranged.sizes[ranged.letters.indexOf(letter)]] = Number(n);
    return null;
  }
  const found = r.named.find(([, s]) => s.letter === letter && s.kind !== "blocks");
  if (found === undefined)
    throw new CompileError(`play boards: ${r.b}: ${letter} is no setting's letter`);
  const [id, s] = found;
  if (s.kind === "tally") return Number(n);
  if (s.gives === "size") r.sizes[id] = Number(n);
  else r.settings[id] = Number(n);
  return null;
}

/** The tier the default board is dealt at, which the menu offers it at, or
 * `null` where the description states none. */
function defaultTierOf(
  p: Pick<PlayJson, "boards" | "boardTiers" | "defaultTier"> & { byDefault?: string },
  tiers: readonly string[],
  tierOf: (name: string, where: string) => number,
): number | null {
  const { defaultTier } = p;
  if (defaultTier === undefined) return null;
  const offered = p.boardTiers?.[p.byDefault ?? p.boards?.[0] ?? ""] ?? [
    tiers[0],
    tiers.at(-1),
  ];
  const at = tierOf(defaultTier, "defaultTier");
  if (
    at < tierOf(offered[0] ?? "", "defaultTier") ||
    at > tierOf(offered[1] ?? "", "defaultTier")
  )
    throw new CompileError(
      `play defaultTier: the menu does not offer the default board at ${defaultTier}`,
    );
  return at;
}

/** A board after the grid: one tier of one board. */
function atTier(
  json: DescriptionJson,
  v: NonNullable<PlayJson["variants"]>[number],
  where: string,
  tierOf: (name: string, where: string) => number,
) {
  // A flag of the deal's is on by its name, and a variation by its own.
  const flags = (v.with ?? []).filter((id) => {
    const s = json.settings?.[id];
    return s?.kind === "flag" && s.gives === undefined;
  });
  const variations = (v.with ?? []).filter((id) => !flags.includes(id));
  for (const name of variations)
    if (json.variations?.[name] === undefined)
      throw new CompileError(`play ${where}: ${name} is no variation or flag`);
  // A variant may need sizes no board of the grid has (ABCD's rule
  // against diagonal touching, five letters or more).
  const sized = sizeOf(json)(v.board);
  return {
    ...sized,
    ...(flags.length === 0
      ? {}
      : {
          settings: {
            ...sized.settings,
            ...Object.fromEntries(flags.map((id) => [id, 1])),
          },
        }),
    variations,
    diff: tierOf(v.tier, where),
  };
}

/**
 * `menu`, what the preset menu offers beside its grid of `boards`: the
 * default board where it is not the first, the tiers a board stops at and
 * those it skips between, and the variant boards, a tier by its index.
 * Nothing where the description states none. A default or a board stopping
 * at tiers not in `boards`, a tier not in `tiers`, a skip outside its
 * board's first and last or a variation the description lacks is refused.
 */
export function menuOf(
  json: DescriptionJson,
  p: Pick<
    PlayJson,
    | "boards"
    | "boardTiers"
    | "boardSkips"
    | "variants"
    | "more"
    | "defaultTier"
    | "boardNames"
  > & {
    byDefault?: string;
  },
): string[] {
  const { boards, byDefault, defaultTier, boardTiers, boardSkips, variants, more } = p;
  const { boardNames } = p;
  if (
    byDefault === undefined &&
    defaultTier === undefined &&
    boardTiers === undefined &&
    boardSkips === undefined &&
    variants === undefined &&
    more === undefined &&
    boardNames === undefined
  )
    return [];
  const tiers = json.tiers ?? [];
  const tierOf = (name: string, where: string): number => {
    const i = tiers.indexOf(name);
    if (i < 0) throw new CompileError(`play ${where}: ${name} is no tier`);
    return i;
  };
  // The default may be a board of `boards` with a deal flag on.
  const board = (b: string, where: string) => {
    const got = sizeOf(json)(b);
    const sized = (x: MenuBoard) => JSON.stringify([x.w, x.h, x.sizes ?? {}]);
    if (
      !boards?.includes(b) &&
      !(
        where === "default" &&
        boards?.some((x) => sized(sizeOf(json)(x)) === sized(got))
      )
    )
      throw new CompileError(`play ${where}: ${b} is not in boards`);
    return got;
  };
  const dealtAt = defaultTierOf(p, tiers, tierOf);
  const menu = {
    ...(byDefault === undefined ? {} : { default: board(byDefault, "default") }),
    ...present("defaultTier", dealtAt),
    tiers: Object.entries(boardTiers ?? {}).map(([b, [first, last]]) => ({
      ...board(b, "boardTiers"),
      first: tierOf(first, "boardTiers"),
      last: tierOf(last, "boardTiers"),
    })),
    ...(boardSkips === undefined
      ? {}
      : {
          skips: Object.entries(boardSkips).map(([b, skipped]) => {
            const [first, last] = (boardTiers?.[b] ?? [tiers[0], tiers.at(-1)]).map(
              (t) => tierOf(t ?? "", "boardTiers"),
            );
            return {
              ...board(b, "boardSkips"),
              tiers: skipped.map((t) => {
                const i = tierOf(t, "boardSkips");
                if (i <= (first ?? 0) || i >= (last ?? 0))
                  throw new CompileError(
                    `play boardSkips: ${b} skips ${t}, not between its first and last tier`,
                  );
                return i;
              }),
            };
          }),
        }),
    variants: (variants ?? []).map((v) => atTier(json, v, "variants", tierOf)),
    ...(more === undefined
      ? {}
      : { more: more.map((v) => atTier(json, v, "more", tierOf)) }),
    ...(boardNames === undefined
      ? {}
      : {
          names: Object.entries(boardNames).map(([b, name]) => ({
            ...board(b, "boardNames"),
            name,
          })),
        }),
  };
  return [
    "",
    "/** The preset menu beside its grid: the default board, the tiers a board",
    " * stops at, and the variant boards. */",
    `export const menu = ${JSON.stringify(menu)} as const;`,
  ];
}

/** The bounds of each tier that has any, by its index in `tiers`. One not in
 * `tiers` is refused. */
export const tierBounds = (
  tiers: readonly string[],
  byTier: NonNullable<PlayJson["bounds"]>["tiers"],
) =>
  Object.entries(byTier ?? {}).map(([name, b]) => {
    const tier = tiers.indexOf(name);
    if (tier < 0) throw new CompileError(`play bounds: ${name} is no tier`);
    return { tier, ...b };
  });

/**
 * `bounds`, what the sizes alone cannot say of a board (`play.bounds`), a
 * tier's by its index. Nothing where the description states none; a tier
 * not in `tiers` is refused.
 */
export function boundsOf(json: DescriptionJson, bounds: PlayJson["bounds"]): string[] {
  if (bounds === undefined) return [];
  const { tiers: byTier, dealt, ...all } = bounds;
  if (dealt !== undefined)
    throw new CompileError("play bounds: dealt, of a planning game's deal alone");
  const out = { all, tiers: tierBounds(json.tiers ?? [], byTier) };
  return [
    "",
    "/** What the sizes alone cannot say of a board, and of a board of a tier. */",
    `export const bounds = ${JSON.stringify(out)} as const;`,
  ];
}
