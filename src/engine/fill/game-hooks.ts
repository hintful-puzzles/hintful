/**
 * The hooks of a fill game that are each assembled from several of its parts:
 * what its board's mode says, what its description declares, and whether it is
 * probed. `game.ts` puts them together.
 */

import { CELL, SQUARE } from "../contract/hint-words.ts";
import { HEXAGON, NO_MARKS, ONE_ROW, SQUARE_GRID } from "../contract/sections.ts";
import { givesWidth } from "../game-id/settings/number.ts";
import { byIndex, drawnAs, rulesCallouts } from "../hint/callouts.ts";
import { inHexagon } from "../solve/describe-runtime.ts";
import type { rulesOf } from "./answer.ts";
import type { Clues, FillBoard } from "./board.ts";
import { checkStatus } from "./check.ts";
import { claimSize } from "./claim-drag.ts";
import type { BornModule, FillGame } from "./game.ts";
import { type FillDeal, turnedParams } from "./game-id.ts";
import { markedSorts } from "./hint.ts";
import type { ModeBoard } from "./mode.ts";
import { type FillUi, newFillUi } from "./play.ts";
import type { probePlay } from "./probe-game.ts";
import { recordPoint } from "./record-list.ts";
import { recordPanel } from "./record-panel.ts";
import type { FillRender } from "./render.ts";
import type { rowPlay } from "./row-input.ts";
import { setPanel } from "./set-panel.ts";
import { openingStatus, statusLine } from "./status-line.ts";
import { wordPanel } from "./word-panel.ts";

type Rowed<C extends Clues<C> & object> = ReturnType<typeof rowPlay<C>> | null;

/** How the board's params turn with the screen, or why they do not; `unmarked`
 * where the player marks nothing a mistake check could read. */
export function turningOf<C>(
  deal: FillDeal,
  unmarked: boolean,
): Pick<FillGame<C>, "notApplicable" | "transposeParams"> {
  if (deal.settings.some(givesWidth))
    return {
      notApplicable: {
        transposeParams: ONE_ROW,
        ...(unmarked ? { "mistakes.find": NO_MARKS } : {}),
      },
    };
  if (deal.square === true) return { notApplicable: { transposeParams: SQUARE_GRID } };
  if (typeof deal.outline?.shape === "string" && deal.outline.shape !== "square")
    return { notApplicable: { transposeParams: HEXAGON } };
  return { transposeParams: turnedParams(deal) };
}

/** A new `Ui`: the mode's, then what the description declares of any board. */
export function newUiOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  board: ModeBoard<C>,
  counting: boolean,
  rowed: Rowed<C>,
): (b: FillBoard<C>) => FillUi {
  const { play } = module;
  return (b) => {
    const ui = board.newUi?.() ?? newFillUi();
    if (play.highlights !== undefined) ui.highlights = play.highlights.map((h) => h.on);
    board.start?.(ui, b);
    if (counting) ui.deaths = 0;
    if (play.picks !== undefined) ui.picks = [null, null];
    if (play.sets !== undefined || play.dictionary !== undefined) ui.spotItem = null;
    // The app reads a `Ui` with a pencil mode as one that takes notes.
    if (play.tie !== undefined) Object.assign(ui, { pencilMode: false, pin: null });
    // A sheared store has no cell at its top left; the cursor starts on
    // the first that is the board's.
    if (module.deal?.outline?.shape === "sheared")
      ui.cursor.x =
        Array.from({ length: b.w }, (_, x) => x).find((x) =>
          inHexagon(b.w, b.h, x, 0),
        ) ?? 0;
    return rowed?.newUi(b, ui) ?? ui;
  };
}

/** A rule's callout, which marks what a step does, drawn the hint's way: a dot
 * outlined where it sits, not on the square its index names, unless the mode's
 * hint marks a square by its index. */
export function calloutsOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  rules: ReturnType<typeof rulesOf<C>>,
  board: ModeBoard<C>,
): FillGame<C>["callouts"] {
  if (board.calloutsByIndex === true)
    return rulesCallouts(rules, { cell: byIndex(SQUARE) });
  return rulesCallouts(
    rules,
    Object.fromEntries([
      ...Object.entries(markedSorts(module)).map(([sort, { at, kind }]) => [
        sort,
        drawnAs(kind, (i: number, b: FillBoard<C>) => at(b, i)),
      ]),
      // A clue at the board is marked where its record is drawn.
      ...Object.entries(module.deal.universes).flatMap(([kind, universe]) =>
        universe === "board"
          ? [
              [
                `clue ${kind}`,
                drawnAs(CELL, (k: number, b: FillBoard<C>) => recordPoint(b.h, k)),
              ],
            ]
          : [],
      ),
    ]),
  );
}

/** The reference aid the description declares, where it declares one. A board
 * of rows has its own (`row-input.ts`). */
export function referenceOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  along: ModeBoard<C>["along"] | null,
): Pick<FillGame<C>, "reference"> {
  const { play } = module;
  if (play.dictionary?.fits !== undefined)
    return { reference: wordPanel(module, play) };
  if (play.sets !== undefined && play.alone !== undefined)
    return { reference: setPanel(module, play.sets, play.alone) };
  if (along != null && play.along?.panel !== undefined && play.list !== undefined)
    return { reference: recordPanel(module, play.list, along, play.along.panel) };
  return {};
}

/** The status line, where the board has anything to say there: the size of
 * the box a claim drag spans while one does, the stated line, then the numbers
 * not yet done, while any is left. */
export function statusbarOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  render: FillRender<C>,
  rowed: Rowed<C>,
  { counting, opening }: ReturnType<typeof probePlay<C>>,
  numbersCounted: boolean,
): Pick<FillGame<C>, "statusbarText"> {
  const { play, deal } = module;
  if (
    !numbersCounted &&
    play.status === undefined &&
    play.claims === undefined &&
    !counting &&
    rowed === null
  )
    return {};
  return {
    statusbarText: (b, ui) => {
      const left = numbersCounted ? render.numbersLeft(b) : 0;
      const size = claimSize(ui);
      return [
        ...(size === null ? [] : [size]),
        ...(play.status === undefined ? [] : [statusLine(play.status, deal, b)]),
        ...(left > 0 ? [`Clues left: ${left}`] : []),
        ...(play.check !== undefined ? checkStatus(module, b, ui.deaths ?? 0) : []),
        ...(opening
          ? openingStatus(b, module.probed?.opens as number, ui.deaths ?? 0)
          : []),
        ...(rowed === null ? [] : [rowed.status(b, ui)]),
      ].join(" · ");
    },
  };
}
