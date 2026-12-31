/**
 * A step's words as its technique's description states them: clauses with
 * slots (`stated-clauses.ts` is their grammar), rendered against what a firing
 * says, its terms and the elements it marks, into the bound words of
 * `hint-words.ts`.
 *
 * A clause is whole, with slots, and never assembled from fragments by English
 * grammar, so the words are data and a second language would be a second set
 * of clauses. `describe/compile-stated.ts` checks every slot against the technique's
 * terms when the description is compiled, so a clause cannot name what its
 * technique does not state.
 */

import { DRAWN, parseClause, ringNames } from "../../language/clause-notation.ts";
import type { Piece } from "../../language/narration.ts";
import { isList } from "../../language/shapes.ts";
import type { ColorWord } from "../contract/color-word.ts";
import {
  CELL,
  derived,
  elementsOf,
  indefinite,
  joinOr,
  joinWith,
  joinWords,
  listOf,
  type MarkKind,
  mapWord,
  mark,
  NARRATION_LIMIT,
  Narration,
  NOTE,
  type Note,
  type Noun,
  phrase,
  type Relation,
  type Sentence,
  sentence,
  unshaped,
  type Words,
  whole,
  wordsOf,
} from "../contract/hint-words.ts";
import { need } from "../contract/need.ts";
import type { Point } from "../contract/types.ts";
import {
  PAIR_NAMES,
  type PairIndex,
  SHADED_NAME,
  UNSHADED_NAME,
} from "../render/piece.ts";
import { apartByPosition } from "./apart-by-position.ts";
import { DEFAULT_FORMS, STATED_WORDS, wordsIn } from "./stated-clauses.ts";

/** A step's parts as a description states them. */
export interface Clauses {
  readonly look?: string;
  readonly follows?: string;
  readonly move?: string;
  readonly effect?: string;
  /** What the move works toward, said first ("Working on tile 3:"); with no
   * `look` and no `effect`, the move only serves it. */
  readonly aim?: string;
  /** How the move answers a danger the `look` names ("One way to avoid it"),
   * said before the move: an `answers` relation. */
  readonly answers?: string;
  /** What a later leg of a journey says after its move, in place of `look` and
   * `follows`: the reasoning its first leg gave, as this square adds to it (an
   * `again` relation). A first leg ignores it. */
  readonly again?: string;
  /** What a later leg says as its move in place of `move`, where it differs
   * ("can't hold a domino either"); said with the `again` relation. */
  readonly later?: string;
}

/** Each kind of step's words as a description states them, by wording, for the
 * step or for each fact of its own: a compiled module's `STATED`. */
export type StatedKinds = Readonly<
  Record<
    string,
    {
      readonly step?: readonly Clauses[];
      readonly fact?: readonly Clauses[];
      /** The terms saying whether a step decides more than one element. */
      readonly several?: readonly string[];
    }
  >
>;

/** A part of a step's sentence a description states. */
export type ClausePart = Exclude<keyof Clauses, "answers">;

/** What a clause is rendered against: a firing's terms and marks, and the
 * game's words. */
