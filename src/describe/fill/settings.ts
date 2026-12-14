/**
 * The settings the params give (`settings:`), as the deal holds them
 * (`engine/fill/params/settings.ts`): each checked for what its kind needs,
 * its letters held in the one registry, and a choice's bounds with their
 * tiers by index.
 */

import type { FillSetting } from "../../engine/fill/params/settings.ts";
import { RULESET_KW } from "../../engine/game-id/ruleset.ts";
import { SQUARE_ONLY } from "../../engine/generate/symmetry.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import type {
  ChoiceJson,
  Description,
  DescriptionJson,
  PlanningJson,
  PlayJson,
  SettingJson,
} from "../description.ts";
import { sizesFunction, tierIndex } from "./emit.ts";
import type { Letters } from "./letters.ts";
import { blocksOf, fillBlocksOf } from "./partitions.ts";
import { checkAlphabet } from "./play.ts";
import { sizeSettings } from "./sizes.ts";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** A setting as the deal holds it. */
export type SettingOut = Mutable<FillSetting>;

/** The Custom field `s` states, refused where it states none. */
function fieldOf(id: string, s: SettingJson) {
  if (s.kw === undefined || s.name === undefined || s.doc === undefined)
    throw new CompileError(`settings ${id}: no kw, name and doc`);
  return { kw: s.kw, name: s.name, doc: s.doc };
}

/** The letter `s` is written by, held for it. */
function letterOf(id: string, s: SettingJson, letters: Letters): string {
  if (s.letter === undefined) throw new CompileError(`settings ${id}: no letter`);
  letters.claim(s.letter, `settings ${id}`);
  return s.letter;
}

/** The Custom field of setting `id`, by its keyword: the ruleset field's,
 * or the one it states. */
function keywordOf(json: SettingsJson, at: string, id: string): string {
  const s = json.settings?.[id];
  if (s?.kind === "choice" && s.gives !== undefined && s.kw === undefined)
    return RULESET_KW;
  if ((s?.kind !== "choice" && s?.kind !== "flag") || s.kw === undefined)
    throw new CompileError(`${at}: ${id} is no choice or flag with a field`);
  return s.kw;
}

/** What `value` names of setting `id`: a choice's index, or a flag's value. */
function valueNamed(
  json: SettingsJson,
  at: string,
  id: string,
  value: string | boolean,
): number | boolean {
  const s = json.settings?.[id];
  if (s?.kind === "flag" && typeof value === "boolean") return value;
  const i = (s?.choices ?? []).findIndex((c) => c.name === value);
  if (i < 0) throw new CompileError(`${at}: ${id} has no ${value}`);
  return i;
}

/** `only` as a field declares it (`game-id/only.ts`), by keyword. */
function onlyOut(
  json: SettingsJson,
  at: string,
  only: Readonly<Record<string, boolean | readonly string[]>>,
) {
  return Object.fromEntries(
    Object.entries(only).map(([id, left]) => [
      keywordOf(json, at, id),
      typeof left === "boolean"
        ? left
        : left.map((v) => Number(valueNamed(json, at, id, v))),
    ]),
  );
}

/** The ids of the settings a `code` setting writes. */
const codedBy = (json: SettingsJson): ReadonlySet<string> =>
  new Set(
    Object.values(json.settings ?? {}).flatMap((s) =>
      s.kind === "code" ? Object.values(s.codes).flatMap((c) => Object.keys(c)) : [],
    ),
  );

/** A setting writing others as one letter and a code: every code names the
 * same settings, each giving a size or a variation, so a board's name of
 * them is in a brief ID. */
