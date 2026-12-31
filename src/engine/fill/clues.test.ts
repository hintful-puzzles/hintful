import { describe, expect, it } from "vitest";
import { clueList, listClues, partition } from "../solve/describe-runtime.ts";
import {
  type Clue,
  type Clues,
  clueCount,
  fieldClue,
  fieldsOf,
  keptRecords,
  listOf,
  listsIn,
  listsOf,
  numbersIn,
  partitionIn,
  partitionOrNull,
  placesIn,
  recordsIn,
  rowsIn,
  sizeIn,
  sizesIn,
  squaresIn,
} from "./clues.ts";

const held = {
  list: clueList([1], [5], 4),
  lists: listClues([0], [[1, 2]], 4),
  partition: partition(
    [
      [0, 1],
      [2, 3],
    ],
    4,
  ),
  squares: {
    ...partition(
      [
        [0, 1],
        [2, 3],
      ],
      4,
    ),
    w: 2,
    h: 2,
    sides: [[1], [0]],
  },
  size: 3,
  records: fieldClue(2, [["len", [3, 4]]]),
} satisfies Record<string, Clue>;
const clues: Clues = held;

const READERS: Readonly<
  Record<string, [(c: Clues, kind: string) => Clue | null, (keyof typeof held)[]]>
> = {
  listOf: [listOf, ["list"]],
  listsOf: [listsOf, ["lists"]],
  // The squares of a board of parts are a partition with more to it.
  partitionIn: [partitionIn, ["partition", "squares"]],
  partitionOrNull: [partitionOrNull, ["partition", "squares"]],
  squaresIn: [squaresIn, ["squares"]],
  sizeIn: [sizeIn, ["size"]],
  recordsIn: [recordsIn, ["records"]],
};

describe("a board's clues, read by shape", () => {
  for (const [name, [reader, takes]] of Object.entries(READERS))
    it(`${name} gives its own shape and refuses every other by name`, () => {
      for (const kind of Object.keys(held) as (keyof typeof held)[])
        if (takes.includes(kind)) expect(reader(clues, kind)).toBe(held[kind]);
        else expect(() => reader(clues, kind)).toThrow(`clues: ${kind} is not`);
    });

  it("a kind the board is without is named, or null where it may be", () => {
    expect(partitionOrNull(clues, "cages")).toBeNull();
    for (const [name, [reader]] of Object.entries(READERS))
      if (name !== "partitionOrNull")
        expect(() => reader(clues, "cages")).toThrow("the board holds no cages");
  });

  it("sizesIn gives the sizes alone", () => {
    expect(sizesIn(clues)).toEqual({ size: 3 });
  });

  it("placesIn gives where the clues of a list or of lists sit, and no other's", () => {
    expect(placesIn(clues, "list")).toBe(held.list.at);
    expect(placesIn(clues, "lists")).toBe(held.lists.at);
    for (const kind of ["partition", "size", "records", "cages"])
      expect(() => placesIn(clues, kind)).toThrow(kind);
  });

  it("clueCount counts a kind of clue, and no partition or size", () => {
    expect(["list", "lists", "records"].map((k) => clueCount(clues, k))).toEqual([
      1, 1, 2,
    ]);
    for (const kind of ["partition", "size", "cages"])
      expect(() => clueCount(clues, kind)).toThrow(kind);
  });
});

describe("a clue at the board's fields", () => {
  const typed = [Int32Array.of(1, 2), Int32Array.of(3)];
  const rows = [[1, 2], [3]];
  const records = fieldClue(2, [
    ["numbers", [7, 8]],
    ["typed", typed],
    ["rows", rows],
    ["empty", []],
  ]);

  it("are named without the count", () => {
    expect(fieldsOf(records)).toEqual(["numbers", "typed", "rows", "empty"]);
  });

  it("are read by what they hold", () => {
    expect(numbersIn(records, "numbers")).toEqual([7, 8]);
    expect(listsIn(records, "typed")).toBe(typed);
    expect(listsIn(records, "rows")).toBe(rows);
    expect(rowsIn(records, "rows")).toBe(rows);
    for (const read of [numbersIn, listsIn, rowsIn])
      expect(read(records, "empty")).toEqual([]);
  });

  it("refuse another, or none, by name", () => {
    expect(() => numbersIn(records, "rows")).toThrow("rows");
    expect(() => listsIn(records, "numbers")).toThrow("numbers");
    expect(() => rowsIn(records, "typed")).toThrow("typed");
    expect(() => rowsIn(records, "numbers")).toThrow("numbers");
    for (const read of [numbersIn, listsIn, rowsIn])
      for (const field of ["n", "marks"])
        expect(() => read(records, field)).toThrow(`no field ${field}`);
  });

  it("are thinned together", () => {
    expect(
      keptRecords(
        fieldClue(2, [
          ["a", [7, 8]],
          ["b", rows],
        ]),
        [1],
      ),
    ).toEqual({ n: 1, a: [8], b: [[3]] });
  });
});