export interface StatedContext<E, R = E> {
  /** What the references are drawn on. */
  readonly kind: MarkKind<E>;
  /** What `ring` references are drawn on, where the step decides elements of
   * another kind than the ones it marks (a wall on an edge, the squares it
   * reasons from). */
  readonly ringKind?: MarkKind<R>;
  /** Where a role marks elements of several sorts (its marks a set by sort),
   * what a reference to one sort is drawn on. */
  readonly kinds?: Readonly<Record<string, MarkKind<E>>>;
  /** Where a term's elements are drawn on a kind of their own, not the
   * step's: a number that lies inside the squares it outlines (Range's). */
  readonly termKinds?: Readonly<Record<string, MarkKind<E>>>;
  /** The element a named term's index names, where `termKinds` draws it on a
   * kind whose elements are not the step's (edges among squares). */
  readonly termAt?: Readonly<Record<string, (index: number) => E>>;
  /** The element a term's index names. */
  at(index: number): E;
  /** What the step decides at a term's index, for a `ring` naming a term, where
   * the step decides elements of another kind than `at` gives ({@link ringKind}).
   * Throws where it decides nothing there: a ring is on the step's own move. */
  ringAt?(index: number): R;
  /** What the step decides. */
  readonly ring: readonly R[];
  /** What the step decides to be `n`, for `{ring n}`. */
  placing?(n: number): readonly R[];
  /** What the step's placing techniques follow with, which it shows and makes
   * but does not decide, for `{ring then}`. */
  readonly consequences?: readonly R[];
  /** What the step's move adds for what the rules carry on from it
   * (`carried.ts`): each clause, after the move, whose `{ring}` is over its
   * own elements. */
  readonly carried?: readonly {
    readonly clause: string;
    readonly ring: readonly R[];
  }[];
  /** The marks the step sets, for `{ring mark}`, and the kind they are drawn
   * on: a link, not the cell it is set on. */
  readonly marking?: { readonly kind: MarkKind<E>; readonly els: readonly E[] };
  /** The elements the step marks in each other role, and its ring by sort
   * where a planner's step decides elements of several. */
  readonly marks: Readonly<
    Partial<
      Record<
        "outline" | "stripes" | "strand" | "strike" | "ring",
        readonly E[] | Readonly<Record<string, readonly E[]>>
      >
    >
  >;
  /** The technique's terms, by name: numbers, and element indices or sets of
   * them. */
  readonly terms: Readonly<Record<string, unknown>>;
  /** A value as the board draws it: a color word where the value is a color
   * whose name differs by scheme (Map's), said only as a whole slot. */
  value(n: number): string | ColorWord;
  /** The member of the two-state pair a number term names, for `{piece term}`. */
  piece?(n: number): PairIndex;
  /** Whether the step is a later leg of its firing, which says its `again`
   * clause after the move in place of `look` and `follows`. */
  readonly later?: boolean;
  /** What an element shows, for `{each}` and `{shown}`: its number, or its
   * words where the board draws it as more than one ("tall 4"). */
  shows?(e: E): number | string;
  /** The noun for one element of `kind`: the lexicon's "square" unless the
   * game declares its own. */
  readonly noun?: Noun;
  /** The noun a `ring` reference without words of its own says, where the
   * ring is drawn on `ringKind`: `noun` names elements of `kind`, so a ring
   * of another kind with neither its words nor this is refused. */
  readonly ringNoun?: Noun;
  /** How cells share a unit, in the game's units ("in a line or block
   * with"); "in line with" where the game declares none. */
  readonly alongside?: string;
  /** What a value is called, for `{valueNoun}`: "number" unless the game's
   * values are letters, elements or heights. */
  readonly valueNoun?: string;
  /** The verb a square takes a value by, for `{be}` ("it can only {be} 3"):
   * "be" unless the game's values are ways, as Rome's arrows "point". */
  readonly be?: string;
  /** The values a strike step removes, for `{struck}` and `{struckOr}`: the order is the
   * solver's, and each is named once, smallest first. */
  readonly struck?: readonly number[];
  /** The notes a strike step crosses out, as the player presses them: where
   * the clauses state no move, the step closes on them ({@link strikeClosing}). */
  readonly strikes?: readonly Note[];
  /** The value a note's `n` is, where it is not the value itself (Undead's
   * monster bits). */
  noteValue?(n: number): number;
  /** The kinds of region a value may not repeat in, for `{regions}`. */
  readonly regions?: string;
  /** How many parallel lines the step names, for `{tally}`. */
  readonly tally?: number;
  /** The noun a set of elements in stripes is, taken whole ("row"). */
  unit?(els: readonly E[]): string;
  /** Which form every `{fit: …}` of the sentence takes (`statedSentence`
   * tries them in turn); the first where unset. */
  readonly fit?: number;
  /** The terms with each step they speak in place at its form `fit`, and the
   * most forms any of those has: a step's `clause` terms, whose own `{fit}`s
   * turn with the sentence's. */
  readonly spoken?: {
    readonly turns: number;
    terms(fit: number): StatedContext<E>["terms"];
  };
  /** What the sentence calls each element it names by what it shows
   * (`{shown …}`), by the element: set by the parts' renderer. */
  readonly names?: (e: E) => string;
}

