/**
 * A board sized by one number, written in place of the grid's size: its grid
 * is that number and `wide` across, and it and `high` down (Dominosa's
 * highest domino `n` on `n+2` by `n+1`). The board may lie on its side, which
 * its ID says by `letter` after the number, so the grid's width and height
 * alone tell which way it lies and turning it swaps them.
 */

import type { ParamConfigItem } from "../../contract/game.ts";
import { isDigit, parseLeadingInt } from "../../game-id/decimal.ts";
import { parseConfigInt } from "../../game-id/params.ts";
import type { ParamsSegment } from "../../game-id/params-codec.ts";
import type { SettingBase, SettingKind } from "../../game-id/settings/setting.ts";
import type { FillParams } from "../game-id.ts";

export interface SpanSetting extends SettingBase {
  readonly kind: "span";
  /** The letter after the number on a board turned on its side. */
  readonly letter: string;
  readonly kw: string;
  readonly name: string;
  readonly doc: string;
  readonly min: number;
  readonly max: number;
  readonly default: number;
  /** A board's name, `{n}` the number. */
  readonly words: string;
  readonly wide: number;
  readonly high: number;
}

/** The number board `p` is sized by. */
const spanOn = (s: SpanSetting, p: FillParams): number => p.sizes?.[s.id] ?? s.default;

/** Whether board `p` lies on its side. */
const turned = (s: SpanSetting, p: FillParams): boolean =>
  s.wide !== s.high && p.w === spanOn(s, p) + s.high;

/** Sets `p` to the board of number `n`, on its side where `side`. */
function setSpan(s: SpanSetting, p: FillParams, n: number, side: boolean): void {
  p.sizes = { ...p.sizes, [s.id]: n };
  [p.w, p.h] = side ? [n + s.high, n + s.wide] : [n + s.wide, n + s.high];
}

function spanSegment(s: SpanSetting): ParamsSegment<FillParams> {
  return {
    encode: (p) => `${spanOn(s, p)}${turned(s, p) ? s.letter : ""}`,
    decode: (str, i, p) => {
      const numbered = isDigit(str[i] ?? "");
      const got = numbered ? parseLeadingInt(str, i) : { value: s.default, next: i };
      const side = str[got.next] === s.letter;
      setSpan(s, p, got.value, side);
      return side ? got.next + 1 : got.next;
    },
  };
}

function spanItem(s: SpanSetting): ParamConfigItem<FillParams> {
  return {
    kw: s.kw,
    name: s.name,
    type: "string",
    doc: s.doc,
    bounds: { min: s.min, max: s.max },
    label: {
      slot: "size",
      words: (p) => s.words.replace("{n}", String(spanOn(s, p))),
    },
    get: (p) => String(spanOn(s, p)),
    set: (p, v) => setSpan(s, p, parseConfigInt(v), turned(s, p)),
  };
}

/** Why board `p`'s number cannot be, or `null`. */
export function spanRefusal(s: SpanSetting, p: FillParams): string | null {
  const n = spanOn(s, p);
  return n < s.min || n > s.max
    ? `${s.name} must be between ${s.min} and ${s.max}.`
    : null;
}

/** The number stands in the grid's place: the params' first segment and the
 * dialog's first field. */
export const span: SettingKind<SpanSetting> = {
  items: (s) => [spanItem(s)],
  segments: (s) => ({ here: [spanSegment(s)] }),
  start(s, p, board) {
    const n = board.sizes?.[s.id] ?? s.default;
    setSpan(s, p, n, s.wide !== s.high && p.w === n + s.high);
  },
};