function codeOut(
  json: SettingsJson,
  id: string,
  s: Extract<SettingJson, { kind: "code" }>,
  letters: Letters,
): SettingOut {
  letters.claim(s.letter, `settings ${id}`);
  const at = `settings ${id}`;
  const entries = Object.entries(s.codes);
  const named = Object.keys(entries[0]?.[1] ?? {});
  for (const n of named)
    if (json.settings?.[n]?.gives === undefined)
      throw new CompileError(`${at}: ${n} gives no size or variation`);
  const codes = entries.map(([code, set]) => {
    const ids = Object.keys(set);
    if (ids.length !== named.length || !named.every((n) => ids.includes(n)))
      throw new CompileError(`${at}: ${code} names other settings than the first`);
    return {
      code,
      values: Object.fromEntries(
        Object.entries(set).map(([n, v]) => [
          keywordOf(json, at, n),
          valueNamed(json, at, n, v),
        ]),
      ),
    };
  });
  const absent = codes.findIndex((c) => c.code === s.absent);
  if (absent < 0) throw new CompileError(`${at}: absent is no code`);
  return {
    kind: "code",
    id,
    ...(s.after === undefined ? {} : { after: s.after }),
    letter: s.letter,
    codes,
    absent,
  };
}

/** `s`'s choices as the engine holds them: the tiers each takes, and its
 * bounds, a tier's by its index, the sizes a tier's are kept on each a
 * number setting's that gives a size. */
function choicesOut(
  json: SettingsJson,
  id: string,
  cs: readonly ChoiceJson[],
  tiers: readonly string[],
) {
  // A choice's outline is the compiled `deal.outline`'s.
  return cs.map(({ bounds, tiers: taken, outline: _outline, only, ...rest }) => {
    const bare = {
      ...rest,
      ...(only === undefined ? {} : { only: onlyOut(json, `settings ${id}`, only) }),
      ...(taken === undefined
        ? {}
        : { tiers: taken.map((t) => tierIndex(tiers, t, `settings ${id}`)) }),
    };
    if (bounds === undefined) return bare;
    const { tiers: byTier, ...all } = bounds;
    for (const b of Object.values(byTier ?? {}))
      for (const size of Object.keys(b.sizes ?? {})) {
        const by = json.settings?.[size];
        if (by?.kind !== "number" || by.gives !== "size")
          throw new CompileError(
            `settings ${id}: a tier's bounds on ${size}, which no number setting gives`,
          );
      }
    return {
      ...bare,
      bounds: {
        ...all,
        ...(byTier === undefined
          ? {}
          : {
              tiers: Object.entries(byTier).map(([t, b]) => ({
                tier: tierIndex(tiers, t, `settings ${id}`),
                ...b,
              })),
            }),
      },
    };
  });
}

/** What a setting any board may have reads of its description. */
export type SettingsJson = Pick<PlanningJson, "sizes" | "space" | "settings"> & {
  readonly variations?: Readonly<Record<string, { readonly replace?: unknown }>>;
  readonly play?: Pick<PlayJson, "numbers">;
};

/** The setting the board's tiling is chosen by, where one is. */
export const tiledBy = (json: SettingsJson): string | null => {
  const tiling = json.space.tiling;
  return typeof tiling === "object" ? tiling.by : null;
};

/** A choice: of a size, each a ruleset from the size's least, or with a
 * Custom field of its own (`kw`) a value of the size and no ruleset; or of
 * the deal, each a ruleset where it gives one; written by its letter, or by
 * its choices' codes, `""` the default's alone. */
