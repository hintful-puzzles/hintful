/** A board of cards (`play.cards`). */

import { newCursor } from "../../input/pointer.ts";
import { interpretTargetVerbs } from "../../input/target-verb.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { editOf, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { isProved, type Stone } from "./cards.ts";
import { cardsRender } from "./draw.ts";
import { cardsHint } from "./hint.ts";
import { cardsGesture, cardsVerbs } from "./input.ts";
import { cardsOf, guessLimit, playOf } from "./state.ts";
import { cardsUi } from "./ui.ts";

/** The guesses used, and why the last press did nothing, or that a board filled
 * in under a guess is not proved. */
function statusOf(module: FillModule, b: FillBoard, said: string): string {
  const p = playOf(b);
  const count = `Guesses: ${p.used}/${guessLimit(module, b)}`;
  if (said !== "") return `${count} · ${said}`;
  const filled = p.work === null && !p.held.includes(0) && !isProved(p);
  return filled ? `${count} · This fits every card, but it rests on a guess` : count;
}

export const cards: FillMode = {
  name: "cards",
  claims: (module) => hasModeKey("cards", module),
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const named = module.play.cards;
    if (named === undefined) throw new Error("play: no board of cards");
    const targetVerbs = cardsVerbs<FillDrawState>(module);
    return {
      render: cx.decorate(cardsRender(module)),
      inputs: {
        targetVerbs,
        interpretMove: (b, ui, ds, p, button) =>
          interpretTargetVerbs(targetVerbs, b, ui, ds, p, button),
        statusbarText: (b, ui) => statusOf(module, b, cardsUi.of(ui).said),
        input: { ignoresSecondaryButton: true },
      },
      start(ui) {
        withoutDrag(ui);
        ui.cursor = newCursor(0, 0);
        ui.cursorFromKeyboard = false;
        cardsUi.put(ui, { picked: -1, said: "" });
      },
      changed(ui) {
        Object.assign(cardsUi.of(ui), { picked: -1, said: "" });
      },
      gesture: (b, ui, ds, move) => cardsGesture(module, b, ui, ds, editOf(id, move)),
      hint: cardsHint(module, named.says, (v) => named.colors[v - 1]),
      revealOne: (b) => (isProved(playOf(b)) ? null : { prove: [] }),
      textCopy: (b) =>
        `${cardsOf(module, b)
          .map((card) => card.map(stoneText).join(" "))
          .join("\n")}\n`,
      // What is proved follows from the cards, and a guess is no claim.
      noMistakes: true,
      countsNumbers: () => false,
    };
  },
};

/** A stone as text, as the game ID writes it. */
const stoneText = (s: Stone): string =>
  String.fromCharCode(((s & 1) === 1 ? 65 : 97) + (s >> 1));
