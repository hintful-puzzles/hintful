import { describe, expect, it } from "vitest";
import type { HintMarkLegend } from "../contract/game.ts";
import { CELL, mark, type Narration, phrase, whole } from "../contract/hint-words.ts";
import { referenceDefects } from "./hint-reference.ts";

const a = { x: 0, y: 0 };
const b = { x: 1, y: 0 };
const legend: HintMarkLegend = {
  roles: {
    ring: "the square the step decides, dotted (“the dotted square”)",
    outline: "what the step reasons from",
    stripes: "the line the sentence names",
  },
};
const defects = (words: Narration): string[] => referenceDefects(words, legend);

describe("a reference names a thing and its mark", () => {
  it("fails the shapes the owner could not read without a press", () => {
    // Tracks' sharedFate, as it stood (2026-10-19).
    const tracks = phrase`Track ${mark.as("ring", CELL, [a], "here")} ${mark.as("outline", CELL, [b], "would carry on upward")}, but ${mark.this("stripes", whole(CELL), [a, b], "column")} ${mark.as("outline", CELL, [b], "has room for one more track square")}, so ${mark.as("ring", CELL, [a], "this")} must be empty.`;
    const found = defects(tracks);
    expect(found.filter((d) => d.includes("clause"))).toHaveLength(2);
    expect(found.filter((d) => d.includes("bare"))).toHaveLength(2);
    // Magnets' lineFull.
    expect(
      defects(
        phrase`${mark.this("stripes", whole(CELL), [a, b], "row")}'s ${mark.as("outline", CELL, [b], "clues need")} a + or −.`,
      ),
    ).toHaveLength(1);
  });

  it("fails a phrase that is no noun phrase, and a noun no mark word picks out", () => {
    expect(defects(mark.as("outline", CELL, [a], "different dots"))[0]).toMatch(
      /not a noun phrase/,
    );
    expect(defects(mark.as("ring", CELL, [a], "a wall"))[0]).toMatch(/not which mark/);
  });

  it("fails one deictic noun said in two roles of a kind, and passes it in one", () => {
    const two = phrase`${mark.this("outline", CELL, [b], "square")} beside ${mark.this("ring", CELL, [a], "square")}`;
    expect(defects(two)).toHaveLength(2);
    const told = phrase`${mark.the("outline", CELL, [b], "square")} beside ${mark.this("ring", CELL, [a], "square")}`;
    expect(defects(told)).toEqual([]);
    const nouns = phrase`${mark.this("stripes", whole(CELL), [a, b], "cage")} and ${mark.this("ring", CELL, [a], "cell")}`;
    expect(defects(nouns)).toEqual([]);
  });

  it("fails a role's word on a noun another mark in that role is said with", () => {
    // The wing once its cell was outlined (2026-10-28).
    const wing = phrase`${mark.as("outline", CELL, [b], "an outlined cell")} in line with ${mark.this("outline", CELL, [a], "cell")}`;
    expect(defects(wing)).toEqual([
      'its outline reference "an outlined cell" says "outlined cell" beside another outline cell, "this cell", so the word does not say which',
    ]);
    // Another noun or value tells them apart, and so does the same cell said
    // twice, or the other mark in another role.
    for (const told of [
      phrase`${mark.as("outline", CELL, [b], "another outlined cell")} in line with ${mark.this("outline", CELL, [a], "cell")}`,
      phrase`${mark.the("outline", CELL, [b], "arrow")} points back to ${mark.this("outline", CELL, [a], "square")}`,
      phrase`${mark.as("outline", CELL, [b], "the outlined 1")} and ${mark.as("outline", CELL, [a], "the outlined 2")}`,
      phrase`${mark.as("outline", CELL, [b], "the outlined yellow dot")} beside ${mark.as("outline", CELL, [a], "the outlined yellow tile")}`,
      phrase`${mark.the("ring", CELL, [a, b], "square")}, and ${mark.this("ring", CELL, [a], "square")}`,
      phrase`${mark.the("outline", CELL, [b], "cell")} and ${mark.this("outline", CELL, [b], "cell")}`,
      phrase`${mark.the("outline", CELL, [b], "cell")} beside ${mark.this("ring", CELL, [a], "cell")}`,
    ])
      expect(defects(told), told.text).toEqual([]);
  });

  it("fails a reference to nothing", () => {
    // Galaxies' enclosed, where the outlined square was the whole galaxy.
    expect(
      defects(phrase`${mark.the("stripes", CELL, [], "square")} is full`)[0],
    ).toMatch(/names nothing on the board/);
  });

  it("fails a taught phrase beside another mark in its role", () => {
    // Keen's wing, whose legend taught "the middle cell" (2026-12-27): four
    // cells outlined alike, and the reader could not tell which it was.
    const taught: HintMarkLegend = {
      roles: { ...legend.roles, outline: "the cells it reads, or “the middle cell”" },
    };
    const middle = mark.as("outline", CELL, [a], "the middle cell");
    expect(referenceDefects(middle, taught)).toEqual([]);
    const beside = phrase`${middle} or ${mark.as("outline", CELL, [b], "another outlined cell")}`;
    expect(referenceDefects(beside, taught)).toHaveLength(1);
  });

  it("passes a role's word, a value, a taught phrase, a relation and the move", () => {
    for (const words of [
      mark.the("ring", CELL, [a], "one"),
      mark.as("outline", CELL, [a], "the 6"),
      mark.as("outline", CELL, [a], "clue 3"),
      mark.as("ring", CELL, [a], "the Cs"),
      mark.as("ring", CELL, [a], "the dotted square"),
      mark.as("ring", CELL, [a], "its partner"),
      mark.as("stripes", CELL, [a], "the same row"),
      mark.move("go back for it"),
    ])
      expect(defects(words), words.text).toEqual([]);
  });
});
