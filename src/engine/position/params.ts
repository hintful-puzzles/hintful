/** A planning game's params: the grid's size, then the settings its
 * description gives, each a kind any board may have, read in any order. */

import type { ParamBounds, ParamConfigItem } from "../contract/game.ts";
import { dimensionParamConfig } from "../game-id/params.ts";
import { dims, paramsCodec, unusedLetter } from "../game-id/params-codec.ts";
import { beyond, type SizeBounds } from "../game-id/settings/bounds.ts";
import { leastWords } from "../game-id/settings/choice.ts";
import type {
  BoardParams,
  PresetSettings,
  SettingContext,
  SettingKind,
} from "../game-id/settings/setting.ts";
import {
  rulesetChoices,
  SETTING_KINDS,
  type Setting,
  settingRefusal,
} from "../game-id/settings/settings.ts";

/** A board the menu offers: its size, and the settings it names. */
export interface PositionPreset extends PresetSettings {
  readonly w: number;
  readonly h: number;
  /** The variations it has on, where it has any. */
  readonly variations?: readonly string[];
  /** What the menu calls it after its size, where its settings do not. */
  readonly named?: string;
}

/** What the params are made from. */
export interface PositionParams {
  /** The range of the width, and of the height. */
  readonly size: { readonly w: ParamBounds; readonly h: ParamBounds };
  /** What the sides alone cannot say of a board: the most squares it may
   * have, where that is fewer than any game's, or the least. */
  readonly bounds?: SizeBounds;
  readonly settings: readonly Setting[];
  readonly default: PositionPreset;
  /** Letters older params write for a setting the game has no field for:
   * read in any order, changing nothing, and never written. */
  readonly unused?: readonly string[];
}

const kindOf = (s: Setting): SettingKind<Setting> =>
  // `s.kind` names the kind whose entry `s` is.
  SETTING_KINDS[s.kind] as SettingKind<Setting>;

export function positionParams(play: PositionParams) {
  const { settings } = play;
  const deal = { settings };
  const cx: SettingContext = {
    deal,
    tiers: [],
    usual(_p, id) {
      const s = settings.find((x) => x.id === id);
      return s !== undefined && "default" in s ? s.default : 0;
    },
  };
  /** The params of a menu's board. */
  const paramsOf = (board: PositionPreset): BoardParams => {
    const { w, h, variations } = board;
    const p: BoardParams = {
      w,
      h,
      diff: 0,
      ...(variations === undefined ? {} : { variations }),
    };
    for (const s of settings) kindOf(s).start(s, p, board);
    return p;
  };
  const defaultParams = (): BoardParams => paramsOf(play.default);
  const paramConfig: ParamConfigItem<BoardParams>[] = [
    ...dimensionParamConfig<BoardParams>({
      doc: `Size of the grid in squares.${leastWords(rulesetChoices(deal))}`,
      bounds: play.size.w,
      heightBounds: play.size.h,
      ...(play.bounds?.area?.max === undefined
        ? {}
        : { maxArea: play.bounds.area.max }),
    }),
    ...settings.flatMap((s) => kindOf(s).items(s, cx)),
  ];
  return {
    paramsOf,
    defaultParams,
    paramConfig,
    ...paramsCodec(
      defaultParams,
      [dims(paramConfig)],
      [
        ...settings.flatMap((s) => kindOf(s).segments(s, paramConfig, cx).here),
        ...(play.unused ?? []).map((letter) => unusedLetter<BoardParams>(letter)),
      ],
    ),
    validateParams(p: BoardParams, full: boolean): string | null {
      // Returned as the call, so the refusal scan reads its sentences; the
      // second call is made only on a refusal.
      for (const s of settings)
        if (settingRefusal(s, p, full, cx) !== null)
          return settingRefusal(s, p, full, cx);
      const outside = play.bounds === undefined ? null : beyond(play.bounds, p);
      return outside === null ? null : `${outside}.`;
    },
  };
}
