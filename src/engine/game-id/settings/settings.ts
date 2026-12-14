/**
 * The kinds of setting any board may have, each a module of this folder and
 * a line of {@link SETTING_KINDS}, which a board with kinds of its own adds
 * them to; and how a deal reads a setting by its id.
 */

import type { Symmetry } from "../../generate/symmetry.ts";
import {
  type ChoiceSetting,
  choice,
  choiceOf,
  choiceRefusal,
  isChoice,
  isRuleset,
} from "./choice.ts";
import { type FlagSetting, flag, flagDefault, flagRefusal, isFlag } from "./flag.ts";
import { isNumber, number, numberRefusal } from "./number.ts";
import {
  type AnySetting,
  type BoardParams,
  dealValue,
  type SettingContext,
  type SettingDeal,
  type SettingIn,
} from "./setting.ts";

/** Every kind any board may have, by its `kind`. */
export const SETTING_KINDS = { flag, number, choice } as const;

/** A setting of a kind any board may have. */
export type Setting = SettingIn<typeof SETTING_KINDS>;

/** The deal's setting `id`, refused where it has none. */
function settingNamed(deal: SettingDeal, id: string): AnySetting {
  const s = deal.settings.find((x) => x.id === id);
  if (s === undefined) throw new Error(`deal: no setting ${id}`);
  return s;
}

/** Why board `p` cannot have setting `s` as it is, or `null`; `full` where
 * the board is a full ID's, which names what only the deal reads. Each
 * kind's refusal is called by its name, so the refusal scan reads its
 * sentences. */
export function settingRefusal(
  s: Setting,
  p: BoardParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  switch (s.kind) {
    case "flag":
      return flagRefusal(s, p, full, cx);
    case "number":
      return numberRefusal(s, p, full, cx);
    case "choice":
      return choiceRefusal(s, p, full, cx);
  }
}

/** The value of the deal's flag, number or choice `id` on a board of `p`,
 * its default where `p` names none: a flag 1 for on, a choice its index. */
export function settingOf(deal: SettingDeal, p: BoardParams, id: string): number {
  const s = settingNamed(deal, id);
  if (isFlag(s)) return dealValue(p, id, flagDefault(s, p.w));
  if (isNumber(s)) return dealValue(p, id, s.default);
  if (isChoice(s)) return choiceOf(s, p);
  throw new Error(`deal: setting ${id} is a ${s.kind}, not one value`);
}

/** Whether the deal's flag `id` is on for a board of `p`. */
export const isOn = (deal: SettingDeal, p: BoardParams, id: string): boolean =>
  settingOf(deal, p, id) === 1;

/** The symmetry the choice `id` chooses on a board of `p`, or that the flag
 * `id` turns on. */
export function symmetryOf(deal: SettingDeal, p: BoardParams, id: string): Symmetry {
  const s = settingNamed(deal, id);
  if (isFlag(s) && s.symmetry !== undefined)
    return settingOf(deal, p, id) === 1 ? s.symmetry : "none";
  const sym = isChoice(s) ? s.choices[choiceOf(s, p)]?.symmetry : undefined;
  if (sym === undefined) throw new Error(`deal: setting ${id} chooses no symmetry`);
  return sym;
}

/** The settings whose choices are rulesets, of a size or of the deal. */
export const rulesetChoices = (deal: SettingDeal): ChoiceSetting[] =>
  deal.settings.filter(isChoice).filter(isRuleset);

/** The settings that are choices of a size, each a ruleset. */
export const sizeChoices = (deal: SettingDeal): ChoiceSetting[] =>
  deal.settings.filter(isChoice).filter((s) => s.gives === "size");

/** The flags that give variations, in their order. */
export const variationFlags = (deal: SettingDeal): FlagSetting[] =>
  deal.settings.filter(isFlag).filter((s) => s.gives === "variation");
