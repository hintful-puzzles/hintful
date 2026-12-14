/**
 * Two sizes the params give as one field, the fewest and the most of
 * something: `N`, or `N-M` for a range a deal picks within (Black Box's
 * balls, `3-6`). Each is written in the ID by its own letter (`m3M6`).
 */

import type { ParamConfigItem } from "../../contract/game.ts";
import { parseConfigInt } from "../../game-id/params.ts";
import { num, type ParamsSegment } from "../../game-id/params-codec.ts";
import type { SettingBase, SettingKind } from "../../game-id/settings/setting.ts";
import type { FillParams } from "../game-id.ts";

export interface RangeSetting extends SettingBase {
  readonly kind: "range";
  /** The sizes it gives: the fewest, then the most. */
  readonly sizes: readonly [string, string];
  /** Each size's letter in the ID, in the same order. */
  readonly letters: readonly [string, string];
  readonly kw: string;
  readonly name: string;
  readonly doc: string;
  readonly min: number;
  readonly max: number;
  readonly default: number;
  /** What a board's name says of it, `{n}` the field's value and `{s}` an
   * "s" unless that is 1. */
  readonly words: string;
  /** Both are fewer than the board's squares. */
  readonly under?: "area";
}

const sizeOn = (s: RangeSetting, p: FillParams, end: 0 | 1): number =>
  p.sizes?.[s.sizes[end]] ?? s.default;

function setSize(s: RangeSetting, p: FillParams, end: 0 | 1, n: number): void {
  p.sizes = { ...p.sizes, [s.sizes[end]]: n };
}

/** The field's value on board `p`. */
export function rangeText(s: RangeSetting, p: FillParams): string {
  const [low, high] = [sizeOn(s, p, 0), sizeOn(s, p, 1)];
  return low === high ? String(low) : `${low}-${high}`;
}

function rangeItem(s: RangeSetting): ParamConfigItem<FillParams> {
  return {
    kw: s.kw,
    name: s.name,
    type: "string",
    doc: s.doc,
    label: {
      slot: "tail",
      words(p) {
        const text = rangeText(s, p);
        return s.words
          .replaceAll("{n}", text)
          .replaceAll("{s}", text === "1" ? "" : "s");
      },
    },
    get: (p) => rangeText(s, p),
    set(p, v) {
      const dash = v.indexOf("-");
      setSize(s, p, 0, parseConfigInt(dash < 0 ? v : v.slice(0, dash)));
      setSize(s, p, 1, parseConfigInt(dash < 0 ? v : v.slice(dash + 1)));
    },
  };
}

function endSegment(
  s: RangeSetting,
  config: readonly ParamConfigItem<FillParams>[],
  end: 0 | 1,
): ParamsSegment<FillParams> {
  return num(config, s.letters[end], {
    get: (p: FillParams) => sizeOn(s, p, end),
    set: (p: FillParams, v: number) => setSize(s, p, end, v),
  });
}

/** Why board `p`'s range cannot be, or `null`. The most is held under the
 * squares only where a board is to be dealt: an ID that states a larger one
 * still holds a board. */
export function rangeRefusal(
  s: RangeSetting,
  p: FillParams,
  full: boolean,
): string | null {
  const [low, high] = [sizeOn(s, p, 0), sizeOn(s, p, 1)];
  if (low < s.min) return `${s.name} must be at least ${s.min}.`;
  if (high > s.max) return `${s.name} must be at most ${s.max}.`;
  if (low > high) return `${s.name} may not have a minimum greater than its maximum.`;
  const area = p.w * p.h;
  if (s.under === "area" && (full ? high : low) >= area)
    return `${s.name} must be less than the number of squares, ${area}.`;
  return null;
}

export const range: SettingKind<RangeSetting> = {
  items: (s) => [rangeItem(s)],
  segments: (s, config) => ({
    here: [endSegment(s, config, 0), endSegment(s, config, 1)],
  }),
  start(s, p, board) {
    for (const end of [0, 1] as const)
      setSize(s, p, end, board.sizes?.[s.sizes[end]] ?? s.default);
  },
};
