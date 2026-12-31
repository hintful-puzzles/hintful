/**
 * The preset menu a description states, as its compiled module holds it, and
 * the `Game.menu` it is: which boards, the tiers and the name each is offered
 * by, and the board the game opens on. `preset-grid.ts` lays the lines out.
 */

import type { PresetBoards } from "../contract/game.ts";
import type { BoardParams, PresetSettings, SettingKind } from "./settings/setting.ts";

/** A board as a menu states it: its size, and what it names of its settings. */
export interface StatedBoard extends PresetSettings {
  readonly w: number;
  readonly h: number;
  /** The variations it has on, where it has any. */
  readonly variations?: readonly string[];
  /** Its tier's index, where that is not the first. */
  readonly diff?: number;
}

/** How a board of the grid is offered. */
interface Offer {
  /** The first and last tier, where that is not every one. */
  readonly tiers?: readonly [first: number, last: number];
  /** The tiers between those the menu leaves out. */
  readonly skips?: readonly number[];
  /** What the menu calls it, in place of its params' words. */
  readonly named?: string;
}

/** A game's menu, `B` a board that may state more than any game's does. */
export interface StatedMenu<B extends StatedBoard = StatedBoard> {
  /** The grid's boards, smallest first. */
  readonly boards: readonly (B & Offer)[];
  /** The board the game opens on. */
  readonly default: B;
  /** The boards after the grid, as they stand. */
  readonly variants?: readonly B[];
  /** The boards of the "More..." section. */
  readonly more?: readonly B[];
}

/** The params of `board`: each of `settings` as it names it, else at its
 * default. */
export function startParams<S>(
  settings: readonly S[],
  kindOf: (s: S) => SettingKind<S>,
  board: StatedBoard,
): BoardParams {
  const { w, h, diff = 0, variations = [] } = board;
  const p: BoardParams = {
    w,
    h,
    diff,
    ...(variations.length === 0 ? {} : { variations }),
  };
  for (const s of settings) kindOf(s).start(s, p, board);
  return p;
}

/** The `Game.menu` that `menu` states, `paramsOf` a board's params and
 * `encode` a full ID's. */
export function presetBoards<B extends StatedBoard, P>(
  menu: StatedMenu<B>,
  paramsOf: (board: B) => P,
  encode: (p: P, full: boolean) => string,
): PresetBoards<P> {
  const boards = menu.boards.map(paramsOf);
  const offers = new Map(
    boards.map((p, i): [string, Offer] => [encode(p, true), menu.boards[i]]),
  );
  const offerOf = (p: P): Offer | null => offers.get(encode(p, true)) ?? null;
  const states = (key: keyof Offer) => menu.boards.some((b) => b[key] !== undefined);
  return {
    boards,
    ...(states("tiers") ? { tiers: (p: P) => offerOf(p)?.tiers ?? null } : {}),
    ...(states("skips") ? { skips: (p: P) => offerOf(p)?.skips ?? [] } : {}),
    ...(states("named") ? { title: (p: P) => offerOf(p)?.named ?? null } : {}),
    ...(menu.variants === undefined ? {} : { variants: menu.variants.map(paramsOf) }),
    ...(menu.more === undefined ? {} : { more: menu.more.map(paramsOf) }),
  };
}
