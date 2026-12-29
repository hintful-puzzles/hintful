// @vitest-environment happy-dom
//
// Tier-3 tests of `GameSession`: which board a puzzle page opens with (the
// app-shell spec's order, one test per branch), and what is written down as it
// is played. A fake `Puzzle` whose watched values are signals, the real
// settings store on `fake-indexeddb`, and no screen. The settings store is
// deliberately not faked: a fake one would assert only that this file's own
// fake was called.
import { signal } from "@lit-labs/signals";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import * as alertDialog from "../../dialogs/alert-dialog.ts";
import type { Played } from "../../engine/contract/played.ts";
import { savedGames } from "../../store/saved-games.ts";
import { settings } from "../../store/settings.ts";
import {
  GameSession,
  type SessionReport,
  type SessionRequest,
} from "./game-session.ts";
import { writePosition } from "./position-link.ts";
import { type DealOutcome, Puzzle } from "./puzzle.ts";

/** Every board dealt gets a distinct id, across instances too, or "the same
 * board came back" and "a new one was dealt" could not be told apart. */
let dealt = 0;

function fakePuzzle(
  opts: { rejectId?: (id: string, position?: Played) => string | null } = {},
) {
  const gameId = signal<string | null>(null);
  const moves = signal(0);
  const save = signal<Uint8Array<ArrayBuffer> | null>(null);
  const params = signal("5x5n4d1");
  const put = (id: string) => {
    gameId.set(id);
    save.set(new TextEncoder().encode(id));
  };
  const paused: boolean[] = [];
  const puzzle = {
    puzzleId: "abcd",
    status: "ongoing" as const,
    checkpoints: new Set<number>(),
    isSolved: false,
    paused,
    get params() {
      return params.get();
    },
    get currentParams() {
      return gameId.get()?.split(":", 1)[0] ?? null;
    },
    get currentGameId() {
      return gameId.get();
    },
    get latestSave() {
      return save.get();
    },
    get totalMoves() {
      return moves.get();
    },
    get played() {
      return moves.get() > 0;
    },
    /** A move, as the worker's notifications would tell of one. */
    move() {
      moves.set(moves.get() + 1);
      save.set(new TextEncoder().encode(`${gameId.get()} ${moves.get()}`));
    },
    setTimerPaused: async (value: boolean) => void paused.push(value),
    setReducedMotion: async () => undefined,
    delete: vi.fn(async () => undefined),
    setPreferences: vi.fn(async (_values: object) => undefined),
    replacePreferences: vi.fn(async (_values: object) => undefined),
    setParams: vi.fn(async (value: string) => {
      params.set(value);
      return null;
    }),
    // The flattened form, a submenu's heading before its members: the heading
    // carries no params of its own, so the first leaf is the first preset.
    getPresets: vi.fn(async (_flat?: boolean) => [
      { title: "4x4", params: "", submenu: [{ title: "4x4 Easy", params: "4x4n4d0" }] },
      { title: "4x4 Easy", params: "4x4n4d0" },
      { title: "5x5 Normal", params: "5x5n4d1" },
    ]),
    newGame: vi.fn(async (): Promise<DealOutcome> => {
      dealt += 1;
      put(`5x5n4d1:fresh-${dealt}`);
      return "dealt";
    }),
    newGameFromId: vi.fn(async (id: string, position?: Played) => {
      const error = opts.rejectId?.(id, position);
      if (error) return error;
      put(id);
      return null;
    }),
  };
  return puzzle;
}

type Fake = ReturnType<typeof fakePuzzle>;

let showAlert: MockInstance<typeof alertDialog.showAlert>;
let autoSave: MockInstance<typeof savedGames.autoSaveGame>;
let findAutoSave: MockInstance<typeof savedGames.findMostRecentAutoSave>;
let restore: MockInstance<typeof savedGames.restoreAutoSavedGame>;
const open: GameSession[] = [];

beforeEach(async () => {
  showAlert = vi.spyOn(alertDialog, "showAlert").mockResolvedValue(undefined);
  vi.spyOn(savedGames, "makeAutoSaveFilename").mockReturnValue("autosave-1");
  findAutoSave = vi.spyOn(savedGames, "findMostRecentAutoSave").mockResolvedValue(null);
  restore = vi.spyOn(savedGames, "restoreAutoSavedGame").mockResolvedValue(false);
  autoSave = vi.spyOn(savedGames, "autoSaveGame").mockResolvedValue(undefined);
  vi.spyOn(savedGames, "removeAutoSavedGame").mockResolvedValue(undefined);
  await settings.loaded;
  await settings.clearAllSettings();
});

