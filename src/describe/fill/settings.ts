/**
 * The settings a fill game's params give (`settings:`), as the deal holds them
 * (`engine/fill/params/settings.ts`): those of a kind any board may have by
 * `describe/settings/`, and here those only a fill deal can use; and what the
 * deal says of a board by them.
 */

import type { FillSetting } from "../../engine/fill/params/settings.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import type { Description, DescriptionJson, SettingJson } from "../description.ts";
import { blocksOf } from "../settings/blocks.ts";
import { choiceOut } from "../settings/choice.ts";
import { letterOf } from "../settings/fields.ts";
import { flagOut } from "../settings/flag.ts";
import type { Letters } from "../settings/letters.ts";
import { numberOut } from "../settings/number.ts";
import {
  keywordOf,
  type Mutable,
  type SettingsJson,
  valueNamed,
} from "../settings/setting.ts";
import { tierIndex } from "../settings/tiers.ts";
import { sizesFunction } from "./emit.ts";
import { fillBlocksOf } from "./partitions.ts";
import { rangeOut, spanOut } from "./size-settings.ts";
import { sizeSettings } from "./sizes.ts";

/** A setting as the deal holds it. */
export type SettingOut = Mutable<FillSetting>;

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
  [id, s]: readonly [string, SettingJson],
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
    case "range":
      return rangeOut(json, env, id, s, letters);
    case "code":
      return codeOut(json, id, s, letters);
  }
}

/** The rulesets a description's `settings` state, each by its name with its
 * rule: those of the one setting whose Custom field is the engine's ruleset
 * field (`settingsOf`). */
export function statedRulesets(
  settings: Readonly<Record<string, SettingJson>>,
): { name: string; rule: string }[] {
  return Object.values(settings).flatMap((s) =>
    s.kind === "blocks"
      ? Object.entries(s.rulesets ?? {}).map(([name, rule]) => ({ name, rule }))
      : s.kind === "choice" && s.gives !== undefined && s.kw === undefined
        ? (s.choices ?? []).map(({ name, rule = "" }) => ({ name, rule }))
        : [],
  );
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
  const out = Object.entries(json.settings ?? {}).map((setting) =>
    settingOut(json, d, env, tiers, letters, setting),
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
  const fn = {
    where: "settings noBoard",
    doc: "/** Whether a board of these sizes has none with the deal flag `setting` on,\n * or at the size the number `setting` gives. */",
    name: "noBoard",
    type: "boolean",
  };
  return sizesFunction(
    env,
    fn,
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
): { tiers: number[]; with?: string; without?: readonly string[]; of?: string }[] {
  return (json.deal?.unreached ?? []).map(
    ({ tiers: named, when: _when, with: on, without: off, of }) => {
      const without = typeof off === "string" ? [off] : (off ?? []);
      for (const v of on === undefined ? without : [on, ...without])
        if (json.variations?.[v] === undefined)
          throw new CompileError(`deal unreached: no variation ${v}`);
      return {
        tiers: named.map((t) => tierIndex(tiers, t, "deal unreached")),
        ...(on === undefined ? {} : { with: on }),
        ...(off === undefined ? {} : { without }),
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
    {
      where: "deal unreached",
      doc: "/** Whether the deal's `unreached` entry `entry` holds of a board's sizes,\n * number settings and deal flags. */",
      name: "unreached",
      type: "boolean",
    },
    (term) => stated.map((u, i) => `(entry === ${i} && ${term(u.when)})`).join(" || "),
    ["entry: number"],
  );
}
