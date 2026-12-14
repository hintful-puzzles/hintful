/**
 * A board its probes pin to one answer (`sample.pinned`, `probe-answer.ts`),
 * on the `sounding` fixture, against every layout tried.
 */

import { describe, expect, it } from "vitest";
import * as sounding from "../../generated/engine/testing/fixtures/sounding/sounding.compiled.ts";
import { DESC_NOT_UNIQUE, loadDesc } from "../contract/desc-error.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import { randomNew } from "../random/index.ts";
import { beamOf } from "../solve/describe-runtime.ts";
import { paramSpaceOf } from "./board.ts";
import { fillGame } from "./game.ts";

const game = fillGame("sounding", sounding);
const W = 4;
const P = { w: W, h: W, diff: 0, sizes: { fewest: 3, most: 5 } };
const sp = paramSpaceOf(sounding, P);

/** What every beam of a box with stones at the squares of `mask` does. */
const beams = (mask: number): string => {
  const g = Int16Array.from({ length: W * W }, (_, c) => ((mask >> c) & 1 ? 1 : 2));
  return sp.slots.map((_, s) => beamOf(sp, g, s)).join();
};
const stones = (mask: number) => [...mask.toString(2)].filter((b) => b === "1").length;

/** How many layouts of three to five stones send every beam alike. */
const layouts = new Map<string, number[]>();
for (let mask = 0; mask < 1 << (W * W); mask++) {
  const n = stones(mask);
  if (n < P.sizes.fewest || n > P.sizes.most) continue;
  const key = beams(mask);
  layouts.set(key, [...(layouts.get(key) ?? []), mask]);
}

/** The desc of the stones at the squares of `mask`. */
const desc = (mask: number) => {
  const places = Array.from({ length: W * W }, (_, c) => c).filter(
    (c) => (mask >> c) & 1,
  );
  const bytes = Uint8Array.from([W, W, ...places.flatMap((c) => [c % W, c >> 2])]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};

describe("a board its probes pin down", () => {
  it("is dealt one answer only, of as many stones as asked", () => {
    const counts = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const { desc: dealt, aux } = game.newDesc(P, randomNew(`pinned ${seed}`));
      const mask = [...(aux ?? "")].reduce(
        (m, v, c) => m | (v === "1" ? 1 << c : 0),
        0,
      );
      counts.add(stones(mask));
      expect(layouts.get(beams(mask))).toEqual([mask]);
      expect(loadDesc(game, P, dealt).ok).toBe(true);
    }
    expect([...counts].sort()).toEqual([3, 4, 5]);
  });

  it("is refused where two layouts send every beam alike", () => {
    const twins = [...layouts.values()].filter((l) => l.length > 1);
    expect(twins.length).toBeGreaterThan(0);
    for (const [a, b] of twins.slice(0, 20))
      for (const mask of [a, b])
        expect(loadDesc(game, P, desc(mask))).toEqual({
          ok: false,
          error: DESC_NOT_UNIQUE,
        });
  });

  it("sees a beam gone wrong with the rest of the box open", () => {
    const g = new Int16Array(W * W);
    // A stone at the top of column 1 absorbs the beam sent down it, which the
    // clue says comes out at the foot.
    g[1] = 1;
    const cl = {
      beamed: { at: Int32Array.of(1), v: Int16Array.of(5) },
      fewest: 1,
      most: 16,
    };
    const broken = sounding.violations(g, sp, cl as never);
    expect(broken.map((v) => v.rule)).toContain("clue.beamed");
  });
});
