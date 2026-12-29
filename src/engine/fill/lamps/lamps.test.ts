/** The rules of a board of lamps: what two of them make, and which are shown. */

import { describe, expect, it } from "vitest";
import { lampsOfText } from "../../testing/lamps-text.ts";
import { noNote, noteOf, onlyWanted, saidBy, shownLamps } from "./lamps.ts";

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
    ["ab.Ac.b", "The outlined lamp already says that"],
  ])("%s make nothing, and it is said why", (text, why) => {
    const lamps = lampsOfText(text);
    expect(noteOf(lamps, 0, 1)).toBeNull();
    expect(noNote(lamps, 0, 1)).toBe(why);
  });
});

describe("the lamp that already says what two make", () => {
  it.each([
    ["ab.Acd.bc", 2],
    // `bde` says it too, but `d` hides it.
    ["ab.Ade.bde.d", 3],
    ["ab.Ac", -1],
    ["ab.bc", -1],
  ])("of the first two of %s is %i", (text, by) => {
    expect(saidBy(lampsOfText(text), 0, 1)).toBe(by);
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

describe("a switch wanted one way alone", () => {
  // The owner's board: a is wired to the last lamp only, and that wants it down.
  const lamps = lampsOfText("Bc.b.BE.Cd.ABe");
  const [aUp, aDown, , , cUp] = [0, 1, 2, 3, 4];

  it("is one no unlit lamp has the other side of", () => {
    const start = [0, 0, 0, 0, 0];
    expect(onlyWanted(start, lamps, aDown)).toBe(true);
    expect(onlyWanted(start, lamps, aUp)).toBe(false);
    // Lamp 1 wants c up and lamp 4 down, until d lights lamp 4.
    expect(onlyWanted(start, lamps, cUp)).toBe(false);
    expect(onlyWanted([0, 0, 0, 1, 0], lamps, cUp)).toBe(true);
  });

  it("is none that is set, or that no unlit lamp has", () => {
    expect(onlyWanted([2, 0, 0, 0, 0], lamps, aDown)).toBe(false);
    expect(onlyWanted([0, 2, 0, 0, 0], lamps, aDown)).toBe(false);
  });
});
