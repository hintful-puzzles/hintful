/**
 * Where a board of cards (`play.cards`) is drawn and pressed: the letters four
 * across, each its two stones side by side, then the card being traced, then
 * every card.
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
const TRACED = 1.5;
const MARGIN = 0.15;
const ACROSS = LETTERS_ACROSS * BOX + (LETTERS_ACROSS - 1) * GAP;

export interface CardsLayout {
  readonly size: Size;
  /** The box of letter `x`'s two stones, what it rests on written beneath. */
  letter(x: number): Rect;
  /** The card traced. */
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
export const rowsFor = (letters: number): number => Math.ceil(0.75 * letters) + 2;

/** The layout of `letters` letters, and of the cards `shown`, by number: two
 * across, or more where they would not fit so. */
export function cardsLayout(
  letters: number,
  shown: readonly number[],
  ts: number,
): CardsLayout {
  const top = Math.ceil(letters / LETTERS_ACROSS) * LETTER_ROW;
  const rows = rowsFor(letters);
  const under = top + TRACED;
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
        y: Math.floor(x / LETTERS_ACROSS) * LETTER_ROW,
        w: BOX,
        h: 1,
      }),
    traced: px(ts, { x: 0, y: top, w: ACROSS, h: TRACED - 0.3 }),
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

/** The middle of each of a card's stones, after its number, and their radius. */
export function stonesIn(
  box: Rect,
  card: Card,
): { readonly at: readonly Point[]; readonly radius: number } {
  const lead = box.h * 0.6;
  const step = Math.min(box.h, (box.w - lead) / Math.max(1, card.length));
  return {
    at: card.map((_, k) => ({
      x: Math.round(box.x + lead + (k + 0.5) * step),
      y: Math.round(box.y + box.h / 2),
    })),
    radius: Math.round(step * 0.4),
  };
}

/** The middle of stone `s` in its letter's box. */
export function stoneIn(on: CardsLayout, s: Stone): Point {
  const box = on.letter(s >> 1);
  return {
    x: Math.round(box.x + box.w * ((s & 1) === 1 ? 0.75 : 0.25)),
    y: Math.round(box.y + box.h / 2),
  };
}

export const middle = (r: Rect): Point => ({
  x: Math.round(r.x + r.w / 2),
  y: Math.round(r.y + r.h / 2),
});

export const within = (r: Rect, p: Point): boolean =>
  p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
