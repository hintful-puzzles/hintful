/** What a board of cards (`play.cards`) keeps in the `Ui`. */

import { modeSlot } from "../slot.ts";

interface CardsUi {
  /** The first of two cards to combine, -1 for none. */
  picked: number;
  /** Why the last press did nothing, for the status line; empty for none. */
  said: string;
}

export const cardsUi = modeSlot<CardsUi>("cards");
