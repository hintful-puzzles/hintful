/** A setting that is one of its choices: a size the rules read, each value
 * a ruleset, or a setting of the deal. */

import type { GridType } from "../../board/grid/index.ts";
import { noSuchTier } from "../../contract/difficulty.ts";
import type { ParamLabel } from "../../contract/game.ts";
import type { OnlyOf, Ruleset } from "../../contract/types.ts";
import type { Symmetry } from "../../generate/symmetry.ts";
import { modifierItem } from "../modifier.ts";
import { onlyWith } from "../only.ts";
import { num, type ParamsSegment } from "../params-codec.ts";
import { rulesetItem } from "../ruleset.ts";
import { beyond, type SizeBounds } from "./bounds.ts";
import { isNumber } from "./number.ts";
import {
  type AnySetting,
  type BoardParams,
  dealValue,
  puzzleWords,
  type SettingBase,
  type SettingContext,
  type SettingField,
  type SettingKind,
  setDealValue,
} from "./setting.ts";

/** Bounds on a board's size a choice sets: on its sides, that it is
 * square, on its number sizes, and a tier's own, by the tier's index, kept only on a board
 * whose number sizes are `sizes` where given. */
export type ChoiceBounds = SizeBounds & {
  readonly square?: true;
  /** Both sides odd. */
  readonly odd?: true;
  /** By a number setting that gives a size, the bounds of it. */
  readonly numbers?: Readonly<
    Record<string, { readonly min?: number; readonly max?: number }>
  >;
  readonly tiers?: readonly (SizeBounds & {
    readonly tier: number;
    readonly sizes?: Readonly<Record<string, number>>;
  })[];
};

/** One choice of a setting. */
export interface Choice {
  readonly name: string;
  /** What a board's name says of it, where not its name. */
  readonly words?: string;
  /** What the params write for it, where the setting has no letter; `""`,
   * the default's alone, written as nothing. */
  readonly code?: string;
  readonly bounds?: ChoiceBounds;
  /** The tiers it takes, by index, where not every one: its `only`
   * (`game-id/only.ts`). */
  readonly tiers?: readonly number[];
  /** What else it leaves of the other fields, by their `kw` (`only.ts`). */
  readonly only?: OnlyOf;
  /** The tiling a board of it is on, where the setting chooses one, and
   * whether such a board may be turned on its side. */
  readonly tiling?: GridType;
  readonly turns?: true;
  /** The symmetry it keeps, where the setting is a symmetry. */
  readonly symmetry?: Symmetry;
  /** Where it is a ruleset: its rule, and the narrowest board it has an
   * answer on. */
  readonly rule?: string;
  readonly least?: number;
  /** Where it is a ruleset: the clue kinds dealt only on its boards and
   * another's that names them. */
  readonly deals?: readonly string[];
  /** Where it is a ruleset: its boards draw their values as letters, from A
   * or in an alphabet's order, and a ruleset without as numerals. */
  readonly letters?: true | string;
}

/** A choice, its index from `from`. Where it `gives` a size, the size of its
 * id, written in a brief ID: each choice a ruleset with the Custom dialog's
 * ruleset field, or where it has a field of its own (`kw`), a value of the
 * size said by its words where it is not the usual (Same Game's scoring).
 * Else only the deal reads it, and a full ID alone writes it: where it
 * `gives` a ruleset, its choices are rulesets too, and its codes are
 * written at its default as well. Each is written as its letter and the
 * value, or with no letter as its choice's code. */
export interface ChoiceSetting extends SettingBase, Partial<SettingField> {
  readonly kind: "choice";
  readonly letter?: string;
  readonly gives?: "size" | "ruleset";
  readonly from: number;
  readonly default: number;
  /** Written by a setting that writes several as one letter, not by itself. */
  readonly coded?: true;
  readonly choices: readonly Choice[];
  /** Where it bounds one rule, by how much each choice says: that rule, and the
   * words the help lists it under, in place of a `doc`. */
  readonly modifier?: { readonly words: string; readonly rule: string };
}

export const isChoice = (s: AnySetting): s is ChoiceSetting => s.kind === "choice";

