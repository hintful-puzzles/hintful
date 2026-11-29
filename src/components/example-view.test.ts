// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { Puzzle } from "../puzzle/puzzle.ts";
import { settings } from "../store/settings.ts";
import { dealSolved } from "./example-view.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function fakePuzzle({
  refuses = null as string | null,
  plays = [null] as (string | null)[],
} = {}) {
  const calls: string[] = [];
  const fake = {
    puzzleId: "mines",
    setParams: async (params: string) => {
      calls.push(`params ${params}`);
      return params === refuses ? "Too big." : null;
    },
    setPreferences: async () => undefined,
    getPresets: async () => [{ title: "Small", params: "first" }],
    newGame: async () => {
      calls.push("deal");
      return "dealt";
    },
    playOut: async () => {
      calls.push("play out");
      return plays.shift() ?? null;
    },
    delete: vi.fn(async () => undefined),
  };
  return { puzzle: fake as unknown as Puzzle, calls, deleted: fake.delete };
}

describe("dealing the example", () => {
  it("deals at the size being opened and plays it out", async () => {
    const { puzzle, calls } = fakePuzzle();
    await dealSolved(puzzle, "9x9n10");
    expect(calls).toEqual(["params 9x9n10", "deal", "play out"]);
  });

  it("gives way to the first preset for a size it cannot deal", async () => {
    const { puzzle, calls } = fakePuzzle({ refuses: "99x99" });
    await dealSolved(puzzle, "99x99");
    expect(calls).toEqual(["params 99x99", "params first", "deal", "play out"]);
  });

  it("gives way to the first preset for a board it cannot finish", async () => {
    const { puzzle, calls } = fakePuzzle({ plays: ["No.", null] });
    await dealSolved(puzzle, "9x9n10");
    expect(calls.slice(3)).toEqual(["params first", "deal", "play out"]);
  });
});

describe("the example view", () => {
  function openView() {
    vi.spyOn(settings, "getPuzzlePreferences").mockResolvedValue({});
    const view = document.createElement("example-view");
    // What the puzzle screen saves and remembers a board by.
    const heard = vi.fn();
    for (const type of [
      "puzzle-loaded",
      "puzzle-game-state-change",
      "puzzle-params-change",
    ])
      document.body.addEventListener(type, heard);
    document.body.append(view);
    return { view, heard };
  }

  it("takes none of the player's kept boards, and tells the screen of nothing", async () => {
    const { puzzle, calls } = fakePuzzle();
    // Never finished, so the board's view is not mounted on the fake.
    vi.spyOn(puzzle, "playOut").mockImplementation(() => {
      calls.push("play out");
      return new Promise(() => {});
    });
    const create = vi.spyOn(Puzzle, "create").mockResolvedValue(puzzle);
    const { view, heard } = openView();
    void view.show("mines", "Mines", "9x9n10");
    await vi.waitFor(() => expect(calls).toContain("play out"));
    expect(create).toHaveBeenCalledWith("mines", { dealsAhead: false });
    expect(heard).not.toHaveBeenCalled();
    const play = view.shadowRoot?.querySelector("wa-button");
    expect(play?.textContent?.trim()).toBe("Play");
    expect(play?.hasAttribute("autofocus")).toBe(true);
  });

  it("lists the callouts it has, the first picked, and clears one picked again", async () => {
    const { puzzle } = fakePuzzle();
    const shown: (number | null)[] = [];
    Object.assign(puzzle, {
      callouts: async () => [null, "A number.", "A flag."],
      showCallout: async (index: number | null) => void shown.push(index),
      activeHintSpansIn: () => [],
      hintReferenceColorsIn: () => [],
    });
    vi.spyOn(Puzzle, "create").mockResolvedValue(puzzle);
    const { view } = openView();
    // The board's own view would draw on a canvas the fake does not have.
    vi.spyOn(
      view as unknown as { renderBoard(): unknown },
      "renderBoard",
    ).mockReturnValue(null);
    void view.show("mines", "Mines", "9x9n10");
    await view.updateComplete;
    view.shadowRoot
      ?.querySelector("wa-dialog")
      ?.dispatchEvent(new Event("wa-after-show"));
    const buttons = () => [
      ...(view.shadowRoot?.querySelectorAll<HTMLButtonElement>(".callout") ?? []),
    ];
    const pressed = () => buttons().map((b) => b.getAttribute("aria-pressed"));
    await vi.waitFor(() => expect(shown).toEqual([1]));
    await view.updateComplete;
    expect(buttons().map((b) => b.textContent)).toEqual(["A number.", "A flag."]);
    expect(pressed()).toEqual(["true", "false"]);

    buttons()[1].click();
    await view.updateComplete;
    expect(pressed()).toEqual(["false", "true"]);
    buttons()[1].click();
    await view.updateComplete;
    expect(pressed()).toEqual(["false", "false"]);
    expect(shown).toEqual([1, 2, null]);
  });

  it("ends a puzzle that starts only after the view has gone", async () => {
    const { puzzle, calls, deleted } = fakePuzzle();
    let started: (puzzle: Puzzle) => void = () => {};
    const create = vi.spyOn(Puzzle, "create").mockReturnValue(
      new Promise((resolve) => {
        started = resolve;
      }),
    );
    const { view } = openView();
    void view.show("mines", "Mines", "9x9n10");
    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    view.remove();
    started(puzzle);
    await vi.waitFor(() => expect(deleted).toHaveBeenCalledOnce());
    expect(calls).toEqual([]);
  });
});
