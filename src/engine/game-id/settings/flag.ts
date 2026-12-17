/** A setting on or off: a variation the player switches on, or a setting of
 * the deal. */

import { noSuchTier } from "../../contract/difficulty.ts";
import type { ParamConfigItem } from "../../contract/game.ts";
import type { OnlyOf } from "../../contract/types.ts";
import type { Symmetry } from "../../generate/symmetry.ts";
import { modifierItem } from "../modifier.ts";
import { onlyWith } from "../only.ts";
import { flag as flagSegment, num, type ParamsSegment } from "../params-codec.ts";
import { beyond, type SizeBounds } from "./bounds.ts";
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

/** A flag, written by its letter where it is on. Where it `gives` a
 * variation, the variation of its id, with the variation's rule; else the
 * deal reads it. Upstream's bytes may write it where off instead, as its
 * letter and `0`, absent read as on (`written: off`), or as its letter alone,
 * absent read as on, and on by default (`written: offAlone`). A variation may
 * write a letter where it is off too (`offLetter`, upstream guess.c's `b` and
 * `B`), either read and neither needed. It may be on by default on a board
 * narrower than `onBelow`. */
export interface FlagSetting extends SettingBase, SettingField {
  readonly kind: "flag";
  readonly letter: string;
  /** What a board's name says where it is on; or, where its default goes by
   * the board's size, what it says where it is on or off against it. */
  readonly words?: string | { readonly on: string; readonly off: string };
  readonly written?: "off" | "offAlone";
  readonly offLetter?: string;
  readonly onBelow?: number;
  readonly gives?: "variation";
  /** Of a flag the deal reads, the symmetry its clues left keep while it is
   * on (`deal.symmetric`). */
  readonly symmetry?: Symmetry;
  /** Written by a setting that writes several as one letter, not by itself. */
  readonly coded?: true;
  /** Of a variation, the tiers it takes and what it leaves of the other
   * fields while on, by their `kw` (`only.ts`). */
  readonly tiers?: readonly number[];
  readonly only?: OnlyOf;
  /** A variation's rule and what else its help entry says. */
  readonly rule?: string;
  readonly note?: string;
  /** The most lines a board 2i squares across may have the other way, with
   * the variation on. */
  readonly most?: readonly number[];
  /** What a board with the variation on is held to. */
  readonly bounds?: SizeBounds;
  /** Of a flag the deal reads, what a board of each tier, by its index, is
   * held to where the flag is off. */
  readonly offBounds?: {
    readonly tiers: readonly (SizeBounds & { readonly tier: number })[];
  };
}

export const isFlag = (s: AnySetting): s is FlagSetting => s.kind === "flag";

/** The variations `p` has on. */
export const variationsOf = (p: BoardParams): readonly string[] => p.variations ?? [];

/** The flag's default on a board `w` squares wide: 1 for on. */
export const flagDefault = (s: FlagSetting, w: number): number =>
  s.written === "offAlone" || (s.onBelow !== undefined && w < s.onBelow) ? 1 : 0;

/** Whether deal flag `s` is on for board `p`. */
export const dealOn = (s: FlagSetting, p: BoardParams): boolean =>
  dealValue(p, s.id, flagDefault(s, p.w)) === 1;

/** What a board `what` names, whose sizes have none with the deal flag
 * called `name` on, is told: "No 2x4 puzzle has symmetric walls." */
export const noBoardWith = (what: string, name: string): string =>
  `No ${what} has ${name.toLowerCase()}.`;

/** What a board's name says of deal flag `s` on `p`, or nothing. */
function dealWords(s: FlagSetting, p: BoardParams): string | null {
  const { words } = s;
  if (words === undefined) return null;
  const on = dealOn(s, p);
  if (typeof words === "string") return on ? words : null;
  return on === (flagDefault(s, p.w) === 1) ? null : on ? words.on : words.off;
}

/** Why board `p` cannot have flag `s` as it is: the bounds of the variation
 * it gives, on; or, of one the deal reads, its tier's bounds off, which only
 * a full ID's tier names. */
