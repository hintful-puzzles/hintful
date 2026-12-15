/**
 * The words of a board whose rows spell them (`deal.sample.word`), scored by
 * place: which still fit every score, and the dictionary that lists them
 * (`play.dictionary` naming the rows' kind).
 */

import { type ReferenceAid, UI_UPDATE } from "../contract/game.ts";
import type { ReferenceSection } from "../contract/types.ts";
import { placedKey } from "../solve/describe-runtime/placed.ts";
import type { Clues, FillBoard, FillModule } from "./board.ts";
import type { FillUi } from "./play.ts";
import { type RowProbe, rowOutcome, writtenRows } from "./row-probe.ts";

/** A word's letters as a row holds them, a = 1. */
export const letterValues = (word: string): number[] =>
  Array.from(word, (ch) => ch.charCodeAt(0) - 96);

/** A list's words and their letters, `len` a word in one array, as the score
 * is read off many of them. */
export interface Encoded {
  readonly words: readonly string[];
  readonly letters: Uint8Array;
}

const encoded = new WeakMap<readonly string[], Encoded>();

/** `words`, encoded once a list. */
export function encodedWords(words: readonly string[]): Encoded {
  let made = encoded.get(words);
  if (made === undefined) {
    made = { words, letters: Uint8Array.from(words.flatMap(letterValues)) };
    encoded.set(words, made);
  }
  return made;
}

/** The words of a `len`-letter list, by index, that every written row would
 * have been scored as it was against. */
export function fittingIn<C>(
  rows: RowProbe,
  b: FillBoard<C>,
  { words, letters }: Encoded,
): number[] {
  const len = b.w;
  const written = writtenRows(rows, b);
  const marks = (b.dealt as Readonly<Record<string, unknown>>)[rows.kind] as Readonly<
    Record<string, readonly (readonly number[])[]>
  >;
  const scored = written.map((_, r) =>
    marks[rows.places as string][r].reduceRight((key, mark) => key * 3 + mark, 0),
  );
  const fitting: number[] = [];
  for (let w = 0; w < words.length; w++)
    if (
      written.every((row, r) => placedKey(row, 0, letters, w * len, len) === scored[r])
    )
      fitting.push(w);
  return fitting;
}

/** The answers that fit every score; where none does, as under a game ID
 * hiding a word that is no answer, the other words that do. */
function fittingWords<C extends Clues<C>>(
  module: FillModule<C>,
  rows: RowProbe,
  b: FillBoard<C>,
): { readonly words: readonly string[]; readonly common: boolean } {
  const list = wordListOf(module);
  const fitting = (words: readonly string[]) =>
    fittingIn(rows, b, encodedWords(words)).map((i) => words[i]);
  const common = fitting(list.answers(b.w));
  if (common.length > 0) return { words: common, common: true };
  return { words: fitting(list.guesses(b.w)), common: false };
}

export function wordListOf<C>(module: FillModule<C>) {
  const list = module.wordList;
  if (list === undefined) throw new Error("rows of words: no word list");
  return list;
}

/** The dictionary of a board of rows: every answer of the row's length and
 * every other word that still fits, A to Z, those that no longer fit ruled
 * out, since a word that cannot be the answer may still split the rest. A
 * pick writes the word into the row, which `written` then settles. */
export function rowDictionary<C extends Clues<C>>(
  module: FillModule<C>,
  rows: RowProbe,
  written: (b: FillBoard<C>, ui: FillUi) => void,
): ReferenceAid<FillBoard<C>, FillUi> {
  const listed = (b: FillBoard<C>) => {
    const fits = new Set(fittingWords(module, rows, b).words);
    const answers = wordListOf(module).answers(b.w);
    return { fits, words: [...new Set([...answers, ...fits])].sort() };
  };
  return {
    title: "Dictionary",
    model(b) {
      const { fits, words } = listed(b);
      const sections: ReferenceSection[] = [];
      for (const word of words) {
        const heading = word[0].toUpperCase();
        let section = sections.at(-1);
        if (section?.heading !== heading) {
          section = { heading, group: null, items: [] };
          sections.push(section);
        }
        section.items.push({
          key: word,
          label: word.toUpperCase(),
          status: fits.has(word) ? "outstanding" : "ruledOut",
        });
      }
      return {
        instructions: "Tap a word to write it into the row you are filling.",
        search: true,
        filters: [{ label: "Fits", statuses: ["outstanding"] }],
        sections,
        // A word written in is the row's, edited from there as typed letters
        // are, so nothing stays selected in the list.
        selected: null,
        hinted: [],
      };
    },
    // The list reads the board alone.
    watches: () => "",
    select(b, ui, key) {
      if (key === null || rowOutcome(rows, b) !== "ongoing") return null;
      if (!listed(b).words.includes(key)) return null;
      const letters = letterValues(key);
      if (letters.every((v, c) => ui.entries?.[c] === v)) return null;
      ui.entries = letters;
      written(b, ui);
      return UI_UPDATE;
    },
  };
}
