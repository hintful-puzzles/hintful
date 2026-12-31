/** A flag setting (`engine/game-id/settings/flag.ts`), checked and as the deal
 * holds it. */

import { CompileError } from "../compile-sorts.ts";
import type { SettingJson } from "../description.ts";
import { fieldOf, letterOf } from "./fields.ts";
import type { Letters } from "./letters.ts";
import { codedBy, onlyOut, type SettingOut, type SettingsJson } from "./setting.ts";
import { tierIndex } from "./tiers.ts";

/** Refuse what a flag that is a variation states beside its variation, and
 * what one that is the deal's states as only a variation may. */
function checkFlag(json: SettingsJson, id: string, s: SettingJson): void {
  const { gives, offBounds, tiers, only } = s;
  if ((tiers !== undefined || only !== undefined) && gives !== "variation")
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
  if (s.offLetter !== undefined) {
    if (s.gives !== "variation" || s.written !== undefined)
      throw new CompileError(
        `settings ${id}: offLetter, of a variation written no other way`,
      );
    letters.claim(s.offLetter, `settings ${id}`);
  }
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
  checkFlag(json, id, s);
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
