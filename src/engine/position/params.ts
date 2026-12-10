/** A planning game's params: the grid's size, then the settings its
 * description gives, each a kind any board may have, read in any order. */

import { DIFFICULTY_KW, difficultyItem } from "../contract/difficulty.ts";
import type { ParamBounds, ParamConfigItem } from "../contract/game.ts";
import { dimensionParamConfig, parseConfigInt } from "../game-id/params.ts";
import { choice, dims, paramsCodec, unusedLetter } from "../game-id/params-codec.ts";
import { beyond, type SizeBounds } from "../game-id/settings/bounds.ts";
import { choiceOf, isChoice, leastWords } from "../game-id/settings/choice.ts";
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
import { type Solid, solidNamed } from "./solids.ts";
import {
  SOLID_TILINGS,
  type Tiling,
  tilingArea,
  tilingRefusal,
  turns,
} from "./tiling.ts";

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
  /** The menu's boards: a tiled board's name says its sides only where its
   * choice's board here has others. */
  readonly boards?: readonly PositionPreset[];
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
  /** Where the list is a tiling's tiles, which the tiling gives its length. */
  readonly tiles?: TiledSize;
}

/** A list board whose cells are the tiles of a tiling (Cube's arena), in
 * the tiling's order. A choice setting names the solid whose faces tile it,
 * and the params write it first, by its code, then the tiling's two sides
 * as `WxH`: sizes no rule reads. The tiling gives the list its length, held
 * to `area`, and the solid its faces their count, the size `faces`. */
export interface TiledSize {
  /** The choice setting naming the solid. */
  readonly by: string;
  /** The solid each of its choices names, by the choice's index. */
  readonly solids: readonly string[];
  /** The size the solid's faces count, where the board has faces. */
  readonly faces?: string;
  /** The sizes the tiling's two sides are. */
  readonly w: string;
  readonly h: string;
  /** The least and most tiles a board has. */
  readonly area: { readonly min: number; readonly max: number };
}

/** The Custom fields of a tiling's two sides. */
const TILE_SIDES = { w: "width-top", h: "height-bottom" } as const;

/** Where the deal needs more room than a board has: what the board is too
 * small to place, said for each board it refuses, and what the Custom form
 * says of it. */
export interface DealRoom {
  refusal(p: BoardParams): string | null;
  readonly doc: string;
}

/** The solid a tiled board's choice names, and the tiling's sides. */
export interface TiledBoard {
  readonly solid: Solid;
  readonly tiling: Tiling;
  readonly d1: number;
  readonly d2: number;
}

/** A tiled board's solid and sides, or `null` on any other board, or where
 * its choice names no solid. */
function tiledBoard(
  tiles: TiledSize,
  settings: readonly Setting[],
  p: BoardParams,
): TiledBoard | null {
  const tiler = settings.filter(isChoice).find((s) => s.id === tiles.by);
  if (tiler === undefined)
    throw new Error(`params: the tiling's ${tiles.by} is no choice`);
  const name = tiles.solids[choiceOf(tiler, p)];
  const solid = name === undefined ? null : solidNamed(name);
  if (solid === null) return null;
  return {
    solid,
    tiling: SOLID_TILINGS[name],
    d1: p.sizes?.[tiles.w] ?? 0,
    d2: p.sizes?.[tiles.h] ?? 0,
  };
}

/** The solid of board `p` and its tiling's sides, or `null` where the board
 * is no tiling. */
export function solidOf(
  { size, settings }: Pick<PositionParams, "size" | "settings">,
  p: BoardParams,
): TiledBoard | null {
  const tiles = isList(size) ? (size.tiles ?? null) : null;
  return tiles === null ? null : tiledBoard(tiles, settings, p);
}

/** Whether a board's cells are a list. */
export const isList = (size: PositionParams["size"]): size is ListSize =>
  "list" in size;

const kindOf = (s: Setting): SettingKind<Setting> =>
  // `s.kind` names the kind whose entry `s` is.
  SETTING_KINDS[s.kind] as SettingKind<Setting>;

