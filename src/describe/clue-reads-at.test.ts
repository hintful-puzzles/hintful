/**
 * Which clues a technique's firing reads at its bindings (`clueReadsAt`):
 * the hide and a kind dealt once each a part keep the clues a firing read,
 * so a binding named where its clue is not read keeps clues no step needed.
 */

import { describe, expect, it } from "vitest";
import { clueReadsAt } from "./compile-terms.ts";
import type { Definition } from "./description.ts";
import { type Binder, parse } from "./expr.ts";

const binder = (name: string, of: string, where: string | null = null): Binder => ({
  name,
  kind: "in",
  of: parse(of),
  where: where === null ? null : parse(where),
});

const readsOf = (
  binders: Binder[],
  body: string[],
  defs: Record<string, [string[], string]> = {},
): Record<string, string[]> =>
  Object.fromEntries(
    [
      ...clueReadsAt(
        binders,
        body.map(parse),
        new Map<string, Definition>(
          Object.entries(defs).map(([n, [params, b]]) => [
            n,
            { params, body: parse(b) },
          ]),
        ),
      ),
    ].map(([b, kinds]) => [b, [...kinds].sort()]),
  );

describe("the clues a firing reads at its bindings", () => {
  it("names a binding only where a clue is read at it", () => {
    expect(
      readsOf(
        [binder("a", "cells"), binder("b", "adj4(a)", "clue(n, b) = 2")],
        ["known(a)", "place(b, 1)"],
      ),
    ).toEqual({ b: ["n"] });
  });

  it("reads none at a binding a quantifier inside rebinds", () => {
    expect(
      readsOf([binder("x", "cells")], ["exists x in adj4(x): clue(n, x) = 1"]),
    ).toEqual({});
  });

  it("reads through a definition the binding is passed to, under its parameter's name", () => {
    expect(
      readsOf([binder("a", "cells"), binder("b", "cells")], ["lit(b)"], {
        lit: [["a"], "clue(m, a) > 0"],
      }),
    ).toEqual({ b: ["m"] });
  });

  it("reads a sightline bent by a kind at the slot it starts from", () => {
    expect(readsOf([binder("s", "slots")], ["|sight(s, mirror)| > 0"])).toEqual({
      s: ["mirror"],
    });
  });
});
