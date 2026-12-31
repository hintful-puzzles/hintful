/**
 * The hooks of a fill game that are each assembled from several of its parts:
 * what its board's mode says, what its description declares, and whether it is
 * probed. `game.ts` puts them together.
 */

import { CELL, SQUARE } from "../contract/hint-words.ts";
import { HEXAGON, NO_MARKS, ONE_ROW, SQUARE_GRID } from "../contract/sections.ts";
import { givesWidth } from "../game-id/settings/number.ts";
import { byIndex, drawnAs, rulesCallouts } from "../hint/callouts.ts";
import { turnsOver } from "../solve/describe-runtime/outline.ts";
import { inHexagon } from "../solve/describe-runtime.ts";
import type { AnswerReading, rulesOf } from "./answer.ts";
import type { FillBoard } from "./board.ts";
import { checkStatus } from "./check.ts";
import { claimSize } from "./claim-drag.ts";
import { extrasOf } from "./extras.ts";
import type { BornModule, FillGame } from "./game.ts";
import { type FillDeal, turnedParams } from "./game-id.ts";
import { markedSorts } from "./hint.ts";
import { countOf, leftSaid } from "./left.ts";
import type { ModeBoard } from "./mode.ts";
import { type FillUi, newFillUi, panelLights } from "./play.ts";
import type { probePlay } from "./probe-game.ts";
import { recordPoint } from "./record-list.ts";
import { recordPanel } from "./record-panel.ts";
import type { FillRender } from "./render.ts";
import type { rowPlay } from "./row-input.ts";
import { setPanel } from "./set-panel.ts";
import { openingStatus, statusLine } from "./status-line.ts";
import { wordPanel } from "./word-panel.ts";

type Rowed = ReturnType<typeof rowPlay> | null;

/** How the board's params turn with the screen, or why they do not; `unmarked`
 * where the player marks nothing a mistake check could read. */
export function turningOf(
  deal: FillDeal,
  unmarked: boolean,
): Pick<FillGame, "notApplicable" | "transposeParams"> {
  if (deal.settings.some(givesWidth))
    return {
      notApplicable: {
        transposeParams: ONE_ROW,
        ...(unmarked ? { "mistakes.find": NO_MARKS } : {}),
      },
    };
  if (deal.square === true) return { notApplicable: { transposeParams: SQUARE_GRID } };
  const shape = deal.outline?.shape;
  if (typeof shape === "string" && !turnsOver(shape))
    return { notApplicable: { transposeParams: HEXAGON } };
  return { transposeParams: turnedParams(deal) };
}

/** A new `Ui`: the mode's, then what the description declares of any board. */
export function newUiOf(
  module: BornModule,
  board: ModeBoard,
  counting: boolean,
  rowed: Rowed,
): (b: FillBoard) => FillUi {
  const { play } = module;
  const extras = extrasOf(play);
  return (b) => {
    const ui = board.newUi?.() ?? newFillUi();
    if (play.highlights !== undefined) ui.highlights = play.highlights.map((h) => h.on);
    board.start?.(ui, b);
    if (counting) ui.deaths = 0;
    for (const extra of extras) extra.start?.(ui);
    if (panelLights(play)) ui.spotItem = null;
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
export function calloutsOf(
  module: BornModule,
  rules: ReturnType<typeof rulesOf>,
  board: ModeBoard,
): FillGame["callouts"] {
  if (board.calloutsByIndex === true)
    return rulesCallouts(rules, { cell: byIndex(SQUARE) });
  return rulesCallouts(
    rules,
    Object.fromEntries([
      ...Object.entries(markedSorts(module)).map(([sort, { at, kind }]) => [
        sort,
        drawnAs(kind, (i: number, b: FillBoard) => at(b, i)),
      ]),
      // A clue at the board is marked where its record is drawn.
      ...Object.entries(module.deal.universes).flatMap(([kind, universe]) =>
        universe === "board"
          ? [
              [
                `clue ${kind}`,
                drawnAs(CELL, (k: number, b: FillBoard) => recordPoint(b.h, k)),
              ],
            ]
          : [],
      ),
    ]),
  );
}

/** The reference aid the description declares, where it declares one. A board
 * of rows has its own (`row-input.ts`). */
export function referenceOf(
  module: BornModule,
  along: ModeBoard["along"] | null,
): Pick<FillGame, "reference"> {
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
 * the box a claim drag spans while one does, the stated line, then what is
 * left to do. */
export function statusbarOf(
  module: BornModule,
  render: FillRender,
  reading: AnswerReading,
  rowed: Rowed,
  { counting, opening }: ReturnType<typeof probePlay>,
  numbersCounted: boolean,
): Pick<FillGame, "statusParts"> {
  const { play, deal } = module;
  const count = countOf(module, reading, numbersCounted ? render.numbersLeft : null);
  if (
    count === null &&
    play.status === undefined &&
    play.claims === undefined &&
    !counting &&
    rowed === null
  )
    return {};
  return {
    statusParts: (b, ui) => {
      const size = claimSize(ui);
      return [
        ...(size === null ? [] : [size]),
        ...(play.status === undefined ? [] : [statusLine(play.status, deal, b)]),
        ...(count === null ? [] : leftSaid(module, reading, count, b)),
        ...(play.check !== undefined ? checkStatus(module, b, ui.deaths ?? 0) : []),
        ...(opening
          ? openingStatus(b, module.probed?.opens as number, ui.deaths ?? 0)
          : []),
        ...(rowed === null ? [] : [rowed.status(b, ui)]),
      ];
    },
  };
}
