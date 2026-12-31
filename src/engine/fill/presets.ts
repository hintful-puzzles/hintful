/**
 * A born fill game's presets: its params, the board it opens on and the menu
 * of its boards, from what the description's `play` lists.
 */

import { presetBoards } from "../game-id/board-menu.ts";
import { putOnByRuleset } from "../game-id/only.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { BornModule } from "./game.ts";
import {
  type FillParams,
  type FillPreset,
  fillParams,
  presetParams,
  sizesOf,
} from "./game-id.ts";

/** Whether params `p` are of the size of the board `b`. */
const isBoard = (p: FillParams, b: FillPreset): boolean =>
  p.w === b.w &&
  p.h === b.h &&
  Object.entries(b.sizes ?? {}).every(([n, v]) => p.sizes?.[n] === v) &&
  (b.tally === undefined || p.tally?.length === b.tally);

export function fillPresets(module: BornModule) {
  const { deal, menu } = module;
  const defaultParams = (): FillParams => presetParams(deal, menu.default);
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
      menu.boards.find((b) => isBoard(p, b))?.settings?.[id] ??
      presetParams(deal, { w: p.w, h: p.h }).settings?.[id] ??
      0,
  );
  const paramsOf = (b: FillPreset): FillParams =>
    putOnByRuleset(params.paramConfig, presetParams(deal, b));
  return {
    defaultParams,
    params,
    menu: presetBoards(menu, paramsOf, params.encodeParams),
  };
}
