/**
 * The dictionary of a board whose letters spell a clue (`play.dictionary`,
 * Wordtrail's): a reference aid listing, a group for each length the answer
 * has, every word of that length, each marked drawn (a piece of line runs it
 * whole), still fitting or ruled out by the player's lines and crosses. A
 * word no trail spells is listed too, ruled out: finding the words is the
 * puzzle, so the whole list leaves it to the player, and "Fits" is the help.
 * "Still fitting" is the description's own formula (`dictionary.fits`), read
 * on the marks the ladder starts from, so a word a hint names is one the
 * dictionary shows as fitting. A pick lights the squares of each trail that
 * still spells the word.
 *
 * The words come from the compiled module, so that only a board that declares
 * a dictionary brings the word list with it.
 */

import { squareEdges } from "../board/square-edges.ts";
import { type ReferenceAid, UI_UPDATE } from "../contract/game.ts";
import type {
  ReferenceItem,
  ReferenceModel,
  ReferenceSection,
} from "../contract/types.ts";
import { letterChar } from "../generate/word-list/letters.ts";
import {
  type Clues,
  type FieldClue,
  type FillBoard,
  type FillModule,
  type LadderedFillModule,
  listOf,
  spaceOf,
} from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillPlay, FillUi } from "./play.ts";
import {
  boxedLines,
  drawnRecords,
  recordSquares,
  slotLengths,
} from "./record-boxes.ts";
import { marksOf } from "./solving.ts";

/** What the words of a board are read from. */
interface Spelled<C> {
  readonly records: keyof C;
  readonly letters: keyof C;
  readonly lengths: keyof C;
}

function spelledBy<C>(module: FillModule<C>, kind: string): Spelled<C> {
  const by = module.deal?.spelled?.[kind] as
    | { letters: keyof C; lengths: keyof C }
    | undefined;
  if (by === undefined) throw new Error(`play dictionary: ${kind} is not spelled`);
  return { records: kind as keyof C, ...by };
}

/** Board `b`'s records as the squares of each and the word each spells. */
function recordsOn<C extends Clues<C>>(
  b: FillBoard<C>,
  { records, letters }: Spelled<C>,
): { squares: number[][]; words: string[] } {
  const squares = recordSquares(b.dealt[records] as unknown as FieldClue);
  const { valueAt } = listOf(b.dealt, letters);
  const words = squares.map((s) => s.map((c) => letterChar(valueAt[c])).join(""));
  return { squares, words };
}

/** The records the board's lines and crosses still allow, by index. */
function fitting<C extends Clues<C>>(
  module: LadderedFillModule<C>,
  b: FillBoard<C>,
): readonly number[] {
  const { dictionaryFits } = module;
  if (dictionaryFits === undefined) throw new Error("play dictionary: no formula");
  return dictionaryFits(marksOf(module, b).marks, spaceOf(module, b), b.dealt);
}

/** The squares of every trail of board `b` that spells `word` and still
 * fits. */
export function squaresOfWord<C extends Clues<C>>(
  module: LadderedFillModule<C>,
  b: FillBoard<C>,
  kind: string,
  word: string,
): number[] {
  const { squares, words } = recordsOn(b, spelledBy(module, kind));
  return fitting(module, b)
    .filter((k) => words[k] === word)
    .flatMap((k) => squares[k]);
}

/** The dictionary of boards of `module`, played as `play`. */
export function wordPanel<C extends Clues<C>>(
  module: LadderedFillModule<C>,
  play: FillPlay,
): ReferenceAid<FillBoard<C>, FillUi, Edit> {
  const spelled = spelledBy(module, (play.dictionary as { of: string }).of);
  const { commonWords } = module;
  if (commonWords === undefined) throw new Error("play dictionary: no word list");

  /** The lengths the answer has a word of, ascending. */
  const lengthsOn = (b: FillBoard<C>): number[] => [
    ...new Set(slotLengths(b.dealt[spelled.lengths] as unknown as FieldClue)),
  ];

  function model(b: FillBoard<C>, ui: FillUi): ReferenceModel {
    const { squares, words } = recordsOn(b, spelled);
    const sp = spaceOf(module, b);
    const g = squareEdges(b.w, b.h);
    const lines = boxedLines(g, play, (e) => b.values[sp.edgeOf(g.a[e], g.b[e])]);
    const drawn = new Set(drawnRecords(lines, squares).map((k) => words[k]));
    const fits = new Set(fitting(module, b).map((k) => words[k]));
    const status = (word: string): ReferenceItem["status"] =>
      drawn.has(word) ? "placed" : fits.has(word) ? "outstanding" : "ruledOut";
    const sections: ReferenceSection[] = [];
    for (const n of lengthsOn(b)) {
      const group = `${n} letters`;
      for (const word of (commonWords as (n: number) => readonly string[])(n)) {
        const heading = word[0].toUpperCase();
        let section = sections.at(-1);
        if (section?.group !== group || section.heading !== heading) {
          section = { heading, group, items: [] };
          sections.push(section);
        }
        section.items.push({
          key: word,
          label: word.toUpperCase(),
          status: status(word),
        });
      }
    }
    return {
      instructions: "Every word the game counts. Tap one to see where it can go.",
      search: true,
      filters: [
        { label: "Fits", statuses: ["outstanding"] },
        { label: "Found", statuses: ["placed"] },
      ],
      sections,
      selected: ui.spotItem ?? null,
      hinted: [],
    };
  }

  return {
    title: "Dictionary",
    model,
    watches: (ui) => `${ui.spotItem}`,
    select(b, ui, key) {
      const listed = (word: string): boolean =>
        lengthsOn(b).includes(word.length) &&
        (commonWords as (n: number) => readonly string[])(word.length).includes(word);
      if (key !== null && !listed(key)) return null;
      if ((ui.spotItem ?? null) === key) return null;
      ui.spotItem = key;
      return UI_UPDATE;
    },
  };
}
