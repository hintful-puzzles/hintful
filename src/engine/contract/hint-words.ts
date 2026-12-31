/**
 * A hint's words and its marks, bound together: the engine's vocabulary for the
 * marks a step draws, and the sentence builder that makes every reference to a
 * mark carry the mark's elements.
 *
 * A step's sentence is a {@link Narration}: literal words and **references**,
 * each naming a role, the kind of element it is drawn on and the elements
 * themselves. What a step draws is then something its words can be checked
 * against (`testing/hint-binding.ts`), and a caller that derives the drawing
 * from the references (the candidate walk) cannot draw anything the sentence
 * does not name.
 *
 * **The literal words may not say what only a reference may.** {@link phrase}
 * refuses a string part that uses a role's adjective or the deictic "this" /
 * "these", so "the striped row" can be written only as a reference to stripes,
 * and "this cell" only as a reference to something drawn. A template's literal
 * parts are fixed per call site, so one test reaching a call site checks it for
 * good.
 */

import { ColorWord, type Scheme } from "./color-word.ts";
import type { HintSpan, Point } from "./types.ts";
import {
  adjectiveDefect,
  type MarkRole,
  ROLE_WORDS,
  unboundDefect,
} from "./wording-rules.ts";

export type { MarkRole } from "./wording-rules.ts";
export { NARRATION_LIMIT } from "./wording-rules.ts";

/** A role's words, beside its adjective (`wording-rules.ts`'s `ROLE_WORDS`).
 * What each role marks is the `engine-hints` requirement "The engine SHALL own
 * the hint mark roles and the words for them". */
interface MarkRoleWords {
  /** How the help's list of marks opens its entry: "**A ring** marks …". */
  readonly listed: readonly [lead: string, verb: string];
}

const MARK_ROLES: Readonly<Record<MarkRole, MarkRoleWords>> = {
  ring: {
    listed: ["A ring", "marks"],
  },
  outline: {
    listed: ["An outline", "marks"],
  },
  stripes: {
    listed: ["Stripes", "mark"],
  },
  strike: {
    // How it looks is the engine's (`drawStrike`), so the legend says it here
    // and a game's entry says only what it marks.
    listed: ["A strike through a note", "marks"],
  },
};

/** Where a bound game's help page puts its list of marks; the help build
 * replaces it with {@link legendMarkdown}. */
export const HINT_MARKS_PLACEHOLDER = "{{hint-marks}}";

/**
 * The Hints help section's list of marks for a game whose legend says what each
 * role marks there (`Game.hint.marks.roles`), one entry per role, in the
 * engine's order and the engine's words for the role.
 */
export function legendMarkdown(roles: Partial<Record<MarkRole, string>>): string {
  return (Object.keys(MARK_ROLES) as MarkRole[])
    .filter((r) => roles[r] !== undefined)
    .map((r) => {
      const [lead, verb] = MARK_ROLES[r].listed;
      return `* **${lead}** ${verb} ${roles[r]}`;
    })
    .join("\n");
}

/** The roles {@link Narration.whereToLook} looks in, in turn: what the step
 * reasons from before what it decides. */
const LOOK_ORDER: readonly MarkRole[] = ["outline", "stripes", "ring", "strike"];

/**
 * What a mark is drawn on. A kind keys its elements, so the same edge named
 * from either side, or a cell with extra fields and without, compares equal, and
 * says what a noun counts: three struck notes in one cell are "this cell".
 */
export interface MarkKind<E> {
  readonly name: string;
  key(e: E): string;
  /** The unit a noun about these elements counts. Default: the element. */
  unit?(e: E): string;
  /** The element of another kind this one is drawn inside, as that kind's name
   * and key: a mark on this element is drawn on that one too. Such an element
   * is named by its value, never by a noun for that one ({@link mark.this}). */
  within?(e: E): { kind: string; key: string };
}

const pointKey = (p: Point): string => `${p.x},${p.y}`;

/** A square of the board. */
export const CELL: MarkKind<Point> = { name: "cell", key: pointKey };

/** A jump between two squares: a mark on the move of a piece from the one to
 * the other, drawn across the squares between. A step marks it where a move
 * other than its own is the reason for it. */
export interface Journey {
  readonly from: Point;
  readonly to: Point;
}

export const JOURNEY: MarkKind<Journey> = {
  name: "jump",
  key: (j) => `${pointKey(j.from)}>${pointKey(j.to)}`,
};

