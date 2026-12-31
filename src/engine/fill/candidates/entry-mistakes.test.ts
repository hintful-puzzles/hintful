import { describe, expect, it } from "vitest";
import { type EntryBoard, entryMistake } from "./entry-mistakes.ts";

// One row, answer 1 2 3 4 5, each cell a different case.
const board: EntryBoard = {
  answer: [1, 2, 3, 4, 5],
  entry: [1, 3, 0, 0, 0],
  notes: [0, 0, (1 << 1) | (1 << 2), (1 << 4) | (1 << 5), 0],
};

describe("entryMistake", () => {
  it("judges an entry against the answer, and a blank cell by its marks", () => {
    expect([0, 1, 2, 3, 4].map((i) => entryMistake(board, i))).toEqual([
      null, // the right value
      "cell", // a wrong value
      "note", // marks without the answer
      null, // marks with the answer and an extra
      null, // no marks at all
    ]);
  });
});
