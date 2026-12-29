/**
 * What a board of cards (`play.cards`) says in the band between its letters and
 * its clues: what the player can do next, or why their last press did nothing.
 * It never names the clue to press, which is the player's to find, and the
 * hint's to show.
 */

import type { Card, CardsPlay, Stone } from "./cards.ts";
import {
  brokenCards,
  cardNumber,
  cardsOn,
  forcedCards,
  isAsBroken,
  isOldNews,
  isProved,
  letterOf,
  mayKeep,
  stoneOf,
  valueShown,
} from "./cards.ts";
import { letterName, stoneName } from "./names.ts";

export interface Prompted {
  readonly dealt: readonly Card[];
  readonly play: CardsPlay;
  /** How many tries the board allows. */
  readonly limit: number;
  /** The first of two clues to combine, -1 for none, and why the last press did
   * nothing. */
  readonly picked: number;
  readonly said: string;
  color(value: number): string;
}

/** What is said over the clue being worked out, and what a press on it does. */
export function barWords(on: Prompted): {
  readonly over: string;
  readonly press: string;
} {
  const words = barSays(on);
  return on.said === "" ? words : { ...words, over: on.said };
}

/** What the bar's button says. A clue of one letter is that letter proved, and no
 * clue to add. */
export function pressWord(dealt: readonly Card[], p: CardsPlay): string {
  if (!mayKeep(p)) return "Why?";
  const [only, ...more] = p.work ?? [];
  if (only !== undefined && more.length === 0)
    return `Prove ${letterName(letterOf(only))}`;
  return isOldNews(dealt, p) ? "Take back" : "Add clue";
}

/** What is said as a contradiction is caught: the clue, and what that rules out. */
function caughtWords(
  dealt: readonly Card[],
  p: CardsPlay,
  color: Prompted["color"],
): string {
  const last = p.guesses.at(-1) as number;
  const ruled =
    p.guesses.length > 1
      ? "your tries can't all hold"
      : `${letterName(last)} can't be ${color(p.held[last])}`;
  const gone = cardsOn(dealt, p)[p.broke as number].filter((s) => !p.work?.includes(s));
  const rest = gone
    .map((s) => ` ${letterName(letterOf(s))} is proved ${color(valueShown(s ^ 1))}.`)
    .join("");
  return `You caught a contradiction! Clue ${cardNumber(dealt, p, p.broke as number)} has nothing left, so ${ruled}.${rest}`;
}

function barSays({ dealt, play: p, color }: Prompted) {
  const work = p.work ?? [];
  const one = work.length === 1 ? "this" : "one of these";
  const ready = mayKeep(p);
  const press = pressWord(dealt, p);
  const named = (s: Stone) => stoneName(s, color);
  const number = (i: number) => cardNumber(dealt, p, i);
  if (ready && work.length > 1 && isOldNews(dealt, p))
    return {
      over: "You caught a contradiction, but a clue you have already says this, so no try is used up:",
      press,
    };
  if (isAsBroken(dealt, p)) {
    return { over: caughtWords(dealt, p, color), press };
  }
  if (p.swapped === null) {
    const last = p.guesses.at(-1) as number;
    const tried = stoneOf(last, p.held[last]);
    const over =
      p.guesses.length > 1 || work.length > 1
        ? `Only true clues went into this, so ${one} must hold, whatever you try:`
        : work[0] === (tried ^ 1)
          ? `${capital(named(tried))} leads to a contradiction, so this must hold, whatever you try:`
          : `${capital(named(tried))} forces ${named(work[0] ^ 1)}, and that leads to a contradiction. So this must hold, whatever you try:`;
    return { over, press };
  }
  const { card, letter, first } = p.swapped;
  const step = first
    ? `Clues ${number(card)} and ${number(p.broke as number)} can't both rely on ${letterName(letter)}`
    : `Clue ${number(card)} takes ${letterName(letter)} out the same way`;
  return {
    over: ready
      ? `${step}, so ${one} must hold, whatever you try:`
      : `${step}, so ${one} must hold. But none can yet:`,
    press,
  };
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** What the band says while no clue is being worked out. */
export function promptWords(on: Prompted): string {
  const { dealt, play: p, limit, picked, said } = on;
  if (said !== "") return said;
  if (isProved(p)) return "Every letter is proved.";
  if (brokenCards(cardsOn(dealt, p), p).length > 0) return NOTHING_LEFT;
  const last = p.guesses.at(-1);
  const tried = last === undefined ? null : stoneOf(last, p.held[last]);
  const named = (s: Stone) => stoneName(s, on.color);
  if (tried !== null && !p.held.includes(0))
    return `Everything fits, but that's no proof: ${named(tried ^ 1)} might fit too. Press ${named(tried)} to take it back, then look for a contradiction.`;
  if (picked >= 0)
    return `Press a second clue, one that shows just one letter of clue ${cardNumber(dealt, p, picked)} in the other color.`;
  if (forcedCards(cardsOn(dealt, p), p).length > 0)
    return "A clue has only one left that can hold. Find it and press it.";
  if (p.used >= limit)
    return tried === null
      ? NO_TRIES
      : `Nothing more follows, and no tries are left. Press ${named(tried)} to take it back.`;
  return tried === null
    ? "No clue is down to one. Look for a contradiction: try a color you doubt."
    : `Nothing more follows. Try another color as well, or press ${named(tried)} to take it back.`;
}

/** What to do once a try has left a clue with nothing. */
export const NOTHING_LEFT =
  "A clue has nothing left, and that's a contradiction. Find it and press it.";

/** What is left to do once every try is used up. */
export const NO_TRIES =
  "No tries left, but two clues can still make a new one: press two that show just one letter in both colors.";

/** `words` in lines of at most `most` characters. */
export function wrapped(words: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of words.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= most)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
