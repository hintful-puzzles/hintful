/**
 * A sentence as a description writes it: literal words, the terms they name,
 * and the builders for each kind of slot (`engine/hint/stated-clauses.ts` says
 * what each means). A reference holds its term, and `game()` reads the name it
 * is said by.
 */

import type { Clause, Piece } from "./narration.ts";
import { name, Term } from "./term.ts";

/** A term a sentence refers to. */
export type Ref = Term<unknown>;

type Slot =
  | { text: string }
  | {
      over: Ref | string;
      role: string | null;
      words: readonly Said[] | null;
      derived?: "fact" | "each";
    };

export class Said {
  readonly slots: readonly Slot[];

  constructor(slots: readonly Slot[]) {
    this.slots = slots;
  }
}

/** Literal words, or a sentence. */
export type Words = string | Said;

const said = (w: Words): Said =>
  typeof w === "string" ? new Said(w === "" ? [] : [{ text: w }]) : w;

const slot = (
  over: Ref | string,
  role: string | null,
  words: readonly Words[] | null,
): Said => new Said([{ over, role, words: words === null ? null : words.map(said) }]);

/** `slots` with each run of literal words as one. */
function joined(slots: readonly Slot[]): Slot[] {
  const out: Slot[] = [];
  for (const s of slots) {
    const last = out[out.length - 1];
    if ("text" in s && last !== undefined && "text" in last)
      out[out.length - 1] = { text: last.text + s.text };
    else out.push(s);
  }
  return out;
}

/**
 * A sentence: `say\`${outline(c)} has no line\``. A term interpolated is a
 * reference to it, and a sentence is said in place. A template laid over
 * several lines reads as one, as a folded paragraph does.
 */
export function say(
  strings: TemplateStringsArray,
  ...values: readonly (Ref | Words)[]
): Said {
  const slots: Slot[] = [];
  strings.forEach((chunk, i) => {
    let text = chunk;
    if (i === 0) text = text.replace(/^[ \t]*\n\s*/, "");
    if (i === strings.length - 1) text = text.replace(/\s*\n\s*$/, "");
    text = text.replace(/[ \t]*\n\s*/g, " ");
    if (text !== "") slots.push({ text });
    if (i === values.length) return;
    const v = values[i];
    if (typeof v === "string") slots.push({ text: v });
    else if (v instanceof Said) slots.push(...v.slots);
    else slots.push({ over: v, role: null, words: null });
  });
  return new Said(joined(slots.filter((s) => !("text" in s) || s.text !== "")));
}

/** A mark's role: over a term, or the mark's own, with its words. */
const marking =
  (role: string) =>
  (...args: [Ref | number, ...Words[]] | Words[]): Said => {
    const [first, ...rest] = args;
    const names = first instanceof Term || typeof first === "number";
    const over = !names ? "" : typeof first === "number" ? `${first}` : first;
    const words = (names ? rest : args) as Words[];
    return slot(over, role, words.length === 0 ? null : words);
  };

/** Where a technique says the break that held (`breaks`). */
export const broke: Ref = name("broke");

/** The word for one of what the step rings. */
export const noun: Ref = name("noun");

/** A mark a sentence refers to by the name `says.marks` states it under. */
export const marked = (mark: string): Ref => name(mark);

export const ring = marking("ring");
export const outline = marking("outline");
export const stripes = marking("stripes");
export const strand = marking("strand");
export const strike = marking("strike");

export const numeral = (n: Ref): Said => slot(n, "numeral", null);
export const piece = (t: Ref): Said => slot(t, "piece", null);
export const spelled = (t: Ref): Said => slot(t, "spelled", null);
/** The term with its article. */
export const article = (t: Ref): Said => slot(t, "a", null);
export const either = (t: Ref): Said => slot(t, "either", null);
export const shown = (t: Ref, word?: Words): Said =>
  slot(t, "shown", word === undefined ? null : [word]);
/** A form for the squares named, and another where there are none. */
export const has = (squares: Ref | number, form: Words, otherwise?: Words): Said =>
  slot(
    typeof squares === "number" ? `${squares}` : squares,
    "has",
    otherwise === undefined ? [form] : [form, otherwise],
  );
/** One form where the flag holds and another where it does not. */
export const when = (flag: Ref, yes: Words, no: Words): Said =>
  slot(flag, "if", [yes, no]);
/** The form for which of several the term is. */
export const oneOf = (t: Ref, ...forms: [Words, Words, ...Words[]]): Said =>
  slot(t, "or", forms);
/** The first form that fits. */
export const firstFit = (...forms: [Words, Words, ...Words[]]): Said =>
  slot("", "fit", forms);
/** One form for a count of one, and one for several. */
export const plural = (n: Ref, one: Words, several: Words): Said =>
  slot(n, "count", [one, several]);

/** A reference whose words claim what the board does not show: one fact, or
 * one of each element. */
const deriving =
  (derived: "fact" | "each") =>
  (reference: Said): Said => {
    const [only, ...rest] = reference.slots;
    if (only === undefined || rest.length > 0 || "text" in only)
      throw new Error("a derived reference is one mark's reference");
    return new Said([{ ...only, derived }]);
  };

export const derived = deriving("fact");
export const derivedEach = deriving("each");

/** The sentence as a tree, each reference under the name `nameOf` gives its
 * term. */
export function clauseOf(sentence: Said, nameOf: (t: Ref) => string): Clause {
  return sentence.slots.map((s): Piece => {
    if ("text" in s) return { text: s.text };
    return {
      name: typeof s.over === "string" ? s.over : nameOf(s.over),
      role: s.role,
      words: s.words === null ? null : s.words.map((w) => clauseOf(w, nameOf)),
      ...(s.derived === undefined ? {} : { derived: s.derived }),
    };
  });
}
