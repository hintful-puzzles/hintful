/**
 * The grammar of a stated clause, shared by the compiler that checks a
 * description's clauses (`describe/compile-stated.ts`) and the renderer that speaks
 * them (`stated.ts`). `language/clause-notation.ts` parses it. The describe
 * script runs both under Node's type stripping.
 *
 * A clause is literal words and slots:
 *
 * - `{name}`: a word of the lexicon ({@link STATED_WORDS}), else a number term.
 * - `{role}`, `{role: words}`, `{role term}`, `{role term: words}`: a reference
 *   in a role ({@link SLOT_ROLES}) to the step's marks in that role, or to the
 *   elements a term holds.
 * - `{derived outline: words}`: a reference whose words claim something the board
 *   does not show (`derived` in `hint-words.ts`); any reference may be one.
 *   `{derived each outline: words}` claims it of each element apart, so each
 *   counts as a fact of its own (`derived`'s `"each"`).
 * - `{ring 1}`, `{ring then}`, `{ring 2+then: words}`: a reference to the squares
 *   the step places that value on (`1`, `2`, ...), or to those its placing
 *   techniques follow with (`then`), or both (`+`). `{ring mark: words}` is
 *   the marks the step sets (Tents' link), drawn on the hint's mark kind.
 *   {@link ringNames}
 * - `{has 2+then: , with {ring 2+then: its water}}`: words, references among
 *   them, said only where those squares are there; with a second form, `yes |
 *   no`, that one is said where they are not.
 * - `{piece term}`: the word for the piece of the two-state pair the number
 *   term names, by its shape ("block", "disc"; `PAIR_NAMES`, `piece.ts`).
 * - `{spelled term}`: the number term in words, "zero" to "ten" (a count that
 *   would read as a coordinate in digits), the numeral past ten.
 * - `{numeral term}`: the number term as a plain count, in digits, where `{term}`
 *   would print it as the board draws a value (a letter, say).
 * - `{a term}`: the number term as the board draws it, with its indefinite
 *   article ("an A", "a D").
 * - `{shown term}`: the elements a term holds as the board draws each, listed
 *   with "and" ("the 6", "the tall 4 and ? clue"), marking none of them: a
 *   clue the sentence is about, inside the region its ring draws. Two elements
 *   the sentence names that show the same are told apart by where they sit
 *   ("upper 3", `apart-by-position.ts`). `{shown term: outlined}` says the word
 *   before one no other shares its name ("outlined 3"). It may stand inside a
 *   reference's words.
 * - `{either term}`: a values term as alternatives, "pink, teal or yellow",
 *   where `{term}` lists them with "and".
 * - `{count: one | several}`: the first form where the number term `count` is 1,
 *   the second otherwise; its forms hold what an `if`'s do.
 * - `{if flag: yes | no}`: the form the step's flag term holds, whole; its forms
 *   hold what a clause does, references included, except inside a reference's
 *   words, where they hold literal words, number terms and further `if`s.
 * - `{or flags: a | b | c}`: the forms whose bit the number term `flags` has set
 *   (the first form is bit 0), listed as alternatives: "a, b or c". Its forms
 *   hold literal words only, and it may stand inside a `fit`'s.
 * - `{fit: longest | shorter | shortest}`: the first form with which the whole
 *   sentence fits `NARRATION_LIMIT`, else the last; its forms hold what a
 *   clause does, references included, and every `fit` of a sentence, those of
 *   the steps its clause terms speak among them, takes the same turn (a slot
 *   with fewer forms takes its last). It stands outside a reference's words.
 * - A reference's words are one form, or `one | several`; a slot inside them is
 *   a word, a number term, an `if`, or one of {@link STATED_INNER_WORDS}.
 */

import { type Piece, printClause } from "../../language/narration.ts";
import { need } from "../contract/need.ts";

/** The lexicon's words a clause may say anywhere: the noun for one square
 * and for several, the two shading states' names, and how a deduction's cells
 * share a unit with the one it decides (`alongside`, the game's units in words),
 * and the values a strike step removes (`struck`, each named once; `struckOr` as alternatives; `struckA` each with its indefinite article), and how
 * many parallel lines a step names (`tally`, in digits: a count is not a value
 * a game prints), and the kinds of region a value may not repeat in
 * (`regions`, "row and column" unless the game names more), and what a value
 * is called (`valueNoun`: "number", "letter"; a game's mode may decide it), and
 * the verb a square takes one by (`be`: "be", Rome's arrows "point"). */
export const STATED_WORDS: ReadonlySet<string> = new Set([
  "noun",
  "nouns",
  "valueNoun",
  "be",
  "alongside",
  "struck",
  "struckOr",
  "struckA",
  "tally",
  "regions",
  "shaded",
  "unshaded",
]);

/** The words only a reference's own words may say, about its elements: what
 * each shows, the unit stripes are taken as, and how many are still live
 * (`live`: a step followed in part narrows its reference, and the count
 * follows). */
export const STATED_INNER_WORDS: ReadonlySet<string> = new Set([
  "each",
  "unit",
  "live",
]);

/** The words the slot `p` holds, of a role that is nothing without them. */
export const wordsIn = (
  p: Extract<Piece, { role: string | null }>,
): readonly (readonly Piece[])[] => need(p.words, `the words of {${p.role} ${p.name}}`);

/** The words a reference takes when its slot gives none, by role. */
export const DEFAULT_FORMS: Readonly<Record<string, readonly string[]>> = {
  ring: ["this {noun}", "these {nouns}"],
  stripes: ["this {unit}"],
  outline: ["the outlined {noun}", "the outlined {nouns}"],
  strand: ["the outlined {noun}", "the outlined {nouns}"],
  strike: ["the struck {noun}", "the struck {nouns}"],
};