const nounOf = (noun: Noun, many: boolean): string =>
  typeof noun === "string" ? (many ? `${noun}s` : noun) : many ? noun[1] : noun[0];

/** A clause's pieces with each `if` replaced by the form its flag term holds. */
function expand<E>(pieces: readonly Piece[], cx: StatedContext<E>): Piece[] {
  return pieces.flatMap((p): Piece[] => {
    if (!("name" in p)) return [p];
    if (p.role === "count") {
      // A step's list of values counts as how many it holds.
      const t = cx.terms[p.name];
      const n = Array.isArray(t) ? t.length : t;
      if (typeof n !== "number")
        throw new Error(`stated clause: {${p.name}: …} is no count term`);
      return expand(wordsIn(p)[n === 1 ? 0 : 1], cx);
    }
    // Words that are said only where the squares they name are there.
    if (p.role === "has") {
      const [yes, no = []] = wordsIn(p);
      return expand(squaresNamed(p.name, cx).length === 0 ? no : yes, cx);
    }
    if (p.role === "or") {
      const bits = cx.terms[p.name];
      if (typeof bits !== "number")
        throw new Error(`stated clause: {or ${p.name}: …} is no number term`);
      const said = wordsIn(p)
        .filter((_, i) => (bits >> i) & 1)
        .map((form) => form.map((q) => ("text" in q ? q.text : "")).join(""));
      return [{ text: joinOr(said) }];
    }
    if (p.role === "fit") {
      const forms = wordsIn(p);
      return expand(forms[Math.min(cx.fit ?? 0, forms.length - 1)], cx);
    }
    if (p.role === "if") {
      const flag = cx.terms[p.name];
      if (typeof flag !== "boolean")
        throw new Error(`stated clause: {if ${p.name}} is no flag term`);
      return expand(wordsIn(p)[flag ? 0 : 1], cx);
    }
    return [
      p.words === null ? p : { ...p, words: p.words.map((form) => expand(form, cx)) },
    ];
  });
}

function render<E>(src: string, cx: StatedContext<E>): Narration {
  const lits: string[] = [""];
  const vals: Narration[] = [];
  const say = (w: Words): void => {
    if (typeof w === "string") lits[lits.length - 1] += w;
    else {
      vals.push(w);
      lits.push("");
    }
  };
  for (const p of expand(parseClause(src), cx)) {
    if ("text" in p) lits[lits.length - 1] += p.text;
    else if (p.role === null || p.role === "either")
      say(colored(p.name, cx, p.role === "either"));
    else if (p.role === "numeral") lits[lits.length - 1] += numeral(p.name, cx);
    else if (p.role === "a") say(article(p.name, cx));
    else if (p.role === "piece") lits[lits.length - 1] += pieceOf(p.name, cx);
    else if (p.role === "spelled") lits[lits.length - 1] += spelled(p.name, cx);
    else if (p.role === "shown") lits[lits.length - 1] += shownOf(p, cx);
    else {
      vals.push(reference(p, cx));
      lits.push("");
    }
  }
  return phrase(Object.assign([...lits], { raw: lits }), ...vals);
}

const SPELLED = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

/** A number term as the board draws it, with its indefinite article: in
 * each scheme, where it is a color word. */
function article<E>(term: string, cx: StatedContext<E>): Words {
  const t = cx.terms[term];
  const a = (s: string): string => `${indefinite(s)} ${s}`;
  if (typeof t === "number" && !STATED_WORDS.has(term))
    return wordsOf(mapWord(cx.value(t), a));
  const v = word(term, cx, null);
  if (typeof v !== "string")
    throw new Error(`stated clause: {a ${term}} is no single value`);
  return a(v);
}

/** A number term as a plain count, in digits; a list of words is counted. */
function numeral<E>(term: string, cx: StatedContext<E>): string {
  const t = cx.terms[term];
  const n = Array.isArray(t) && typeof t[0] === "string" ? t.length : t;
  if (typeof n !== "number")
    throw new Error(`stated clause: {numeral ${term}} is no number term`);
  return String(n);
}