afterEach(async () => {
  for (const session of open.splice(0)) await session.dispose();
  vi.restoreAllMocks();
});

/** One page load, up to the first board. */
async function load(puzzle: Fake, request: Omit<SessionRequest, "puzzleId"> = {}) {
  vi.spyOn(Puzzle, "create").mockResolvedValue(puzzle as unknown as Puzzle);
  const reports: SessionReport[] = [];
  const session = new GameSession({ puzzleId: "abcd", ...request }, (report) =>
    reports.push(report),
  );
  open.push(session);
  await session.start();
  return { session, reports };
}

/** Wait for the debounced record of the board. */
const recorded = async (puzzle: Fake) =>
  vi.waitFor(async () =>
    expect(await settings.getLastGameId("abcd")).toBe(puzzle.currentGameId),
  );

describe("which board a puzzle page opens with", () => {
  it("re-deals the board it last showed, when no move was ever made", async () => {
    const first = fakePuzzle();
    await load(first);
    await recorded(first);
    const board = first.currentGameId;
    // The difficulty the board was dealt at travels with it.
    expect(board).toMatch(/^5x5n4d1:fresh-\d+$/);
    // No autosave for a board nobody has moved on: the home screen badges
    // "game in progress" off the autosaves.
    expect(autoSave).not.toHaveBeenCalled();

    const second = fakePuzzle();
    await load(second);
    expect(second.newGameFromId).toHaveBeenCalledWith(board);
    expect(second.newGame).not.toHaveBeenCalled();
  });

  it("prefers an autosave, so a started game is restored rather than re-dealt", async () => {
    await settings.setLastGameId("abcd", "5x5n4d1:remembered");
    findAutoSave.mockResolvedValue("autosave-1");
    restore.mockResolvedValue(true);
    const puzzle = fakePuzzle();
    await load(puzzle);
    expect(restore).toHaveBeenCalledWith(puzzle, "autosave-1");
    expect(puzzle.newGameFromId).not.toHaveBeenCalled();
    expect(puzzle.newGame).not.toHaveBeenCalled();
  });

  it("prefers a game id from the URL over the remembered board", async () => {
    await settings.setLastGameId("abcd", "5x5n4d1:remembered");
    const puzzle = fakePuzzle();
    await load(puzzle, { gameId: "5x5n4:from-url" });
    expect(puzzle.currentGameId).toBe("5x5n4:from-url");
  });

  it("resumes the autosave of the board a link names", async () => {
    vi.spyOn(savedGames, "findAutoSaveOfGame").mockResolvedValue("autosave-9");
    restore.mockResolvedValue(true);
    const puzzle = fakePuzzle();
    await load(puzzle, { gameId: "5x5n4:from-url" });
    expect(restore).toHaveBeenCalledWith(puzzle, "autosave-9");
    puzzle.move();
    await vi.waitFor(() => expect(autoSave).toHaveBeenCalledWith(puzzle, "autosave-9"));
  });

  describe("a link that says what is played on its board", () => {
    const PLAYED = { values: [0, 3] };

    it("opens there, and not where the player once was on that board", async () => {
      const find = vi.spyOn(savedGames, "findAutoSaveOfGame").mockResolvedValue(null);
      const puzzle = fakePuzzle();
      const position = await writePosition(PLAYED);
      const { reports } = await load(puzzle, { gameId: "5x5n4:from-url", position });
      expect(puzzle.newGameFromId.mock.calls).toEqual([["5x5n4:from-url", PLAYED]]);
      expect(find).toHaveBeenCalledWith("abcd", "5x5n4:from-url", PLAYED);
      expect(restore).not.toHaveBeenCalled();
      expect(reports).toEqual([]);
    });

    it("opens the board alone, and says so, where the marks do not read", async () => {
      const puzzle = fakePuzzle();
      const { reports } = await load(puzzle, {
        gameId: "5x5n4:from-url",
        position: "cut",
      });
      expect(puzzle.currentGameId).toBe("5x5n4:from-url");
      expect(reports).toEqual([{ kind: "position-not-read" }]);
    });

    it("opens the board alone where the engine refuses the marks", async () => {
      const puzzle = fakePuzzle({
        rejectId: (_id, position) => (position ? "no such mark" : null),
      });
      const { reports } = await load(puzzle, {
        gameId: "5x5n4:from-url",
        position: await writePosition(PLAYED),
      });
      expect(puzzle.currentGameId).toBe("5x5n4:from-url");
      expect(reports).toEqual([{ kind: "position-not-read" }]);
    });
  });

  describe("a game imported on another puzzle's page", () => {
    it("opens over the board resumed here, and deals none", async () => {
      const puzzle = fakePuzzle();
      findAutoSave.mockResolvedValue("autosave-7");
      const order: string[] = [];
      restore.mockImplementation(async () => order.push("resumed") > 0);
      vi.spyOn(savedGames, "openHanded").mockImplementation(async () => {
        order.push("imported");
        return { found: true };
      });
      const { reports } = await load(puzzle);
      // In this order, or Undo has no game to bring back.
      expect(order).toEqual(["resumed", "imported"]);
      expect(puzzle.newGame).not.toHaveBeenCalled();
      expect(reports).toEqual([]);
    });

    it("says why it does not open, and the page has a board", async () => {
      vi.spyOn(savedGames, "openHanded").mockResolvedValue({
        found: true,
        error: "no such move",
      });
      const puzzle = fakePuzzle();
      const { reports } = await load(puzzle);
      expect(reports).toEqual([{ kind: "import-not-opened", error: "no such move" }]);
      expect(puzzle.newGame).toHaveBeenCalled();
    });
  });

  describe("a type chosen on another ruleset's page", () => {
    it("keeps the board left here where it is of that type", async () => {
      await settings.setLastGameId("abcd", "5x5n4d1:remembered");
      const puzzle = fakePuzzle();
      await load(puzzle, { chosenParams: "5x5n4d1" });
      expect(puzzle.currentGameId).toBe("5x5n4d1:remembered");
      expect(puzzle.newGame).not.toHaveBeenCalled();
    });

    it.each([["5x5n4d1:remembered"], [null]])(
      "is dealt, and remembered, over a board of another type or none (%s)",
      async (left) => {
        await settings.setLastGameId("abcd", left);
        const puzzle = fakePuzzle();
        await load(puzzle, { chosenParams: "4x4n4d0" });
        expect(puzzle.params).toBe("4x4n4d0");
        expect(puzzle.newGame).toHaveBeenCalledTimes(1);
        expect(await settings.getParams("abcd")).toBe("4x4n4d0");
      },
    );
  });

  it("ignores the remembered boards when the URL asks for a type", async () => {
    await settings.setLastGameId("abcd", "5x5n4d1:remembered");
    findAutoSave.mockResolvedValue("autosave-1");
    const puzzle = fakePuzzle();
    await load(puzzle, { params: "6x6n4" });
    expect(restore).not.toHaveBeenCalled();
    expect(puzzle.newGameFromId).not.toHaveBeenCalled();
    expect(puzzle.newGame).toHaveBeenCalled();
    // And the game in progress stays: the board dealt for the type is
    // unstarted, which removes the autosave of whatever is adopted.
    await recorded(puzzle);
    expect(savedGames.removeAutoSavedGame).not.toHaveBeenCalled();
  });

  it("says so and starts on the first preset when the remembered type deals nothing", async () => {
    await settings.setParams("abcd", "9x9n4d3");
    const puzzle = fakePuzzle();
    puzzle.newGame.mockImplementationOnce(async () => ({
      refusal: "No Hard puzzle was found.",
    }));
    await load(puzzle);
    expect(showAlert).toHaveBeenCalledOnce();
    expect(showAlert.mock.calls[0]?.[0]).toMatchObject({
      message: "No Hard puzzle was found.",
    });
    expect(puzzle.setParams).toHaveBeenLastCalledWith("4x4n4d0");
    expect(puzzle.newGame).toHaveBeenCalledTimes(2);
  });

  it("starts on the first preset, with no word, when that search is stopped", async () => {
    await settings.setParams("abcd", "9x9n4d3");
    const puzzle = fakePuzzle();
    puzzle.newGame.mockImplementationOnce(async () => "stopped");
    await load(puzzle);
    expect(showAlert).not.toHaveBeenCalled();
    // There is nothing to go back to from the first preset's own deal.
    expect(puzzle.newGame).toHaveBeenLastCalledWith({ canStop: false });
    expect(puzzle.newGame).toHaveBeenCalledTimes(2);
  });

  it("drops a remembered board this build cannot deal, quietly", async () => {
    await settings.setLastGameId("abcd", "5x5n4d1:stale");
    const puzzle = fakePuzzle({
      rejectId: (id) => (id.endsWith("stale") ? "No longer supported" : null),
    });
    const { reports } = await load(puzzle);
    expect(puzzle.newGameFromId).toHaveBeenCalledWith("5x5n4d1:stale");
    expect(puzzle.newGame).toHaveBeenCalled();
    expect(reports).toEqual([]);
    expect(showAlert).not.toHaveBeenCalled();
    await recorded(puzzle);
  });

  it("deals a player who never chose a type the first preset", async () => {
    const puzzle = fakePuzzle();
    await load(puzzle);
    expect(puzzle.setParams).toHaveBeenCalledWith("4x4n4d0");
    expect(puzzle.setParams.mock.invocationCallOrder[0]).toBeLessThan(
      puzzle.newGame.mock.invocationCallOrder[0],
    );
  });

  it("keeps a type the player chose, from settings or from the URL", async () => {
    await settings.setParams("abcd", "6x6n4");
    const remembered = fakePuzzle();
    await load(remembered);
    expect(remembered.setParams.mock.calls).toEqual([["6x6n4"]]);

    const asked = fakePuzzle();
    await load(asked, { params: "7x7n3" });
    expect(asked.setParams.mock.calls).toEqual([["7x7n3"]]);
  });

  it("reports a bad type or id in the URL, which the player did ask for", async () => {
    const puzzle = fakePuzzle({ rejectId: () => "no such board" });
    const { reports } = await load(puzzle, { gameId: "5x5n4:typo" });
    expect(reports).toEqual([
      { kind: "bad-url-id", gameId: "5x5n4:typo", error: "no such board" },
    ]);
    expect(puzzle.newGame).toHaveBeenCalled();
  });

  it("gives the screen the puzzle before the deal", async () => {
    const puzzle = fakePuzzle();
    vi.spyOn(Puzzle, "create").mockResolvedValue(puzzle as unknown as Puzzle);
    const session = new GameSession({ puzzleId: "abcd" }, () => {});
    open.push(session);
    let seen: unknown = null;
    puzzle.newGame.mockImplementationOnce(async () => {
      seen = session.puzzle;
      return "dealt";
    });
    await session.start();
    expect(seen).toBe(puzzle);
  });
});

