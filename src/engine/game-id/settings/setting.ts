/**
 * What a kind of setting is: a setting the params give (`settings:` in a
 * description), its Custom fields, its place in the params, the boards it
 * refuses, and the value a preset board starts it at. A kind any board may
 * have is one module of this folder and one line of `settings.ts`' registry;
 * a kind only one sort of board can use is that board's own.
 */

import type { ParamConfigItem } from "../../contract/game.ts";
import type { ParamsSegment } from "../params-codec.ts";

/** What the params of any game born from its description hold. A board
 * whose params hold more extends it with optional fields alone, so a kind
 * here reads that board's params and that board's kinds read these. */
export interface BoardParams {
  w: number;
  h: number;
  diff: number;
  /** The variations on, by name, in the settings' order; absent where none
   * is, as on every board of a game with none. */
  variations?: readonly string[];
  /** The sizes beyond the grid's, by name, in a game whose params give any;
   * absent in any other. */
  sizes?: Readonly<Record<string, number>>;
  /** The settings only the deal reads, by id, in a game that has any; absent
   * in any other. */
  settings?: Readonly<Record<string, number>>;
}

/** What every setting has: its name, which a deal key that reads it names
 * and a board's variations or sizes hold where it gives one, and where the
 * params write it, after the size or after the tier. */
export interface SettingBase {
  readonly id: string;
  readonly after?: "tier";
}

/** A setting of any kind, a board's own included: each kind's module says
 * which are its own. */
export interface AnySetting extends SettingBase {
  readonly kind: string;
}

/** What the settings read of a game's deal. */
export interface SettingDeal {
  /** Whether the grid is as high as it is wide, so one size gives both. */
  readonly square?: true;
  /** Where the board is a tiling, the size choice saying which: the kind of
   * board, which every board's name says. */
  readonly tiling?: { readonly by: string };
  /** The settings the params give, in their order. */
  readonly settings: readonly AnySetting[];
}

/** A setting's Custom field. */
export interface SettingField {
  readonly kw: string;
  readonly name: string;
  readonly doc: string;
}

/** What a kind reads beside its setting. */
export interface SettingContext {
  readonly deal: SettingDeal;
  readonly tiers: readonly string[];
  /** The value setting `id` has on a board of `p`'s size unless it says
   * otherwise: a preset's own, else the setting's default. A board's name
   * says a setting only where it differs. */
  usual(p: BoardParams, id: string): number;
  /** What a refusal calls a board's size: `6x6` on a grid, a list's length
   * by its setting's words, or nothing where the length is fixed. */
  size(p: BoardParams): string;
}

/** What a refusal calls board `p`, of `kind` where it names one: its size,
 * the kind and "puzzle" (`6x6 Tetrahedron puzzle`). */
export const puzzleWords = (cx: SettingContext, p: BoardParams, kind = ""): string =>
  [cx.size(p), kind, "puzzle"].filter((w) => w !== "").join(" ");

/** A grid's size as a refusal says it. */
export const gridSize = (p: BoardParams): string => `${p.w}x${p.h}`;

/** A preset board, as the settings start from it: the sizes and the deal
 * settings it names. */
export interface PresetSettings {
  readonly sizes?: Readonly<Record<string, number>>;
  readonly settings?: Readonly<Record<string, number>>;
}

/** A kind of setting, `S` its entry in the deal's `settings`. */
export interface SettingKind<S> {
  /** Its Custom fields, in the dialog's order. */
  items(s: S, cx: SettingContext): ParamConfigItem<BoardParams>[];
  /** Its segments of the params, where it stands, and any written last of
   * all. */
  segments(
    s: S,
    config: readonly ParamConfigItem<BoardParams>[],
    cx: SettingContext,
  ): {
    readonly here: ParamsSegment<BoardParams>[];
    readonly last?: ParamsSegment<BoardParams>;
  };
  /** Sets it on `p`, a preset board's params, as `board` names it, or at its
   * default. */
  start(s: S, p: BoardParams, board: PresetSettings): void;
}

/** A setting of any of `Kinds`, a registry of kinds by their `kind`. */
export type SettingIn<Kinds> = {
  [K in keyof Kinds]: Kinds[K] extends SettingKind<infer S> ? S : never;
}[keyof Kinds];

/** The deal setting `id`'s value on `p`, `fallback` where `p` names none. */
export const dealValue = (p: BoardParams, id: string, fallback: number): number =>
  p.settings?.[id] ?? fallback;

/** Sets the deal setting `id` of `p` to `v`. */
export function setDealValue(p: BoardParams, id: string, v: number): void {
  p.settings = { ...p.settings, [id]: v };
}