/** The elements a term holds, for a `shown` of it. */
function shownElements<E>(term: string, cx: StatedContext<E>): readonly E[] {
  const t = cx.terms[term];
  const at = cx.termAt?.[term] ?? cx.at;
  const els =
    typeof t === "number"
      ? [at(t)]
      : Array.isArray(t)
        ? (t as number[]).map((i) => at(i))
        : null;
  if (els === null || !cx.shows)
    throw new Error(
      `stated clause: {shown ${term}} needs a term of elements and what each shows`,
    );
  return els;
}

/** What each element shows, in words. */
const showsOf = <E>(cx: StatedContext<E>) =>
  need(cx.shows, "what an element shows, which a clause says");

/** A `shown` slot's words: each element of its term as the board draws it,
 * marking none, told from another of its name by where it sits; the slot's
 * own word goes before one no other shares its name. */
function shownOf<E>(
  p: Extract<Piece, { role: string | null }>,
  cx: StatedContext<E>,
): string {
  const shows = showsOf(cx);
  const [lone] = p.words ?? [];
  const word = lone?.map((q) => ("text" in q ? q.text : "")).join("");
  return joinWith(
    shownElements(p.name, cx).map((e) => {
      const plain = String(shows(e));
      const name = cx.names?.(e) ?? plain;
      return word !== undefined && name === plain ? `${word} ${name}` : name;
    }),
  );
}

/** The names of the elements the parts `srcs` say by what they show, two of
 * one name told apart by where they sit. */
function shownNames<E>(
  srcs: readonly string[],
  cx: StatedContext<E>,
): ((e: E) => string) | null {
  const named: E[] = [];
  const collect = (pieces: readonly Piece[]): void => {
    for (const p of pieces) {
      if (!("name" in p)) continue;
      if (p.role === "shown") named.push(...shownElements(p.name, cx));
      else for (const form of p.words ?? []) collect(form);
    }
  };
  for (const src of srcs) collect(expand(parseClause(src), cx));
  if (named.length === 0) return null;
  const shows = showsOf(cx);
  // An element a `shown` names is a square, which has a place.
  return apartByPosition(
    named,
    (e) => e as unknown as Point,
    (e) => String(shows(e)),
  );
}

function spelled<E>(term: string, cx: StatedContext<E>): string {
  const n = cx.terms[term];
  if (typeof n !== "number")
    throw new Error(`stated clause: {spelled ${term}} is no number term`);
  return SPELLED[n] ?? String(n);
}

function pieceOf<E>(term: string, cx: StatedContext<E>): string {
  const n = cx.terms[term];
  if (typeof n !== "number" || !cx.piece)
    throw new Error(
      `stated clause: {piece ${term}} needs a number term and the game's pieces`,
    );
  return PAIR_NAMES[cx.piece(n)];
}

/** A whole slot outside a reference: a value term, or the struck values,
 * stays a color word where the game's values are colors, so the scheme picks
 * its name; any other is {@link word}'s. `either` lists a values term as
 * alternatives. */
function colored<E>(
  name: string,
  cx: StatedContext<E>,
  either = false,
): string | Narration {
  const t = cx.terms[name];
  // Another step's clause, spoken with its references (a step's `clause` term).
  if (t instanceof Narration) {
    if (either) throw new Error(`stated clause: {either ${name}} is no values term`);
    return t;
  }
  // Words the planner supplies (a unit's name, a listed word, a guess) are
  // its data, which the description's lint has read where it lists them.
  if (typeof t === "string" && !STATED_WORDS.has(name)) {
    if (either) throw new Error(`stated clause: {either ${name}} is no values term`);
    return Narration.verbatim(t);
  }
  // A list of words the board spells, said as they are.
  if (Array.isArray(t) && t.length > 0 && t.every((w) => typeof w === "string"))
    return Narration.verbatim((either ? joinOr : joinWith)(t));
  const values =
    (name === "struck" || name === "struckOr") && cx.struck
      ? [...new Set(cx.struck)].sort((a, b) => a - b).map(cx.value)
      : typeof t === "number" && !STATED_WORDS.has(name)
        ? [cx.value(t)]
        : Array.isArray(t)
          ? (t as readonly number[]).map(cx.value)
          : [];
  if (either && !Array.isArray(t))
    throw new Error(`stated clause: {either ${name}} is no values term`);
  if (values.every((v) => typeof v === "string"))
    return either ? joinOr(values) : word(name, cx, null);
  return listOf(
    values.map((v) => (typeof v === "string" ? phrase`${v}` : v)),
    either || name === "struckOr" ? "or" : "and",
  );
}