/** One piece of a callout's words: literal, or the words of a reference to
 * what it marks under a name. */
interface CalloutPiece {
  readonly text: string;
  /** A reference's words where it marks more than one element. */
  readonly several?: string;
  readonly ref: { readonly role: "outline" | "stripes"; readonly name: string } | null;
}

/**
 * A callout's words (`help.callouts`), which are literal words and
 * `{role name: words}` references alone: the help page says them with no
 * board to read a term or a count from. Throws on any other slot. Where the
 * marks are `counted`, as a dead end's words are (`hint.undo`), a reference
 * may say `{role name: one | several}`.
 */
export function calloutPieces(says: readonly Piece[], counted = false): CalloutPiece[] {
  return says.map((p) => {
    if ("text" in p) return { text: p.text, ref: null };
    const { role, name, words } = p;
    const [only, ...more] = words ?? [];
    if (
      (role !== "outline" && role !== "stripes") ||
      name === "" ||
      only === undefined ||
      more.length > (counted ? 1 : 0) ||
      p.derived !== undefined ||
      [only, ...more].some((form) => form.some((q) => "name" in q))
    )
      throw new Error(
        `a callout says literal words and {outline name: words} or {stripes name: words}${counted ? ", or {outline name: one | several}" : ""}, in "${printClause(says)}"`,
      );
    const said = (form: typeof only) =>
      form.map((q) => ("text" in q ? q.text : "")).join("");
    return {
      text: said(only),
      ...(more[0] === undefined ? {} : { several: said(more[0]) }),
      ref: { role, name },
    };
  });
}

/** A clause's slot, as the compiler checks it. */
export interface Slot {
  /** A word or term; with `role`, the term a reference is over, `null` for
   * the role's own marks. */
  readonly name: string | null;
  readonly role: string | null;
  /** The words and terms named inside a reference's words. */
  readonly inner: readonly string[];
  /** The flags of every `if` inside the slot's forms, nested ones too. */
  readonly flags: readonly string[];
  /** The terms it says as numbers (`numeral`, `spelled`, `a`, `piece`, `or`,
   * a count), which a word may not stand for. */
  readonly numbers?: readonly string[];
  /** The terms a `shown` inside a reference's words names, which hold
   * elements. */
  readonly shown?: readonly string[];
}

/** The roles that say their term as a number. */
const NUMBER_ROLES: ReadonlySet<string> = new Set([
  "piece",
  "spelled",
  "numeral",
  "a",
  "either",
  "or",
]);

const referenceInWords = (clause: readonly Piece[]): Error =>
  new Error(`a reference inside the words of "${printClause(clause)}"`);

/** The words a slot's forms hold, by how each is said. */
interface SlotWords {
  readonly inner: string[];
  readonly flags: string[];
  readonly numbers: string[];
  readonly shown: string[];
}

/** Adds to `into` the words of a slot's `forms`. Throws on a reference. */
function wordsWithin(
  clause: readonly Piece[],
  forms: readonly (readonly Piece[])[] | null,
  into: SlotWords,
): void {
  for (const p of (forms ?? []).flat()) {
    if (!("name" in p)) continue;
    if (p.role === "if") {
      into.flags.push(p.name);
      wordsWithin(clause, p.words, into);
    } else if (p.role === "count") {
      into.inner.push(p.name);
      into.numbers.push(p.name);
      wordsWithin(clause, p.words, into);
    } else if (p.role === null) into.inner.push(p.name);
    else if (p.role === "shown") into.shown.push(p.name);
    else if (NUMBER_ROLES.has(p.role)) {
      into.inner.push(p.name);
      into.numbers.push(p.name);
    } else throw referenceInWords(clause);
  }
}

/** Every slot of a clause, for the compiler to check: a slot of an `if`'s
 * forms is a slot of the clause, as a word said plainly. Throws on a malformed
 * one, and on a reference inside an `if`. */
export function slotsOf(clause: readonly Piece[]): Slot[] {
  const walk = (pieces: readonly Piece[]): Slot[] =>
    pieces.flatMap((p): Slot[] => {
      if (!("name" in p)) return [];
      // What a `has` holds is the clause's own, references and all.
      if (p.role === "has")
        return [
          { name: p.name, role: "has", inner: [], flags: [] },
          ...wordsIn(p).flatMap(walk),
        ];
      // What an `if` holds is the clause's own, references and all.
      if (p.role === "if")
        return [
          { name: p.name, role: "if", inner: [], flags: [p.name] },
          ...wordsIn(p).flatMap(walk),
        ];
      // So is what a `fit` holds.
      if (p.role === "fit")
        return [
          { name: "", role: "fit", inner: [], flags: [] },
          ...wordsIn(p).flatMap(walk),
        ];
      const into: SlotWords = { inner: [], flags: [], numbers: [], shown: [] };
      // A `shown`'s own word is literal.
      wordsWithin(clause, p.words, into);
      // A number role is said where its term is, which must be a number.
      if (p.role !== null && NUMBER_ROLES.has(p.role))
        return [{ name: p.name, role: null, inner: [], flags: [], numbers: [p.name] }];
      if (p.role === "count")
        // The term it counts and its forms' words are said plainly.
        return [p.name, ...into.inner].map(
          (n): Slot => ({
            name: n,
            role: null,
            inner: [],
            flags: into.flags,
            numbers: n === p.name ? [n] : into.numbers.filter((m) => m === n),
          }),
        );
      return [
        {
          name: p.role !== null && p.name === "" ? null : p.name,
          role: p.role,
          inner: into.inner,
          flags: into.flags,
          numbers: into.numbers,
          shown: into.shown,
        },
      ];
    });
  return walk(clause);
}