export function choiceOut(
  json: SettingsJson,
  env: Env,
  id: string,
  s: SettingJson,
  tiers: readonly string[],
  letters: Letters,
): SettingOut {
  const choices = s.choices ?? [];
  if (choices.length === 0) throw new CompileError(`settings ${id}: no choices`);
  const tiled = tiledBy(json) === id;
  if (tiled && (s.gives !== "size" || choices.some((c) => c.tiling === undefined)))
    throw new CompileError(
      `settings ${id}: the board's tiling, so a size, each choice its \`tiling\``,
    );
  if (!tiled && choices.some((c) => c.tiling !== undefined || c.turns !== undefined))
    throw new CompileError(
      `settings ${id}: a tiling, which \`space.tiling\` reads none of`,
    );
  const codes = choices.map((c) => c.code);
  const size = s.gives === "size";
  const range = json.sizes[id];
  if (size) {
    if (range === undefined || !env.sizes.names.has(id))
      throw new CompileError(`settings ${id}: gives no size beyond the grid's`);
    if (range.max === undefined || choices.length !== range.max - range.min + 1)
      throw new CompileError(`settings ${id}: not one choice a value of the size`);
  }
  // A ruleset's field is the engine's, so a field of its own is no ruleset.
  const field = size && s.kw !== undefined;
  if (s.gives === "ruleset" && s.kw !== undefined)
    throw new CompileError(`settings ${id}: a ruleset, whose field is the engine's`);
  if (
    field &&
    choices.some(
      (c) =>
        c.rule !== undefined ||
        c.least !== undefined ||
        c.deals !== undefined ||
        c.letters !== undefined,
    )
  )
    throw new CompileError(
      `settings ${id}: a field of its own, and a ruleset's choices`,
    );
  const byDefault = s.default ?? 0;
  if (byDefault < 0 || byDefault >= choices.length)
    throw new CompileError(`settings ${id}: the default is no choice`);
  const coded = codedBy(json).has(id);
  if (coded) {
    if (s.letter !== undefined || codes.some((c) => c !== undefined))
      throw new CompileError(`settings ${id}: coded, and written by itself`);
  } else if (s.letter === undefined) {
    if (codes.some((c) => c === undefined))
      throw new CompileError(`settings ${id}: no letter, and not a code a choice`);
    if (new Set(codes).size !== codes.length)
      throw new CompileError(`settings ${id}: two choices of one code`);
    codes.forEach((c, i) => {
      if (c === "" && i !== byDefault)
        throw new CompileError(`settings ${id}: a code "" on a choice not the default`);
    });
    for (const c of codes as string[])
      if (c !== "" && letters.has(c[0] ?? ""))
        throw new CompileError(
          `settings ${id}: the code ${c} begins with a letter taken`,
        );
    // A code's first letter is its own, so no later field takes it.
    for (const c of new Set((codes as string[]).map((c) => c[0] ?? "")))
      if (c !== "") letters.claim(c, `settings ${id}`);
  } else {
    if (codes.some((c) => c !== undefined))
      throw new CompileError(`settings ${id}: a letter and codes`);
    letters.claim(s.letter, `settings ${id}`);
  }
  for (const c of choices)
    for (const k of c.deals ?? []) {
      if (!size)
        throw new CompileError(`settings ${id}: deals ${k}, and is no ruleset`);
      if (!env.clues.has(k))
        throw new CompileError(`settings ${id}: deals ${k}, no clue kind`);
    }
  // A ruleset's letters are a board of numbers' glyphs, which a raised
  // block, as tall as its number, has none of, and which one ruleset alone
  // chooses.
  if (choices.some((c) => c.letters !== undefined)) {
    const numbers = json.play?.numbers;
    if (!size) throw new CompileError(`settings ${id}: letters, and is no ruleset`);
    if (
      numbers === undefined ||
      numbers.letters !== undefined ||
      numbers.raised === true
    )
      throw new CompileError(
        `settings ${id}: letters, on no board of numbers drawn flat in numerals`,
      );
    for (const [other, s] of Object.entries(json.settings ?? {}))
      if (other !== id && (s.choices ?? []).some((c) => c.letters !== undefined))
        throw new CompileError(`settings ${id}: letters, and ${other} too`);
    for (const c of choices) checkAlphabet(`settings ${id} ${c.name}`, c.letters);
  }
  const symmetries = choices.filter((c) => c.symmetry !== undefined).length;
  if (symmetries > 0 && symmetries !== choices.length)
    throw new CompileError(`settings ${id}: a symmetry on some choices only`);
  for (const c of choices)
    if (
      c.symmetry !== undefined &&
      SQUARE_ONLY.has(c.symmetry) &&
      c.bounds?.square !== true &&
      json.space.grid?.w !== json.space.grid?.h
    )
      throw new CompileError(
        `settings ${id}: ${c.name} keeps ${c.symmetry}, which needs a square board`,
      );
  return {
    kind: "choice",
    id,
    ...(s.after === undefined ? {} : { after: s.after }),
    ...(s.letter === undefined ? {} : { letter: s.letter }),
    ...(s.gives === "size" || s.gives === "ruleset" ? { gives: s.gives } : {}),
    ...(s.gives === undefined || field ? fieldOf(id, s) : {}),
    from: size ? (range?.min ?? 0) : 0,
    default: byDefault,
    ...(coded ? { coded: true as const } : {}),
    choices: choicesOut(json, id, choices, tiers),
  };
}