/** A word or a number term, said outside a reference, or inside one's words
 * about its live elements `els`: a value in each scheme, where it is a color
 * word. */
function word<E>(name: string, cx: StatedContext<E>, els: readonly E[] | null): Words {
  const value = cx.value;
  const noun = cx.noun ?? "square";
  switch (name) {
    case "noun":
      return nounOf(noun, false);
    case "nouns":
      return nounOf(noun, true);
    case "alongside":
      return cx.alongside ?? "in line with";
    case "valueNoun":
      return cx.valueNoun ?? "number";
    case "be":
      return cx.be ?? "be";
    case "struck":
      if (!cx.struck)
        throw new Error("stated clause: {struck} needs the step's strikes");
      return joinWords([...new Set(cx.struck)].sort((a, b) => a - b).map(value));
    case "struckA":
      if (!cx.struck)
        throw new Error("stated clause: {struckA} needs the step's strikes");
      return joinWords(
        [...new Set(cx.struck)]
          .sort((a, b) => a - b)
          .map(value)
          .map((v) => mapWord(v, (s) => `${indefinite(s)} ${s}`)),
      );
    case "struckOr":
      if (!cx.struck)
        throw new Error("stated clause: {struckOr} needs the step's strikes");
      return joinWords([...new Set(cx.struck)].sort((a, b) => a - b).map(value), "or");
    case "regions":
      return cx.regions ?? "row or column";
    case "tally":
      if (cx.tally === undefined)
        throw new Error("stated clause: {tally} needs the step's line count");
      return String(cx.tally);
    case "shaded":
      return SHADED_NAME;
    case "unshaded":
      return UNSHADED_NAME;
    case "each":
      if (els === null)
        throw new Error("stated clause: {each} says a reference's elements");
      return joinWith(els.map((e) => String(showsOf(cx)(e))));
    case "live":
      if (els === null)
        throw new Error("stated clause: {live} counts a reference's elements");
      return String(els.length);
    case "unit":
      if (els === null || !cx.unit)
        throw new Error("stated clause: {unit} needs the game's units");
      return cx.unit(els);
  }
  const t = cx.terms[name];
  if (typeof t === "number") return wordsOf(value(t));
  // A unit term holds the unit's name.
  if (typeof t === "string") return t;
  // A step's values, in the order the planner gives them.
  if (Array.isArray(t)) return joinWords((t as readonly number[]).map(value));
  throw new Error(`stated clause: {${name}} is no word, no number and no unit term`);
}

/** The squares a `ring` reference or a `has` slot names (`ringNames`). */
function squaresNamed<E>(name: string, cx: StatedContext<E>): readonly E[] {
  return need(ringNames(name), "the squares a reference names").flatMap((n) => {
    const els =
      n === "then"
        ? cx.consequences
        : n === "mark"
          ? cx.marking?.els
          : cx.placing?.(Number(n));
    if (els === undefined)
      throw new Error(`stated clause: {… ${n}} needs the squares the step places`);
    return els;
  });
}

/** The elements the term `name`, holding `t`, is drawn as in a `role`
 * reference: a ring's are what the step decides there. */
function termElements<E>(
  name: string,
  t: unknown,
  role: string,
  cx: StatedContext<E>,
): readonly E[] {
  // In a ring drawn on a kind of its own, `R` is that kind's element.
  const decided =
    role === "ring" && cx.termKinds?.[name] === undefined ? cx.ringAt : undefined;
  const at = cx.termAt?.[name] ?? decided ?? cx.at;
  if (typeof t === "number") return [at(t)];
  if (Array.isArray(t)) return (t as number[]).map((i) => at(i));
  throw new Error(`stated clause: {${role} ${name}} names no element term`);
}

