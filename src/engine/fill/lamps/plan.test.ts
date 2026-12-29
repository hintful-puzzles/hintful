/** The line that solves a board of lamps, and the tier it gives the board. */

import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../../random/index.ts";
import { lampsOfText } from "../../testing/lamps-text.ts";
import { isDead, isLit, isLive, type Lamp, noteOf } from "./lamps.ts";
import { answersOf, LAMP_TIERS, lineFrom, taken, tierOfLamps } from "./plan.ts";

const tierOf = (switches: number, text: string): string =>
  LAMP_TIERS[tierOfLamps(switches, lampsOfText(text))];

/** Boards of one answer, of lamps drawn at random with nothing asked of them. */
function drawnBoards(count: number): { switches: number; lamps: Lamp[] }[] {
  const rs = randomNew("lamps drawn at random");
  const out: { switches: number; lamps: Lamp[] }[] = [];
  while (out.length < count) {
    const switches = 3 + randomUpto(rs, 4);
    const lamps = Array.from({ length: 2 * switches }, () => {
      const at = new Set(Array.from({ length: 3 }, () => randomUpto(rs, switches)));
      return [...at].sort((a, b) => a - b).map((x) => 2 * x + randomUpto(rs, 2));
    });
    if (answersOf(switches, lamps, 2).length === 1) out.push({ switches, lamps });
  }
  return out;
}

describe("the answers", () => {
  it("are as many as a count of every setting finds", () => {
    const rs = randomNew("lamps counted");
    const met = new Set<number>();
    for (let k = 0; k < 200; k++) {
      const lamps = lampsOfText(
        Array.from({ length: 3 + randomUpto(rs, 6) }, () =>
          ["abcd", "acd", "ab", "bd", "c"][randomUpto(rs, 5)].replace(/./g, (ch) =>
            randomUpto(rs, 2) === 0 ? ch : ch.toUpperCase(),
          ),
        ).join("."),
      );
      const all = Array.from({ length: 16 }, (_, m) =>
        [0, 1, 2, 3].map((x) => ((m >> x) & 1) + 1),
      );
      const lit = all.filter((g) => lamps.every((lamp) => isLit(g, lamp)));
      expect(answersOf(4, lamps, 20)).toHaveLength(lit.length);
      met.add(Math.min(2, lit.length));
    }
    expect([...met].sort()).toEqual([0, 1, 2]);
  });
});

describe("the line", () => {
  it.each([
    ["as a board is graded", null],
    ["with switches tied, as the hint goes", []],
  ])("solves any board of one answer by forced steps, %s", (_, ties) => {
    let notes = 0;
    let tieSteps = 0;
    for (const { switches, lamps } of drawnBoards(60)) {
      const [answer] = answersOf(switches, lamps, 1);
      let have: readonly Lamp[] = lamps;
      const values = Array<number>(switches).fill(0);
      for (const step of lineFrom(lamps, values, ties)) {
        if (step.does === "settle") {
          const others = have[step.lamp].filter((s) => s !== step.wire);
          expect(others.every((s) => isDead(values, s))).toBe(true);
        } else if (step.does === "tie") {
          tieSteps++;
          const { kept, gone } = step.tie;
          expect(isLive(answer, kept)).toBe(isLive(answer, gone));
        } else {
          notes++;
          expect(noteOf(have, ...step.pair)).toEqual(step.makes);
          // Made of true lamps, so the answer lights it.
          expect(isLit(answer, step.makes)).toBe(true);
        }
        have = taken(have, values, step);
      }
      expect(values).toEqual(answer);
    }
    expect(notes).toBeGreaterThan(20);
    expect(tieSteps > 0).toBe(ties !== null);
  });

  it("goes on from a switch set and a note made by the player", () => {
    const [first] = lineFrom(lampsOfText("ab.Ab.Bc.AC.b"), [0, 0, 0]);
    expect(first).toMatchObject({ does: "settle", lamp: 4 });
    expect(lineFrom(lampsOfText("a.Ab.BC"), [1, 1, 0])).toHaveLength(1);
  });
});

describe("the tier", () => {
  it.each([
    [3, "a.Ab.BC", "Easy"],
    [3, "ac.Ac.bC.AB", "Normal"],
    [4, "bC.Bc.bd.BCD.bcD.aB", "Tricky"],
    [5, "AbD.abE.CDe.ce.ade.BE.ACd", "Unreasonable"],
  ])("of %i switches and %s is %s", (switches, text, tier) => {
    expect(answersOf(switches, lampsOfText(text), 2)).toHaveLength(1);
    expect(tierOf(switches, text)).toBe(tier);
  });
});
