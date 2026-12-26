/**
 * A born fill game's presets: its params, the board it opens on and the menu
 * of its boards, from what the description's `play` lists.
 */

import type { PresetBoards } from "../contract/game.ts";
import { putOnByRuleset } from "../game-id/only.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { BornModule } from "./game.ts";
import { type FillParams, fillParams, sizesOf, startSettings } from "./game-id.ts";
import type { TallyPreset } from "./params/tally.ts";

type Size = { readonly w: number; readonly h: number };

/** A preset board: its size, and the settings it names, the tally by its
 * size, its counts the size's default. */
export type Board = Size & TallyPreset;

/** The preset menu beside its grid of boards. */
export type FillMenu = {
  readonly default?: Board;
  /** The tier the default board is dealt at, where it is not the first the
   * menu offers it at. */
  readonly defaultTier?: number;
  readonly tiers: readonly (Board & {
    readonly first: number;
    readonly last: number;
  })[];
  /** The tiers between a board's first and last the menu leaves out. */
  readonly skips?: readonly (Board & { readonly tiers: readonly number[] })[];
  readonly variants: readonly (Board & {
    readonly variations: readonly string[];
    readonly diff: number;
  })[];
  /** The boards a name of their own calls (`play.boardNames`). */
  readonly names?: readonly (Board & { readonly name: string })[];
  /** The boards of the "More..." section. */
  readonly more?: readonly (Board & {
    readonly variations: readonly string[];
    readonly diff: number;
  })[];
};

/** Whether params `p` are those of the board `b`. */
const isBoard = (p: FillParams, b: Board): boolean =>
  p.w === b.w &&
  p.h === b.h &&
  Object.entries(b.sizes ?? {}).every(([n, v]) => p.sizes?.[n] === v) &&
  (b.tally === undefined || p.tally?.length === b.tally);

export function fillPresets(module: BornModule) {
  const { deal, boards } = module;
  const byDefault = module.menu?.default ?? boards[0];
  // A board gives each setting as it names it, else at its default.
  const sized = (
    board: Board,
    diff = 0,
    variations: readonly string[] = [],
  ): FillParams =>
    startSettings(
      deal,
      {
        w: board.w,
        h: board.h,
        diff,
        ...(variations.length === 0 ? {} : { variations }),
      },
      board,
    );
  // The default board is dealt at the first tier the menu offers it at,
  // unless the description names another, so a menu that starts a board above
  // Easy never opens on a board it hides.
  const defaultTier =
    module.menu?.defaultTier ??
    module.menu?.tiers.find((b) => isBoard(sized(byDefault), b))?.first ??
    0;
  const defaultParams = (): FillParams => sized(byDefault, defaultTier);
  const params = fillParams(
    deal,
    module.tiers,
    defaultParams,
    module.bounds,
    {
      noBoard: (p, setting) =>
        module.noBoard?.(describedSpace([], p.w, p.h), sizesOf(p), setting) ?? false,
      unreached: (p, values, entry) =>
        module.unreached?.(describedSpace([], p.w, p.h), values, entry) ?? false,
    },
    // A preset's setting where the board is one, else the setting's default.
    (p, id) =>
      boards.find((b) => isBoard(p, b))?.settings?.[id] ??
      sized({ w: p.w, h: p.h }).settings?.[id] ??
      0,
  );
  const boardTiers = module.menu?.tiers ?? [];
  const variants = module.menu?.variants ?? [];
  const skips = module.menu?.skips ?? [];
  const more = module.menu?.more ?? [];
  const atTier = (list: typeof variants): FillParams[] =>
    list.map(({ variations, diff, ...board }) => sized(board, diff, variations));
  const names = new Map(
    (module.menu?.names ?? []).map(({ name, ...board }) => [
      params.encodeParams(sized(board), true),
      name,
    ]),
  );
  const menu: PresetBoards<FillParams> = {
    boards: boards.map((b) => putOnByRuleset(params.paramConfig, sized(b))),
    ...(names.size === 0
      ? {}
      : {
          title: (p: FillParams) => names.get(params.encodeParams(p, true)) ?? null,
        }),
    ...(boardTiers.length === 0
      ? {}
      : {
          tiers: (p: FillParams) => {
            const got = boardTiers.find((b) => isBoard(p, b));
            return got === undefined ? null : [got.first, got.last];
          },
        }),
    ...(skips.length === 0
      ? {}
      : { skips: (p: FillParams) => skips.find((b) => isBoard(p, b))?.tiers ?? [] }),
    ...(variants.length === 0 ? {} : { variants: atTier(variants) }),
    ...(more.length === 0 ? {} : { more: atTier(more) }),
  };
  return { defaultParams, params, menu };
}
