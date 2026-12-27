/**
 * The words of what a search settled about the moves it did not offer
 * (`judgeRivals`, `engine/hint/rival-judging.ts`), said once for every
 * planning game. A game names its move (`of`) and the moves that are as good
 * (`these`), and writes no verdict of its own: a step with a `verdict` is
 * expanded, as the file is read, into one step for each verdict it says, and
 * its `hint.say` entry into one entry for each. So each verdict is a rung,
 * pinned and read like any other.
 *
 * A sentence whose subject is the game's own says the same thing by the phrase
 * `{deadEnd}` or `{noDeadEnd}`. Where a game can show why a rival fails, that is said instead,
 * by a step before this one.
 *
 * Dev/test-only, like the loader that reads it.
 */

/** What every verdict calls a position nothing finishes from. */
const DEAD_END = "a dead end";

/** What a help page says of a dead end, at the end of its Hints, where the
 * game's hint speaks of one ({@link speaksOfDeadEnds}). */
export const DEAD_END_HELP = `A **dead end** is a position from which the board can never be finished. If
you are in one and the hint can tell, it says so; apply it to go back to the
last position that can still be finished. **Check & save** asks the same
question, and won't save a dead end.`;

/** Phrases every description may say, under names it may not declare. */
export const ENGINE_PHRASES: Readonly<Record<string, string>> = {
  deadEnd: `leads to ${DEAD_END}`,
  noDeadEnd: `avoids ${DEAD_END}`,
};

/** What is said of each verdict, `$of` and `$these` the game's nouns. */
const LOOKS = {
  none: "there is no other $of",
  every: "every $of {noDeadEnd}",
  only: "every other $of {deadEnd}",
  onlyThese: `only $these avoid ${DEAD_END}`,
  alsoThese: `$these avoid ${DEAD_END}; some others do not`,
} as const;

type Said = keyof typeof LOOKS;

/** A verdict's words in a game's own hand, which `{deadEnd}` and a step's
 * `verdict` are there to say. */
const OWN_VERDICT = /dead end|\bstill finish|\bnever be (?:finished|cleared|sorted)/i;

export class VerdictError extends Error {
  /** Where in the file, under its root. */
  readonly path: readonly string[];
  constructor(path: readonly string[], what: string) {
    super(what);
    this.path = path;
  }
}

interface Verdict {
  readonly of: string;
  readonly these?: string;
  readonly said: readonly Said[];
}

type Fields = Readonly<Record<string, unknown>>;

interface Step extends Fields {
  readonly verdict?: Verdict;
  readonly terms?: Fields;
}

interface Entry extends Fields {
  readonly step: string;
  readonly when?: string;
  readonly terms?: Fields;
}

/** What a planning game's file holds of its hint. */
interface Hinting {
  readonly produces?: unknown;
  readonly phrases?: Readonly<Record<string, string>>;
  readonly steps?: Readonly<Record<string, Step>>;
  readonly hint?: { readonly say?: readonly Entry[] };
}

/** Whether `said` marks the moves that are as good. */
const marksThem = (said: Said): boolean => LOOKS[said].includes("$these");

/** `text` with every phrase it says, itself or through another, after it. */
function withItsPhrases(
  text: string,
  phrases: Readonly<Record<string, string>>,
): string {
  const seen = new Set<string>();
  let all = text;
  for (let more = true; more; ) {
    more = false;
    for (const [name, words] of Object.entries(phrases))
      if (!seen.has(name) && all.includes(`{${name}}`)) {
        seen.add(name);
        all += ` ${words}`;
        more = true;
      }
  }
  return all;
}

/** `all` without the entries `read` does not name in a brace. */
const readOf = (all: Fields, read: string): Fields =>
  Object.fromEntries(
    Object.entries(all).filter(([name]) =>
      new RegExp(`\\{(?:if )?${name}\\b`).test(read),
    ),
  );

/** `of` with `marks` and `terms` as a verdict's own words read them. */
function narrowed(of: Fields, said: Said, terms: Fields): Fields {
  const { marks, terms: _t, ...rest } = of;
  return {
    ...rest,
    ...(marks !== undefined && marksThem(said) ? { marks } : {}),
    ...(Object.keys(terms).length === 0 ? {} : { terms }),
  };
}

/** The steps the step `id` stands for, by name. */
function stepsOf(
  id: string,
  { verdict, ...step }: Step & { readonly verdict: Verdict },
  phrases: Readonly<Record<string, string>>,
): [Said, Fields][] {
  if ("look" in step || "wordings" in step)
    throw new VerdictError(["steps", id], "a verdict is its step's look");
  const { of, these, said } = verdict;
  return said.map((v) => {
    if (marksThem(v) && these === undefined)
      throw new VerdictError(
        ["steps", id, "verdict"],
        `says ${v}, and names no \`these\``,
      );
    const look = LOOKS[v].replace("$of", () => of).replace("$these", () => these ?? "");
    const read = withItsPhrases(JSON.stringify([look, step]), phrases);
    return [v, { ...narrowed(step, v, readOf(step.terms ?? {}, read)), look }];
  });
}

/** Refuses a verdict a planning game words itself, in a clause or a phrase. */
function refuseOwnVerdicts(data: Hinting): void {
  const refuse = (v: unknown, path: readonly string[]): void => {
    if (typeof v === "string") {
      if (OWN_VERDICT.test(v))
        throw new VerdictError(
          path,
          "words a verdict on a move itself: say it by a step's `verdict`, or by {deadEnd} or {noDeadEnd}",
        );
    } else if (typeof v === "object" && v !== null)
      for (const [k, x] of Object.entries(v)) refuse(x, [...path, k]);
  };
  refuse(data.steps, ["steps"]);
  refuse(data.phrases, ["phrases"]);
}

/** Whether a hint of the loaded `steps` says that a move leads to a dead end, or
 * does not: only the engine's words can (`refuseOwnVerdicts`). */
export const speaksOfDeadEnds = (steps: unknown): boolean =>
  JSON.stringify(steps ?? {}).includes(DEAD_END);

/** `data` with each step that has a `verdict` as the steps it stands for, and
 * its `hint.say` entry as theirs. */
export function withVerdicts<T>(data: T): T {
  const file = data as Hinting;
  if (file.produces !== "position" || file.steps === undefined) return data;
  refuseOwnVerdicts(file);
  const phrases = file.phrases ?? {};
  const steps: Record<string, Fields> = {};
  const expanded = new Map<string, [Said, Fields][]>();
  for (const [id, step] of Object.entries(file.steps)) {
    const { verdict } = step;
    const made: [string, Fields][] =
      verdict === undefined ? [[id, step]] : stepsOf(id, { ...step, verdict }, phrases);
    if (verdict !== undefined) expanded.set(id, made as [Said, Fields][]);
    for (const [name, s] of made) {
      if (name in steps)
        throw new VerdictError(["steps", id], `two steps are named ${name}`);
      steps[name] = s;
    }
  }
  if (expanded.size === 0) return data;
  const say = file.hint?.say?.flatMap((entry): readonly Fields[] => {
    const made = expanded.get(entry.step);
    if (made === undefined) return [entry];
    const { when, terms } = entry;
    return made.map(([v, step]) => ({
      ...narrowed(
        entry,
        v,
        readOf(terms ?? {}, `{${Object.keys(step["terms"] ?? {}).join("{")}`),
      ),
      step: v,
      when: `verdict = ${v}${when === undefined ? "" : ` and (${when})`}`,
      relation: "judged",
    }));
  });
  return {
    ...data,
    steps,
    ...(say === undefined ? {} : { hint: { ...file.hint, say } }),
  };
}
