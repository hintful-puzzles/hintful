/** A choice setting (`engine/game-id/settings/choice.ts`), checked and as the
 * deal holds it. */

import { SQUARE_ONLY } from "../../engine/board/symmetry.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import type { ChoiceJson, SettingJson } from "../description.ts";
import { equalTrees } from "../expr.ts";
import { fieldOf } from "./fields.ts";
import type { Letters } from "./letters.ts";
import {
  codedBy,
  onlyOut,
  type SettingOut,
  type SettingsJson,
  tiledBy,
} from "./setting.ts";
import { tierIndex } from "./tiers.ts";

/** Refuses an alphabet (`letters`, a string) that draws two values alike:
 * a letter of either case types one value. */
export function checkAlphabet(at: string, letters?: true | string): void {
  if (typeof letters !== "string") return;
  if (new Set(letters.toUpperCase()).size !== letters.length)
    throw new CompileError(`${at}: letters ${letters} draws two values alike`);
}

/** `s`'s choices as the engine holds them: the tiers each takes, and its
 * bounds, a tier's by its index, the sizes a tier's are kept on each a
 * number setting's that gives a size. */
function choicesOut(
  json: SettingsJson,
  id: string,
  cs: readonly ChoiceJson[],
  tiers: readonly string[],
) {
  // A choice's outline is the compiled `deal.outline`'s.
  return cs.map(({ bounds, tiers: taken, outline: _outline, only, ...rest }) => {
    const bare = {
      ...rest,
      ...(only === undefined ? {} : { only: onlyOut(json, `settings ${id}`, only) }),
      ...(taken === undefined
        ? {}
        : { tiers: taken.map((t) => tierIndex(tiers, t, `settings ${id}`)) }),
    };
    if (bounds === undefined) return bare;
    const { tiers: byTier, ...all } = bounds;
    for (const b of Object.values(byTier ?? {}))
      for (const size of Object.keys(b.sizes ?? {})) {
        const by = json.settings?.[size];
        if (by?.kind !== "number" || by.gives !== "size")
          throw new CompileError(
            `settings ${id}: a tier's bounds on ${size}, which no number setting gives`,
          );
      }
    return {
      ...bare,
      bounds: {
        ...all,
        ...(byTier === undefined
          ? {}
          : {
              tiers: Object.entries(byTier).map(([t, b]) => ({
                tier: tierIndex(tiers, t, `settings ${id}`),
                ...b,
              })),
            }),
      },
    };
  });
}

/** A choice's Custom field, or nothing where that is the engine's, a ruleset's
 * (not its `own`). One that bounds a rule is a modifier, with its rule and words in
 * place of a doc. */
function choiceField(id: string, s: SettingJson, own: boolean) {
  const { rule, words, kw, name } = s;
  if (rule === undefined && words === undefined) return own ? fieldOf(id, s) : {};
  if (rule === undefined || typeof words !== "string" || s.doc !== undefined)
    throw new CompileError(
      `settings ${id}: a modifier has its rule and words, and no doc`,
    );
  if (!own || kw === undefined || name === undefined)
    throw new CompileError(`settings ${id}: a modifier, with no kw and name`);
  return { kw, name, doc: "", modifier: { words, rule } };
}

/** A choice: of a size, each a ruleset from the size's least, or with a
 * Custom field of its own (`kw`) a value of the size and no ruleset; or of
 * the deal, each a ruleset where it gives one; written by its letter, or by
 * its choices' codes, `""` the default's alone. */
export function choiceOut(
  json: SettingsJson,
  env: Env,
  id: string,
  s: SettingJson,
  tiers: readonly string[],
  letters: Letters,
): SettingOut {
  const choices = s.choices ?? [];
  if (choices.length === 0) throw new CompileError(`settings ${id}: no choices`);
  checkChoiceTiling(json, id, s, choices);
  const size = s.gives === "size";
  const range = json.sizes[id];
  if (size) {
    if (range === undefined || !env.sizes.names.has(id))
      throw new CompileError(`settings ${id}: gives no size beyond the grid's`);
    if (range.max === undefined || choices.length !== range.max - range.min + 1)
      throw new CompileError(`settings ${id}: not one choice a value of the size`);
  }
  // A ruleset's field is the engine's, so a field of its own is no ruleset.
  const field = size && s.kw !== undefined;
  if (s.gives === "ruleset" && s.kw !== undefined)
    throw new CompileError(`settings ${id}: a ruleset, whose field is the engine's`);
  if (
    field &&
    choices.some(
      (c) =>
        c.rule !== undefined ||
        c.least !== undefined ||
        c.deals !== undefined ||
        c.letters !== undefined,
    )
  )
    throw new CompileError(
      `settings ${id}: a field of its own, and a ruleset's choices`,
    );
  const byDefault = s.default ?? 0;
  if (byDefault < 0 || byDefault >= choices.length)
    throw new CompileError(`settings ${id}: the default is no choice`);
  const coded = codedBy(json).has(id);
  claimChoiceWriting(id, s, choices, coded, byDefault, letters);
  checkChoiceDeals(env, id, choices, size);
  checkChoiceLetters(json, id, choices, size);
  checkChoiceSymmetry(json, id, choices);
  return {
    kind: "choice",
    id,
    ...(s.after === undefined ? {} : { after: s.after }),
    ...(s.letter === undefined ? {} : { letter: s.letter }),
    ...(s.gives === "size" || s.gives === "ruleset" ? { gives: s.gives } : {}),
    ...choiceField(id, s, s.gives === undefined || field),
    from: size ? (range?.min ?? 0) : 0,
    default: byDefault,
    ...(coded ? { coded: true as const } : {}),
    choices: choicesOut(json, id, choices, tiers),
  };
}

