import { describe, expect, it } from "vitest";
import type { SettingsRecord } from "./db.ts";
import { type KeptGame, readGameFile, writeGameFile } from "./game-file.ts";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const text = (data: Uint8Array) => new TextDecoder().decode(data);
const SAVE = { v: 3, puzzleId: "pearl", moves: [{ line: 1 }] };
const SETTINGS: SettingsRecord[] = [
  { id: "puzzle-common", type: "puzzle-common", data: { maxScale: null } },
  { id: "solo", type: "puzzle", data: { params: "3x3" } },
];
const KEPT: KeptGame = {
  puzzleId: "pearl",
  save: bytes(SAVE),
  checkpoints: [1],
  kept: "saved",
  name: "Hard one",
  at: 5,
  status: "solved",
  gameId: "6x6:abc",
};

const refusal = (data: Uint8Array) => {
  const read = readGameFile(data);
  return "error" in read ? read.error : null;
};

describe("an exported game", () => {
  it("comes back with its checkpoints", () => {
    const read = readGameFile(
      writeGameFile([{ puzzleId: "pearl", save: bytes(SAVE), checkpoints: [0, 1] }]),
    );
    if (!("kind" in read) || read.kind !== "game") throw new Error("no game");
    expect(read.game).toMatchObject({ puzzleId: "pearl", checkpoints: [0, 1] });
    expect(text(read.game.save)).toBe(JSON.stringify(SAVE));
  });

  it("from before the format is one bare save", () => {
    const read = readGameFile(bytes(SAVE));
    if (!("kind" in read) || read.kind !== "game") throw new Error("no game");
    expect(read.game).toMatchObject({ puzzleId: "pearl", checkpoints: [] });
    expect(text(read.game.save)).toBe(JSON.stringify(SAVE));
  });

  it("drops a checkpoint that is no move of its game, and keeps the game", () => {
    const game = { puzzleId: "pearl", save: SAVE, checkpoints: [1, 2, -1, 0.5, "1"] };
    const read = readGameFile(bytes({ hintful: 1, games: [game] }));
    expect(read).toMatchObject({ game: { checkpoints: [1] } });
  });
});

describe("a file of everything", () => {
  it("gives back each game as it was kept, and the preferences", () => {
    const read = readGameFile(writeGameFile([KEPT], SETTINGS));
    if (!("kind" in read) || read.kind !== "everything") throw new Error("not all");
    const { save, ...game } = read.games[0];
    const { save: _, ...kept } = KEPT;
    expect(game).toEqual(kept);
    expect(text(save)).toBe(JSON.stringify(SAVE));
    expect(read.settings).toEqual(SETTINGS);
  });

  it("is still one where it holds no game", () => {
    expect(readGameFile(writeGameFile([], SETTINGS))).toEqual({
      kind: "everything",
      games: [],
      settings: SETTINGS,
    });
  });

  it("reads the preferences an earlier build exported", () => {
    const $schema =
      "https://twistymaze.com/puzzles/schemas/puzzle-settings-backup-v1.json";
    expect(readGameFile(bytes({ $schema, data: SETTINGS }))).toEqual({
      kind: "everything",
      games: [],
      settings: SETTINGS,
    });
  });
});

it.each([
  ["no JSON", new TextEncoder().encode("SAVEFILE:41"), /not exported by this app/],
  ["JSON of something else", bytes([1]), /not exported by this app/],
  ["preferences of no known shape", bytes({ settings: [] }), /not exported/],
  ["no games", bytes({ hintful: 1, games: [] }), /not exported by this app/],
  ["no save", bytes({ hintful: 1, games: [{ puzzleId: "pearl" }] }), /not exported/],
  [
    "a game among others kept as nothing known",
    bytes({ hintful: 1, games: [{ puzzleId: "pearl", save: SAVE }], settings: [] }),
    /damaged/,
  ],
  [
    "a preference record of no puzzle",
    bytes({ hintful: 1, games: [], settings: [{ data: {} }] }),
    /damaged/,
  ],
  ["a later format", bytes({ hintful: 2 }), /newer version/],
])("a file is refused in a sentence: %s", (_, data, error) => {
  expect(refusal(data)).toMatch(error);
});