/** Whether a reference takes its form for several. Stripes are one line or area
 * taken whole, unless the clause gives them words of their own. */
const saysSeveral = (role: string, worded: boolean, keys: readonly string[]): boolean =>
  (role !== "stripes" || worded) && new Set(keys).size > 1;

/** One piece of a reference's words, said of its `live` elements. */
function innerWords<E>(q: Piece, cx: StatedContext<E>, live: readonly E[]): Words {
  if ("text" in q) return q.text;
  switch (q.role) {
    case "piece":
      return pieceOf(q.name, cx);
    case "spelled":
      return spelled(q.name, cx);
    case "shown":
      return shownOf(q, cx);
    case "numeral":
      return numeral(q.name, cx);
    case "a":
      return article(q.name, cx);
    default:
      return word(q.name, cx, live);
  }
}

/** Whether a clause has the noun of what it marks among its words. */
const saysNoun = (clause: readonly Piece[]): boolean =>
  clause.some((q) => "name" in q && (q.name === "noun" || q.name === "nouns"));

function reference<E>(
  p: Extract<Piece, { role: string | null }>,
  cx: StatedContext<E>,
): Narration {
  const role = need(p.role, "the role of a reference");
  let els: readonly E[];
  let kind = role === "ring" ? (cx.ringKind ?? cx.kind) : cx.kind;
  // A ring is in the marks only where a step gives it by sort.
  const ofRole = cx.marks[role as "outline"];
  const plain = isList(ofRole) ? ofRole : [];
  // A role of several sorts, which a reference names one of, a sort before a
  // term of the same name; one naming a term instead draws the term's
  // elements, as in any role.
  const bySort = ofRole === undefined || isList(ofRole) ? null : ofRole;
  if (bySort !== null && (p.name in bySort || !(p.name in cx.terms))) {
    if (!(p.name in bySort))
      throw new Error(
        `stated clause: {${role} ${p.name}} names no sort the step marks`,
      );
    els = bySort[p.name];
    kind = cx.kinds?.[p.name] ?? cx.kind;
  } else if (role === "ring" && p.name === "mark") {
    if (cx.marking === undefined)
      throw new Error("stated clause: {ring mark} needs the marks the step sets");
    els = cx.marking.els;
    kind = cx.marking.kind;
  } else if (role === "ring" && ringNames(p.name) !== null)
    els = squaresNamed(p.name, cx);
  else if (p.name !== "") {
    const t = cx.terms[p.name];
    kind = cx.termKinds?.[p.name] ?? kind;
    els = termElements(p.name, t, role, cx);
  } else if (role === "ring") els = cx.ring;
  else els = plain;
  const forms = p.words ?? DEFAULT_FORMS[role].map(parseClause);
  // A ring is named by its own noun, in the default words or as its words'
  // `{noun}`: a kind's sentence says "the ringed {noun}" whatever it rings.
  const namesNoun = p.words === null || forms.some(saysNoun);
  if (
    role === "ring" &&
    namesNoun &&
    cx.ringNoun === undefined &&
    cx.ringKind !== undefined &&
    cx.ringKind.name !== cx.kind.name
  )
    throw new Error(
      `stated clause: {ring} is drawn on ${cx.ringKind.name}s, which the game's noun does not name: give it words, or the hint a ringNoun`,
    );
  const said =
    role === "ring" && cx.ringNoun !== undefined ? { ...cx, noun: cx.ringNoun } : cx;
  const say = (live: readonly E[]): Words => {
    const several =
      forms.length > 1 &&
      saysSeveral(
        role,
        p.words !== null,
        live.map((e) => kind.key(e)),
      );
    return wordsOf(...forms[several ? 1 : 0].map((q) => innerWords(q, said, live)));
  };
  const ref = mark.as(DRAWN[role], role === "stripes" ? whole(kind) : kind, els, say);
  return p.derived === undefined ? ref : derived(ref, p.derived);
}