/** A square of the board, for a renderer that marks one by its index. */
export const SQUARE: MarkKind<number> = { name: "square", key: String };

/** A candidate note: value `n` in the cell at `(x, y)`. A noun about notes
 * counts their cells. */
export type Note = Point & { readonly n: number };

export const NOTE: MarkKind<Note> = {
  name: "note",
  key: (m) => `${m.x},${m.y}:${m.n}`,
  unit: pointKey,
  within: (m) => ({ kind: "cell", key: pointKey(m) }),
};

/** `kind`'s elements taken together as one thing, so a noun about them is
 * singular: a cage, a row, a region is "this cage" over all its cells. Keys are
 * `kind`'s, so the marks compare equal to the cells drawn. */
export function whole<E>(kind: MarkKind<E>): MarkKind<E> {
  return { ...kind, key: (e) => kind.key(e), unit: () => "" };
}

/** The step's own move, as one element. A renderer that finds it among a
 * step's ring marks draws the move the way it draws any move, so words can
 * leave the move to the board ({@link mark.move}). */
export const MOVE: MarkKind<"move"> = { name: "move", key: () => "move" };

/** How many facts a reference carries that the board does not show, each a
 * claim about every placement of some element ({@link derived}): one for its
 * elements together, or one for each unit it names. */
export type Derived = "fact" | "each";

/** One mark a step draws: a role, over some elements of one kind. */
export interface MarkRef<E = unknown> {
  readonly role: MarkRole;
  readonly kind: MarkKind<E>;
  readonly elements: readonly E[];
  /** Set when the words claim of these elements something the board does not
   * show ({@link derived}). */
  readonly derived?: Derived;
}

/** The elements `ref` marks where they are of `kind`, and `null` where they are
 * of another. A kind is known by its name, so one name marks one type. */
export const elementsOf = <E>(ref: MarkRef, kind: MarkKind<E>): readonly E[] | null =>
  ref.kind.name === kind.name ? (ref.elements as readonly E[]) : null;

/** A reference's words: plain, or a narration of words alone where a color
 * word is among them, said in each scheme ("the struck pink" is "the struck
 * maroon" on a dark board). */
export type Words = string | Narration;

/** `w` in `scheme`. */
const wordsIn = (w: Words, scheme: Scheme): string =>
  typeof w === "string" ? w : w.textIn(scheme);

/** Words from pieces, plain where none is a color word. */
export function wordsOf(...pieces: readonly (string | ColorWord | Narration)[]): Words {
  return pieces.every((p) => typeof p === "string")
    ? pieces.join("")
    : Narration.join(pieces);
}

/** `f` of a value's word, in each scheme where it is a color's: its plural,
 * its article. */
export const mapWord = (
  w: string | ColorWord,
  f: (s: string) => string,
): string | ColorWord => (typeof w === "string" ? f(w) : w.map(f));

/** {@link joinWith} and {@link joinOr} over parts a color word may be among. */
export function joinWords(
  parts: readonly (string | ColorWord)[],
  conjunction: "and" | "or" = "and",
): Words {
  if (parts.every((p) => typeof p === "string"))
    return conjunction === "and" ? joinWith([...parts]) : joinOr(parts);
  return listOf(
    parts.map((p) => (typeof p === "string" ? Narration.verbatim(p) : p)),
    conjunction,
  );
}

/** A reference in a sentence: a mark, and the words that name it, which may
 * depend on its elements so that a narrowed reference re-renders. */
interface Reference<E> extends MarkRef<E> {
  words(elements: readonly E[]): Words;
}

/** A color's word is a part of its own, so a sentence can be said in either
 * scheme ({@link Narration.textIn}). */
type Part = string | ColorWord | Reference<unknown>;

const isReference = (p: Part): p is Reference<unknown> =>
  typeof p !== "string" && !(p instanceof ColorWord);

function lint(s: string): void {
  const why = unboundDefect(s);
  if (why !== null) throw new Error(`hint words: ${why}`);
}

/** The adjectives of every role but `role`, and the retired ones: words a
 * reference to `role` may not use. */
function checkAdjective(role: MarkRole, words: Words): void {
  const said =
    typeof words === "string" ? [words] : [words.textIn("light"), words.textIn("dark")];
  for (const s of said) {
    const why = adjectiveDefect(role, s);
    if (why !== null) throw new Error(`hint words: ${why}`);
  }
}