describe("what is written down as a puzzle is played", () => {
  it("autosaves the moves and records the puzzle as played", async () => {
    const puzzle = fakePuzzle();
    await load(puzzle);
    puzzle.move();
    await vi.waitFor(() => expect(autoSave).toHaveBeenCalledWith(puzzle, "autosave-1"));
    await vi.waitFor(async () =>
      expect(await settings.recentlyPlayed()).toEqual(["abcd"]),
    );
  });

  it.each(["pagehide", "visibilitychange"])(
    "writes a pending move at once on %s",
    async (type) => {
      const puzzle = fakePuzzle();
      await load(puzzle);
      await recorded(puzzle);
      puzzle.move();
      await Promise.resolve();
      expect(autoSave).not.toHaveBeenCalled();
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      (type === "pagehide" ? window : document).dispatchEvent(new Event(type));
      // No wait: the write has started by the time the event returns.
      expect(autoSave).toHaveBeenCalledOnce();
    },
  );

  it("remembers a type once a board of it is on screen", async () => {
    const puzzle = fakePuzzle();
    await load(puzzle);
    expect(await settings.getParams("abcd")).toBeNull();
    await puzzle.setParams("7x7n3");
    await puzzle.newGameFromId("7x7n3:next");
    await vi.waitFor(async () =>
      expect(await settings.getParams("abcd")).toBe("7x7n3"),
    );
  });

  it("applies a preference changed or cleared elsewhere to the open puzzle", async () => {
    await settings.setPuzzlePreferences("abcd", { "show-timer": false });
    const puzzle = fakePuzzle();
    await load(puzzle);
    expect(puzzle.setPreferences).toHaveBeenCalledWith({ "show-timer": false });
    expect(puzzle.replacePreferences).not.toHaveBeenCalled();

    await settings.clearAllSettings();
    await vi.waitFor(() =>
      expect(puzzle.replacePreferences).toHaveBeenLastCalledWith({}),
    );
    await settings.setPuzzlePreferences("abcd", { "show-timer": true });
    await vi.waitFor(() =>
      expect(puzzle.replacePreferences).toHaveBeenLastCalledWith({
        "show-timer": true,
      }),
    );
  });
});

describe("the solve timer", () => {
  it("is held while the page is hidden or the board covered, whichever ends first", async () => {
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("visible");
    const puzzle = fakePuzzle();
    const { session } = await load(puzzle);
    await session.holdTimer(true);
    // A tab hidden and shown again while the board is covered.
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await session.holdTimer(false);
    expect(puzzle.paused).toEqual([false, true, true, true, false]);
  });

  it("is let go of with the puzzle when the session ends", async () => {
    const puzzle = fakePuzzle();
    const { session } = await load(puzzle);
    await session.dispose();
    expect(puzzle.delete).toHaveBeenCalled();
    const before = puzzle.paused.length;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(puzzle.paused).toHaveLength(before);
  });
});
