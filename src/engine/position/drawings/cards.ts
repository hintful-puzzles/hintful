/** A planning game's drawing of `cards`, with the buttons of a pick below them
 * (`cards-draw.ts`). */

import type { Size } from "../../contract/types.ts";
import {
  type CardsDraw,
  type CardsDrawState,
  cardsColors,
  cardsMoveTime,
  cardsText,
  newCardsDrawState,
  redrawCards,
  shapeOf,
} from "../cards-draw.ts";
import {
  cardsGrid,
  cardsLayout,
  middleOf,
  PREFERRED_CARDS_TILE,
} from "../cards-layout.ts";
import { type DrawingKind, type DrawnState, SQUARES } from "./drawing.ts";

export const cardsDrawing: DrawingKind<CardsDraw, CardsDrawState> = (
  draw,
  { picking },
) => {
  const gesture = picking?.gesture ?? null;
  const shapeOn = ({ w, h }: Size) => shapeOf(draw, w * h, gesture);
  return {
    // A merge's card slides onto the other.
    moveTime: (_, was, now) => cardsMoveTime(draw, was, now),
    colors: cardsColors,
    newDrawState: newCardsDrawState(draw, gesture),
    redraw: (dr, ds, frame) => redrawCards(draw, picking, dr, ds, frame),
    text: (s) => cardsText(draw, s),
    size: (p, tileSize) => cardsLayout(shapeOn(p), tileSize).size,
    preferredTile: PREFERRED_CARDS_TILE,
    callouts: {},
    middle: (s, tileSize, c) =>
      middleOf(cardsLayout(shapeOn(s.board), tileSize).places[c]),
    targets: cardsGrid((s: DrawnState) => shapeOn(s.board)),
    speech: SQUARES,
  };
};