/** How many units a noun about `elements` counts. */
function unitCount<E>(kind: MarkKind<E>, elements: readonly E[]): number {
  const unit = kind.unit?.bind(kind) ?? kind.key.bind(kind);
  return new Set(elements.map(unit)).size;
}

/**
 * A sentence, or part of one: literal words and references to marks.
 * Immutable; {@link phrase} composes narrations and {@link Narration.narrow}
 * returns a new one.
 */
export class Narration {
  protected constructor(protected readonly parts: readonly Part[]) {}

  /** The same kind of narration over other parts: a {@link Sentence} keeps its
   * form through a narrow or a capitalization. */
  protected remade(parts: readonly Part[]): this {
    return new Narration(parts) as this;
  }

  /** A narration's parts, for a subclass building on another narration. */
  protected static partsOf(n: Narration): readonly Part[] {
    return n.parts;
  }

  /** Literal words and no reference. Linted like {@link phrase}'s parts. */
  static plain(s: string): Narration {
    lint(s);
    return new Narration(s ? [s] : []);
  }

  /** Words the board shows, said as they are and not linted as prose: a word
   * game's guess may spell "this" or "here". */
  static verbatim(s: string): Narration {
    return new Narration(s ? [s] : []);
  }

  /** A single reference. */
  static ref<E>(ref: Reference<E>): Narration {
    const words = ref.words(ref.elements);
    if (typeof words !== "string" && words.parts.some(isReference))
      throw new Error("hint words: a reference's words name no reference");
    checkAdjective(ref.role, words);
    return new Narration([ref as Reference<unknown>]);
  }

  /** @internal {@link derived}'s body: `n` must be one reference. */
  static derived(n: Narration, facts: Derived): Narration {
    const [only, ...rest] = n.parts;
    if (only === undefined || rest.length > 0 || !isReference(only))
      throw new Error("hint words: derived() takes one reference from mark.*");
    return new Narration([{ ...only, derived: facts }]);
  }

  /** @internal {@link phrase}'s join: parts already linted. */
  static join(pieces: readonly (string | ColorWord | Narration)[]): Narration {
    const out: Part[] = [];
    for (const p of pieces) {
      for (const q of p instanceof Narration ? p.parts : [p]) {
        const last = out[out.length - 1];
        if (typeof q === "string" && typeof last === "string")
          out[out.length - 1] = last + q;
        else if (q !== "") out.push(q);
      }
    }
    return new Narration(out);
  }

  /** The words as the light scheme says them, which is how every check on a
   * sentence reads it. What the player is shown is {@link textIn} the scheme
   * in force. */
  get text(): string {
    return this.textIn("light");
  }

  /** The words in `scheme`: each color named by its word there. */
  textIn(scheme: Scheme): string {
    return this.parts
      .map((p) =>
        typeof p === "string"
          ? p
          : p instanceof ColorWord
            ? p.in(scheme)
            : wordsIn(p.words(p.elements), scheme),
      )
      .join("");
  }

  /** Every mark the words name, in the order they name them; a reference whose
   * elements a {@link narrow} emptied names none. */
  get refs(): MarkRef[] {
    return this.parts.filter(
      (p): p is Reference<unknown> => isReference(p) && p.elements.length > 0,
    );
  }

  /** The references that name nothing, as they read: words for a mark the
   * board does not show. A step as planned has none; one a player has part
   * played may ({@link narrow}). */
  get unmarked(): { readonly role: MarkRole; readonly text: string }[] {
    return this.parts.flatMap((p) =>
      isReference(p) && p.elements.length === 0
        ? [{ role: p.role, text: wordsIn(p.words([]), "light").trim() }]
        : [],
    );
  }

  /** How many facts the words lean on that the board does not show: one per
   * {@link derived} reference still naming something, or one per unit it
   * names where each unit is its own fact. */
  get depth(): number {
    let n = 0;
    for (const r of this.refs)
      if (r.derived === "fact") n++;
      else if (r.derived === "each") n += unitCount(r.kind, r.elements);
    return n;
  }

  /** The words in `scheme` as runs of text, each reference its own run with
   * its index in {@link refs}, so the chrome can let a player point at one. */
  spansIn(scheme: Scheme): HintSpan[] {
    const out: HintSpan[] = [];
    let index = 0;
    for (const p of this.parts) {
      const named = isReference(p) && p.elements.length > 0;
      const text =
        typeof p === "string"
          ? p
          : p instanceof ColorWord
            ? p.in(scheme)
            : wordsIn(p.words(p.elements), scheme);
      const last = out[out.length - 1];
      if (named) out.push({ text, ref: index++ });
      else if (last && last.ref === null) last.text += text;
      else out.push({ text, ref: null });
    }
    return out;
  }

