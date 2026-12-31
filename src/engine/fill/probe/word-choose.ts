/**
 * Which word to try next on a board of rows of words scored by place
 * (`row-words.ts`): the one that leaves the fewest of the words still fitting
 * whatever it scores, looking far enough ahead to find the answer within the
 * rows left. It reads the scored rows and never the held answer.
 *
 * Every number it returns was counted: `fitting` words fit, and `worst` is the
 * most that can be left after this one.
 */

import { placedKey } from "../../solve/describe-runtime/placed.ts";
import { rulesOf } from "../answer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { type RowProbe, rowLimit, writtenRows } from "./row-probe.ts";
import {
  type Encoded,
  encodedWords,
  fittingIn,
  letterValues,
  wordListOf,
} from "./row-words.ts";

/** The key of a row's every square in place: a win. */
const winKey = (len: number): number => 3 ** len - 1;

/** What guess `g` does to the words `among` still fitting. */
interface Split {
  /** Index into the guesses' words. */
  readonly guess: number;
  /** The most it can leave, over every score but a win. */
  readonly worst: number;
  /** The sum of the squares of what each score leaves: how many it leaves on
   * average, times the count. */
  readonly squares: number;
  /** Whether it is one of `among`, so could win. */
  readonly fits: boolean;
}

function split(
  guesses: Encoded,
  g: number,
  answers: Encoded,
  among: readonly number[],
  len: number,
  parts: Int32Array,
): Split {
  const G = guesses.letters;
  const A = answers.letters;
  const win = winKey(len);
  let worst = 0;
  let squares = 0;
  let fits = false;
  for (const a of among) {
    const key = placedKey(G, g * len, A, a * len, len);
    const n = ++parts[key];
    squares += 2 * n - 1;
    if (key === win) fits = true;
    else if (n > worst) worst = n;
  }
  for (const a of among) parts[placedKey(G, g * len, A, a * len, len)] = 0;
  return { guess: g, worst, squares, fits };
}

/** Whether `a` is the better guess: it leaves fewer at worst; or as few, and
 * could win where `b` cannot; or leaves fewer on average. */
const better = (a: Split, b: Split): boolean =>
  a.worst !== b.worst
    ? a.worst < b.worst
    : a.fits !== b.fits
      ? a.fits
      : a.squares < b.squares;

/** Past this many pairs to score, the guess is chosen among the words that
 * fit rather than the whole list, and past {@link FIRST_PAST} words fitting it
 * is the first of them. The opening is the dearest, every answer against
 * every other, and is below both. */
const PAIRS = 8_000_000;
const FIRST_PAST = 3_000;

/** The words of `guesses` among `pool`, as each splits the words of
 * `answers` among `among`, best first ({@link better}), in the list's order
 * among equals. */
function ranked(
  guesses: Encoded,
  pool: readonly number[],
  answers: Encoded,
  among: readonly number[],
  len: number,
): Split[] {
  const parts = new Int32Array(3 ** len);
  const fitting = (): number[] => among.map((a) => indexIn(guesses, answers.words[a]));
  const tried =
    among.length > FIRST_PAST
      ? fitting().slice(0, 1)
      : pool.length * among.length > PAIRS
        ? fitting()
        : pool;
  const out = tried.map((g) => split(guesses, g, answers, among, len, parts));
  if (out.length === 0) throw new Error("word hint: no word to guess");
  return out.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
}

/** Words still fitting at most this many, the guess is one that finds every
 * one of them in the guesses left, where a short search shows one does. The
 * best split alone, followed to the end of every four-letter answer, took
 * seven guesses for six of them (GILL among them). */
const SEARCH_AMONG = 300;
/** The guesses the search tries at each step: the best splits of the words
 * fitting when the hint is asked, and the words still fitting there. */
const SEARCH_GUESSES = 40;
/** The guesses it tries at each later step. */
const SEARCH_BELOW = 15;
/** At most this many words, each that fits is tried as well. */
const SEARCH_FEW = 30;
/** Words the search may score a guess against before it gives up and the
 * best split stands. */
const SEARCH_BUDGET = 4_000_000;

