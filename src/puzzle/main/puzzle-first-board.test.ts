// A page load has a `Puzzle` before it has a board, and the worker is free to
// answer through the first deal, which runs on another thread. These drive
// `Puzzle` against a stub worker that records every method asked of it.
import { releaseProxy } from "comlink";
import { describe, expect, it, vi } from "vitest";
import type { PuzzleStaticAttributes } from "../../engine/contract/types.ts";
import { awaitsFirstBoard } from "./board-commands.ts";
import { Puzzle } from "./puzzle.ts";

const ATTRS: PuzzleStaticAttributes = {
  canHint: true,
  canCheck: true,
  referenceTitle: "Dominoes",
  canMarkAll: true,
  ignoresSecondaryButton: false,
  longPressHolds: false,
  wantsStatusbar: true,
  paletteScheme: { board: 0, darkSwaps: [] },
};

/** Each command of `Puzzle` that acts on the board in play. */
const COMMANDS: Record<string, (p: Puzzle) => Promise<unknown>> = {
  hint: (p) => p.hint(),
  executeHint: (p) => p.executeHint(),
  solve: (p) => p.solve(),
  playOut: (p) => p.playOut(),
  check: (p) => p.check(),
  undo: (p) => p.undo(),
  redo: (p) => p.redo(),
  restartGame: (p) => p.restartGame(),
  saveGame: (p) => p.saveGame(),
  formatAsText: (p) => p.formatAsText(),
  processKey: (p) => p.processKey(104),
  processMouse: (p) => p.processMouse({ x: 1, y: 1 }, 0x200),
  processHover: (p) => p.processHover({ x: 1, y: 1 }),
  getReference: (p) => p.getReference(),
  selectReference: (p) => p.selectReference(null),
};

/** What a command asks the board after its own method, where it asks more. */
const THEN_ASKS: Record<string, readonly string[]> = {
  // Whether the step is shown at where to look decides the next beat, and
  // what is shown is what a later press is measured against.
  hint: ["hintLooking", "hintShown"],
};

function makePuzzle(): { puzzle: Puzzle; asked: string[]; dealBoard: () => void } {
  const asked: string[] = [];
  const worker = new Proxy(
    {},
    {
      // Not a thenable: `Puzzle.board` resolves to this object.
      get: (_, name) =>
        name === "then"
          ? undefined
          : async () => {
              asked.push(String(name));
              return null;
            },
    },
  );
  const puzzle = Reflect.construct(Puzzle, ["test", {}, worker, ATTRS]) as Puzzle;
  const dealBoard = () =>
    void Reflect.get(
      puzzle,
      "notifyChange",
    )({
      type: "game-id-change",
      currentGameId: "p:d",
    });
  return { puzzle, asked, dealBoard };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("a command sent before the first board", () => {
  for (const [name, send] of Object.entries(COMMANDS)) {
    it(`${name} waits for the board, then runs`, async () => {
      const { puzzle, asked, dealBoard } = makePuzzle();
      const answer = send(puzzle);
      await tick();
      expect(asked).toEqual([]);
      expect(puzzle.hasBoard).toBe(false);
      dealBoard();
      await answer;
      expect(asked).toEqual([name, ...(THEN_ASKS[name] ?? [])]);
      expect(puzzle.hasBoard).toBe(true);
    });
  }

  it("a board from an id or a save is asked for at once: nothing else brings one", async () => {
    const { puzzle, asked } = makePuzzle();
    await puzzle.newGameFromId("p:d");
    await puzzle.loadGame(new Uint8Array(1));
    expect(asked).toEqual(["newGameFromId", "loadGame"]);
  });
});

it("a puzzle with no canvas ends without waiting on its worker", async () => {
  // The worker may be in a deal, and would answer only once it was over.
  const terminate = vi.fn();
  const remote = { [releaseProxy]: vi.fn() };
  const puzzle = Reflect.construct(Puzzle, [
    "test",
    { terminate },
    remote,
    ATTRS,
  ]) as Puzzle;
  await puzzle.delete();
  expect(remote[releaseProxy]).toHaveBeenCalledOnce();
  expect(terminate).toHaveBeenCalledOnce();
});

describe("the chrome's word for it", () => {
  it("a board command's control is unavailable until the board arrives", () => {
    const { puzzle, dealBoard } = makePuzzle();
    expect(awaitsFirstBoard("hint", puzzle)).toBe(true);
    expect(awaitsFirstBoard("hint", null)).toBe(true);
    dealBoard();
    expect(awaitsFirstBoard("hint", puzzle)).toBe(false);
  });

  it("a command that needs no board is offered throughout", () => {
    const { puzzle } = makePuzzle();
    expect(awaitsFirstBoard("new-game", puzzle)).toBe(false);
    expect(awaitsFirstBoard("load-game", puzzle)).toBe(false);
  });
});
