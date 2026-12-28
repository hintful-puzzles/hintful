/**
 * The `shown` segment: a board of cards' cards (`play.cards`), with a `.`
 * between two, each the letters it shows from `a` on, in their order: a small
 * letter for the first value and a capital for the second.
 */

import { DESC_MALFORMED, DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import type { FieldClue } from "../board.ts";
import { FIRST, SECOND } from "../cards/cards.ts";
import type { SegmentKind } from "./segment.ts";

/** Its cards' clue kind, and that kind's field of the values shown. */
export type ShownSegment = { readonly shown: string; readonly stones: string };

const A = "a".charCodeAt(0);
const isLetter = (c: string): boolean => /^[a-z]$/i.test(c);

export const shown: SegmentKind<ShownSegment> = {
  encode(seg, { dealt }) {
    const cards = (dealt[seg.shown] as FieldClue)[seg.stones];
    return (cards as readonly (readonly number[])[])
      .map((card) =>
        card
          .flatMap((v, x) => {
            const letter = String.fromCharCode(A + x);
            return v === 0 ? [] : [v === FIRST ? letter : letter.toUpperCase()];
          })
          .join(""),
      )
      .join(".");
  },
  decode(seg: ShownSegment, { r, sp, out }) {
    const letters = sp.cells.length;
    const cards: number[][] = [];
    do {
      const card = Array<number>(letters).fill(0);
      let last = -1;
      do {
        const ch = r.char(isLetter);
        const x = ch.toLowerCase().charCodeAt(0) - A;
        if (x >= letters) r.fail(DESC_OUT_OF_RANGE);
        // One way to write a card, and no letter shown both ways.
        if (x <= last) r.fail(DESC_MALFORMED);
        card[x] = ch === ch.toLowerCase() ? FIRST : SECOND;
        last = x;
      } while (r.peekIs(isLetter));
      cards.push(card);
    } while (r.accept("."));
    out[seg.shown] = { n: cards.length, [seg.stones]: cards };
  },
};
