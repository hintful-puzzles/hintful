import { describe, expect, it } from "vitest";
import { readGameFile, writeGameFile } from "./game-file.ts";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const text = (data: Uint8Array) => new TextDecoder().decode(data);
const SAVE = { v: 3, puzzleId: "pearl", moves: [{ line: 1 }] };

describe("an exported file", () => {
  it("gives back each game with its checkpoints", () => {
    const read = readGameFile(
      writeGameFile([
        { puzzleId: "pearl", save: bytes(SAVE), checkpoints: [0, 1] },
        { puzzleId: "solo", save: bytes({ v: 3 }), checkpoints: [] },
      ]),
    );
    if ("error" in read) throw new Error(read.error);
    expect(read.games.map((g) => [g.puzzleId, g.checkpoints, text(g.save)])).toEqual([
      ["pearl", [0, 1], JSON.stringify(SAVE)],
      ["solo", [], '{"v":3}'],
    ]);
  });

  it("from before the format is one bare save", () => {
    const read = readGameFile(bytes(SAVE));
    if ("error" in read) throw new Error(read.error);
    expect(read.games).toHaveLength(1);
    expect(read.games[0]).toMatchObject({ puzzleId: "pearl", checkpoints: [] });
    expect(text(read.games[0].save)).toBe(JSON.stringify(SAVE));
  });

  it("drops a checkpoint that is no move of its game, and keeps the game", () => {
    const game = { puzzleId: "pearl", save: SAVE, checkpoints: [1, 2, -1, 0.5, "1"] };
    const read = readGameFile(bytes({ hintful: 1, games: [game] }));
    expect(read).toMatchObject({ games: [{ checkpoints: [1] }] });
  });

  it.each([
    ["no JSON", new TextEncoder().encode("SAVEFILE:41"), /not a saved game/],
    ["JSON of something else", bytes([1]), /not a saved game/],
    ["preferences", bytes({ settings: [] }), /not a saved game/],
    ["no games", bytes({ hintful: 1, games: [] }), /not a saved game/],
    [
      "a game with no save",
      bytes({ hintful: 1, games: [{ puzzleId: "pearl" }] }),
      /not a saved game/,
    ],
    ["a later format", bytes({ hintful: 2 }), /newer version/],
  ])("is refused in a sentence: %s", (_, data, error) => {
    const read = readGameFile(data);
    expect("error" in read && read.error).toMatch(error);
  });
});
