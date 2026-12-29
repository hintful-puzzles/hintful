/** The rules of a board of lamps: what two of them make, and which are shown. */

import { describe, expect, it } from "vitest";
import { lampsOfText } from "../../testing/lamps-text.ts";
import { noNote, noteOf, shownLamps } from "./lamps.ts";

describe("two lamps", () => {
  it.each([
    ["ab.Ac", "bc"],
    ["ab.Ab", "b"],
    // Each wire once, in order.
    ["acD.bCD", "abD"],
  ])("%s make %s", (two, made) => {
    expect(noteOf(lampsOfText(two), 0, 1)).toEqual(lampsOfText(made)[0]);
  });

  it.each([
    ["ab.bc", "No switch sets those two apart"],
    ["ab.AB", "Those two disagree on more than one switch"],
    ["ab.Ac.b", "A lamp you have already says that"],
  ])("%s make nothing, and it is said why", (text, why) => {
    const lamps = lampsOfText(text);
    expect(noteOf(lamps, 0, 1)).toBeNull();
    expect(noNote(lamps, 0, 1)).toBe(why);
  });
});

describe("the lamps shown", () => {
  it("leave out one that a shorter one covers, which takes its place", () => {
    // `b`, made last, covers `ab` and `bC`, and `ac` keeps its row.
    expect(shownLamps(lampsOfText("ab.ac.bC.b"))).toEqual([3, 1]);
  });

  it("leave out a later one that says no more", () => {
    expect(shownLamps(lampsOfText("a.ab.Bc"))).toEqual([0, 2]);
  });
});