/** A flag: a variation of its name, which only adds, or the deal's. */
export function flagOut(
  json: SettingsJson,
  id: string,
  s: SettingJson,
  tiers: readonly string[],
  letters: Letters,
): SettingOut {
  const coded = codedBy(json).has(id);
  if (coded && s.letter !== undefined)
    throw new CompileError(`settings ${id}: coded, and written by itself`);
  const letter = coded ? "" : letterOf(id, s, letters);
  // The sizes with no board are the module's `noBoard`, not the deal's data.
  const {
    kind: _kind,
    letter: _letter,
    gives,
    after,
    offBounds,
    noBoard: _noBoard,
    tiers: taken,
    only,
    ...rest
  } = s;
  // A number's `tiers` is a table, which the schema holds apart from this.
  const takes = Array.isArray(taken) ? (taken as readonly string[]) : undefined;
  if ((taken !== undefined || only !== undefined) && gives !== "variation")
    throw new CompileError(
      `settings ${id}: tiers and only, of a variation's rule alone`,
    );
  if (offBounds !== undefined && gives === "variation")
    throw new CompileError(
      `settings ${id}: a variation's bounds hold where it is on, in \`bounds\``,
    );
  if (s.noBoard !== undefined && gives === "variation")
    throw new CompileError(
      `settings ${id}: a variation's sizes with no board are its \`bounds\``,
    );
  if (gives === "variation") {
    const v = json.variations?.[id];
    if (v === undefined) throw new CompileError(`settings ${id}: no variation ${id}`);
    if (v.replace !== undefined)
      throw new CompileError(
        `settings ${id}: the variation replaces, so it is a ruleset`,
      );
    if (s.rule === undefined || typeof s.words !== "string")
      throw new CompileError(`settings ${id}: a variation has its rule and words`);
  }
  // A variation's field says its rule in place of a doc.
  const field = fieldOf(id, gives === "variation" ? { ...s, doc: "" } : s);
  return {
    kind: "flag",
    id,
    letter,
    ...(gives === "variation" ? { gives } : {}),
    ...(coded ? { coded: true as const } : {}),
    ...(takes === undefined
      ? {}
      : { tiers: takes.map((t) => tierIndex(tiers, t, `settings ${id}`)) }),
    ...(only === undefined ? {} : { only: onlyOut(json, `settings ${id}`, only) }),
    ...(after === undefined ? {} : { after }),
    ...rest,
    ...(offBounds === undefined
      ? {}
      : {
          offBounds: {
            tiers: Object.entries(offBounds.tiers).map(([t, b]) => ({
              tier: tierIndex(tiers, t, `settings ${id}`),
              ...b,
            })),
          },
        }),
    ...field,
  };
}

/** A set: each member a kind of clue the deal deals, which the board's own
 * rules read none of. */