  /** The same words with no mark the {@link refs} entry at `index` draws:
   * its elements are taken out of every reference that names them in its
   * role, since another reference naming one ("here" … "this") would draw it
   * still. */
  withoutMarksOf(index: number): this {
    const ref = this.refs[index];
    if (!ref) return this;
    const keys = new Set(ref.elements.map((e) => ref.kind.key(e)));
    return this.narrow(
      (role, kind, key) =>
        !(role === ref.role && kind === ref.kind.name && keys.has(key)),
    );
  }

  /** The same words, each mark drawn at the element `at` gives for the one
   * it names: for a board drawn elsewhere than it is stored (a fill board's
   * display order, `engine/fill/extras/order.ts`). The words are still said of the
   * elements named, so a later narrow keeps them as they are. */
  drawnAt(at: (e: unknown) => unknown): this {
    return this.remade(
      this.parts.map((p) => {
        if (!isReference(p)) return p;
        const said = p.words(p.elements);
        return { ...p, elements: p.elements.map(at), words: () => said };
      }),
    );
  }

  /** The same words drawing one mark only: where on the board to look for the
   * step, without giving its answer away. That is the smallest piece of
   * evidence the words name, an outline before stripes because an outline is
   * the narrower pointer; only a step with no evidence shows what it
   * decides. The step's own move is a last resort, since it draws the
   * answer. */
  whereToLook(): this {
    const refs = this.refs;
    const pick = (moves: boolean): MarkRef | null => {
      for (const role of LOOK_ORDER) {
        let best: MarkRef | null = null;
        for (const r of refs)
          if (
            r.role === role &&
            (moves || r.kind.name !== MOVE.name) &&
            (best === null || r.elements.length < best.elements.length)
          )
            best = r;
        if (best) return best;
      }
      return null;
    };
    const ref = pick(false) ?? pick(true);
    if (!ref) return this;
    const keys = new Set(ref.elements.map((e) => ref.kind.key(e)));
    return this.narrow(
      (role, kind, key) => role === ref.role && kind === ref.kind.name && keys.has(key),
    );
  }

  /** The same words with other marks: each reference `to` returns a role for
   * is drawn in that role instead, on the same elements. Only the role: the
   * words name those elements, and on others they would point the player at
   * something they do not name (`point-a-cell-reference-at-its-cell`, D3). */
  remarked(to: (ref: MarkRef) => MarkRole | null): this {
    return this.remade(
      this.parts.map((p) => {
        if (!isReference(p)) return p;
        const role = to(p);
        if (role === null) return p;
        checkAdjective(role, p.words(p.elements));
        return { ...p, role };
      }),
    );
  }

  /** The same words over fewer elements: each reference keeps the elements
   * `keep` accepts, and one whose words depend on its elements re-renders. A
   * reference `keep` empties keeps its last words and names nothing. */
  narrow(keep: (role: MarkRole, kind: string, key: string) => boolean): this {
    return this.remade(
      this.parts.map((p) => {
        if (!isReference(p)) return p;
        const elements = p.elements.filter((e) =>
          keep(p.role, p.kind.name, p.kind.key(e)),
        );
        if (elements.length === p.elements.length) return p;
        if (elements.length === 0) {
          const frozen = p.words(p.elements);
          return { ...p, elements, words: () => frozen };
        }
        return { ...p, elements };
      }),
    );
  }

