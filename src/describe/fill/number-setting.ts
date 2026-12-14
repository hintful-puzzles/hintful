/** A number setting (`engine/game-id/settings/number.ts`), checked and as the
 * deal holds it. */

import { CompileError, type Env } from "../compile-sorts.ts";
import type { SettingJson } from "../description.ts";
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
  // The size `w` is the grid's width, which the params write by the letter
  // where the board is one row.
  const width = size && id === "w";
  const { grid } = json.space;
  if (width && !(grid?.w === "w" && (grid.h === "1" || json.sizes[grid.h]?.max === 1)))
    throw new CompileError("settings w: the width, of a board of one row");
  const { times } = s;
  if (times !== undefined) {
    const by = json.settings?.[times];
    if (!width || by?.kind !== "number" || by.gives !== "size" || times === id)
      throw new CompileError(
        `settings ${id}: times, of the width by a number setting giving a size`,
      );
  }
  if (size) {
    const range = json.sizes[id];
    if (range === undefined || !(width || env.sizes.names.has(id)))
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
    if (least === "w") continue;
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
    ...(times === undefined ? {} : { times }),
    ...(crowded === undefined ? {} : { crowded }),
    ...(under === undefined ? {} : { under }),
    ...(atMost === undefined ? {} : { atMost }),
    ...(s.zero === undefined ? {} : { zero: s.zero }),
    ...(s.unsaid === undefined ? {} : { unsaid: s.unsaid }),
    ...(onePer === undefined ? {} : { onePer }),
    ...(spare === undefined ? {} : { spare }),
    ...(percent === undefined ? {} : { percent }),
    ...(absent === undefined ? {} : { absent }),
    ...(s.fraction === true ? { fraction: true } : {}),
    ...(byTier.length === 0 ? {} : { tiers: byTier }),
  };
}