function setOut(
  d: Description,
  id: string,
  s: SettingJson,
  letters: Letters,
): SettingOut {
  const members = s.members ?? [];
  if (members.length === 0) throw new CompileError(`settings ${id}: no members`);
  for (const { kind, letter } of members) {
    const c = d.clueKinds.get(kind);
    if (c === undefined) throw new CompileError(`settings ${id}: no clue kind ${kind}`);
    if (c.complete || kind === "given")
      throw new CompileError(`settings ${id}: ${kind} is dealt whatever the params`);
    letters.claim(letter, `settings ${id}`);
  }
  if (new Set(members.map((m) => m.kind)).size !== members.length)
    throw new CompileError(`settings ${id}: a kind named twice`);
  return {
    kind: "set",
    id,
    ...(s.after === undefined ? {} : { after: s.after }),
    members,
  };
}

/** A tally: its id a board clue of two fields, each length and its count. */
function tallyOut(
  json: DescriptionJson,
  id: string,
  s: SettingJson,
  tiers: readonly string[],
  letters: Letters,
): SettingOut {
  const letter = letterOf(id, s, letters);
  const kind = json.clues?.[id];
  const fields = Object.keys(kind?.fields ?? {});
  if (kind?.at !== "board" || fields.length !== 2 || s.size === undefined)
    throw new CompileError(
      `settings ${id}: no board clue ${id} of two fields, a length and its count`,
    );
  if (s.counts === undefined) throw new CompileError(`settings ${id}: no counts`);
  const single = s.single === undefined ? -1 : tiers.indexOf(s.single);
  if (s.single !== undefined && single < 0)
    throw new CompileError(`settings ${id}: single names no tier ${s.single}`);
  return {
    kind: "tally",
    id,
    letter,
    index: fields[0],
    count: fields[1],
    size: { ...s.size, min: 1 },
    counts: s.counts,
    ...(single < 0 ? {} : { single }),
  };
}

/** The clue kinds a ruleset deals (a choice's `deals`), each with the size
 * choosing it and the values of the size it is dealt under: a kind no
 * choice names is dealt on every board, and is not here. */
export function ruledKinds(
  json: DescriptionJson,
): ReadonlyMap<string, { readonly size: string; readonly values: readonly number[] }> {
  const out = new Map<string, { size: string; values: number[] }>();
  for (const [id, s] of Object.entries(json.settings ?? {})) {
    if (s.kind !== "choice" || s.gives !== "size") continue;
    const from = json.sizes[id]?.min ?? 0;
    (s.choices ?? []).forEach((c, i) => {
      for (const k of c.deals ?? []) {
        const got = out.get(k) ?? { size: id, values: [] };
        if (got.size !== id)
          throw new CompileError(`settings: ${k} dealt by ${got.size} and ${id}`);
        got.values.push(from + i);
        out.set(k, got);
      }
    });
  }
  return out;
}