  /** The same words with the first letter capitalized, for a reference that
   * opens a sentence. */
  capitalized(): this {
    const [first, ...rest] = this.parts;
    if (first === undefined) return this;
    if (typeof first === "string")
      return this.remade([first.charAt(0).toUpperCase() + first.slice(1), ...rest]);
    if (first instanceof ColorWord)
      return this.remade([first.map(capitalize), ...rest]);
    return this.remade([
      {
        ...first,
        words: (els) => {
          const w = first.words(els);
          return typeof w === "string" ? capitalize(w) : w.capitalized();
        },
      },
      ...rest,
    ]);
  }
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Compose a sentence: literal words, numbers, and narrations (a reference, or a
 * premise built earlier), so `` phrase`${premise}, so ${conclusion}.` `` carries
 * both halves' marks. Every string part, literal or interpolated, is linted.
 */
export function phrase(
  strings: TemplateStringsArray,
  ...values: readonly (string | number | ColorWord | Narration)[]
): Narration {
  const pieces: (string | ColorWord | Narration)[] = [];
  strings.forEach((s, i) => {
    lint(s);
    pieces.push(s);
    if (i < values.length) {
      const v = values[i];
      if (typeof v === "number") pieces.push(String(v));
      else if (typeof v === "string") {
        lint(v);
        pieces.push(v);
      } else if (v instanceof ColorWord) {
        lint(v.light);
        lint(v.dark);
        pieces.push(v);
      } else pieces.push(v);
    }
  });
  return Narration.join(pieces);
}

/** A list of parts, "a, b and c" (or with `"or"`, "a, b or c"): the words a
 * `joinWith` or `joinOr` (`hint-text.ts`) would say, over parts a string
 * cannot hold. */
export function listOf(
  parts: readonly (ColorWord | Narration)[],
  conjunction: "and" | "or" = "and",
): Narration {
  if (parts.length <= 1) return parts.length ? phrase`${parts[0]}` : phrase``;
  const init = parts.slice(0, -1).map((p) => phrase`${p}`);
  const head = init.reduce((acc, p) => phrase`${acc}, ${p}`);
  return conjunction === "and"
    ? phrase`${head} and ${parts[parts.length - 1]}`
    : phrase`${head} or ${parts[parts.length - 1]}`;
}

declare const judged: unique symbol;

/** That every rival of a searched move was judged lost: what lets its
 * sentence conclude with "so". Only `rival-judging.ts`'s `judgeRivals` makes
 * one. */
export interface RivalsLost {
  readonly [judged]: true;
}

/**
 * How a step's move stands to the reasoning before it. The engine writes the
 * words that join them, one fixed form per relation (owner, 2026-10-02), so
 * the collection says each relation one way:
 *
 * - `forced`: the look narrows the move to one. "L, so M." A searching hint's
 *   rivals are as good as its move unless judged, so there it carries the
 *   proof that they were, which only `rival-judging.ts`'s `judgeRivals` makes;
 *   the hint-quality walk fails a searching hint's "so" without it.
 * - `oneOf`: the move is one of several the look describes. "L. One of them: M."
 * - `answers`: the move answers a danger the look names, in the game's words
 *   for how. "L. One way to save it: M."
 * - `effect`: the move, then what it does, for a move no rule forces.
 *   "L. M: E."
 * - `sequence`: a move in a run the look announces. "L. First, M." then
 *   "Next, L, M." and "Last, L, M.", where a later look says what the run is for.
 * - `again`: a journey's later leg, forced by the reasoning the first leg gave.
 *   "…and M, for B."
 * - `serves`: the move toward a subgoal, with nothing else to say. Only with
 *   an aim.
 */
export type Relation =
  | { readonly kind: "forced"; readonly rivals?: RivalsLost }
  | { readonly kind: "oneOf" }
  | { readonly kind: "answers"; readonly how: string }
  | { readonly kind: "effect"; readonly effect: Narration }
  | {
      readonly kind: "sequence";
      readonly at: "first" | "next" | "last";
      readonly effect?: Narration;
    }
  | { readonly kind: "again"; readonly basis: Narration }
  | { readonly kind: "serves" };

/** A step's words, in their parts (docs/hints.md § "A sentence has
 * parts"): what to look at, what follows, the move, and how the move stands to
 * them. The game writes the parts; {@link sentence} joins them. */
export interface Said {
  /** A stable subgoal, said first: "Working on tile 3:". */
  readonly aim?: Narration;
  /** What to look at, and whatever follows inside the same words. */
  readonly look?: Narration;
  /** A consequence of the look that the move rests on: "L, so F: M." */
  readonly follows?: Narration;
  /** The action or the forced state, as it reads mid-sentence. */
  readonly move: Narration;
  readonly relation: Relation;
}

/**
 * The steps that cannot take the parts, by why. The engine owns the list, and
 * each kind has a property the hint-quality walk checks on the step:
 *
 * - `bare`: nothing to say but the move. Its words name only ring marks, since
 *   evidence on the board would be a look to say.
 * - `setup`: the method's opening procedure, not a deduction (pencil every
 *   candidate in, clear the easy ones). Its words name no outline or stripes.
 * - `evident`: a look alone, whose ringed squares and the board say what to do.
 *   Its words name a ring.
 * - `callout`: no step, but a part of a solved board named. The compiler holds
 *   it to outlines and stripes, and a hint's step is never one.
 */
export type Unshaped = "bare" | "setup" | "evident" | "callout";

/** What a {@link Sentence} was built as. */
export type Form =
  | { readonly relation: Relation["kind"]; readonly rivals?: "lost" }
  | { readonly unshaped: Unshaped };

/**
 * A step's words: a narration built from its parts by {@link sentence}, or
 * declared an exception by {@link unshaped}. Only those two make one, so a step
 * cannot carry words that skipped the parts. It keeps its form through
 * {@link Narration.narrow} and {@link Narration.capitalized}.
 */
export class Sentence extends Narration {
  private constructor(
    parts: readonly Part[],
    readonly form: Form,
  ) {
    super(parts);
  }

