/**
 * A division of the board into parts as the deal reads it: what
 * `deal.divide` cuts a dealt partition by, and what `sample.walls` cuts the
 * answer by.
 */

import type { FillDivision } from "../../engine/fill/game-id.ts";
import { CompileError } from "../compile-sorts.ts";
import type { DescriptionJson, DivisionJson } from "../description.ts";
import type { SettingOut } from "./settings.ts";
import { sizeSettings } from "./sizes.ts";
import { underOf } from "./under.ts";

/**
 * A division as the deal reads it (`FillDivision`), `where` naming it in a
 * refusal: one by drawn sizes with `by` holds the setting's least, and one
 * list a value of it; one into equal parts names a number, `w` or a size;
 * one grown from seeds, a size; one into rectangles stretched, a decimal
 * setting; one into pentominoes, the variation that has each shape once, where
 * it has one; one grown symmetric, nothing.
 */
export function divisionDeal(
  division: DivisionJson,
  settings: readonly SettingOut[],
  json: DescriptionJson,
  where: string,
): FillDivision {
  if ("equal" in division) {
    const { equal } = division;
    if (typeof equal === "string" && equal !== "w" && json.sizes[equal] === undefined)
      throw new CompileError(`${where}: equal parts of ${equal}, which is no size`);
    return division.trees === true ? { equal, trees: true } : { equal };
  }
  if ("seeds" in division) {
    if (json.sizes[division.seeds] === undefined)
      throw new CompileError(`${where}: seeds of ${division.seeds}, which is no size`);
    return { seeds: division.seeds };
  }
  if ("dominoes" in division) return { dominoes: true };
  if ("pentominoes" in division)
    return pentominoesDeal(division, settings, json, where);
  if ("symmetric" in division) return { symmetric: true };
  if ("rectangles" in division) {
    const { stretch } = division;
    if (stretch === undefined) return { rectangles: true };
    const s = json.settings?.[stretch];
    if (s?.kind !== "number" || s.decimal !== true)
      throw new CompileError(`${where}: stretched by ${stretch}, which is no decimal`);
    return { rectangles: true, stretch };
  }
  if ("pairs" in division) return { pairs: division.pairs, most: division.most };
  const { sizes, by } = division;
  if (by === undefined) {
    if (sizes.length !== 1)
      throw new CompileError(`${where}: several lists of sizes, and no by`);
    return { sizes };
  }
  const s = sizeSettings(settings).find((x) => x.id === by);
  if (s === undefined)
    throw new CompileError(`${where}: ${by} is no size the params give`);
  if (sizes.length !== s.values)
    throw new CompileError(`${where}: not one list of sizes a value of ${by}`);
  return { sizes, by: { size: by, min: s.from } };
}

/** A division into pentominoes, the variation it names a flag's, and cut only
 * where the board's outline is the deal's. */
function pentominoesDeal(
  { pentominoes, once, cut }: Extract<DivisionJson, { pentominoes: unknown }>,
  settings: readonly SettingOut[],
  json: DescriptionJson,
  where: string,
): FillDivision {
  const s = once === undefined ? undefined : json.settings?.[once];
  if (once !== undefined && (s?.kind !== "flag" || s.gives !== "variation"))
    throw new CompileError(
      `${where}: once under ${once}, which is no variation's flag`,
    );
  if ((cut !== undefined) !== (json.space.grid?.outline?.shape === "dealt"))
    throw new CompileError(
      `${where}: a division cut and an outline dealt, one without the other`,
    );
  return {
    pentominoes,
    ...(once === undefined ? {} : { once }),
    ...(cut === undefined ? {} : { cut: underOf(json, settings, cut, `${where} cut`) }),
  };
}