/** A number: a size, within the size's range, or the deal's. */
export function numberOut(
  json: SettingsJson,
  env: Env,
  id: string,
  s: SettingJson,
  tiers: readonly string[],
  letters: Letters,
): SettingOut {
  const letter = letterOf(id, s, letters);
  const { min, none } = s;
  const size = s.gives === "size";
  if (none !== undefined) {
    // `NONE` is below every number, so it is not past any bound on one.
    if (size || Object.keys({ ...s.least, ...s.tiers }).length > 0)
      throw new CompileError(`settings ${id}: none, of a number something bounds`);
    letters.claim(none.letter, `settings ${id}`);
  }
  const { least, under: below, fraction, zero } = s;
  const whole = [s.gives, none, least, below, s.atMost, s.onePer, fraction, zero];
  if (s.decimal === true && [...whole, s.tiers].some((x) => x !== undefined))
    throw new CompileError(
      `settings ${id}: a decimal has a range, a default and words alone`,
    );
  if (size && s.brief === true)
    throw new CompileError(`settings ${id}: brief, as every size is`);
  if (min === undefined) throw new CompileError(`settings ${id}: no min`);
  const max = s.max ?? Number.POSITIVE_INFINITY;
  const byDefault = s.default ?? min;
  if (byDefault < min || byDefault > max)
    throw new CompileError(`settings ${id}: the default is out of range`);
  if (size) {
    const range = json.sizes[id];
    if (range === undefined || !env.sizes.names.has(id))
      throw new CompileError(`settings ${id}: gives no size beyond the grid's`);
    // The rules are checked sound on the size's range, so the params give
    // no value past it.
    if (min < range.min || (range.max !== undefined && max > range.max))
      throw new CompileError(`settings ${id}: a range past the size's`);
  }
  // A least under a variation is one a flag setting gives, within the
  // range.
  for (const [v, least] of Object.entries(s.least ?? {})) {
    const by = json.settings?.[v];
    if (by?.kind !== "flag" || by.gives !== "variation")
      throw new CompileError(`settings ${id}: least under ${v}, which no flag gives`);
    if (least <= min || least > max)
      throw new CompileError(`settings ${id}: least under ${v} is past its range`);
  }
  const { crowded } = s;
  if (crowded !== undefined) {
    for (const id2 of [crowded.with, crowded.by])
      if (json.settings?.[id2]?.kind !== "number")
        throw new CompileError(`settings ${id}: crowded by ${id2}, no number setting`);
    if (crowded.by === id || crowded.with === id || crowded.by === crowded.with)
      throw new CompileError(`settings ${id}: crowded by itself`);
  }
  const { under, absent } = s;
  if (under !== undefined && under !== "w" && under !== "h" && under !== "area")
    throw new CompileError(`settings ${id}: under ${under}, not a side of the grid`);
  const { atMost, onePer } = s;
  if (s.omitted === true && onePer !== undefined)
    throw new CompileError(
      `settings ${id}: omitted at its default, and read as one per ${onePer}`,
    );
  if (absent !== undefined && (s.omitted === true || onePer !== undefined))
    throw new CompileError(
      `settings ${id}: read as the width where absent, and as its default or one per squares`,
    );
  // The sizes with no board are the module's `noBoard`, not the deal's data.
  if (s.noBoard !== undefined && !size)
    throw new CompileError(
      `settings ${id}: sizes with no board, of a number that gives no size`,
    );
  if (s.unsaid === "default" && !size)
    throw new CompileError(
      `settings ${id}: unsaid at its default, as all but a size are`,
    );
  if (s.zero !== undefined && min === 0)
    throw new CompileError(`settings ${id}: zero is its default, and it may be 0`);
  if (onePer !== undefined && (!Number.isInteger(onePer) || onePer < 1))
    throw new CompileError(`settings ${id}: one per ${onePer} squares`);
  // A tier's least is within the range, and only above the lowest tier
  // is a tier's bound not the range's own.
  const byTier = Object.entries(s.tiers ?? {}).map(([t, b]) => {
    const tier = tierIndex(tiers, t, `settings ${id}`);
    if (tier === 0)
      throw new CompileError(`settings ${id}: bounds at the lowest tier, the range's`);
    if (b.min !== undefined && (b.min <= min || b.min > max))
      throw new CompileError(`settings ${id}: ${t}'s least is past its range`);
    return { tier, ...b };
  });
  return {
    kind: "number",
    id,
    ...(size ? { gives: "size" as const } : {}),
    letter,
    ...(s.after === undefined ? {} : { after: s.after }),
    ...fieldOf(id, s),
    min,
    ...(s.max === undefined ? {} : { max: s.max }),
    default: byDefault,
    ...(typeof s.words === "string" ? { words: s.words } : {}),
    ...(none === undefined ? {} : { none }),
    ...(s.decimal === true ? { decimal: true } : {}),
    ...(s.brief === true ? { brief: true } : {}),
    ...(s.omitted === true ? { omitted: true } : {}),
    ...(s.least === undefined ? {} : { least: s.least }),
    ...(crowded === undefined ? {} : { crowded }),
    ...(under === undefined ? {} : { under }),
    ...(atMost === undefined ? {} : { atMost }),
    ...(s.zero === undefined ? {} : { zero: s.zero }),
    ...(s.unsaid === undefined ? {} : { unsaid: s.unsaid }),
    ...(onePer === undefined ? {} : { onePer }),
    ...(absent === undefined ? {} : { absent }),
    ...(s.fraction === true ? { fraction: true } : {}),
    ...(byTier.length === 0 ? {} : { tiers: byTier }),
  };
}

