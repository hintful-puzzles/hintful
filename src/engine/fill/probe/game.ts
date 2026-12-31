/**
 * What a board that is probed, or checked, adds to the fill game beyond its
 * input and its drawing: the deal that waits for the first probe and the desc
 * that probe gives the board (`first-deal.ts`), the count of wrong checks and
 * deaths, and on a dead board the clock held and the blink of the death.
 */

import {
  type DealHooks,
  type Game,
  UI_UPDATE,
  type UiUpdate,
} from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { lossCodec } from "../../input/loss-count.ts";
import type { RandomState } from "../../random/index.ts";
import { LOSS_BLINK_S } from "../../render/win-wave.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import { dealFill } from "../deal.ts";
import { dealsAtProbe, encodeDesc } from "../desc.ts";
import { dealRound, seedDesc } from "../first-deal.ts";
import type { BornModule } from "../game.ts";
import type { FillParams } from "../game-id.ts";
import { applyMove, type FillMove } from "../notes.ts";
import type { FillUi } from "../play.ts";
import type { FillDrawState } from "../render.ts";

type Reads = (
  b: FillBoard,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  button: number,
) => FillMove | null | UiUpdate;

export function probePlay(
  module: BornModule,
  /** The input of a board's squares, before anything here. */
  reads: Reads,
) {
  const { play, deal } = module;
  const opens = module.probed?.opens ?? null;
  // The first probe of a board dealt at it carries the answer it deals.
  const deferred = dealsAtProbe(deal);
  const dealing: Reads = !deferred
    ? reads
    : (b, ui, ds, p, button) => {
        const made = reads(b, ui, ds, p, button);
        if (b.undealt === null || made === null || made === UI_UPDATE) return made;
        if (!("probe" in made) || made.probe === undefined) return made;
        return { ...made, deal: dealRound(module, deal, b, made.probe[0]) };
      };
  /** Whether the board's wrong moves are counted on the `Ui`. */
  const counting = play.check !== undefined || opens !== null;
  /** The input, each wrong check or death of the player's counted on the
   * `Ui`: a board's history takes one back, and the count stays. A dead board
   * takes no move until it is undone. */
  const interpretMove: Reads = !counting
    ? dealing
    : (b, ui, ds, p, button) => {
        if (b.dead !== null) return null;
        const made = dealing(b, ui, ds, p, button);
        if (made === null || made === UI_UPDATE) return made;
        if (isLoss(module, b, made, opens !== null)) ui.deaths = (ui.deaths ?? 0) + 1;
        return made;
      };
  const hooks: Pick<
    Game<FillParams, FillBoard, FillMove, FillUi>,
    "newDesc" | "uiCodec" | "flashLength"
  > = {
    // An answer dealt at the first probe is not drawn yet.
    newDesc: deferred
      ? (p: FillParams, rs: RandomState) => ({ desc: seedDesc(module, deal, p, rs) })
      : (p: FillParams, rs: RandomState) => dealFill(module, deal, p, rs),
    ...(counting ? { uiCodec: lossCodec } : {}),
    // The move that kills a board blinks it: a death is no status, so the
    // engine cannot see it.
    ...(opens !== null
      ? {
          flashLength: (a: FillBoard, b: FillBoard, dir: number) =>
            dir > 0 && a.dead === null && b.dead !== null ? LOSS_BLINK_S : 0,
        }
      : {}),
  };
  const dealHooks = dealHooksOf(module, opens !== null);
  return { interpretMove, hooks, dealHooks, counting, opens };
}

/** Whether `made` is a wrong check of `b`, or a probe that kills it. */
function isLoss(
  module: BornModule,
  b: FillBoard,
  made: FillMove,
  opening: boolean,
): boolean {
  if ("check" in made) return applyMove(module, b, made).checked !== "right";
  return "probe" in made && opening && applyMove(module, b, made).dead !== null;
}

function dealHooksOf(module: BornModule, opening: boolean): DealHooks<FillBoard> {
  const { deal } = module;
  return {
    // Once probed, a board dealt at its first probe is named by its answer
    // and that cell; before it, by what it is dealt from.
    ...(dealsAtProbe(deal)
      ? {
          supersededDesc: (b: FillBoard) =>
            b.first === null
              ? null
              : encodeDesc(module, deal, spaceOf(module, b), b.dealt, {
                  squares: { w: b.w, h: b.h },
                  answer: b.held,
                  first: b.first,
                }),
        }
      : {}),
    // Nobody is playing a dead board.
    ...(opening ? { timerHolds: (b: FillBoard) => b.dead !== null } : {}),
  };
}
