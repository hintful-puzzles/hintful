/**
 * Whether each reference in a step's words names a thing on the board and says
 * which mark it is (docs/hints.md § "Keep the narration terse"), so the
 * sentence reads against the board without a press. A reference is the words
 * a player presses, so the check reads each one's own words, by its index in
 * `Narration.refs`, and never the sentence around it.
 *
 * A reference passes when, read in this order, its words are:
 *
 * 1. the step's move ({@link MOVE}), which the board draws as a move;
 * 2. not a clause: no modal, no form of "be" or "have", none of the verbs
 *    that have stood in a reference's words;
 * 3. built on a role's word ("the outlined 6", "the ringed one");
 * 4. not a bare pro-form ("here", "it", "these", "the rest");
 * 5. or carrying a value: a number, a letter, an operator;
 * 6. or a phrase the game's legend teaches for the role ("the dotted
 *    squares"), where the game's mark is not drawn as its role's word says,
 *    and it is no "the …" beside another reference in that role and kind that
 *    marks other elements: a legend cannot say which of several like marks is
 *    "the middle cell";
 * 7. or a noun phrase, opening on a determiner, that is "this" or "these"
 *    with a noun no other reference of its kind says in another role, or
 *    that names its thing by a relation to another ("its partner", "the same
 *    row", "the edge between them", "one end").
 *
 * A reference to nothing fails whatever its words: it names a mark the board
 * does not show ("the striped galaxy" of a galaxy whose squares were all
 * outlined).
 *
 * A reference built on a role's word fails beside another reference in that
 * role and kind, with the same noun, that marks other elements: the word no
 * longer singles it out.
 *
 * What this cannot see: a clause whose verb is not in {@link VERB} reads as a
 * noun phrase, and a value or a relation is taken on its word, not checked to
 * single the thing out. The verb list is the census's (2026-10-19,
 * `name-every-reference-by-its-mark`), so a new verb in a reference is seen
 * only once it is added.
 *
 * The hint-quality walk runs it on every step it visits, and the describe
 * compiler on every reference a description states.
 */

import type { HintMarkLegend } from "../contract/game.ts";
import type { MarkRef, Narration } from "../contract/hint-words.ts";
import {
  type MarkRole,
  ROLE_ADJECTIVES,
  ROLE_WORDS,
} from "../contract/wording-rules.ts";

const roleAdjective = (role: MarkRole): string => ROLE_WORDS[role];

/** The roles' words, read from the engine's roles. */
const ROLE_WORD = new RegExp(`\\b(?:${ROLE_ADJECTIVES.join("|")})\\b`, "i");

/** Modals, "be" and "have", and the verbs the census found in a reference. */
const VERB = new RegExp(
  `\\b(?:${[
    "must",
    "can",
    "can't",
    "cannot",
    "could",
    "would",
    "will",
    "should",
    "may",
    "might",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "has",
    "have",
    "had",
    "does",
    "do",
    "means?",
    "needs?",
    "leaves?",
    "go",
    "goes",
    "shows?",
    "touch(?:es)?",
    "shares?",
    "sits?",
    "rules?",
    "gives?",
    "pencil in",
    "join",
    "check",
    "slide",
  ].join("|")})\\b`,
  "i",
);

/** Words that stand for a thing without naming it. */
const PRO_FORM =
  /^(?:here|there|it|they|them|this|these|those|that|each|both|either|neither|one|this one|that one|these two|both these \w+|the other|the others|the rest|every one|at least one|this way|elsewhere)$/i;

/** A number, a letter or a letter's plural, "the b" (Group's elements), or an
 * operator. */
const VALUE =
  /\d|(?<![\w'])[A-Z]s?(?![\w'])|\b[Tt]he [a-z]\b|^[a-z](?:(?:, | and | or )[a-z])+$|[+−×÷·={}]/;

const DETERMINER =
  /^(?:the|this|these|those|that|its|their|a|an|every|each|both|either|neither|all|any|no|one|two|three|four|another|other|some|only)\b/i;

const DEICTIC = /^(?:this|these|those|that)\s+(.+)$/i;

/** Words that name a thing by another: an end is an end of the line or chain
 * a sentence has just named ("one end", "the other end"), and a value "just
 * placed" is the one the move before the step placed, whatever its word. */
const RELATION =
  /\b(?:its|their|other|ends?|between them|beside it|to (?:its|the) (?:left|right)|above|below|across|in it|there|just placed)\b|^the same\b/i;

/** The noun a deictic reference says, singular, so "this cell" and "these
 * cells" are one. */
function deicticNoun(words: string): string | null {
  const m = DEICTIC.exec(words);
  return m ? m[1].toLowerCase().replace(/s$/, "") : null;
}

