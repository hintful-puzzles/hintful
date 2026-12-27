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

/** What is said of each verdict, `$of`, `$these` and `$lost` the game's
 * nouns, and `$one` the rival by its noun, marked as `lost` is. */
const LOOKS = {
  none: "there is no other $of",
  every: "every $of {noDeadEnd}",
  oneOther: "$one {deadEnd}",
  only: "every other $of {deadEnd}",
  onlyThese: `only $these avoid ${DEAD_END}`,
  theseLose: `$lost would lead to ${DEAD_END}`,
} as const;

/** What stands between the moves that lose and the one offered, which is one
 * of those that do not. */
const AVOIDS = "One way to avoid it";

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
  readonly lost?: string;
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

/** The one rival there is, by its noun, in the mark `lost` has: "the striped
 * jump" is "the only other jump", marked the same. Unmarked where the game
 * marks none. */
function oneOther(of: string, lost?: string): string {
  const [noun, ...rest] = of.split(" ");
  const mark = /\{(\w+ \w+):/.exec(lost ?? "")?.[1];
  const named = `the only other ${noun}`;
  return [mark === undefined ? named : `{${mark}: ${named}}`, ...rest].join(" ");
}

/** The words of `said`, in the game's nouns; refusing a verdict that marks
 * moves the game does not name. */
function lookOf(id: string, { of, these, lost }: Verdict, said: Said): string {
  const named = { $these: these, $lost: lost };
  let look = LOOKS[said]
    .replace("$one", () => oneOther(of, lost))
    .replace("$of", () => of);
  for (const [slot, words] of Object.entries(named)) {
    if (!look.includes(slot)) continue;
    if (words === undefined)
      throw new VerdictError(
        ["steps", id, "verdict"],
        `says ${said}, and names no \`${slot.slice(1)}\``,
      );
    look = look.replace(slot, () => words);
  }
  return look;
}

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

/** `of` with the `marks` and `terms` that `read`, a verdict's own words, names. */
function narrowed(of: Fields, read: string, terms: Fields): Fields {
  const { marks, terms: _t, ...rest } = of;
  const drawn = readOf((marks ?? {}) as Fields, read);
  return {
    ...rest,
    ...(Object.keys(drawn).length === 0 ? {} : { marks: drawn }),
    ...(Object.keys(terms).length === 0 ? {} : { terms }),
  };
}

/** The steps the step `id` stands for, by name. */
function stepsOf(
  id: string,
  { verdict, ...step }: Step & { readonly verdict: Verdict },
  phrases: Readonly<Record<string, string>>,
): [Said, Fields, string][] {
  if ("look" in step || "wordings" in step)
    throw new VerdictError(["steps", id], "a verdict is its step's look");
  return verdict.said.map((v) => {
    const look = lookOf(id, verdict, v);
    const read = withItsPhrases(JSON.stringify([look, step]), phrases);
    const made = {
      ...narrowed(step, read, readOf(step.terms ?? {}, read)),
      look,
      ...(v === "theseLose" ? { answers: AVOIDS } : {}),
    };
    return [v, made, read];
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
  const expanded = new Map<string, [Said, Fields, string][]>();
  for (const [id, step] of Object.entries(file.steps)) {
    const { verdict } = step;
    const said =
      verdict === undefined ? null : stepsOf(id, { ...step, verdict }, phrases);
    if (said !== null) expanded.set(id, said);
    for (const [name, s] of said ?? [[id, step] as const]) {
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
    return made.map(([v, step, read]) => ({
      ...narrowed(
        entry,
        read,
        readOf(terms ?? {}, `{${Object.keys(step["terms"] ?? {}).join("{")}`),
      ),
      step: v,
      when: `verdict = ${v}${when === undefined ? "" : ` and (${when})`}`,
      // Moves that lose are answered by one way to avoid them.
      ...(v === "theseLose" ? {} : { relation: "judged" }),
    }));
  });
  return {
    ...data,
    steps,
    ...(say === undefined ? {} : { hint: { ...file.hint, say } }),
  };
}