/** Whether the choices of `s` are rulesets: it gives a size or a ruleset, and
 * the ruleset field is its field. */
export const isRuleset = (s: ChoiceSetting): boolean =>
  s.gives === "ruleset" || (s.gives === "size" && s.kw === undefined);

/** The index of the choice `s` has on board `p`. */
export const choiceOf = (s: ChoiceSetting, p: BoardParams): number =>
  s.gives === "size"
    ? (p.sizes?.[s.id] ?? s.from + s.default) - s.from
    : dealValue(p, s.id, s.default);

/** Sets `s` to its choice `index` on `p`. */
function setChoice(s: ChoiceSetting, p: BoardParams, index: number): void {
  if (s.gives === "size") p.sizes = { ...p.sizes, [s.id]: s.from + index };
  else setDealValue(p, s.id, index);
}

/** Each ruleset's narrowest board, said beside the grid's size: a sentence
 * after its doc, or nothing. */
export function leastWords(settings: readonly ChoiceSetting[]): string {
  const leasts = settings.flatMap((s) =>
    s.choices.flatMap((r) =>
      r.least === undefined ? [] : [`${r.least} with ${r.name}`],
    ),
  );
  return leasts.length === 0
    ? ""
    : ` It must be at least ${leasts.slice(0, -1).join(", ")}${leasts.length > 1 ? " and " : ""}${leasts.at(-1)}.`;
}

/** A setting written by its choices' codes, longest first where one begins
 * another; absent, its default. A ruleset is written at its default too,
 * unless its code is `""` (Salad's `L`, upstream writing its mode always);
 * any other choice never is. */
function codesSegment(s: ChoiceSetting): ParamsSegment<BoardParams> {
  const codes = s.choices.map((c, i) => {
    if (c.code === undefined) throw new Error(`settings: ${s.id} has no letter`);
    return [c.code, i] as const;
  });
  const longestFirst = codes
    .filter(([code]) => code !== "")
    .sort(([a], [b]) => b.length - a.length);
  return {
    encode: (p, full) => {
      const v = choiceOf(s, p);
      if (s.gives !== "size" && !full) return "";
      return s.gives === undefined && v === s.default ? "" : (codes[v]?.[0] ?? "");
    },
    decode: (str, i, p) => {
      const found = longestFirst.find(([code]) => str.startsWith(code, i));
      setChoice(s, p, found?.[1] ?? s.default);
      return found === undefined ? i : i + found[0].length;
    },
  };
}

/** What a board `p` past one of a choice's bounds, on a number size or on its
 * sides, is told, without its full stop, or `null` within them. */
function beyondChoice(
  { numbers = {}, ...sides }: ChoiceBounds,
  p: BoardParams,
  cx: SettingContext,
): string | null {
  for (const [id, { min, max }] of Object.entries(numbers)) {
    const n = p.sizes?.[id] ?? 0;
    const s = cx.deal.settings.find((x) => x.id === id);
    const what = s !== undefined && isNumber(s) ? s.name : id;
    if (min !== undefined && n < min) return `${what} must be at least ${min}`;
    if (max !== undefined && n > max) return `${what} must be at most ${max}`;
  }
  return beyond(sides, p);
}

/** Why board `p` cannot have choice `s` as it is: a ruleset's least board,
 * or the bounds a choice sets. A choice of the deal's is held to them in a
 * full ID alone, which names it, and a tier's bounds hold only there. */
