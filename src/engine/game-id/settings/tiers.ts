/** Tier letters older IDs write, read and never written. */

import type { ParamsSegment } from "../params-codec.ts";
import type { BoardParams } from "./setting.ts";

/** Retired tier letters a `d` may carry, each read as a tier's index. */
export type TierAliases = Readonly<Record<string, number>>;

/** A bare letter older IDs write for a tier, by its index. */
export interface TierFlag {
  readonly letter: string;
  readonly tier: number;
}

/** A retired tier letter, read after `d` as the tier it stands for and never
 * written (Bricks' `t`, upstream's Tricky, whose boards are Unreasonable). */
export function tierAliasSegment(aliases: TierAliases): ParamsSegment<BoardParams> {
  return {
    encode: () => "",
    decode: (s, i, p) => {
      const tier = s[i] === "d" ? aliases[s[i + 1] ?? ""] : undefined;
      if (tier === undefined) return i;
      p.diff = tier;
      return i + 2;
    },
  };
}

/** A bare letter older IDs write for a tier, before the tier's own `d`: read
 * as that tier, and never written. */
export function tierFlagSegment(flag: TierFlag): ParamsSegment<BoardParams> {
  return {
    encode: () => "",
    decode: (s, i, p) => {
      if (s[i] !== flag.letter) return i;
      p.diff = flag.tier;
      return i + 1;
    },
  };
}
