import { describe, expect, it } from "vitest";
import type { Played } from "../../engine/contract/played.ts";
import { readPosition, writePosition } from "./position-link.ts";

/** The positions of real play that `old-saves.test.ts` keeps. */
const COMMITTED = Object.values(
  import.meta.glob<{ save: { position?: Played } }[]>(
    "../../guards/__fixtures__/positions/*.json",
    { eager: true, import: "default" },
  ),
).flatMap((held) => held.flatMap(({ save }) => (save.position ? [save.position] : [])));

describe("a position in a link", () => {
  const CASES: [string, Played][] = [
    ["nothing", {}],
    ["one mark, far along", { values: [98, 5] }],
    ["the first place and a run of places", { pencil: [0, 6, 1, 6, 2, 6, 3, 514] }],
    ["negative, large and broken numbers", { a: [0, -1, 1, 2 ** 40, 2, 0.5, 3, -1] }],
    ["a list that is no places and values", { lines: [3, 3, 3], rows: [4, 1, 2, 9] }],
    [
      "more values than a character holds",
      { a: Array.from({ length: 9000 }, (_, i) => i) },
    ],
    ["a layer named as an object's own", JSON.parse('{"constructor":[1,2]}')],
  ];
  it.each(CASES)("reads back %s", async (_, played) => {
    expect(await readPosition(await writePosition(played))).toEqual(played);
  });

  it("reads back every position a committed save holds, in a query's own letters", async () => {
    expect(COMMITTED.length).toBeGreaterThan(80);
    for (const played of COMMITTED) {
      const text = await writePosition(played);
      expect(text).toMatch(/^[\w-]+$/);
      expect(await readPosition(text)).toEqual(played);
    }
  });

  it("writes a full board of notes in a character a place at most", async () => {
    const pencil = Array.from({ length: 81 }, (_, i) => [
      i,
      2 + ((i * 7) % 510),
    ]).flat();
    expect((await writePosition({ pencil })).length).toBeLessThan(
      JSON.stringify(pencil).length,
    );
  });

  // A link cut short, one of a later build's, and one that is no position.
  it("says none for a text that holds none", async () => {
    const whole = await writePosition({ values: [98, 5, 99, 6] });
    const other = await writePosition({ values: ["x"] } as unknown as Played);
    for (const text of ["", "!", "abcd", whole.slice(0, -3), other])
      expect(await readPosition(text), text).toBeNull();
  });

  it("reads a link already sent", async () => {
    expect(
      await readPosition(
        "q1YqSM1LzsxRsoo20DHTMQRiUyC2MNAxNTSJ1VEqS8wpTS0GykZbAnnKysoqSrG1AA",
      ),
    ).toEqual({
      pencil: [0, 6, 1, 6, 5, 6, 80, 514],
      values: [3, 9],
    });
  });
});