/** Why one reference's words fail, or `null` when they name their mark. The
 * describe compiler asks it of every reference a description states, where
 * the legend is the game's code and `taught` is `null`: words a legend could
 * teach are then left to the walk. */
export function judge(
  ref: Pick<MarkRef, "kind">,
  words: string,
  taught: string | null,
  rivals: (noun: string) => boolean,
): string | null {
  if (ref.kind.name === "move") return null;
  if (VERB.test(words))
    return "is a clause: a reference is the thing pressed, so the verb goes outside it";
  if (ROLE_WORD.test(words)) return null;
  if (PRO_FORM.test(words))
    return `is a bare "${words}": name the thing, by its role's word or its value`;
  if (VALUE.test(words)) return null;
  if (taught?.includes(words.toLowerCase())) return null;
  if (!DETERMINER.test(words))
    return taught === null
      ? null
      : "is not a noun phrase: a reference names a thing on the board";
  const noun = deicticNoun(words);
  if (noun !== null)
    return rivals(noun)
      ? `says "${words}" beside another reference of its kind in another role that says it too`
      : null;
  if (RELATION.test(words) || taught === null) return null;
  return "names a thing but not which mark it is: say its role's word or its value";
}

const keys = (r: MarkRef) => new Set(r.elements.map((e) => r.kind.key(e)));

/** Whether `text`, the words of `ref`, may rest on what the legend teaches:
 * "the …" claims there is one, so no other of `refs` marks other elements in
 * the same role and kind. */
function singled(text: string, ref: MarkRef, refs: readonly MarkRef[]): boolean {
  if (!/^the\b/i.test(text)) return true;
  const mine = keys(ref);
  return refs.every(
    (r) =>
      r.role !== ref.role ||
      r.kind.name !== ref.kind.name ||
      [...keys(r)].every((k) => mine.has(k)),
  );
}

/** The roles each deictic noun is said in, by kind and noun: one said in two
 * roles of one kind does not say which is which. */
function deicticRoles(
  refs: readonly MarkRef[],
  said: ReadonlyMap<number, string>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const deictic = new Map<string, Set<string>>();
  for (const [i, ref] of refs.entries()) {
    const noun = deicticNoun(said.get(i) ?? "");
    if (noun === null) continue;
    const key = `${ref.kind.name}|${noun}`;
    const roles = deictic.get(key) ?? new Set<string>();
    roles.add(ref.role);
    deictic.set(key, roles);
  }
  return deictic;
}

/** What is wrong with the references in `words`, one line per defect; empty
 * when every reference names a thing and its mark. */
export function referenceDefects(words: Narration, legend: HintMarkLegend): string[] {
  const refs = words.refs;
  const said = new Map<number, string>();
  for (const span of words.spansIn("light"))
    if (span.ref !== null) said.set(span.ref, span.text.trim());
  const deictic = deicticRoles(refs, said);
  const out = words.unmarked.map(
    ({ role, text }) => `its ${role} reference "${text}" names nothing on the board`,
  );
  // A role's word on a noun singles its mark out only while no other mark in
  // that role is said with the same noun: "an outlined cell in line with this
  // cell" does not say which outlined cell. Another noun ("the outlined tent"
  // beside "the outlined tree"), another word ("the nearer ringed square",
  // "another outlined cell") or a set the other lies in tells them apart.
  const plainNoun = (i: number): string | null => {
    const m = new RegExp(
      `^(?:a|an|the)\\s+${roleAdjective(refs[i].role)}\\s+(\\w+)$`,
      "i",
    ).exec(said.get(i) ?? "");
    return m ? m[1].toLowerCase().replace(/s$/, "") : null;
  };
  for (const [i, ref] of refs.entries()) {
    const noun = plainNoun(i);
    if (noun === null) continue;
    const mine = keys(ref);
    const rival = refs.findIndex(
      (r, j) =>
        j !== i &&
        r.role === ref.role &&
        r.kind.name === ref.kind.name &&
        [...keys(r)].every((k) => !mine.has(k)) &&
        (plainNoun(j) ?? deicticNoun(said.get(j) ?? "")) === noun,
    );
    if (rival >= 0)
      out.push(
        `its ${ref.role} reference "${said.get(i)}" says "${roleAdjective(ref.role)} ${noun}" beside another ${ref.role} ${noun}, "${said.get(rival)}", so the word does not say which`,
      );
  }
  for (const [i, ref] of refs.entries()) {
    const text = said.get(i) ?? "";
    const taught = singled(text, ref, refs)
      ? (legend.roles[ref.role] ?? "").toLowerCase()
      : "";
    const why = judge(
      ref,
      text,
      taught,
      (noun) => (deictic.get(`${ref.kind.name}|${noun}`)?.size ?? 0) > 1,
    );
    if (why) out.push(`its ${ref.role} reference "${text}" ${why}`);
  }
  return out;
}
