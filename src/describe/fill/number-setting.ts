/** A number setting (`engine/game-id/settings/number.ts`), checked and as the
 * deal holds it. */

import { CompileError, type Env } from "../compile-sorts.ts";
import type { SettingJson } from "../description.ts";
import { isName, nameOf, states } from "../expr.ts";
import { tierIndex } from "./emit.ts";
import type { Letters } from "./letters.ts";
import { fieldOf, letterOf } from "./setting-fields.ts";
import type { SettingOut, SettingsJson } from "./settings.ts";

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
  const { least, under: below, fraction, zero, spare, percent } = s;
  const whole = [
    s.gives,
    none,
    least,
    below,
    s.atMost,
    s.onePer,
    fraction,
    zero,
    spare,
    percent,
  ];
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
  checkSize(json, env, id, s, min, max);
  checkLeasts(json, id, s, min, max);
  checkCrowded(json, id, s);
  checkReadings(id, s, min);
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
    ...present({
      words: typeof s.words === "string" ? s.words : undefined,
      none,
      decimal: s.decimal === true ? (true as const) : undefined,
      brief: s.brief === true ? (true as const) : undefined,
      omitted: s.omitted === true ? (true as const) : undefined,
      least: s.least,
      times: s.times,
      crowded: s.crowded,
      under: s.under,
      atMost: s.atMost,
      zero: s.zero,
      unsaid: s.unsaid,
      onePer: s.onePer,
      spare,
      percent,
      absent: s.absent,
      fraction: s.fraction === true ? (true as const) : undefined,
      tiers: byTier.length === 0 ? undefined : byTier,
    }),
  };
}

/** `fields` without those that are absent, which the out leaves unsaid. */
function present<T extends Record<string, unknown>>(
  fields: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  ) as { [K in keyof T]?: Exclude<T[K], undefined> };
}

/** A size is one beyond the grid's, within its range, and the size `w` is
 * the grid's width, which the params write by the letter where the board is
 * one row and may give as a number of copies of another size (`times`). */
function checkSize(
  json: SettingsJson,
  env: Env,
  id: string,
  s: SettingJson,
  min: number,
  max: number,
): void {
  const size = s.gives === "size";
  const width = size && id === "w";
  const { grid } = json.space;
  if (
    width &&
    !(
      isName(grid?.w ?? null, "w") &&
      (states(grid?.h ?? null, "1") ||
        json.sizes[nameOf(grid?.h ?? null) ?? ""]?.max === 1)
    )
  )
    throw new CompileError("settings w: the width, of a board of one row");
  const { times } = s;
  if (times !== undefined) {
    const by = json.settings?.[times];
    if (!width || by?.kind !== "number" || by.gives !== "size" || times === id)
      throw new CompileError(
        `settings ${id}: times, of the width by a number setting giving a size`,
      );
  }
  if (!size) return;
  const range = json.sizes[id];
  if (range === undefined || !(width || env.sizes.names.has(id)))
    throw new CompileError(`settings ${id}: gives no size beyond the grid's`);
  // The rules are checked sound on the size's range, so the params give no
  // value past it.
  if (min < range.min || (range.max !== undefined && max > range.max))
    throw new CompileError(`settings ${id}: a range past the size's`);
}

/** A least under a variation is one a flag setting gives, within the
 * range. */
function checkLeasts(
  json: SettingsJson,
  id: string,
  s: SettingJson,
  min: number,
  max: number,
): void {
  for (const [v, least] of Object.entries(s.least ?? {})) {
    const by = json.settings?.[v];
    if (by?.kind !== "flag" || by.gives !== "variation")
      throw new CompileError(`settings ${id}: least under ${v}, which no flag gives`);
    if (least === "w") continue;
    if (least <= min || least > max)
      throw new CompileError(`settings ${id}: least under ${v} is past its range`);
  }
}

/** A number crowded is crowded by two other number settings. */
function checkCrowded(json: SettingsJson, id: string, s: SettingJson): void {
  const { crowded } = s;
  if (crowded === undefined) return;
  for (const id2 of [crowded.with, crowded.by])
    if (json.settings?.[id2]?.kind !== "number")
      throw new CompileError(`settings ${id}: crowded by ${id2}, no number setting`);
  if (crowded.by === id || crowded.with === id || crowded.by === crowded.with)
    throw new CompileError(`settings ${id}: crowded by itself`);
}

/** How a number is read where it is unsaid or bounded by the grid: at most
 * one of its default, one per so many squares and the width. */
function checkReadings(id: string, s: SettingJson, min: number): void {
  const size = s.gives === "size";
  const { under, absent, onePer } = s;
  if (under !== undefined && under !== "w" && under !== "h" && under !== "area")
    throw new CompileError(`settings ${id}: under ${under}, not a side of the grid`);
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
}
