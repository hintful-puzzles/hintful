/** What a board of linked chains (`play.follow`) keeps: each square's number,
 * derived from its links and the numbers it showed before. */

import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, layerPlayed } from "../state.ts";
import { settleFollow } from "./follow.ts";

export const followState = {
  name: "follow",
  claims: (module) => hasModeKey("follow", module),
  fresh: (_module, _sp, board) => new Int32Array(board.w * board.h),
  // The letters a chain wears are what it wore before, so no link gives them.
  played: layerPlayed("numbers"),
  // A square with one square to link to is the player's to link; only one
  // that links nowhere is held from the start.
  holds: (module, sp, dealt, c, only) => module.toOf?.(sp, dealt, c, only) === -1,
  settle: settleFollow,
  // Each read of a chain still open throws, and the check took 7 of 10 parts
  // of Signpost's 6x8 Unreasonable deal to close 151 of 8,341 stuck positions
  // (2026-12-13).
  openThrows: true,
} satisfies BoardState<Int32Array>;
