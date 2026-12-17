/**
 * The board a game ID loads: its clues are the desc's, beside the params'
 * sizes beyond the grid's, on the grid the desc describes where the board is
 * a tiling.
 */

import { DESC_CONTRADICTORY, descValue } from "../contract/desc-error.ts";
import { variationsOf } from "../game-id/settings/flag.ts";
import { tilingSpace } from "../solve/describe-runtime.ts";
import {
  boardSizeOf,
  type Clues,
  type FillBoard,
  newBoard,
  paramSpaceOf,
} from "./board.ts";
import { decodeDesc, glyphsIn } from "./desc.ts";
import { perValuesOf } from "./domain.ts";
import { openedRound } from "./first-deal.ts";
import { settleFollow } from "./follow/follow.ts";
import type { BornModule } from "./game.ts";
import { type FillParams, givenOf, sizesOf } from "./game-id.ts";
import { settleFullNotes } from "./notes.ts";
import { unprobed } from "./probe.ts";
import { noRows, rowsOf } from "./row-probe.ts";
import { isAnswerOf } from "./solving.ts";
import { readTiling, tilingType } from "./tessellation.ts";

export function newStateOf<C extends Clues<C> & object>(
  module: BornModule<C>,
): (p: FillParams, desc: string) => FillBoard<C> {
  const { play, deal } = module;
  // The board's clues are the desc's, beside the params' sizes beyond the
  // grid's.
  return (p: FillParams, desc: string): FillBoard<C> => {
    const size = boardSizeOf(module, p);
    // A tiling's desc says its grid first, which the clues are read on.
    const tiled =
      deal.tiling === undefined
        ? null
        : descValue(readTiling(tilingType(deal, p), p.w, p.h, desc));
    const sp = tiled === null ? paramSpaceOf(module, p) : tilingSpace(tiled.grid);
    const sizes = sizesOf(p);
    const grown = module.growBy?.(sp, sizes) ?? null;
    const given = givenOf(deal, p) as C;
    const { clues, held, first, undealt, counts } = descValue(
      decodeDesc<C>(deal, sp, module.clueMax, tiled?.clues ?? desc, {
        grown,
        variations: variationsOf(p),
        values: perValuesOf(module, sp, given),
        sizes,
        glyphs: glyphsIn(module, sp, given),
        squares:
          deal.parts === undefined && play.turns === undefined
            ? null
            : { w: p.w, h: p.h },
      }),
    );
    const rows = rowsOf(module);
    const board = newBoard<C>(
      module,
      size.w,
      size.h,
      {
        ...clues,
        ...module.spelled?.(sp, clues),
        ...givenOf(deal, p),
        ...counts,
        // No desc writes a probed kind: the player's probes reveal it.
        ...(module.probed === undefined
          ? {}
          : {
              [module.probed.kind]: rows ? noRows(rows) : unprobed(module.probed, sp),
            }),
      },
      variationsOf(p),
      tiled?.grid,
    );
    if (undealt !== null) return { ...board, undealt };
    if (held !== null) {
      // An answer breaking a rule, or a clue the desc also gives, is no
      // board's, and nor is one dealt round a cell that does not open its
      // neighbors.
      const holding =
        first === null
          ? isAnswerOf(module, board, held)
            ? { ...board, held }
            : null
          : openedRound(module, board, held, first);
      return holding ?? descValue({ ok: false, error: DESC_CONTRADICTORY });
    }
    if (play.follow !== undefined) return settleFollow(module, board, board);
    // Full notes leave out what the givens rule out from the start.
    return module.play?.fullNotes === true
      ? settleFullNotes(module, board, board)
      : board;
  };
}
