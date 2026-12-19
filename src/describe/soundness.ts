/**
 * What a technique was checked sound against, as a fingerprint: its
 * statement, the rules of the description it was checked under, and the
 * board sizes. The checker (`research/technique-check/describe-check.test.ts`)
 * records the fingerprint of every technique it finds sound in
 * `soundness.json`, and `compile.test.ts` fails where a compiled technique's
 * fingerprint is not there: a technique edited, or its rules, since it was
 * last checked.
 */

import { isClause, printClause } from "../language/narration.ts";
import {
  cellMarkOf,
  type DescriptionFile,
  type DescriptionJson,
  edgeMarkOf,
  isFormal,
  isLibrary,
  isPlanning,
  type LibraryJson,
  type PlanningJson,
  planningWith,
  type StatedTechnique,
  withEveryVariation,
} from "./description.ts";
import type { Expr } from "./expr.ts";

/** The board orders a technique is checked at, from the least up to the
 * first where each of its planted defects comes out unsound. */
export const CHECKED_ORDERS: readonly number[] = [3, 4];

/** The most positions a world of a planning game may have for the dead-end
 * checker to search it whole: a world with more is not checked. */
export const CHECKED_POSITIONS = 400_000;

/** How long the checker spends on one technique, its planted defects
 * included: past it, a technique whose plants were caught and on which no
 * defect was found is taken as holding. */
export const CHECK_BUDGET_MS = 10 * 60_000;

/** A verdict for a technique checked on sampled answers alone, where the
 * whole check did not finish within {@link CHECK_BUDGET_MS}: its
 * fingerprint, marked. One proved on every answer is the fingerprint bare. */
export const heldVerdict = (fp: string): string => `${fp} held`;

/** Whether `recorded`, where a verdict is, is one, proved or held, for
 * fingerprint `fp`. */
export const checkedAs = (fp: string, recorded?: string): boolean =>
  recorded === fp || recorded === heldVerdict(fp);

/** Where a technique's verdict is kept: its description's path and its id. */
export const soundnessKey = (source: string, id: string): string => `${source}#${id}`;

/** Where a dead-end claim's verdict is kept. */
export const deadEndKey = (source: string, id: string): string =>
  `${source}#deadEnd:${id}`;

export const isDeadEndKey = (key: string): boolean => key.includes("#deadEnd:");

/** FNV-1a over a canonical rendering, as sixteen hex digits from two lanes. */
function fingerprint(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ ch, 0x01000193) >>> 0;
    b = Math.imul(b ^ ch, 0x811c9dc5) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** Every key sorted, so the rendering does not depend on the JSON's order. */
function canonical(x: unknown): string {
  // A clause by its notation, which its tree is another writing of.
  if (isClause(x)) return JSON.stringify(printClause(x));
  if (Array.isArray(x)) return `[${x.map(canonical).join(",")}]`;
  if (x !== null && typeof x === "object")
    return `{${Object.keys(x)
      .filter((k) => k !== "note")
      .sort()
      .map(
        (k) => `${JSON.stringify(k)}:${canonical((x as Record<string, unknown>)[k])}`,
      )
      .join(",")}}`;
  return JSON.stringify(x);
}

/** `x` with the `says` of every technique in it left out, and the kind of
 * rule it was placed as: what a hint's step speaks of, and what the walk knows
 * it by, are no part of what a technique proves. */
function withoutSays(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(withoutSays);
  if (typeof x !== "object" || x === null) return x;
  return Object.fromEntries(
    Object.entries(x)
      .filter(([k]) => k !== "says" && k !== "fromKind")
      .map(([k, v]) => [k, withoutSays(v)]),
  );
}

const statement = (t: StatedTechnique) => ({
  for: t.for,
  premise: t.premise ?? null,
  conclude: t.conclude,
  on: t.on ?? null,
});

/** A library technique's fingerprint: it is checked on a plain Latin square,
 * and on one whose last value appears twice in a line. */
export function libraryFingerprint(lib: LibraryJson, id: string): string {
  return fingerprint(
    canonical({
      technique: statement(lib.techniques[id]),
      rules: ["latin", "latin with a value twice a line"],
      orders: CHECKED_ORDERS,
    }),
  );
}

/** A dead-end claim's fingerprint: the claim, and every part of the rules a
 * search of the positions reads, under the cap it searched to. */
export function deadEndFingerprint(d: PlanningJson, src: Expr): string {
  return fingerprint(
    canonical({
      claim: src,
      rules: {
        space: d.space,
        sizes: d.sizes,
        position: d.position,
        freedom: d.freedom,
        define: d.define ?? {},
        moves: d.moves,
        finish: d.finish,
        lose: d.lose ?? [],
        ...(d.variations === undefined ? {} : { variations: d.variations }),
      },
      positions: CHECKED_POSITIONS,
    }),
  );
}

/**
 * The compiled techniques and dead-end claims with no verdict for what they
 * read now, by their keys in `soundness.json`: each edited, or its rules, since
 * it was last checked. And the verdicts no technique or claim reads any more,
 * `orphans`. `compile.test.ts` fails on any, and `npm run describe` names them
 * at the edit.
 */
export function unchecked(
  sources: ReadonlyMap<string, DescriptionFile>,
  verdicts: Readonly<Record<string, string>>,
): { techniques: string[]; deadEnds: string[]; orphans: string[] } {
  const techniques: string[] = [];
  const deadEnds: string[] = [];
  const live = new Set<string>();
  for (const [source, d] of sources) {
    if (isLibrary(d)) {
      for (const id of Object.keys(d.techniques)) {
        live.add(soundnessKey(source, id));
        if (!checkedAs(libraryFingerprint(d, id), verdicts[soundnessKey(source, id)]))
          techniques.push(soundnessKey(source, id));
      }
    } else if (isPlanning(d)) {
      for (const { id, src } of planningWith(d, Object.keys(d.variations ?? {}))
        .deadEnds) {
        live.add(deadEndKey(source, id));
        if (verdicts[deadEndKey(source, id)] !== deadEndFingerprint(d, src))
          deadEnds.push(deadEndKey(source, id));
      }
    } else if (isFormal(d))
      // A variation's techniques are compiled too.
      for (const t of withEveryVariation(d).techniques ?? []) {
        if ("use" in t) continue;
        live.add(soundnessKey(source, t.id));
        if (!checkedAs(gameFingerprint(d, t), verdicts[soundnessKey(source, t.id)]))
          techniques.push(soundnessKey(source, t.id));
      }
  }
  // A verdict outlives its technique where a technique is renamed or dropped,
  // or a game copied from a skeleton replaces the skeleton's.
  const orphans = Object.keys(verdicts).filter((k) => !live.has(k));
  return { techniques, deadEnds, orphans };
}

/** A game's own technique's fingerprint, under its description's rules. */
export function gameFingerprint(d: DescriptionJson, t: StatedTechnique): string {
  return fingerprint(
    canonical({
      technique: statement(t),
      rules: {
        answer: d.answer,
        define: d.define ?? {},
        shape: d.shape ?? [],
        rules: d.rules ?? {},
        clues: d.clues ?? {},
        space: d.space,
        ...(d.variations === undefined
          ? {}
          : { variations: withoutSays(d.variations) }),
        // A mark that means something of the answer is checked against it.
        ...(edgeMarkOf(d) === null ? {} : { marks: d.marks }),
        ...(cellMarkOf(d) === null ? {} : { cellMark: cellMarkOf(d) }),
      },
      orders: CHECKED_ORDERS,
    }),
  );
}