type Choices = NonNullable<SettingJson["choices"]>;

/** The setting the board's tiling is chosen by is a size, each choice its
 * tiling, and no other setting's choices name one. */
function checkChoiceTiling(
  json: SettingsJson,
  id: string,
  s: SettingJson,
  choices: Choices,
): void {
  const tiled = tiledBy(json) === id;
  if (tiled && (s.gives !== "size" || choices.some((c) => c.tiling === undefined)))
    throw new CompileError(
      `settings ${id}: the board's tiling, so a size, each choice its \`tiling\``,
    );
  if (!tiled && choices.some((c) => c.tiling !== undefined || c.turns !== undefined))
    throw new CompileError(
      `settings ${id}: a tiling, which \`space.tiling\` reads none of`,
    );
}

/** How a choice is written: by the setting's letter, by its choices' codes
 * (`""` the default's alone, each code's first letter claimed), or by the
 * setting that codes it. */
function claimChoiceWriting(
  id: string,
  s: SettingJson,
  choices: Choices,
  coded: boolean,
  byDefault: number,
  letters: Letters,
): void {
  const codes = choices.map((c) => c.code);
  if (coded) {
    if (s.letter !== undefined || codes.some((c) => c !== undefined))
      throw new CompileError(`settings ${id}: coded, and written by itself`);
  } else if (s.letter === undefined) {
    if (codes.some((c) => c === undefined))
      throw new CompileError(`settings ${id}: no letter, and not a code a choice`);
    if (new Set(codes).size !== codes.length)
      throw new CompileError(`settings ${id}: two choices of one code`);
    codes.forEach((c, i) => {
      if (c === "" && i !== byDefault)
        throw new CompileError(`settings ${id}: a code "" on a choice not the default`);
    });
    for (const c of codes as string[])
      if (c !== "" && letters.has(c[0] ?? ""))
        throw new CompileError(
          `settings ${id}: the code ${c} begins with a letter taken`,
        );
    // A code's first letter is its own, so no later field takes it.
    for (const c of new Set((codes as string[]).map((c) => c[0] ?? "")))
      if (c !== "") letters.claim(c, `settings ${id}`);
  } else {
    if (codes.some((c) => c !== undefined))
      throw new CompileError(`settings ${id}: a letter and codes`);
    letters.claim(s.letter, `settings ${id}`);
  }
}

/** What a choice deals is a clue kind, and only a ruleset deals. */
function checkChoiceDeals(env: Env, id: string, choices: Choices, size: boolean): void {
  for (const c of choices)
    for (const k of c.deals ?? []) {
      if (!size)
        throw new CompileError(`settings ${id}: deals ${k}, and is no ruleset`);
      if (!env.clues.has(k))
        throw new CompileError(`settings ${id}: deals ${k}, no clue kind`);
    }
}

/** A ruleset's letters are a board of numbers' glyphs, which a raised
 * block, as tall as its number, has none of, and which one ruleset alone
 * chooses. */
function checkChoiceLetters(
  json: SettingsJson,
  id: string,
  choices: Choices,
  size: boolean,
): void {
  if (choices.some((c) => c.letters !== undefined)) {
    const numbers = json.play?.numbers;
    if (!size) throw new CompileError(`settings ${id}: letters, and is no ruleset`);
    if (
      numbers === undefined ||
      numbers.letters !== undefined ||
      numbers.raised === true
    )
      throw new CompileError(
        `settings ${id}: letters, on no board of numbers drawn flat in numerals`,
      );
    for (const [other, s] of Object.entries(json.settings ?? {}))
      if (other !== id && (s.choices ?? []).some((c) => c.letters !== undefined))
        throw new CompileError(`settings ${id}: letters, and ${other} too`);
    for (const c of choices) checkAlphabet(`settings ${id} ${c.name}`, c.letters);
  }
}

/** A symmetry is on every choice or none, and one only a square keeps on a
 * board whose bounds make it square. */
function checkChoiceSymmetry(json: SettingsJson, id: string, choices: Choices): void {
  const symmetries = choices.filter((c) => c.symmetry !== undefined).length;
  if (symmetries > 0 && symmetries !== choices.length)
    throw new CompileError(`settings ${id}: a symmetry on some choices only`);
  for (const c of choices)
    if (
      c.symmetry !== undefined &&
      SQUARE_ONLY.has(c.symmetry) &&
      c.bounds?.square !== true &&
      !(
        json.space.grid !== undefined &&
        equalTrees(json.space.grid.w, json.space.grid.h)
      )
    )
      throw new CompileError(
        `settings ${id}: ${c.name} keeps ${c.symmetry}, which needs a square board`,
      );
}
