// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { Puzzle } from "../puzzle.ts";
import "./context.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it("holds the timer while the page is hidden or the board covered, whichever ends first", async () => {
  const paused: boolean[] = [];
  vi.spyOn(Puzzle, "create").mockResolvedValue({
    setTimerPaused: async (value: boolean) => void paused.push(value),
    setReducedMotion: async () => undefined,
    delete: async () => undefined,
  } as unknown as Puzzle);
  const visibility = vi
    .spyOn(document, "visibilityState", "get")
    .mockReturnValue("visible");
  const context = document.createElement("puzzle-context");
  context.puzzleId = "mines";
  context.addEventListener("puzzle-loaded", (event) => event.preventDefault());
  document.body.append(context);
  await vi.waitFor(() => expect(paused).toEqual([false]));

  context.timerHeld = true;
  await vi.waitFor(() => expect(paused).toEqual([false, true]));

  // A tab hidden and shown again while the board is covered.
  visibility.mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  visibility.mockReturnValue("visible");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(paused).toEqual([false, true, true, true]);

  context.timerHeld = false;
  await vi.waitFor(() => expect(paused.at(-1)).toBe(false));
});