export function flagRefusal(
  s: FlagSetting,
  p: BoardParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  if (s.gives !== "variation") {
    if (!full || s.offBounds === undefined || dealOn(s, p)) return null;
    const off =
      typeof s.words === "object" ? s.words.off : `no ${s.name.toLowerCase()}`;
    for (const { tier, ...b } of s.offBounds.tiers)
      if (tier === p.diff && beyond(b, p) !== null)
        return noSuchTier(`${puzzleWords(cx, p)} with ${off}`, cx.tiers[tier]);
    return null;
  }
  if (!variationsOf(p).includes(s.id)) return null;
  const past = s.bounds === undefined ? null : beyond(s.bounds, p);
  if (past !== null) return `${s.name}: ${past[0].toLowerCase()}${past.slice(1)}.`;
  const { most } = s;
  if (most === undefined) return null;
  for (const [across, along, side, other] of [
    [p.w, p.h, "wide", "high"],
    [p.h, p.w, "high", "wide"],
  ] as const) {
    const bound = most[across / 2];
    if (bound !== undefined && along > bound)
      return `${s.name}: a grid ${across} ${side} can be at most ${bound} ${other}.`;
  }
  return null;
}

/** A flag written by `on` where it is and by `off` where it is not, and off
 * where a string writes neither. */
function casedSegment(
  config: readonly ParamConfigItem<BoardParams>[],
  kw: string,
  on: string,
  off: string,
): ParamsSegment<BoardParams> {
  const yes = flagSegment(config, on, kw);
  const no = flagSegment(config, off, kw, { means: false });
  return {
    encode: (p, full) => yes.encode(p, full) || no.encode(p, full),
    decode(text, i, p) {
      if (!text.startsWith(off, i)) return yes.decode(text, i, p);
      return no.decode(text, i, p);
    },
  };
}

export const flag: SettingKind<FlagSetting> = {
  items(s, cx) {
    if (s.gives !== "variation")
      return [
        {
          kw: s.kw,
          name: s.name,
          type: "boolean",
          doc: s.doc,
          label: { slot: "tail", words: (p) => dealWords(s, p) },
          get: (p) => dealOn(s, p),
          set: (p, v) => setDealValue(p, s.id, v ? 1 : 0),
        },
      ];
    const named = cx.deal.settings
      .filter((x) => isFlag(x) && x.gives === "variation")
      .map((x) => x.id);
    if (s.rule === undefined || typeof s.words !== "string")
      throw new Error(`settings: ${s.id} gives a variation, and has no rule or words`);
    const only = onlyWith(s);
    const item: ParamConfigItem<BoardParams> = modifierItem<BoardParams>({
      kw: s.kw,
      name: s.name,
      type: "boolean",
      when: true,
      words: s.words,
      slot: "tail",
      rule: s.rule,
      ...(s.note === undefined ? {} : { note: s.note }),
      ...(only === null ? {} : { only }),
      get: (p) => variationsOf(p).includes(s.id),
      // In the settings' order, whichever is set first, after any the
      // sizes put on (dealt blocks), and absent where none is on.
      set: (p, on) => {
        const now = [
          ...variationsOf(p).filter((n) => !named.includes(n)),
          ...named.filter((n) => (n === s.id ? on : variationsOf(p).includes(n))),
        ];
        if (now.length > 0) p.variations = now;
        else delete p.variations;
      },
    });
    return [item];
  },
  segments(s, config) {
    if (s.coded === true) return { here: [] };
    if (s.offLetter !== undefined)
      return { here: [casedSegment(config, s.kw, s.letter, s.offLetter)] };
    if (s.written === "offAlone")
      return {
        here: [flagSegment(config, s.letter, s.kw, { full: true, means: false })],
      };
    if (s.written !== "off")
      return {
        here: [
          flagSegment(
            config,
            s.letter,
            s.kw,
            s.gives === "variation" ? {} : { full: true },
          ),
        ],
      };
    // Only where it is off, and absent it is on whatever the size, as
    // upstream reads it, so an upstream ID deals as it did there.
    return {
      here: [
        num(
          config,
          s.letter,
          {
            get: (p) => (dealOn(s, p) ? 1 : 0),
            set: (p, v) => setDealValue(p, s.id, v === 0 ? 0 : 1),
          },
          {
            full: true,
            omitWhen: (p) => dealOn(s, p),
            whenAbsent: (p) => setDealValue(p, s.id, 1),
          },
        ),
      ],
    };
  },
  start(s, p, board) {
    // A variation is on where a variant board names it, before the settings.
    if (s.gives === "variation") return;
    setDealValue(p, s.id, board.settings?.[s.id] ?? flagDefault(s, p.w));
  },
};
