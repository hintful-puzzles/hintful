/**
 * The notation of a clause, parsed to the tree `narration.ts` states:
 * literal words and slots. `engine/hint/stated-clauses.ts` says what each
 * slot means.
 */

import type { Piece } from "./narration.ts";

/** The roles a slot may name: what the step decides, and the roles of
 * `says.marks`. */
const SLOT_ROLES: ReadonlySet<string> = new Set([
  "ring",
  "outline",
  "stripes",
  "strand",
  "strike",
  "if",
  "piece",
  "spelled",
  "numeral",
  "a",
  "either",
  "shown",
  "has",
  "fit",
  "or",
]);

/** The mark each reference role is drawn in, of `wording-rules.ts`'s
 * `MarkRole`: `strand` is outlined apart. */
export const DRAWN: Readonly<
  Record<string, "ring" | "outline" | "stripes" | "strike">
> = {
  ring: "ring",
  outline: "outline",
  stripes: "stripes",
  strand: "outline",
  strike: "strike",
};

/** The squares a `ring` reference or a `has` slot is over, by name: `1`, `2`
 * and so on are the squares the step places that value on, `then` the squares
 * its placing techniques follow with, and `+` joins them (`2+then`); `mark`,
 * alone, the marks the step sets, drawn on a kind of their own; `null` where
 * the name is none of these. */
export function ringNames(name: string): readonly string[] | null {
  if (name === "mark") return [name];
  const names = name.split("+");
  return names.every((n) => n === "then" || /^[0-9]+$/.test(n)) ? names : null;
}

/** A clause, parsed. Throws on a malformed slot. */
export function parseClause(src: string): Piece[] {
  const out: Piece[] = [];
  let i = 0;
  let text = "";
  while (i < src.length) {
    const ch = src[i];
    if (ch === "}") throw new Error(`an unopened "}" in "${src}"`);
    if (ch !== "{") {
      text += ch;
      i++;
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < src.length; j++) {
      if (src[j] === "{") depth++;
      else if (src[j] === "}" && --depth === 0) break;
    }
    if (j === src.length) throw new Error(`an unclosed "{" in "${src}"`);
    if (text) out.push({ text });
    text = "";
    out.push(slot(src.slice(i + 1, j), src));
    i = j + 1;
  }
  if (text) out.push({ text });
  return out;
}

/** A `{derived …}` slot: a reference to a mark's role, its words claiming
 * what the board does not show. */
function derivedSlot(body: string, src: string): Piece {
  const each = /^\s*derived\s+each\s/.test(body);
  const ref = slot(body.replace(/^\s*derived\s+(each\s+)?/, ""), src);
  if (
    !("name" in ref) ||
    ref.role === null ||
    !["ring", "outline", "stripes", "strand"].includes(ref.role)
  )
    throw new Error(`"{${body}}" is no derived reference, in "${src}"`);
  return { ...ref, derived: each ? "each" : "fact" };
}

function slot(body: string, src: string): Piece {
  if (/^\s*derived\s/.test(body)) return derivedSlot(body, src);
  const colon = body.indexOf(":");
  const head = (colon < 0 ? body : body.slice(0, colon)).trim().split(/ +/);
  const words =
    colon < 0
      ? null
      : splitForms(
          body.slice(colon + 1).trim(),
          head[0] === "fit" || head[0] === "or" ? Infinity : 2,
        ).map((f) => parseClause(f.trim()));
  if (
    (head[0] === "piece" ||
      head[0] === "spelled" ||
      head[0] === "numeral" ||
      head[0] === "a" ||
      head[0] === "either") &&
    (head.length !== 2 || words !== null)
  )
    throw new Error(`"{${body}}" is no word of a term, in "${src}"`);
  if (
    head[0] === "shown" &&
    (head.length !== 2 ||
      (words !== null && (words.length !== 1 || words[0].some((q) => "name" in q))))
  )
    throw new Error(
      `"{${body}}" is no shown term, with a word or without, in "${src}"`,
    );
  if (head[0] === "or") {
    if (
      head.length !== 2 ||
      words === null ||
      words.length < 2 ||
      words.some((f) => f.some((q) => "name" in q))
    )
      throw new Error(
        `"{${body}}" is no or of a term and two forms or more of literal words, in "${src}"`,
      );
    return { name: head[1], role: "or", words };
  }
  if (head[0] === "fit") {
    if (head.length !== 1 || words === null || words.length < 2)
      throw new Error(`"{${body}}" is no fit of two forms or more, in "${src}"`);
    return { name: "", role: "fit", words };
  }
  // A mark's own role alone; a role over a term (`has`, `if`, a number's)
  // without one is no slot, and a term named as a role is refused here.
  if (head.length === 1 && Object.hasOwn(DRAWN, head[0]))
    return { name: "", role: head[0], words };
  if (head[0] === "has") {
    if (head.length !== 2 || ringNames(head[1]) === null || words === null)
      throw new Error(`"{${body}}" is no has of squares and a form, in "${src}"`);
    return { name: head[1], role: "has", words };
  }
  if (head[0] === "if") {
    if (head.length !== 2 || words === null || words.length !== 2)
      throw new Error(`"{${body}}" is no if of a flag and two forms, in "${src}"`);
    return { name: head[1], role: "if", words };
  }
  if (head.length === 2 && SLOT_ROLES.has(head[0]))
    return { name: head[1], role: head[0], words };
  if (head.length === 1 && head[0] !== "" && words === null)
    return { name: head[0], role: null, words };
  if (head.length === 1 && head[0] !== "" && words !== null && words.length === 2)
    return { name: head[0], role: "count", words };
  throw new Error(`"{${body}}" is no slot, in "${src}"`);
}

/** `a | b` split at the top level, never inside a nested slot. */
function splitForms(words: string, most = 2): string[] {
  const forms: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i] === "{") depth++;
    else if (words[i] === "}") depth--;
    else if (words[i] === "|" && depth === 0) {
      forms.push(words.slice(from, i));
      from = i + 1;
    }
  }
  forms.push(words.slice(from));
  if (forms.length > most) throw new Error(`more than two forms in "${words}"`);
  return forms;
}
