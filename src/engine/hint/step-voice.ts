/**
 * A step a description declares (`steps`), spoken: the one call a game makes
 * for a sentence its planner chooses. The compiled module binds it to its own
 * `STEPS` and `WORDS` as `voice`, so a game declares once what its marks are
 * drawn on and how its values print, and then names a step and supplies what
 * `StepsById` says it is told by.
 */

import { isList } from "../../language/shapes.ts";
import type { ColorWord } from "../contract/color-word.ts";
import {
  listOf,
  type MarkKind,
  MOVE,
  type Narration,
  type Note,
  type Noun,
  type Relation,
  type Sentence,
} from "../contract/hint-words.ts";
import {
  type ClausePart,
  type Clauses,
  clauseTurns,
  type StatedContext,
  statedParts,
  statedSentence,
} from "./stated.ts";

export type { Relation };

/** A unit a step's `unit` term names, said as this word. */
export type Unit = "row" | "column" | "block" | "diagonal";

/** The unit a line is, as a Latin reason names it. */
export const lineUnit = (line: "row" | "col"): Unit =>
  line === "row" ? "row" : "column";

/** A step as `StepsById` types it. */
export interface StepType {
  readonly ring: string | readonly string[];
  readonly terms: object;
  readonly marks: object;
}

/** The module's `STEPS`, over the steps `S`: each kind's clauses by wording,
 * and the condition each wording is said under. */
export type StepTable<S extends { readonly [K in keyof S]: StepType }> = {
  readonly [K in keyof S]: {
    readonly ring: S[K]["ring"];
    /** The terms that are another step's clause, spoken in place. */
    readonly spoken?: readonly string[];
    readonly clauses: readonly Clauses[];
    readonly when: readonly (
      | null
      | ((
          t: S[K]["terms"],
          m: S[K]["marks"],
          r: readonly unknown[],
          s: Readonly<Record<string, readonly unknown[]>>,
        ) => boolean)
    )[];
  };
};

/** How a game's steps are spoken, declared once a game. */
export interface Voice<E> {
  /** What a reference is drawn on where `kinds` names no kind for its sort. */
  readonly kind: MarkKind<E>;
  /** The sorts drawn on another kind than `kind`, ring sorts included. */
  readonly kinds?: Readonly<Record<string, MarkKind<E>>>;
  /** The noun for a step's ring sort where it is not the game's cell (an edge,
   * a corner). */
  readonly nouns?: Readonly<Record<string, Noun>>;
  /** A value as the board draws it. */
  value(n: number): string | ColorWord;
  /** The value a note's `n` is, where it is not the value itself (Undead's
   * monster bits). */
  noteValue?(n: number): number;
  readonly noun?: Noun;
  readonly alongside?: string;
  readonly valueNoun?: string;
  readonly be?: string;
  readonly regions?: string;
  unit?(els: readonly E[]): string;
}

/** A `clause` term: one of the steps `K` it may speak, named with what that
 * step is told by; the voice says the step's move where the term stands. */
export type StepClause<
  S extends { readonly [k in keyof S]: StepType },
  K extends keyof S,
  E,
> = {
  readonly [k in K]: { readonly step: k; readonly said: Said<S[k], E> };
}[K];

/** `K: T`, optional where `T` holds nothing. */
type Given<K extends string, T> =
  Record<never, never> extends T ? { readonly [k in K]?: T } : { readonly [k in K]: T };

/** What a step is told by: its terms and marks as the description declares
 * them, what it decides (`ring`), whether it is a later leg of its firing,
 * the values its strike removes, the move's words where its clauses
 * state none, and how its move stands to its look where a search judged it
 * (`judgeRivals`' relation, or `oneOf` where several moves are as good). */
export type Said<S extends StepType, E> = Given<"terms", S["terms"]> &
  Given<"marks", S["marks"]> & {
    /** What the step decides; by sort where it decides several. */
    readonly ring?: S["ring"] extends readonly (infer T extends string)[]
      ? { readonly [K in T]: readonly E[] }
      : readonly E[];
    readonly later?: boolean;
    readonly closing?: Narration;
    readonly relation?: Relation;
  } & (
    | {
        /** The notes the step crosses out, which it closes on where its
         * clauses state no move; its `{struck}` values are theirs. */
        readonly strikes?: readonly Note[];
        readonly struck?: never;
      }
    | {
        /** The values a strike removes, where the step crosses out no
         * notes of its own (a premise a firing's strike closes). */
        readonly struck?: readonly number[];
        readonly strikes?: never;
      }
  );