export function choiceRefusal(
  s: ChoiceSetting,
  p: BoardParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  const v = choiceOf(s, p);
  const c = s.choices[v];
  if (s.gives !== "size" && !full) return null;
  const ruleset = isRuleset(s);
  if (ruleset) {
    if (c === undefined) return "There is no such game mode.";
    if (c.least !== undefined && Math.min(p.w, p.h) < c.least)
      return cx.deal.square === true
        ? `${c.name}: the grid size must be at least ${c.least}.`
        : `${c.name}: width and height must both be at least ${c.least}.`;
  }
  const what = (s.name ?? s.id).toLowerCase();
  if (c === undefined) return `There is no such ${what}.`;
  const b = c.bounds;
  if (b === undefined) return null;
  if (b.square === true && p.w !== p.h) return `${c.name}: the grid must be square.`;
  if (b.odd === true && (p.w % 2 === 0 || p.h % 2 === 0))
    return `${c.name}: width and height must both be odd.`;
  const past = beyondChoice(b, p, cx);
  if (past !== null) return `${c.name}: ${past[0].toLowerCase()}${past.slice(1)}.`;
  if (!full) return null;
  for (const { tier, sizes, ...tb } of b.tiers ?? []) {
    if (tier !== p.diff || beyond(tb, p) === null) continue;
    const at = Object.entries(sizes ?? {});
    if (at.some(([id, n]) => p.sizes?.[id] !== n)) continue;
    return noSuchTier(
      ruleset
        ? `${puzzleWords(cx, p, c.name)}${at.map(([id, n]) => ` with ${sizeWords(cx, id, n)}`).join("")}`
        : `${puzzleWords(cx, p)} with ${c.name} ${what}`,
      cx.tiers[tier],
    );
  }
  return null;
}

/** What a board's name says of number size `id` at `n`: its setting's
 * words, or its name and the number. */
function sizeWords(cx: SettingContext, id: string, n: number): string {
  const s = cx.deal.settings.find((x) => x.id === id);
  if (s === undefined || !isNumber(s)) return `${id} ${n}`;
  return s.words?.replaceAll("{n}", String(n)) ?? `${s.name} ${n}`;
}

/** The choices of `s` as the rulesets they are. */
const rulesetsOf = (s: ChoiceSetting): Ruleset[] =>
  s.choices.map((c) => {
    const only = onlyWith(c);
    return {
      name: c.name,
      rule: c.rule ?? "",
      ...(c.least === undefined ? {} : { least: c.least }),
      ...(only === null ? {} : { only }),
    };
  });

export const choice: SettingKind<ChoiceSetting> = {
  items(s, cx) {
    const get = (p: BoardParams) => choiceOf(s, p);
    const set = (p: BoardParams, v: number) => setChoice(s, p, v);
    if (isRuleset(s)) return [rulesetItem<BoardParams>(rulesetsOf(s), { get, set })];
    const only = Object.fromEntries(
      s.choices.flatMap((c, i) => {
        const o = onlyWith(c);
        return o === null ? [] : [[i, o] as const];
      }),
    );
    if (s.kw === undefined || s.name === undefined || s.doc === undefined)
      throw new Error(`settings: ${s.id} has no Custom field`);
    const field = {
      kw: s.kw,
      name: s.name,
      type: "choices" as const,
      choices: s.choices.map((c) => c.name),
      ...(Object.keys(only).length === 0 ? {} : { only }),
      // A board's tiling is what kind of board it is, said beside the size
      // of every one; any other choice is said where it is not the usual.
      label: {
        slot: cx.deal.tiling?.by === s.id ? "kind" : "tail",
        words: (p) => {
          const v = get(p);
          if (cx.deal.tiling?.by !== s.id && v === cx.usual(p, s.id)) return null;
          const c = s.choices[v];
          return c === undefined ? null : (c.words ?? c.name);
        },
      } satisfies ParamLabel<BoardParams>,
      get,
      set,
    };
    return [
      s.modifier === undefined
        ? { ...field, doc: s.doc }
        : modifierItem<BoardParams>({ ...field, ...s.modifier }),
    ];
  },
  segments(s, config) {
    if (s.coded === true) return { here: [] };
    if (s.letter === undefined) return { here: [codesSegment(s)] };
    const access = {
      get: (p: BoardParams) => s.from + choiceOf(s, p),
      set: (p: BoardParams, v: number) => setChoice(s, p, v - s.from),
    };
    return {
      here: [
        s.gives === "size"
          ? num(config, s.letter, access)
          : num(config, s.letter, access, {
              full: true,
              whenAbsent: (p) => setChoice(s, p, s.default),
            }),
      ],
    };
  },
  start(s, p, board) {
    if (s.gives === "size")
      p.sizes = { ...p.sizes, [s.id]: board.sizes?.[s.id] ?? s.from + s.default };
    else setDealValue(p, s.id, board.settings?.[s.id] ?? s.default);
  },
};