export function positionParams(play: PositionParams, room: DealRoom | null = null) {
  const { settings } = play;
  const deal = { settings };
  const tiers = play.tiers ?? null;
  const { size } = play;
  const list = isList(size) ? size : null;
  const tiles = list?.tiles ?? null;
  const tiler =
    tiles === null
      ? null
      : (settings.filter(isChoice).find((s) => s.id === tiles.by) ?? null);
  if (tiles !== null && tiler === null)
    throw new Error(`params: the tiling's ${tiles.by} is no choice`);
  /** A tiled board's solid and its two sides, or `null` on any other. */
  const tiled = (p: BoardParams): TiledBoard | null =>
    tiles === null ? null : tiledBoard(tiles, settings, p);
  const cx: SettingContext = {
    deal,
    tiers: tiers?.names ?? [],
    usual(_p, id) {
      const s = settings.find((x) => x.id === id);
      return s !== undefined && "default" in s ? s.default : 0;
    },
    size(p) {
      if (list === null) return gridSize(p);
      const t = tiled(p);
      if (t !== null) return `${t.d1}x${t.d2}`;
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
    // A tiling's tiles are as many as its sides make.
    const t = tiled(p);
    if (list !== null && tiles !== null)
      p.sizes = {
        ...p.sizes,
        [list.list]: t === null ? 0 : tilingArea(t.tiling, t.d1, t.d2),
        // The solid gives its faces their count.
        ...(tiles.faces === undefined ? {} : { [tiles.faces]: t?.solid.nfaces ?? 0 }),
      };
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
    // A tiling's sides are sizes no setting gives.
    if (tiles !== null)
      p.sizes = {
        ...p.sizes,
        [tiles.w]: board.sizes?.[tiles.w] ?? 0,
        [tiles.h]: board.sizes?.[tiles.h] ?? 0,
      };
    settle(p);
    return p;
  };
  const defaultParams = (): BoardParams => paramsOf(play.default);
  /** A field that sets a size the sides are read from settles them. */
  const settling = (i: ParamConfigItem<BoardParams>): ParamConfigItem<BoardParams> =>
    sums === null || i.type === "boolean"
      ? i
      : {
          ...i,
          set(p: BoardParams, v: never) {
            i.set(p, v);
            settle(p);
          },
        };
  // The tiling's choice comes first, as the params write it.
  const ordered =
    tiler === null ? settings : [tiler, ...settings.filter((s) => s !== tiler)];
  /** Whether a tiled board's sides are those of the menu's board of its
   * tiling's choice, which its name then need not say. */
  const menuSides = (p: BoardParams): boolean =>
    tiles !== null &&
    tiler !== null &&
    (play.boards ?? []).some(
      (b) =>
        (b.sizes?.[tiles.by] ?? null) === (p.sizes?.[tiles.by] ?? null) &&
        b.sizes?.[tiles.w] === p.sizes?.[tiles.w] &&
        b.sizes?.[tiles.h] === p.sizes?.[tiles.h],
    );
  const items = ordered
    .flatMap((s) =>
      kindOf(s)
        .items(s, cx)
        .map((i) =>
          // The sides alone do not say what the tiles are, so a board's name
          // always says its tiling's choice.
          s !== tiler || i.type !== "choices"
            ? i
            : {
                ...i,
                label: {
                  slot: "kind" as const,
                  words: (p: BoardParams) => i.choices[i.get(p)] ?? null,
                },
              },
        ),
    )
    .map(settling);
  /** A tiling's sides, each a size, written as a `WxH`. */
  const sides: ParamConfigItem<BoardParams>[] =
    tiles === null
      ? []
      : [
          sideItem(tiles.w, TILE_SIDES.w, "Width / top", {
            doc: "On a grid of squares, its width. On a grid of triangles, which is a six-sided patch of them, or a single large triangle when the other number is 0, the length of its top edge.",
            label: { slot: "size", words: (p) => (menuSides(p) ? null : cx.size(p)) },
          }),
          sideItem(tiles.h, TILE_SIDES.h, "Height / bottom", {
            doc: `On a grid of squares, its height; on a grid of triangles, the length of its bottom edge. On a grid of squares both numbers must be at least 2; on a grid of triangles one of them may be 0, as long as the other is not.${room === null ? "" : ` ${room.doc}`} The grid holds at most ${tiles.area.max} squares.`,
          }),
        ].map(settling);
  const leading = tiler === null ? 0 : kindOf(tiler).items(tiler, cx).length;
  const paramConfig: ParamConfigItem<BoardParams>[] = [
    ...items.slice(0, leading),
    ...sides,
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
    ...items.slice(leading),
  ];
  // The size a bare letter writes leads the params, where there is one, and
  // a tiling's choice and sides where the board is one.
  const bare = settings.filter((s) => s.kind === "number" && s.letter === "");
  const first = tiler === null ? bare : [tiler];
  const segmentsOfAll = settings.map(
    (s) => [s, kindOf(s).segments(s, paramConfig, cx).here] as const,
  );
  const codec = paramsCodec(
    defaultParams,
    sums === null
      ? [dims(paramConfig)]
      : [
          ...segmentsOfAll
            .filter(([s]) => first.includes(s))
            .flatMap(([, here]) => here),
          ...(tiles === null ? [] : [dims(paramConfig, TILE_SIDES.w, TILE_SIDES.h)]),
        ],
    [
      ...segmentsOfAll.filter(([s]) => !first.includes(s)).flatMap(([, here]) => here),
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
      const t = tiled(p);
      if (tiles !== null && t !== null) {
        if (tilingRefusal(t.tiling, t.d1, t.d2) !== null)
          return tilingRefusal(t.tiling, t.d1, t.d2);
        const n = tilingArea(t.tiling, t.d1, t.d2);
        if (n > tiles.area.max)
          return `The grid must hold at most ${tiles.area.max} squares.`;
        if (n < tiles.area.min)
          return `The grid must hold at least ${tiles.area.min} squares.`;
      }
      // The deal's room, on a board that is one.
      const short = room?.refusal(p) ?? null;
      if (short !== null) return `The grid is too small to place ${short}.`;
      const outside =
        (play.bounds === undefined ? null : beyond(play.bounds, p)) ??
        (full && play.dealt !== undefined ? beyond(play.dealt, p) : null);
      return outside === null ? null : `${outside}.`;
    },
    // A tiling turns, or not, by the tiling its board's choice names.
    ...(tiles === null
      ? {}
      : {
          transposeParams(p: BoardParams): BoardParams | null {
            const t = tiled(p);
            if (t === null || !turns(t.tiling)) return null;
            const q = { ...p, sizes: { ...p.sizes, [tiles.w]: t.d2, [tiles.h]: t.d1 } };
            settle(q);
            return q;
          },
        }),
  };
}

/** A Custom field holding a size, a tiling's side. */
function sideItem(
  size: string,
  kw: string,
  name: string,
  opts: Pick<ParamConfigItem<BoardParams>, "doc" | "label">,
): ParamConfigItem<BoardParams> {
  return {
    kw,
    name,
    type: "string",
    ...opts,
    bounds: { min: 0 },
    get: (p) => String(p.sizes?.[size] ?? 0),
    set: (p, v) => {
      p.sizes = { ...p.sizes, [size]: parseConfigInt(v) };
    },
  };
}