/** The steps `K` of `S`, as a description that words no other declares them: a
 * clause term names only steps that are worded. */
export type WordedSteps<
  S extends { readonly [k in keyof S]: StepType },
  K extends keyof S,
  E,
> = {
  [Id in K]: {
    ring: S[Id]["ring"];
    terms: { [T in keyof S[Id]["terms"]]: WordedTerm<S[Id]["terms"][T], S, K, E> };
    marks: S[Id]["marks"];
  };
};

type WordedTerm<
  T,
  S extends { readonly [k in keyof S]: StepType },
  K extends keyof S,
  E,
> = T extends { readonly step: infer Id }
  ? Id extends K
    ? { readonly step: Id; readonly said: Said<WordedSteps<S, K, E>[Id], E> }
    : never
  : T extends readonly (infer U)[]
    ? readonly WordedTerm<U, S, K, E>[]
    : T;

export interface StepVoice<S extends { readonly [K in keyof S]: StepType }, E> {
  /** The step's sentence: the first wording whose condition holds. */
  sentence<K extends keyof S & string>(id: K, said: Said<S[K], E>): Sentence;
  /** What the step reads off the board, which a strike's conclusion joins:
   * the `look` of the wording that holds. */
  premise<K extends keyof S & string>(id: K, said: Said<S[K], E>): Narration;
  /** One part of the wording that holds, as a fragment another sentence
   * joins to its own words. */
  part<K extends keyof S & string>(
    id: K,
    part: ClausePart,
    said: Said<S[K], E>,
  ): Narration;
}

/** A step's terms as given, with each clause term spoken: a clause term is the
 * named step's move, said with its references, and a `clauses` term is
 * several, said as a list. */
function spokenTerms<Id extends string, E>(
  names: readonly string[] | null,
  given: Readonly<Record<string, unknown>>,
  part: (id: Id, which: ClausePart, said: Said<StepType, E>) => Narration,
): Readonly<Record<string, unknown>> {
  if (names === null) return given;
  type Named = { step: Id; said: Said<StepType, E> };
  const move = (x: Named): Narration => part(x.step, "move", x.said);
  return {
    ...given,
    ...Object.fromEntries(
      names.map((name) => {
        const c = given[name] as Named | readonly Named[];
        return [name, isList(c) ? listOf(c.map(move)) : move(c)];
      }),
    ),
  };
}

/** The values a step's strike removes, with the notes it crosses out where
 * they are its own. */
function strikeOf<E>(said: Said<StepType, E>, voice: Voice<E>) {
  if (said.strikes !== undefined)
    return {
      strikes: said.strikes,
      struck: said.strikes.map((k) => voice.noteValue?.(k.n) ?? k.n),
    };
  return said.struck !== undefined ? { struck: said.struck } : {};
}

/** What a step's sentence is stated over: the voice's words, with the kind and
 * noun of the sort the step rings. */
function voiceContext<E>(voice: Voice<E>, sort: string) {
  const { kinds, nouns, ...words } = voice;
  const noun = nouns?.[sort] ?? voice.noun;
  return {
    ...words,
    ...(kinds === undefined ? {} : { kinds }),
    // A ring of sort `move` is the move itself, which the board shows
    // (Pegs' "go back for it"): its words may be a clause.
    ringKind:
      kinds?.[sort] ?? (sort === "move" ? (MOVE as MarkKind<unknown>) : voice.kind),
    noun,
    ...(noun === undefined ? {} : { ringNoun: noun }),
  };
}

/** What a step rings, and where its ring is of several sorts, the ring by
 * sort: each reference names one, as a mark role of several sorts does. */
function ringOf<E>(sorts: StepType["ring"], said: Said<StepType, E>) {
  if (typeof sorts === "string") return { bySort: null, ring: said.ring ?? [] };
  const bySort = (said.ring ?? {}) as Readonly<Record<string, readonly E[]>>;
  return { bySort, ring: Object.values(bySort).flat() };
}