/** A step's parts, rendered; `move` only where the clauses state one. */
export function statedParts<E, R = E>(
  c: Clauses,
  context: StatedContext<E, R>,
  /** Whether the look may open the sentence: not after a sequence's "Next,". */
  lookOpens = true,
): {
  aim?: Narration;
  look?: Narration;
  follows?: Narration;
  move?: Narration;
  effect?: Narration;
  again?: Narration;
  later?: Narration;
} {
  // The ring's elements are of the kind `ringKind` names, which only a ring
  // reference reads.
  const given = context as unknown as StatedContext<E>;
  // What this leg says, so two elements are told apart only where both are.
  const said =
    given.later === true && c.again !== undefined
      ? [c.again, c.later ?? c.move]
      : [c.aim, c.look, c.follows, c.move, c.effect];
  const names = shownNames(
    said.filter((s): s is string => s !== undefined),
    given,
  );
  const cx = names === null ? given : { ...given, names };
  // A look opens the sentence unless an aim goes before it.
  const look = (src: string): Narration =>
    c.aim === undefined && lookOpens ? render(src, cx).capitalized() : render(src, cx);
  return {
    ...(c.aim === undefined ? {} : { aim: render(c.aim, cx) }),
    ...(c.again === undefined ? {} : { again: render(c.again, cx) }),
    ...(c.later === undefined ? {} : { later: render(c.later, cx) }),
    ...(c.look === undefined ? {} : { look: look(c.look) }),
    ...(c.follows === undefined ? {} : { follows: render(c.follows, cx) }),
    ...(c.move === undefined ? {} : { move: render(c.move, cx) }),
    ...(c.effect === undefined ? {} : { effect: render(c.effect, cx) }),
  };
}

/** A step's words, from its stated parts; `closing` is the move's words where
 * the clauses state none, the engine's from the fact, and `relation` how the
 * move stands to its look where a search judged it (else the clauses say:
 * forced, or serving an aim). */
export function statedSentence<E, R = E>(
  c: Clauses,
  context: StatedContext<E, R>,
  closing: Narration | null = null,
  relation: Relation | null = null,
): Sentence {
  const cx = context as unknown as StatedContext<E>;
  const turns = Math.max(
    clauseTurns(c),
    cx.spoken?.turns ?? 1,
    ...(cx.carried ?? []).map(({ clause }) => fitForms(parseClause(clause))),
  );
  const at = (fit: number): Sentence =>
    statedOnce(
      c,
      {
        ...cx,
        fit,
        ...(cx.spoken === undefined ? {} : { terms: cx.spoken.terms(fit) }),
      },
      closing,
      relation,
    );
  for (let fit = 0; fit < turns - 1; fit++) {
    const said = at(fit);
    if (said.text.length <= NARRATION_LIMIT) return said;
  }
  return at(turns - 1);
}

/** The most forms of any `fit` in `c`'s parts. */
export function clauseTurns(c: Clauses): number {
  return Math.max(
    1,
    ...Object.values(c).map((src) =>
      src === undefined ? 0 : fitForms(parseClause(src)),
    ),
  );
}

/** The most forms of any `fit` in `pieces`, those inside an `if` included. */
function fitForms(pieces: readonly Piece[]): number {
  return Math.max(
    0,
    ...pieces.map((p) => {
      if (!("name" in p) || p.words === null) return 0;
      const inner = Math.max(0, ...p.words.map(fitForms));
      return p.role === "fit" ? Math.max(p.words.length, inner) : inner;
    }),
  );
}

/**
 * A strike step's move where its clauses state none, in the words a firing's
 * strike closes on (`hint-text.ts`'s `candidateConclusions`): the struck
 * notes, named by value, "must go". Where they are is said, striped, unless a
 * reference the sentence already says names their squares and no others; a
 * later leg adds "too".
 */