  protected override remade(parts: readonly Part[]): this {
    return new Sentence(parts, this.form) as this;
  }

  /** @internal {@link sentence} and {@link unshaped}'s constructor. */
  static of(words: Narration, form: Form): Sentence {
    return new Sentence(Narration.partsOf(words), form);
  }
}

/** The look, with what follows from it. */
function premiseOf(said: Said): Narration | null {
  if (!said.look) return null;
  return said.follows ? phrase`${said.look}, so ${said.follows}` : said.look;
}

/** Whether the words {@link compose} writes open on a sentence with a colon
 * of its own, so that an aim's colon would make two. */
function opensOnColon(said: Said): boolean {
  const r = said.relation;
  if (r.kind === "effect") return !said.look;
  if (r.kind === "forced") return said.follows !== undefined;
  if (r.kind === "sequence" && r.effect) return r.at !== "first" || !said.look;
  return false;
}

/** The parts, joined in the relation's words. */
function compose(said: Said): Narration {
  const { move, relation: r } = said;
  const premise = premiseOf(said);
  if (said.follows && !said.look)
    throw new Error("hint sentence: follows without a look");
  const opened = (rest: Narration): Narration =>
    premise ? phrase`${premise}. ${rest.capitalized()}` : rest;
  switch (r.kind) {
    case "forced":
      if (!premise) throw new Error("hint sentence: forced needs a look");
      return said.follows
        ? phrase`${premise}: ${move}.`
        : phrase`${premise}, so ${move}.`;
    case "oneOf":
      if (!premise) throw new Error("hint sentence: oneOf needs a look");
      return phrase`${premise}. One of them: ${move}.`;
    case "answers":
      if (!premise) throw new Error("hint sentence: answers needs a look");
      return phrase`${premise}. ${r.how}: ${move}.`;
    case "effect":
      return opened(phrase`${move}: ${r.effect}.`);
    case "sequence": {
      const tail = r.effect ? phrase`${move}: ${r.effect}.` : phrase`${move}.`;
      if (r.at === "first") return opened(phrase`First, ${tail}`);
      const lead = r.at === "next" ? "Next" : "Last";
      if (said.follows) throw new Error("hint sentence: a later leg has no follows");
      return said.look
        ? phrase`${lead}, ${said.look}, ${tail}`
        : phrase`${lead}, ${tail}`;
    }
    case "again":
      if (premise)
        throw new Error("hint sentence: a later leg's look is its first leg's");
      return phrase`…and ${move}, for ${r.basis}.`;
    case "serves":
      if (!said.aim) throw new Error("hint sentence: serves needs an aim");
      return opened(phrase`${move}.`);
  }
}

/** A step's words, from its parts. An aim is "Working on A: …", or "Working
 * on A, …" before words whose first sentence has a colon already: one
 * sentence with two colons reads as a list of three. */
export function sentence(said: Said): Sentence {
  const body = compose(said);
  let words: Narration;
  if (!said.aim) words = body.capitalized();
  else if (!opensOnColon(said)) words = phrase`Working on ${said.aim}: ${body}`;
  else if (said.relation.kind === "sequence")
    // "First", "Next" and "Last" open the body as a sentence would.
    throw new Error("hint sentence: an aim before a run's effect needs a look between");
  else words = phrase`Working on ${said.aim}, ${body}`;
  const r = said.relation;
  const form: Form =
    r.kind === "forced" && r.rivals
      ? { relation: r.kind, rivals: "lost" }
      : { relation: r.kind };
  return Sentence.of(words, form);
}

/** The common case: the look forces the move. "L, so M.", or with what follows
 * from the look, "L, so F: M." */
export function so(parts: Omit<Said, "relation">): Sentence {
  return sentence({ ...parts, relation: { kind: "forced" } });
}

/** A step's words that cannot take the parts, declared with why
 * ({@link Unshaped}). */
export function unshaped(words: Narration, kind: Unshaped): Sentence {
  return Sentence.of(words, { unshaped: kind });
}

/** A noun's two forms; a bare string pluralizes with "s". */
export type Noun = string | readonly [singular: string, plural: string];

function nounFor(noun: Noun, plural: boolean): string {
  if (typeof noun === "string") return plural ? `${noun}s` : noun;
  return plural ? noun[1] : noun[0];
}

/** Determiners that take a singular noun over several elements ("either
 * outlined tile", "each ringed cell"). */
const SINGULAR_DETERMINERS = new Set(["either", "each", "every", "neither"]);

/** A noun with a determiner names a thing the board shows whole, and pressing
 * it shows its marks: an element drawn inside another (a note in its cell) is
 * named by its value, or its words would name the cell and point at the note
 * (`point-a-cell-reference-at-its-cell`, D3). */
function checkWhole<E>(kind: MarkKind<E>, noun: Noun): void {
  if (kind.within)
    throw new Error(
      `hint words: "${nounFor(noun, false)}" names a ${kind.name}, which is drawn inside another element; name it with mark.as by its value`,
    );
}

/** The references a sentence makes to its marks. */
export const mark = {
  /** Deixis: "this cell", "these cells". */
  this<E>(
    role: MarkRole,
    kind: MarkKind<E>,
    elements: readonly E[],
    noun: Noun,
  ): Narration {
    checkWhole(kind, noun);
    return Narration.ref({
      role,
      kind,
      elements,
      words: (els) => {
        const many = unitCount(kind, els) > 1;
        return `${many ? "these" : "this"} ${nounFor(noun, many)}`;
      },
    });
  },

  /** A role's adjective on a noun: "the outlined squares", "either outlined
   * tile". A singular determiner keeps the noun singular. */
  the<E>(
    role: MarkRole,
    kind: MarkKind<E>,
    elements: readonly E[],
    noun: Noun,
    det = "the",
  ): Narration {
    checkWhole(kind, noun);
    const adj = ROLE_WORDS[role];
    return Narration.ref({
      role,
      kind,
      elements,
      words: (els) => {
        const many = !SINGULAR_DETERMINERS.has(det) && unitCount(kind, els) > 1;
        return `${det} ${adj} ${nounFor(noun, many)}`;
      },
    });
  },

  /** Words with the role in brackets after them: "its bulbs (ringed)". */
  paren<E>(
    role: MarkRole,
    kind: MarkKind<E>,
    elements: readonly E[],
    words: string,
  ): Narration {
    const adj = ROLE_WORDS[role];
    return Narration.ref({ role, kind, elements, words: () => `${words} (${adj})` });
  },

  /** Words that ask for the step's move without spelling it out, where the
   * board makes it obvious ("go back for it"): a ring on the whole move. */
  move(words: string): Narration {
    return mark.as("ring", MOVE, ["move"], words);
  },

  /** Any other words that name a mark: a clue by its value ("clue 3"), "the
   * other cells they pass through". Words that are a function of the elements
   * re-render when the reference is narrowed. */
  as<E>(
    role: MarkRole,
    kind: MarkKind<E>,
    elements: readonly E[],
    words: Words | ((elements: readonly E[]) => Words),
  ): Narration {
    const render = typeof words === "function" ? words : () => words;
    return Narration.ref({
      role,
      kind,
      elements,
      words: (els) => {
        const s = render(els);
        checkAdjective(role, s);
        return s;
      },
    });
  },
};

/**
 * A reference whose words claim something the board does not show: "the
 * striped squares the 6 always covers", "the outlined square only it reaches".
 * That claim ranges over every placement of some element, so a player has to
 * work it out, and a step's {@link Narration.depth} counts it. A claim the
 * board shows, such as a clue's value or a note the player wrote, is not
 * derived.
 *
 * `ref` is a single reference from `mark.*`. With `"each"`, each unit it names
 * is a fact of its own ("the outlined clues" that would each have no room).
 */
export function derived(ref: Narration, facts: Derived = "fact"): Narration {
  return Narration.derived(ref, facts);
}

/**
 * The marks a step's words name, as its renderer reads them. A bound game's
 * `redraw` takes every hint mark from here and from nowhere else, so a mark is
 * painted exactly when the words name it (`testing/hint-binding.ts` holds the
 * frame to that).
 */
export class StepMarks {
  static readonly NONE = new StepMarks([]);
  private readonly byPair = new Map<string, unknown[]>();

