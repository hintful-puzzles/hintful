/**
 * The hint of a board opened a square at a time: the fill walk's firings, a
 * square proved safe asked for as a probe, and what each opens read by the
 * firings after it (`dig.ts`). This adds what no firing says: the first probe
 * of a board with no answer yet, and the refusal on a dead one.
 *
 * **The player's marks are no premise.** The walk reads the opened squares
 * alone, so a marked square counts once a firing proves it, and a mark placed
 * by a lucky guess teaches nothing.
 */

import {
  type HintStep,
  type HintTrackVerdict,
  narratedStep,
} from "../../contract/game.ts";
import { markedDeadEnd } from "../../contract/hint-refusal.ts";
import { CELL } from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { undoWords } from "../../hint/callouts.ts";
import { statedSentence } from "../../hint/stated.ts";
import type { FillBoard, LadderedFillModule } from "../board.ts";
import { dealRound } from "../first-deal.ts";
import type { FillDeal } from "../game-id.ts";
import type { FiringFillHint } from "../hint/described-firing-hint.ts";
import type { FillHintHooks } from "../hint.ts";
import { applyMove, type FillMove } from "../notes.ts";

/** The rung of the step that opens a board's first square. */
const FIRST = "first";

type Step = HintStep<FillMove, FiringFillHint, string>;

/** The square to open first: the middle one, or the first after it with no
 * mark on it. */
function firstDug(board: FillBoard): number {
  const cells = board.values.length;
  const middle = (board.h >> 1) * board.w + (board.w >> 1);
  let at = middle;
  while (board.values[at] !== 0 && (at + 1) % cells !== middle) at = (at + 1) % cells;
  return at;
}

export function digHint(
  module: LadderedFillModule,
  deal: FillDeal,
  ladder: FillHintHooks,
): FillHintHooks {
  const probed = need(module.probed, "the probed kind of a board dug");
  const says = probed.dug;
  if (says === undefined) throw new Error("dig hint: the module says nothing");
  const opens = need(probed.opens, "the value an opened square takes");
  const deadSaid = undoWords<FillBoard>();

  /** The squares a probe step asks to be opened, or `null` of another step. */
  const asked = (step: Step): readonly number[] | null =>
    "probe" in step.move ? (step.move.probe ?? null) : null;

  // A probe's squares open by their answer and not by the walk, which judges
  // a placement, so no move is judged.
  const { judgeMove: _judged, ...walked } = ladder;

  return {
    ...walked,
    rungs: [...ladder.rungs, FIRST],
    plan(board) {
      if (board.dead !== null)
        return markedDeadEnd(deadSaid(says.dead, board.dead, board, board));
      if (board.undealt === null) return ladder.plan(board);
      const at = firstDug(board);
      const pointOf = (c: number): Point => ({
        x: c % board.w,
        y: Math.floor(c / board.w),
      });
      const point = pointOf(at);
      const words = statedSentence(
        says.first,
        {
          kind: CELL,
          at: pointOf,
          ring: [point],
          marks: {},
          terms: {},
          value: String,
        },
        null,
        null,
      );
      return {
        ok: true,
        steps: [
          narratedStep({
            move: { probe: [at], deal: dealRound(module, deal, board, at) },
            rung: FIRST,
            words,
            highlights: { targets: [{ ...point, value: opens }], strand: [] },
          }),
        ],
      };
    },
    // What a probe opens beside the square asked is the board's doing, so a
    // probe step is followed by which of its squares are open, not by what
    // the move changed.
    keepTrack(m, step, board): HintTrackVerdict {
      const squares = asked(step);
      if (squares === null) return ladder.keepTrack(m, step, board);
      if (!("probe" in m)) return "off";
      const after = applyMove(module, board, m);
      const left = squares.filter((c) => after.values[c] !== opens);
      if (after.dead !== null || left.length === squares.length) return "off";
      if (left.length === 0) return "completed";
      Object.assign(step, ladder.refreshStep(step, after));
      return "onTrack";
    },
    // The first probe's step has no firing to narrow: it is one square.
    refreshStep(step, board) {
      if (step.rung !== FIRST) return ladder.refreshStep(step, board);
      return board.undealt === null ? null : step;
    },
  };
}
