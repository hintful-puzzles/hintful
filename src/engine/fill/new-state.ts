/**
 * The board a game ID loads: its clues are the desc's, beside the params'
 * sizes beyond the grid's, on the grid the desc describes where the board is
 * a tiling.
 */

import { DESC_CONTRADICTORY, descValue } from "../contract/desc-error.ts";
import { variationsOf } from "../game-id/settings/flag.ts";
import { type GridSpace, tilingSpace } from "../solve/describe-runtime.ts";
import { boardSizeOf, type FillBoard, newBoard, paramSpaceOf } from "./board.ts";
import type { Clues } from "./clues.ts";
import { decodeDesc, glyphsIn } from "./desc.ts";
import { perValuesOf } from "./domain.ts";
import { openedRound } from "./first-deal.ts";
import type { BornModule } from "./game.ts";
import { type FillParams, givenOf, sizesOf } from "./game-id.ts";
import { settleFullNotes } from "./notes.ts";
import { unprobed } from "./probe/probe.ts";
import { noRows, rowsOf } from "./probe/row-probe.ts";
import { isAnswerOf } from "./solving.ts";
import { stateOf } from "./states.ts";
import { readTiling, tilingType } from "./tessellation.ts";

/** The desc's clues read, and the board they lay out. */
function loaded(module: BornModule, p: FillParams, desc: string) {
  const { deal } = module;
  // A tiling's desc says its grid first, which the clues are read on.
  const tiled =
    deal.tiling === undefined
      ? null
      : descValue(readTiling(tilingType(deal, p), p.w, p.h, desc));
  const sp = tiled === null ? paramSpaceOf(module, p) : tilingSpace(tiled.grid);
  const sizes = sizesOf(p);
  const given = givenOf(deal, p);
  const state = stateOf(module);
  const plain = deal.parts === undefined && state?.noSquares !== true;
  const read = descValue(
    decodeDesc(deal, sp, module.clueMax, tiled?.clues ?? desc, {
      grown: module.growBy?.(sp, sizes) ?? null,
      variations: variationsOf(p),
      values: perValuesOf(module, sp, given),
      sizes,
      glyphs: glyphsIn(module, sp, given),
      squares: plain ? null : { w: p.w, h: p.h },
    }),
  );
  const size = boardSizeOf(module, p);
  const dealt = {
    ...read.clues,
    ...module.spelled?.(sp, read.clues),
    ...given,
    ...read.counts,
    ...unprobedKind(module, sp),
  };
  const board = newBoard(module, size.w, size.h, dealt, variationsOf(p), tiled?.grid);
  return { board, read };
}

/** A probed kind as a board loads: no desc writes one, the player's probes
 * reveal it. */
function unprobedKind(module: BornModule, sp: GridSpace): Clues {
  const { probed } = module;
  if (probed === undefined) return {};
  const rows = rowsOf(module);
  return { [probed.kind]: rows ? noRows(rows) : unprobed(probed, sp) };
}

/** `board` holding the answer `held` its desc gives. An answer breaking a
 * rule, or a clue the desc also gives, is no board's, and nor is one dealt
 * round a cell that does not open its neighbors. */
function holding(
  module: BornModule,
  board: FillBoard,
  held: Int16Array,
  first: number | null,
): FillBoard {
  if (first === null) {
    if (isAnswerOf(module, board, held)) return { ...board, held };
  } else {
    const opened = openedRound(module, board, held, first);
    if (opened !== null) return opened;
  }
  return descValue<FillBoard>({ ok: false, error: DESC_CONTRADICTORY });
}

export function newStateOf(
  module: BornModule,
): (p: FillParams, desc: string) => FillBoard {
  return (p: FillParams, desc: string): FillBoard => {
    const { board, read } = loaded(module, p, desc);
    if (read.undealt !== null) return { ...board, undealt: read.undealt };
    if (read.held !== null) return holding(module, board, read.held, read.first);
    const state = stateOf(module);
    if (state?.settle !== undefined) return state.settle(module, board, board);
    // Full notes leave out what the givens rule out from the start.
    return module.play.fullNotes === true
      ? settleFullNotes(module, board, board)
      : board;
  };
}
