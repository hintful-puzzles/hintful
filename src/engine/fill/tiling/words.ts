/** What the hint of a board on a tiling that takes notes (`planner.ts`)
 * supplies for each step it words, over the elements `E` it marks: its terms,
 * and the elements marked by role. */

import type { StepVoice, Voice, WordedSteps } from "../../hint/step-voice.ts";
import type { TILING_ROLES } from "./reasons.ts";

export interface TilingSteps<E> {
  boundLine: {
    ring: "edge";
    terms: { n: number; fewer: number };
    marks: { outline: { face: readonly E[]; angle: readonly E[] } };
  };
  boundEmpty: {
    ring: "edge";
    terms: { n: number; single: boolean };
    marks: { outline: { face: readonly E[]; angle: readonly E[] } };
  };
  cornerOtherLine: {
    ring: "edge";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[] } };
  };
  cornerBothLines: {
    ring: "edge";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[]; cell: readonly E[] } };
  };
  cornerOtherEmpty: {
    ring: "edge";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[] } };
  };
  cornerNeither: {
    ring: "edge";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[]; cell: readonly E[] } };
  };
  cornerExit: {
    ring: "edge";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[]; cell: readonly E[] } };
  };
  matchingPair: {
    ring: "edge";
    terms: { n: number; line: boolean };
    marks: { outline: { face: readonly E[]; pair: readonly E[] } };
  };
  parityFace: {
    ring: "edge";
    terms: { n: number; needed: number; opposite: boolean; line: boolean };
    marks: { outline: { face: readonly E[]; pair: readonly E[] } };
  };
  parityDot: {
    ring: "edge";
    terms: { hasLine: boolean; opposite: boolean; line: boolean };
    marks: { outline: { cell: readonly E[]; pair: readonly E[] } };
  };
  related: {
    ring: "edge";
    terms: { opposite: boolean; fromLine: boolean; line: boolean };
    marks: { outline: { pair: readonly E[]; edge: readonly E[] } };
  };
  cornerAtDot: {
    ring: "angle";
    terms: { atMost: boolean; exactly: boolean };
    marks: { outline: { cell: readonly E[] } };
  };
  cornerFromClue: {
    ring: "angle";
    terms: { n: number; total: number; atLeast: boolean };
    marks: { outline: { face: readonly E[]; angle: readonly E[] } };
  };
  cornerAcross: {
    ring: "angle";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[]; cell: readonly E[] } };
  };
  cornerOppositeExit: {
    ring: "angle";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[]; cell: readonly E[] } };
  };
  cornerFromPair: {
    ring: "angle";
    terms: { exactly: boolean; atMost: boolean };
    marks: { outline: { pair: readonly E[] } };
  };
  pairAtClue: {
    ring: "pair";
    terms: { n: number; needed: number; opposite: boolean };
    marks: { outline: { face: readonly E[] } };
  };
  pairAtDot: {
    ring: "pair";
    terms: { hasLine: boolean; opposite: boolean };
    marks: { outline: { cell: readonly E[] } };
  };
  pairAtCorner: {
    ring: "pair";
    terms: Record<string, never>;
    marks: { outline: { angle: readonly E[] } };
  };
  pairAcrossClue: {
    ring: "pair";
    terms: { n: number; needed: number; pairOpposite: boolean; opposite: boolean };
    marks: { outline: { face: readonly E[]; pair: readonly E[] } };
  };
  pairAcrossDot: {
    ring: "pair";
    terms: { hasLine: boolean; pairOpposite: boolean; opposite: boolean };
    marks: { outline: { cell: readonly E[]; pair: readonly E[] } };
  };
  pairChain: {
    ring: "pair";
    terms: { mixed: boolean; opposite: boolean };
    marks: { outline: { edge: readonly E[]; pair: readonly E[] } };
  };
}

/** A step the planner words, by its id in the description's `steps`. */
export type TilingStepId = keyof TilingSteps<unknown>;

/** What the hint reads of a compiled module of such a board: its `steps`,
 * spoken. Those its planner never speaks there, the module may lack
 * ({@link TilingWordsOf}). */
export interface TilingWords {
  voice<E>(v: Voice<E>): StepVoice<TilingSteps<E>, E>;
}

/** The same of a module that words the steps `K`. */
interface Worded<K extends keyof TilingSteps<unknown>> {
  voice<E>(v: Voice<E>): StepVoice<WordedSteps<TilingSteps<E>, K, E>, E>;
}

type Roles = typeof TILING_ROLES;

/** The steps the planner speaks for the roles `R`. */
type SpokenFor<R extends keyof Roles> = {
  [Role in R]:
    | Roles[Role]["steps"][number]
    | (Roles[Role] extends { readonly chain: true } ? "pairChain" : never);
}[R];

/** The words the module `M` must have, by the roles its `reasoning` names. */
export type TilingWordsOf<M> = M extends {
  readonly play: { readonly tiling: { readonly reasoning: infer Reasoning } };
}
  ? Worded<SpokenFor<keyof Reasoning & keyof Roles>>
  : unknown;
