/** A board of cards (`play.cards`). */

import { newCursor } from "../../input/pointer.ts";
import { interpretTargetVerbs } from "../../input/target-verb.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { editOf, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { isOldNews, isProved, mayKeep, type Stone } from "./cards.ts";
import { cardsRender } from "./draw.ts";
import { cardsHint } from "./hint.ts";
import { cardsGesture, cardsVerbs } from "./input.ts";
import { cardsOf, dealtCards, guessLimit, playOf } from "./state.ts";
import { cardsUi } from "./ui.ts";

/** The tries left, and how much is proved: one length all game, so that the
 * board never moves for it. What to do next is the band's to say. */
function statusOf(module: FillModule, b: FillBoard): string {
  const p = playOf(b);
  const { used, work, held, level } = p;
  // A try is used up as its contradiction is caught, unless that taught nothing.
  const free = work === null || (mayKeep(p) && isOldNews(dealtCards(module, b), p));
  const left = guessLimit(module, b) - used - (free ? 0 : 1);
  const proved = held.filter((v, x) => v !== 0 && level[x] === 0).length;
  return `Tries left: ${left} · Proved: ${proved}/${held.length}`;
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
        statusbarText: (b) => statusOf(module, b),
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
