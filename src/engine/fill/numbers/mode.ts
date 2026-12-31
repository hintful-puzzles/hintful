/** A board of numbers, typed into (`play.numbers`), on the grid's squares or,
 * where its cells are parts (`deal.parts`), on those. */

import type { Point } from "../../contract/types.ts";
import { newCursor } from "../../input/pointer.ts";
import { band } from "../band/extra.ts";
import { notesDealtFull } from "../board.ts";
import { drawnOf } from "../extra.ts";
import { linesDrawn } from "../extras.ts";
import {
  type FillMode,
  type ModeBoard,
  type ModeContext,
  type ModeInputs,
  withoutDrag,
} from "../mode.ts";
import type { PartsAim } from "../parts/aim.ts";
import { newFillUi } from "../play.ts";
import { type FillDrawState, type FillRender, fillRender } from "../render.ts";
import { interpretOnView, toView, viewOf } from "../view.ts";
import { type NumberInput, numberInput, typedUi } from "./numbers.ts";

function typedInputs(cx: ModeContext, typed: NumberInput<FillDrawState>): ModeInputs {
  const linesOf = linesDrawn(cx.module.play);
  return {
    ...(typed.targetVerbs === null ? {} : { targetVerbs: typed.targetVerbs }),
    interpretMove: (b, ui, ds, p: Point, button: number) =>
      interpretOnView(b, linesOf(b, ui), (v) =>
        typed.interpretMove(v, ui, ds as FillDrawState, p, button),
      ),
    // A board of features types nothing: its notes are its slots'.
    input:
      cx.module.play.numbers?.features === undefined
        ? { requestKeys: (p, board) => typed.requestKeys(p, board) }
        : { notesWithoutMode: true },
  };
}

/** Where the render puts what the input of a typed board presses besides its
 * squares. */
function sitesOf(
  { module }: ModeContext,
  render: FillRender,
  aimed: PartsAim<FillDrawState> | null,
) {
  return {
    clues: {
      partClue: render.partClueBox,
      slotKinds: module.slotClues ?? [],
      marginKinds: module.valueMargins ?? [],
    },
    recordPoint: render.recordPoint,
    ...(module.play.numbers?.features === undefined
      ? {}
      : {
          features: {
            slotsOf: render.featureSlots,
            lettersOf: render.featureLetters,
            band: drawnOf(render.extras ?? [], band),
          },
        }),
    ...(aimed === null ? {} : { parts: aimed }),
    keySwatch: render.keySwatch,
  };
}

/** The typed board drawn by `drawn`, aimed at its parts where `parts` gives
 * them. */
export function typedBoard(
  cx: ModeContext,
  drawn: (previewed: Parameters<typeof fillRender>[2]) => FillRender,
  parts: ((render: FillRender) => PartsAim<FillDrawState>) | null,
): ModeBoard {
  const { module } = cx;
  const { play } = module;
  const render: FillRender = cx.decorate(
    drawn((b, ui) => typed?.previewed(b, ui) ?? b),
  );
  const aimed = parts?.(render) ?? null;
  const typed: NumberInput<FillDrawState> = numberInput(
    module,
    render.origin,
    render.gap,
    sitesOf(cx, render, aimed),
  );
  const linesOf = linesDrawn(play);
  const keysActAt = aimed?.keysActAt ?? typed.keysActAt ?? null;
  return {
    render,
    inputs: typedInputs(cx, typed),
    newUi: () => typedUi(newFillUi(), play, notesDealtFull(module)),
    start(ui) {
      if (module.answerSort !== "edge") return;
      ui.cursor = newCursor(1, 1);
      withoutDrag(ui);
    },
    gesture(b, ui, ds, move) {
      // On a board in an order, the step is shown where its view draws it.
      const lines = linesOf(b, ui);
      return lines === null
        ? typed.gesture(b, ui, ds, move)
        : typed.gesture(viewOf(b, lines), ui, ds, toView(b, lines, move));
    },
    ...(keysActAt === null ? {} : { keysActAt }),
    along: typed.along,
    done: typed.done,
  };
}

export const numbers: FillMode = {
  name: "numbers",
  claims: (module) => module.play.numbers !== undefined,
  build: (cx) =>
    typedBoard(cx, (previewed) => fillRender(cx.module, cx.look, previewed), null),
};