/** Whether a fill deal reads the setting `id` as a decimal: a division it
 * draws is stretched by it, or turned pieces are walled at its rate. */
function readsDecimal(json: DescriptionJson, id: string): boolean {
  const deal = json.deal;
  const sample = deal?.sample;
  if (sample !== undefined && "turned" in sample && sample.turned.walls === id)
    return true;
  const divisions = [
    ...(sample !== undefined && "walls" in sample ? [sample.walls] : []),
    ...[deal?.divide ?? []].flat(),
  ];
  return divisions.some((d) => "stretch" in d && d.stretch === id);
}

/** Setting `id` of the description, `s`, as the deal holds it, by its kind. */
function settingOut(
  json: DescriptionJson,
  d: Description,
  env: Env,
  tiers: readonly string[],
  letters: Letters,
  id: string,
  s: SettingJson,
): SettingOut {
  if (s.gives === "variation" && s.kind !== "flag")
    throw new CompileError(`settings ${id}: a variation is a flag`);
  switch (s.kind) {
    case "flag":
      // The board passes the variations after its clues, which an answer
      // check takes only where it reads one.
      if (s.gives === "variation" && Object.keys(json.clues ?? {}).length === 0)
        throw new CompileError(
          `settings ${id}: a fill game with variations deals a clue`,
        );
      return flagOut(json, id, s, tiers, letters);
    case "number":
      if (s.gives === "size" && s.max === undefined)
        throw new CompileError(`settings ${id}: a fill game's size has a max`);
      if (s.decimal === true && !readsDecimal(json, id))
        throw new CompileError(`settings ${id}: a decimal, which no fill deal reads`);
      return numberOut(json, env, id, s, tiers, letters);
    case "choice":
      return choiceOut(json, env, id, s, tiers, letters);
    case "set":
      return setOut(d, id, s, letters);
    case "tally":
      return tallyOut(json, id, s, tiers, letters);
    case "blocks": {
      const b = fillBlocksOf(json, env, id, s);
      letters.claim(b.letter, `settings ${id}`);
      return { kind: "blocks", id, ...b };
    }
    case "span":
      return spanOut(json, id, s, letters);
    case "code":
      return codeOut(json, id, s, letters);
  }
}

/** A size the grid is measured in alone, each side it and a number: a board
 * of one number (`engine/fill/params/span.ts`). */
function spanOut(
  json: DescriptionJson,
  id: string,
  s: Extract<SettingJson, { kind: "span" }>,
  letters: Letters,
): SettingOut {
  const offset = (side: string): number => {
    const m = new RegExp(`^${id}(?: \\+ (\\d+))?$`).exec(side);
    if (m === null)
      throw new CompileError(`settings ${id}: the grid's sides are ${id} and a number`);
    return Number(m[1] ?? 0);
  };
  const { grid } = json.space;
  if (grid === undefined) throw new CompileError(`settings ${id}: no grid`);
  letters.claim(s.letter, `settings ${id}`);
  return { ...s, id, wide: offset(grid.w), high: offset(grid.h) };
}

/**
 * Every setting of `json.settings`, in its order, as the deal holds it. A
 * size beyond the grid's no setting gives, a letter two fields take, or a
 * second ruleset field, is refused.
 */
