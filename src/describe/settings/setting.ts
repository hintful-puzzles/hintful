/** What the kinds of setting any board may have (`engine/game-id/settings/`)
 * read of a description, and what they are compiled to. */

import { RULESET_KW } from "../../engine/game-id/ruleset.ts";
import type { Setting } from "../../engine/game-id/settings/settings.ts";
import { CompileError } from "../compile-sorts.ts";
import type { PlanningJson, PlayJson } from "../description.ts";

export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** A setting of a kind any board may have, as the deal holds it. */
export type SettingOut = Mutable<Setting>;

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

/** The Custom field of setting `id`, by its keyword: the ruleset field's,
 * or the one it states. */
export function keywordOf(json: SettingsJson, at: string, id: string): string {
  const s = json.settings?.[id];
  if (s?.kind === "choice" && s.gives !== undefined && s.kw === undefined)
    return RULESET_KW;
  if ((s?.kind !== "choice" && s?.kind !== "flag") || s.kw === undefined)
    throw new CompileError(`${at}: ${id} is no choice or flag with a field`);
  return s.kw;
}

/** What `value` names of setting `id`: a choice's index, or a flag's value. */
export function valueNamed(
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
export function onlyOut(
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
export const codedBy = (json: SettingsJson): ReadonlySet<string> =>
  new Set(
    Object.values(json.settings ?? {}).flatMap((s) =>
      s.kind === "code" ? Object.values(s.codes).flatMap((c) => Object.keys(c)) : [],
    ),
  );
