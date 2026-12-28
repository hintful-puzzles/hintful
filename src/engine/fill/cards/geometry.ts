/**
 * Where a board of cards (`play.cards`) is drawn and pressed: the letters four
 * across, each its two stones side by side, then a band that says what to do or
 * holds the clue being worked out, then every clue under a heading.
 *
 * What the player aims at is numbered: a letter's two stones, letter by letter,
 * then the card traced, then each card.
 */

import type { Point, Rect, Size } from "../../contract/types.ts";
import type { Card, Stone } from "./cards.ts";

const LETTERS_ACROSS = 4;
/** In tiles: a letter's box and the space to the next, the room for what a
 * letter rests on beneath its stones, and the card traced. */
const BOX = 2;
const GAP = 0.2;
const LETTER_ROW = 1.55;
const BAND = 2.45;
/** The room for a heading over the letters, and over the clues. */
const HEADING = 0.6;
const MARGIN = 0.15;
const ACROSS = LETTERS_ACROSS * BOX + (LETTERS_ACROSS - 1) * GAP;

export interface CardsLayout {
  readonly size: Size;
  /** The box of letter `x`'s two stones, what it rests on written beneath. */
  letter(x: number): Rect;
  /** The middle of the heading over the letters, and of that over the clues. */
  readonly lettersHeading: Point;
  readonly cardsHeading: Point;
  /** The band between the two, which the card traced fills. */
  readonly traced: Rect;
  /** Where card `i` is, or `null` where the board has no room for it. */
  card(i: number): Rect | null;
}

const px = (ts: number, r: Rect): Rect => ({
  x: Math.round((r.x + MARGIN) * ts),
  y: Math.round((r.y + MARGIN) * ts),
  w: Math.round(r.w * ts),
  h: Math.round(r.h * ts),
});

/** The rows of cards two across a board has room for: a deal has at most about
 * a card and a half a letter, and the rest is for the cards made. */
export const rowsFor = (letters: number): number => Math.ceil(0.65 * letters) + 2;

/** The layout of `letters` letters, and of the cards `shown`, by number: two
 * across, or more where they would not fit so. */
export function cardsLayout(
  letters: number,
  shown: readonly number[],
  ts: number,
): CardsLayout {
  const top = HEADING + Math.ceil(letters / LETTERS_ACROSS) * LETTER_ROW;
  const rows = rowsFor(letters);
  const under = top + BAND + HEADING;
  const across = Math.max(2, Math.ceil(shown.length / rows));
  const wide = ACROSS / across;
  const place = new Map(shown.map((i, k) => [i, k]));
  return {
    size: {
      w: Math.round((ACROSS + 2 * MARGIN) * ts),
      h: Math.round((under + rows + 2 * MARGIN) * ts),
    },
    letter: (x) =>
      px(ts, {
        x: (x % LETTERS_ACROSS) * (BOX + GAP),
        y: HEADING + Math.floor(x / LETTERS_ACROSS) * LETTER_ROW,
        w: BOX,
        h: 1,
      }),
    lettersHeading: middle(px(ts, { x: 0, y: 0, w: ACROSS, h: HEADING - 0.1 })),
    cardsHeading: middle(px(ts, { x: 0, y: top + BAND, w: ACROSS, h: HEADING - 0.1 })),
    traced: px(ts, { x: 0, y: top, w: ACROSS, h: BAND - 0.15 }),
    card(i) {
      const k = place.get(i);
      if (k === undefined) return null;
      return px(ts, {
        x: (k % across) * wide,
        y: under + Math.floor(k / across),
        w: wide - 0.1,
        h: 0.9,
      });
    },
  };
}

/** The middle of each of a card's stones, after its number, their radius, and
 * the middle of each "or" between two. */
export function stonesIn(
  box: Rect,
  card: Card,
): {
  readonly at: readonly Point[];
  readonly ors: readonly Point[];
  readonly radius: number;
} {
  const lead = box.h * 0.65;
  // Room for the word between two stones, as well as the stones.
  const step = Math.min(box.h * 1.4, (box.w - lead) / Math.max(1, card.length));
  return {
    ors: card.slice(1).map((_, k) => ({
      x: Math.round(box.x + lead + (k + 1) * step),
      y: Math.round(box.y + box.h / 2),
    })),
    at: card.map((_, k) => ({
      x: Math.round(box.x + lead + (k + 0.5) * step),
      y: Math.round(box.y + box.h / 2),
    })),
    radius: Math.round(Math.min(box.h * 0.38, step * 0.3)),
  };
}

/** The middle of stone `s` in its letter's box. */
export function stoneIn(on: CardsLayout, s: Stone): Point {
  const box = on.letter(s >> 1);
  return {
    x: Math.round(box.x + box.w * ((s & 1) === 1 ? 0.77 : 0.23)),
    y: Math.round(box.y + box.h / 2),
  };
}

/** The buttons on the band while a clue is worked out: its next step, and all
 * of them at once. */
export function barButtons(band: Rect): { readonly next: Rect; readonly skip: Rect } {
  const y = Math.round(band.y + band.h * 0.56);
  const h = Math.round(band.h * 0.38);
  const at = (from: number, w: number): Rect => ({
    x: Math.round(band.x + band.w * from),
    y,
    w: Math.round(band.w * w),
    h,
  });
  return { next: at(0.57, 0.2), skip: at(0.785, 0.195) };
}

/** The one button once the clue can be added, over the room of both. */
export function addButton(band: Rect): Rect {
  const { next, skip } = barButtons(band);
  return { ...next, w: skip.x + skip.w - next.x };
}

export const middle = (r: Rect): Point => ({
  x: Math.round(r.x + r.w / 2),
  y: Math.round(r.y + r.h / 2),
});

export const within = (r: Rect, p: Point): boolean =>
  p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