export function settingsOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  tiers: readonly string[],
  letters: Letters,
): SettingOut[] {
  const out = Object.entries(json.settings ?? {}).map(([id, s]) =>
    settingOut(json, d, env, tiers, letters, id, s),
  );
  // A board sized by its blocks gives their sizes as its own.
  const blocks: readonly (number | string)[] = out.some((s) => s.kind === "blocks")
    ? (blocksOf(json, env.boxes) ?? [])
    : [];
  for (const n of env.sizes.names)
    if (
      !blocks.includes(n) &&
      json.sizes[n]?.of === undefined &&
      !out.some((s) => s.kind === "span" && s.id === n) &&
      !sizeSettings(out).some((s) => s.id === n)
    )
      throw new CompileError(`settings: ${n} is a size the params must give`);
  // The Custom dialog has one ruleset field.
  const rulesets = out.filter(
    (s) =>
      s.kind === "blocks" ||
      (s.kind === "choice" && s.gives !== undefined && !("kw" in s)),
  );
  if (rulesets.length > 1)
    throw new CompileError("settings: a game has one field of rulesets");
  return out;
}

/** The flag of `settings` named `id`, refused where there is none, for the
 * deal key `where`. */
export function dealFlag(
  settings: readonly SettingOut[],
  id: string,
  where: string,
): string {
  const s = settings.find((x) => x.id === id);
  if (s?.kind !== "flag" || s.gives !== undefined)
    throw new CompileError(`${where}: ${id} is no flag of the deal's`);
  return id;
}

/** `noBoard(sp, cl, setting)`, whether a board of these sizes has none with
 * the deal flag `setting` on, or at the size number `setting` gives (a
 * setting's `noBoard`); nothing where no setting states one. */
export function noBoardOf(json: DescriptionJson, env: Env): string[] {
  const stated = Object.entries(json.settings ?? {}).flatMap(([id, s]) =>
    (s.kind === "flag" || s.kind === "number") && s.noBoard !== undefined
      ? [[id, s.noBoard] as const]
      : [],
  );
  if (stated.length === 0) return [];
  return sizesFunction(
    env,
    "settings noBoard",
    "/** Whether a board of these sizes has none with the deal flag `setting` on,\n * or at the size the number `setting` gives. */",
    "noBoard",
    "boolean",
    (term) =>
      stated
        .map(([id, f]) => `(setting === ${JSON.stringify(id)} && ${term(f)})`)
        .join(" || "),
    ["setting: string"],
  );
}

/** The deal's `unreached` entries as the engine reads them, their `when`
 * compiled by {@link unreachedOf}. */
export function unreachedData(
  json: DescriptionJson,
  tiers: readonly string[],
): { tiers: number[]; with?: string; without?: string; of?: string }[] {
  return (json.deal?.unreached ?? []).map(
    ({ tiers: named, when: _when, with: on, without: off, of }) => {
      for (const v of [on, off])
        if (v !== undefined && json.variations?.[v] === undefined)
          throw new CompileError(`deal unreached: no variation ${v}`);
      return {
        tiers: named.map((t) => tierIndex(tiers, t, "deal unreached")),
        ...(on === undefined ? {} : { with: on }),
        ...(off === undefined ? {} : { without: off }),
        ...(of === undefined ? {} : { of }),
      };
    },
  );
}

/** `unreached(sp, cl, entry)`, whether the deal's `unreached` entry `entry`
 * holds of a board's sizes, number settings and deal flags; nothing where it states
 * none. */
export function unreachedOf(json: DescriptionJson, env: Env): string[] {
  const stated = json.deal?.unreached ?? [];
  if (stated.length === 0) return [];
  const numbers = Object.entries(json.settings ?? {}).flatMap(([id, s]) =>
    s.kind === "number" || (s.kind === "flag" && s.gives === undefined) ? [id] : [],
  );
  return sizesFunction(
    {
      ...env,
      sizes: { ...env.sizes, names: new Set([...env.sizes.names, ...numbers]) },
    },
    "deal unreached",
    "/** Whether the deal's `unreached` entry `entry` holds of a board's sizes,\n * number settings and deal flags. */",
    "unreached",
    "boolean",
    (term) => stated.map((u, i) => `(entry === ${i} && ${term(u.when)})`).join(" || "),
    ["entry: number"],
  );
}
