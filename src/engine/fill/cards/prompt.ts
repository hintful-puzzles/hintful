/**
 * What a board of cards (`play.cards`) says in the band between its letters and
 * its clues: what the player can do next, or why their last press did nothing.
 * It never names the clue to press, which is the player's to find, and the
 * hint's to show.
 */

import type { Card, CardsPlay, Stone } from "./cards.ts";
import {
  cardsOn,
  forcedCards,
  isAsBroken,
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

function barSays({ dealt, play: p, color }: Prompted) {
  const work = p.work ?? [];
  const one = work.length === 1 ? "this" : "one of these";
  const ready = mayKeep(p);
  const press = ready ? "Add clue" : "Why?";
  const named = (s: Stone) => stoneName(s, color);
  if (isAsBroken(dealt, p)) {
    const last = p.guesses.at(-1) as number;
    const ruled =
      p.guesses.length > 1
        ? "your tries can't all hold"
        : `${letterName(last)} can't be ${color(p.held[last])}`;
    const gone = cardsOn(dealt, p)[p.broke as number].filter((s) => !work.includes(s));
    const rest = gone
      .map((s) => ` ${letterName(letterOf(s))} is proved ${color(valueShown(s ^ 1))}.`)
      .join("");
    return {
      over: `You caught a contradiction! Clue ${(p.broke as number) + 1} has nothing left, so ${ruled}.${rest}`,
      press,
    };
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
    ? `Clues ${card + 1} and ${(p.broke as number) + 1} can't both rely on ${letterName(letter)}`
    : `Clue ${card + 1} takes ${letterName(letter)} out the same way`;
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
  const last = p.guesses.at(-1);
  const tried = last === undefined ? null : stoneOf(last, p.held[last]);
  const named = (s: Stone) => stoneName(s, on.color);
  if (tried !== null && !p.held.includes(0))
    return `Everything fits, but that's no proof: ${named(tried ^ 1)} might fit too. Press ${named(tried)} to take it back, then look for a contradiction.`;
  if (forcedCards(cardsOn(dealt, p), p).length > 0)
    return "A clue has only one left that can hold. Find it and press it.";
  if (picked >= 0)
    return `Press a second clue, one that shows just one letter of clue ${picked + 1} in the other color.`;
  if (p.used >= limit)
    return tried === null
      ? NO_TRIES
      : `Nothing more follows, and no tries are left. Press ${named(tried)} to take it back.`;
  return tried === null
    ? "No clue is down to one. Look for a contradiction: try a color you doubt."
    : `Nothing more follows. Try another color as well, or press ${named(tried)} to take it back.`;
}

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
