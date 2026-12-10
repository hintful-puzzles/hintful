/** A planning game's params: the grid's size, then the settings its
 * description gives, each a kind any board may have, read in any order. */

import { DIFFICULTY_KW, difficultyItem } from "../contract/difficulty.ts";
import type { ParamBounds, ParamConfigItem } from "../contract/game.ts";
import { dimensionParamConfig } from "../game-id/params.ts";
import { choice, dims, paramsCodec, unusedLetter } from "../game-id/params-codec.ts";
import { beyond, type SizeBounds } from "../game-id/settings/bounds.ts";
import { leastWords } from "../game-id/settings/choice.ts";
import { isNumber } from "../game-id/settings/number.ts";
import {
  type BoardParams,
  gridSize,
  type PresetSettings,
  type SettingContext,
  type SettingKind,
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
  /** Its tier's index, where the game has tiers and it is not the first. */
  readonly diff?: number;
}

/** What the params are made from. */
export interface PositionParams {
  /** The range of the width, and of the height; or the sizes each side is the
   * sum of, which settings give, the params then writing those and no width or
   * height (Ball Sort's tubes: colors and spare tubes, each as high as a
   * tube holds). */
  readonly size:
    | { readonly w: ParamBounds; readonly h: ParamBounds }
    | {
        readonly sum: { readonly w: readonly string[]; readonly h: readonly string[] };
      }
    | ListSize;
  /** What the sides alone cannot say of a board: the most squares it may
   * have, where that is fewer than any game's, or the least. */
  readonly bounds?: SizeBounds;
  /** Bounds a board is held to where it is dealt alone: a game ID outside
   * them loads, as one upstream's generator wrote may. */
  readonly dealt?: SizeBounds;
  readonly settings: readonly Setting[];
  readonly default: PositionPreset;
  /** Letters older params write for a setting the game has no field for:
   * read in any order, changing nothing, and never written. */
  readonly unused?: readonly string[];
  /** The tiers, easiest first, each written in a full ID as `d` and its
   * letter, where the game has any: what its deal aims at. */
  readonly tiers?: {
    readonly names: readonly string[];
    readonly letters: string;
    /** What the Custom form says of the tiers. */
    readonly doc: string;
  };
}

/** A board whose cells are a list, not a grid's (Numgame's places): the size
 * its length is, and that length where it is fixed. Inside it is a strip,
 * `w` its length and `h` 1, which its painter lays out. Where the length is
 * not fixed a number setting gives the size, and the params write it as
 * that setting; they write no width or height. */
export interface ListSize {
  readonly list: string;
  readonly length?: number;
}

/** Whether a board's cells are a list. */
export const isList = (size: PositionParams["size"]): size is ListSize =>
  "list" in size;

const kindOf = (s: Setting): SettingKind<Setting> =>
  // `s.kind` names the kind whose entry `s` is.
  SETTING_KINDS[s.kind] as SettingKind<Setting>;

export function positionParams(play: PositionParams) {
  const { settings } = play;
  const deal = { settings };
  const tiers = play.tiers ?? null;
  const { size } = play;
  const list = isList(size) ? size : null;
  const cx: SettingContext = {
    deal,
    tiers: tiers?.names ?? [],
    usual(_p, id) {
      const s = settings.find((x) => x.id === id);
      return s !== undefined && "default" in s ? s.default : 0;
    },
    size(p) {
      if (list === null) return gridSize(p);
      if (list.length !== undefined) return "";
      // The setting that gives the list's length, as its words say it.
      const s = settings.find((x) => x.id === list.list);
      const n = String(p.w);
      if (s === undefined || !isNumber(s)) return n;
      return s.words?.replaceAll("{n}", n) ?? `${s.name} ${n}`;
    },
  };
  const sums =
    "sum" in size ? size.sum : list === null ? null : { w: [list.list], h: [] };
  /** A board's sides, as its sizes say them, where they are sums of sizes,
   * or the strip a list is. */
  const settle = (p: BoardParams): void => {
    if (sums === null) return;
    // A list's fixed length is a size the rules read as any other.
    if (list?.length !== undefined) p.sizes = { ...p.sizes, [list.list]: list.length };
    const sum = (terms: readonly string[]) =>
      terms.reduce((n, t) => n + (p.sizes?.[t] ?? 0), 0);
    p.w = sum(sums.w);
    p.h = list === null ? sum(sums.h) : 1;
  };
  /** The params of a menu's board. */
  const paramsOf = (board: PositionPreset): BoardParams => {
    const { w, h, variations } = board;
    const p: BoardParams = {
      w,
      h,
      diff: board.diff ?? 0,
      ...(variations === undefined ? {} : { variations }),
    };
    for (const s of settings) kindOf(s).start(s, p, board);
    settle(p);
    return p;
  };
  const defaultParams = (): BoardParams => paramsOf(play.default);
  const items = settings.flatMap((s) => kindOf(s).items(s, cx));
  const paramConfig: ParamConfigItem<BoardParams>[] = [
    ...(!("w" in size)
      ? // A field that sets a size sets the sides the sizes sum to.
        []
      : dimensionParamConfig<BoardParams>({
          doc: `Size of the grid in squares.${leastWords(rulesetChoices(deal))}`,
          bounds: size.w,
          heightBounds: size.h,
          ...(play.bounds?.area?.max === undefined
            ? {}
            : { maxArea: play.bounds.area.max }),
        })),
    ...(tiers === null
      ? []
      : [difficultyItem(tiers.names, "diff", { doc: tiers.doc })]),
    ...(sums === null
      ? items
      : items.map((i) =>
          i.type === "string"
            ? {
                ...i,
                set(p: BoardParams, v: string) {
                  i.set(p, v);
                  settle(p);
                },
              }
            : i,
        )),
  ];
  // The size a bare letter writes leads the params, where there is one.
  const bare = settings.filter((s) => s.kind === "number" && s.letter === "");
  const segmentsOfAll = settings.map(
    (s) => [s, kindOf(s).segments(s, paramConfig, cx).here] as const,
  );
  const codec = paramsCodec(
    defaultParams,
    sums === null
      ? [dims(paramConfig)]
      : segmentsOfAll.filter(([s]) => bare.includes(s)).flatMap(([, here]) => here),
    [
      ...segmentsOfAll.filter(([s]) => !bare.includes(s)).flatMap(([, here]) => here),
      ...(tiers === null
        ? []
        : [choice(paramConfig, "d", DIFFICULTY_KW, tiers.letters, { full: true })]),
      ...(play.unused ?? []).map((letter) => unusedLetter<BoardParams>(letter)),
    ],
  );
  return {
    paramsOf,
    defaultParams,
    paramConfig,
    encodeParams: codec.encodeParams,
    decodeParams(text: string): BoardParams {
      const p = codec.decodeParams(text);
      settle(p);
      return p;
    },
    validateParams(p: BoardParams, full: boolean): string | null {
      // Returned as the call, so the refusal scan reads its sentences; the
      // second call is made only on a refusal.
      for (const s of settings)
        if (settingRefusal(s, p, full, cx) !== null)
          return settingRefusal(s, p, full, cx);
      const outside =
        (play.bounds === undefined ? null : beyond(play.bounds, p)) ??
        (full && play.dealt !== undefined ? beyond(play.dealt, p) : null);
      return outside === null ? null : `${outside}.`;
    },
  };
}