function strikeClosing<E>(
  cx: StatedContext<E>,
  strikes: readonly Note[],
  said: readonly Narration[],
): Narration {
  const struck = mark.as("strike", NOTE, strikes, (els) => {
    const vs = [...new Set(els.map((e) => cx.noteValue?.(e.n) ?? e.n))]
      .sort((a, b) => a - b)
      .map((n) => cx.value(n));
    // Numerals list bare, as a firing's do ("3 and 5"). A word names a thing
    // the board also shows placed, so it says which mark it is ("the struck
    // ghost"), in its plural where struck from several squares.
    if (vs.every((v) => typeof v === "string" && /^\d+$/.test(v)))
      return vs.length > 1 ? joinWords(vs) : `the ${vs[0] as string}`;
    const many = new Set(els.map((e) => CELL.key(e))).size > 1;
    return wordsOf(
      "the struck ",
      joinWords(many ? vs.map((v) => mapWord(v, (s) => `${s}s`)) : vs),
    );
  });
  const cells = [
    ...new Map(strikes.map((k) => [CELL.key(k), { x: k.x, y: k.y }])).values(),
  ];
  const keys = new Set(cells.map((c) => CELL.key(c)));
  const named = said.some((n) =>
    n.refs.some((r) => {
      const marked = elementsOf(r, CELL);
      if (marked === null) return false;
      const ks = new Set(marked.map((e) => CELL.key(e)));
      return ks.size === keys.size && [...ks].every((k) => keys.has(k));
    }),
  );
  const too = cx.later === true ? " too" : "";
  if (named) return phrase`${struck} must go${too}`;
  const where = mark.this("stripes", CELL, cells, cx.noun ?? "square");
  return phrase`${struck} in ${where} must go${too}`;
}

/** What ties a sentence's move to the rest of it. A move with an aim serves it
 * unless a search proved more: an aimed planner's step claims no "so" of its
 * own. A sequence's leg says its effect after the move, as a lone move does. */
function relationSaid<E>(
  c: Clauses,
  cx: StatedContext<E>,
  {
    aimed,
    effect,
    relation,
  }: {
    readonly aimed: boolean;
    readonly effect: Narration | null;
    readonly relation: Relation | null;
  },
): Relation {
  if (effect !== null)
    return relation?.kind === "sequence"
      ? { ...relation, effect }
      : { kind: "effect", effect };
  if (c.answers !== undefined)
    return { kind: "answers", how: render(c.answers, cx).text };
  return relation ?? { kind: aimed ? "serves" : "forced" };
}

function statedOnce<E>(
  c: Clauses,
  cx: StatedContext<E>,
  closing: Narration | null,
  relation: Relation | null,
): Sentence {
  const { effect, again, later, ...parts } = statedParts(
    c,
    cx,
    !(relation?.kind === "sequence" && relation.at !== "first"),
  );
  const againSaid = cx.later === true && again !== undefined;
  const own =
    parts.move ??
    closing ??
    (cx.strikes === undefined
      ? null
      : strikeClosing(
          cx,
          cx.strikes,
          againSaid
            ? [again]
            : [parts.aim, parts.look, parts.follows, effect].filter(
                (n): n is Narration => n !== undefined,
              ),
        ));
  const move = (cx.carried ?? []).reduce(
    (said, { clause, ring }) =>
      said === null ? null : phrase`${said}${render(clause, { ...cx, ring })}`,
    own,
  );
  // A wording that states only its look leaves the move to the ringed squares
  // and the board (Filling's region that fits exactly into them).
  if (
    move === null &&
    parts.look !== undefined &&
    parts.follows === undefined &&
    parts.aim === undefined &&
    effect === undefined &&
    relation === null
  )
    return unshaped(phrase`${parts.look}.`, "evident");
  if (move === null)
    throw new Error("stated clause: no move, and no closing from the fact");
  if (againSaid)
    return sentence({
      move: later ?? move,
      relation: { kind: "again", basis: again },
    });
  // A wording that states only its move has nothing to say but the move
  // (Flood's fill that joins no square).
  if (
    effect === undefined &&
    parts.look === undefined &&
    parts.follows === undefined &&
    parts.aim === undefined &&
    relation === null
  )
    return unshaped(phrase`${move}.`.capitalized(), "bare");
  return sentence({
    ...parts,
    move,
    relation: relationSaid(c, cx, {
      aimed: parts.aim !== undefined,
      effect: effect ?? null,
      relation,
    }),
  });
}