interface Search {
  readonly guesses: Encoded;
  readonly answers: Encoded;
  readonly len: number;
  /** Indices into `guesses` the board accepts now. */
  readonly pool: readonly number[];
  /** Whether a later row may be held to what an earlier one showed. */
  readonly held: boolean;
  /** Each answer's index among `guesses`. */
  readonly asGuess: (a: number) => number;
  readonly memo: Map<string, boolean>;
  left: number;
}

/** The words of `among` split by what guess `g` would score against each,
 * the win aside. */
function parts(s: Search, g: number, among: readonly number[]): number[][] {
  s.left -= among.length;
  const win = winKey(s.len);
  const by = new Map<number, number[]>();
  for (const a of among) {
    const key = placedKey(
      s.guesses.letters,
      g * s.len,
      s.answers.letters,
      a * s.len,
      s.len,
    );
    if (key === win) continue;
    const part = by.get(key);
    if (part) part.push(a);
    else by.set(key, [a]);
  }
  // The largest first, where a guess most often fails.
  return [...by.values()].sort((a, b) => b.length - a.length);
}

/** Whether every word of `among` guess `g` is not is findable in `limit - 1`
 * more guesses. */
function finishes(
  s: Search,
  g: number,
  among: readonly number[],
  limit: number,
): boolean {
  const left = parts(s, g, among);
  // With one guess left, every word must stand alone.
  if (limit === 2 && left[0] !== undefined && left[0].length > 1) return false;
  return left.every((part) => findable(s, part, limit - 1));
}

/** The guesses tried on `among`, best split first ({@link ranked}): the first
 * {@link SEARCH_GUESSES} at the top, {@link SEARCH_BELOW} below it, and among
 * a few words every one that fits. A function of `among` and the pool alone,
 * so the hint asked again after this guess tries the same ones on what it
 * leaves, and finds what this search found. Where rows are held to earlier
 * scores, the later guesses are the words of `among`, which always are. */
function candidates(s: Search, among: readonly number[], top: boolean): Split[] {
  const pool = top || !s.held ? s.pool : among.map(s.asGuess);
  s.left -= pool.length * among.length;
  const width = top ? SEARCH_GUESSES : SEARCH_BELOW;
  // Among a few words, any that fits is worth a try: it may win outright.
  const few = among.length <= SEARCH_FEW;
  return ranked(s.guesses, pool, s.answers, among, s.len).filter(
    (c, i) => i < width || (few && c.fits),
  );
}

/** The first of {@link candidates} that finds every word of `among` within
 * `limit` guesses, this one included; `null` where none does, or the budget
 * ran out first. */
function pick(
  s: Search,
  among: readonly number[],
  limit: number,
  top = false,
): Split | null {
  for (const c of candidates(s, among, top)) {
    if (s.left <= 0) return null;
    if (finishes(s, c.guess, among, limit)) return c;
  }
  return null;
}

function findable(s: Search, among: readonly number[], limit: number): boolean {
  // Guessing the words in turn finds each within as many guesses as words.
  if (among.length <= limit) return true;
  if (limit <= 1) return false;
  const key = `${limit}:${among.join(",")}`;
  const known = s.memo.get(key);
  if (known !== undefined) return known;
  const ok = pick(s, among, limit) !== null;
  s.memo.set(key, ok);
  return ok;
}

/**
 * The best split of `among` ({@link ranked}) by a word of `pool` that finds
 * every word of it in `limit` guesses, this one included; `null` where the
 * search finds none.
 */
function choose(
  from: { readonly guesses: Encoded; readonly pool: readonly number[] },
  answers: Encoded,
  among: readonly number[],
  by: { readonly len: number; readonly limit: number; readonly held: boolean },
): Split | null {
  const { guesses, pool } = from;
  const { len, limit, held } = by;
  const s: Search = {
    guesses,
    answers,
    len,
    pool,
    held,
    asGuess: guesses === answers ? (a) => a : (a) => indexIn(guesses, answers.words[a]),
    memo: new Map(),
    left: SEARCH_BUDGET,
  };
  return pick(s, among, limit, true);
}

/** Where `word` is in `words`, which hold it. */
function indexIn(words: Encoded, word: string): number {
  let lo = 0;
  let hi = words.words.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (words.words[mid] < word) lo = mid + 1;
    else hi = mid;
  }
  if (words.words[lo] !== word) throw new Error(`word hint: ${word} is no guess`);
  return lo;
}