/** A step's terms as its planner gives them. */
const termsOf = <E>(said: Said<StepType, E>): Readonly<Record<string, unknown>> =>
  (said.terms ?? {}) as Readonly<Record<string, unknown>>;

/** The steps the clause terms `names` of a step speak, as `said` gives them. */
function namedBy<Id extends string, E>(
  names: readonly string[],
  said: Said<StepType, E>,
): readonly { step: Id; said: Said<StepType, E> }[] {
  type Named = { step: Id; said: Said<StepType, E> };
  const given = termsOf(said);
  return names.flatMap((name) => given[name] as Named | readonly Named[]);
}

/** The wording of a step that holds, and what it is said over. */
function wordingOf<
  S extends { readonly [K in keyof S]: StepType },
  K extends keyof S & string,
  E,
>(
  of: { id: K; step: StepTable<S>[K]; voice: Voice<E>; fit: number },
  said: Said<StepType, E>,
  terms: S[K]["terms"],
): { clauses: Clauses; cx: StatedContext<E> } {
  const { id, step, voice, fit } = of;
  const marks = said.marks ?? {};
  const { bySort, ring } = ringOf<E>(step.ring, said);
  const i = step.when.findIndex(
    (w) => w === null || w(terms, marks, ring, bySort ?? {}),
  );
  if (i < 0) throw new Error(`step ${id}: no wording holds`);
  return {
    clauses: step.clauses[i],
    cx: {
      ...voiceContext(voice, typeof step.ring === "string" ? step.ring : ""),
      ring,
      fit,
      ...(said.later === undefined ? {} : { later: said.later }),
      ...strikeOf(said, voice),
      terms: terms as Readonly<Record<string, unknown>>,
      marks: bySort === null ? marks : { ...marks, ring: bySort },
      at: () => {
        throw new Error(`step ${id}: a step has no element terms`);
      },
    },
  };
}

export function stepVoice<S extends { readonly [K in keyof S]: StepType }, E>(
  steps: StepTable<S>,
  voice: Voice<E>,
): StepVoice<S, E> {
  /** The step's wording that holds, and what it is said over, with the steps
   * its clause terms name at their form `fit`. */
  const spoken = (
    id: keyof S & string,
    said: Said<StepType, E>,
    fit: number,
  ): { clauses: Clauses; cx: StatedContext<E> } => {
    const step = steps[id];
    const terms = spokenTerms<keyof S & string, E>(
      step.spoken ?? null,
      termsOf(said),
      (inner, which, s) => part(inner, which, s, fit),
    ) as S[typeof id]["terms"];
    return wordingOf<S, typeof id, E>({ id, step, voice, fit }, said, terms);
  };
  const part = (
    id: keyof S & string,
    which: ClausePart,
    said: Said<StepType, E>,
    fit = 0,
  ): Narration => {
    const { clauses, cx } = spoken(id, said, fit);
    const words = statedParts(clauses, cx)[which];
    if (words === undefined) throw new Error(`step ${id} states no ${which}`);
    return words;
  };
  /** The most forms of any `fit` in the steps `id`'s clause terms speak. */
  const innerTurns = (id: keyof S & string, said: Said<StepType, E>): number =>
    Math.max(
      1,
      ...namedBy<keyof S & string, E>(steps[id].spoken ?? [], said).flatMap((n) => [
        clauseTurns(spoken(n.step, n.said, 0).clauses),
        innerTurns(n.step, n.said),
      ]),
    );
  return {
    sentence: (id, said) => {
      const at = (fit: number) => spoken(id, said as Said<StepType, E>, fit);
      const { clauses, cx } = at(0);
      const turns = innerTurns(id, said as Said<StepType, E>);
      const inner = { turns, terms: (fit: number) => at(fit).cx.terms };
      return statedSentence(
        clauses,
        { ...cx, spoken: inner },
        said.closing ?? null,
        said.relation,
      );
    },
    premise: (id, said) => part(id, "look", said as Said<StepType, E>),
    part: (id, which, said) => part(id, which, said as Said<StepType, E>),
  };
}
