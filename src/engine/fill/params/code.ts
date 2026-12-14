/**
 * Several settings written in the params as one letter and a code, as
 * upstream's unreleased ascent.c writes its ruleset, shape and Edges as one
 * mode: each code names a value of each of those settings, which are written
 * no other way. It has no Custom field of its own.
 */

import { unreadParams } from "../../game-id/params.ts";
import type { SettingBase, SettingKind } from "../../game-id/settings/setting.ts";

export interface CodeSetting extends SettingBase {
  readonly kind: "code";
  readonly letter: string;
  /** Each code, and what it sets each field to, by the field's `kw`: a
   * choice's index, or a checkbox's value. The first of a set of values is
   * the one written, and any other of the same is read alone. */
  readonly codes: readonly {
    readonly code: string;
    readonly values: Readonly<Record<string, number | boolean>>;
  }[];
  /** The code, by its index, that params without the letter are read as. */
  readonly absent: number;
}

export const code: SettingKind<CodeSetting> = {
  items: () => [],
  segments(s, config) {
    const field = (kw: string) => {
      const item = config.find((i) => i.kw === kw);
      if (item === undefined || item.type === "string")
        throw new Error(`settings: ${s.id} codes ${kw}, no choice or checkbox`);
      return item;
    };
    const longestFirst = [...s.codes].sort((a, b) => b.code.length - a.code.length);
    return {
      here: [
        {
          encode: (p) => {
            // Values no code holds are ones `only` refuses, and the params
            // still read back as what they are written as: the code holding
            // the most of them.
            const held = s.codes.map(
              ({ values }) =>
                Object.entries(values).filter(([kw, v]) => field(kw).get(p) === v)
                  .length,
            );
            return `${s.letter}${s.codes[held.indexOf(Math.max(...held))]?.code}`;
          },
          decode: (str, i, p) => {
            const written = str[i] === s.letter;
            const found = written
              ? longestFirst.find((c) => str.startsWith(c.code, i + 1))
              : s.codes[s.absent];
            if (found === undefined) unreadParams(str, i + 1);
            for (const [kw, v] of Object.entries(found.values)) {
              const item = field(kw);
              if (item.type === "boolean") item.set(p, v === true);
              else item.set(p, Number(v));
            }
            return written ? i + 1 + found.code.length : i;
          },
        },
      ],
    };
  },
  // Each setting it writes starts itself.
  start() {},
};