  private constructor(private readonly refs: readonly MarkRef[]) {}

  /** The marks `words` name; none when there are no words. */
  static of(words?: Narration): StepMarks {
    if (!words) return StepMarks.NONE;
    let m = cache.get(words);
    if (!m) {
      m = new StepMarks(words.refs);
      cache.set(words, m);
    }
    return m;
  }

  /** The elements of `kind` the words name in `role`, each once by the kind's
   * key, in the order the words first name them, as they were named (a
   * Clusters chain cell keeps the fill it would be forced to). */
  of<E>(role: MarkRole, kind: MarkKind<E>): readonly E[] {
    const pair = `${role}|${kind.name}`;
    let out = this.byPair.get(pair);
    if (!out) {
      out = [];
      const seen = new Set<string>();
      for (const r of this.refs) {
        if (r.role !== role) continue;
        for (const e of elementsOf(r, kind) ?? []) {
          const k = kind.key(e);
          if (seen.has(k)) continue;
          seen.add(k);
          out.push(e);
        }
      }
      this.byPair.set(pair, out);
    }
    return out as readonly E[];
  }

  /** Whether the references in `role` that name `a` are exactly those that
   * name `b`, and there is one. The app colors each reference apart, so a
   * mark that joins elements into one shape joins them only within a
   * reference; and an element a second reference also names is painted in
   * that one's color too, which would cover a side its first shape left open. */
  together<E>(role: MarkRole, kind: MarkKind<E>): (a: E, b: E) => boolean {
    const refsOf = new Map<string, number[]>();
    this.refs.forEach((r, i) => {
      if (r.role !== role) return;
      for (const e of elementsOf(r, kind) ?? []) {
        const k = kind.key(e);
        const named = refsOf.get(k);
        if (!named) refsOf.set(k, [i]);
        else if (named[named.length - 1] !== i) named.push(i);
      }
    });
    return (a, b) => {
      const ra = refsOf.get(kind.key(a));
      const rb = refsOf.get(kind.key(b));
      return (
        ra !== undefined &&
        rb !== undefined &&
        ra.length === rb.length &&
        ra.every((i, n) => rb[n] === i)
      );
    };
  }
}

const cache = new WeakMap<Narration, StepMarks>();

/** The marks a displayed hint step's words name; none when no step is shown. */
export function stepMarks(step?: { readonly words?: Narration } | null): StepMarks {
  return StepMarks.of(step?.words);
}

/** Every element `refs` mark, as `role|kind|key`, with the element each one is
 * drawn inside ({@link MarkKind.within}) marked in the same role. */
export function markKeys(refs: readonly MarkRef[]): Set<string> {
  const out = new Set<string>();
  for (const r of refs)
    for (const e of r.elements) {
      out.add(`${r.role}|${r.kind.name}|${r.kind.key(e)}`);
      const w = r.kind.within?.(e);
      if (w) out.add(`${r.role}|${w.kind}|${w.key}`);
    }
  return out;
}

/** Join a list for narration: `["A"]`→"A", `["A","B"]`→"A and B",
 * `["A","B","C"]`→"A, B and C". */
export function joinWith(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** "a" or "an" for `s` — chosen by how the *word* is pronounced, so a letter
 * value ("an A", "a B") and a digit ("a 6", "an 8") both read correctly. The
 * `dup` arm says "There's already a …", which without this reads "a A" /
 * "a 8". `capital` gives the form that opens a sentence. */
export function indefinite(s: string, capital = false): string {
  // A letter alone is said by its name ("an M"), a word by its first sound
  // ("a maroon").
  const an = /^[a-z](?![a-z])/i.test(s)
    ? /^[aefhilmnorsx]/i.test(s)
    : /^(?:[aeiou]|8|11|18)/i.test(s);
  const a = an ? "an" : "a";
  return capital ? `${a.charAt(0).toUpperCase()}${a.slice(1)}` : a;
}

/** {@link joinWith} for **alternatives**: "1 or 2", "1, 2 or 3". A list of
 * candidates, or a list under a negation ("no room for …"), means "any one of
 * these", which "and" would turn into "all of them at once". */
export function joinOr(parts: readonly (string | number)[]): string {
  if (parts.length <= 1) return `${parts[0] ?? ""}`;
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
}