/** The first guess among each list of answers, chosen once: with nothing
 * scored, every answer fits, and the choice is the same in every game. */
const openings = new WeakMap<readonly string[], Split>();

export interface ChosenWord {
  readonly word: string;
  /** Whether the words counted are the answers, which a game deals. */
  readonly common: boolean;
  readonly fitting: number;
  readonly worst: number;
  /** Whether it is one of the words that fit, so could win. */
  readonly fits: boolean;
  /** Whether nothing has been scored yet. */
  readonly opening: boolean;
}

/** The word to open with. Every word fits, past what the search reads, so the
 * guesses left do not bear on the choice. The opening leaves the fewest words
 * on average, not at worst: the look-ahead takes the worst cases from the
 * second guess on, and on four letters the best worst case (AEON) left an _A_E
 * cluster no answer could finish in the rows. */
function openingOf(answers: Encoded, len: number): Split {
  const known = openings.get(answers.words);
  if (known !== undefined) return known;
  const all = answers.words.map((_, i) => i);
  const best = ranked(answers, all, answers, all, len).reduce((a, c) =>
    c.squares < a.squares ? c : a,
  );
  openings.set(answers.words, best);
  return best;
}

/**
 * The word to try next: the answer, of those the board accepts, that leaves
 * the fewest of the words still fitting whatever it scores ({@link better}).
 * A word that does not fit can split them better than any that does:
 * following only words that fit took up to twelve guesses over every
 * three-letter answer, among clusters such as BOW, COW, HOW and LOW. The
 * words counted are the answers, and every word of the list once no answer
 * fits (a game ID may hide any word), chosen then among those that fit.
 * `null` where no word fits.
 *
 * A pure function of the scored rows, so a plan recomputed after a mark names
 * the same guess.
 */
export function chooseWord(
  module: FillModule,
  rows: RowProbe,
  board: FillBoard,
): ChosenWord | null {
  const len = board.w;
  const list = wordListOf(module);
  const answers = encodedWords(list.answers(len));
  const opening = writtenRows(rows, board).length === 0;
  const limit = rowLimit(rows, board) - writtenRows(rows, board).length;
  const chosen = (
    words: Encoded,
    s: Split,
    common: boolean,
    fitting: number,
  ): ChosenWord => ({
    word: words.words[s.guess],
    common,
    fitting,
    worst: s.worst,
    fits: s.fits,
    opening,
  });
  if (opening)
    return chosen(answers, openingOf(answers, len), true, answers.words.length);
  // A variation may hold a row to the earlier scores (a hard board).
  const rules = rulesOf(module);
  const by = { len, limit, held: board.variations.length > 0 };
  const allowed = (words: Encoded): number[] =>
    words.words.flatMap((w, i) =>
      rules
        .violations(board, Int16Array.from(letterValues(w)))
        .every((v) => v.rule.startsWith("clue."))
        ? [i]
        : [],
    );
  const among = fittingIn(rows, board, answers);
  if (among.length > 0) {
    const pool = allowed(answers);
    const best = (): ChosenWord =>
      chosen(
        answers,
        ranked(answers, pool, answers, among, len)[0],
        true,
        among.length,
      );
    if (among.length > SEARCH_AMONG) return best();
    const common = choose({ guesses: answers, pool }, answers, among, by);
    if (common !== null) return chosen(answers, common, true, among.length);
    // Where no answer is sure to find the word in time, a word of the whole
    // list may be; not one with no vowel, which is an abbreviation (BLDG) or
    // a sound (TSK) a player would not take for a word.
    const guesses = encodedWords(list.guesses(len));
    const spoken = allowed(guesses).filter((i) => /[aeiouy]/.test(guesses.words[i]));
    const any = choose({ guesses, pool: spoken }, answers, among, by);
    return any !== null ? chosen(guesses, any, true, among.length) : best();
  }
  const guesses = encodedWords(list.guesses(len));
  const rare = fittingIn(rows, board, guesses);
  if (rare.length === 0) return null;
  const s =
    (rare.length > SEARCH_AMONG
      ? null
      : choose({ guesses, pool: rare }, guesses, rare, { ...by, held: true })) ??
    ranked(guesses, rare, guesses, rare, len)[0];
  return chosen(guesses, s, false, rare.length);
}
