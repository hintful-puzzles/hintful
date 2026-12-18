// @vitest-environment happy-dom
//
// The arrows of the timeline are `wa-dropdown`'s, and the rows they must walk
// are inside a wrapper it does not look into, so the timeline answers its
// `getItems` itself. happy-dom cannot follow the focus into shadow roots, so
// this reads the answer; the arrows themselves are a browser's to check.
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../test-setup/icons.ts";
import "./history.ts";

const puzzle = {
  currentMove: 3,
  totalMoves: 3,
  checkpoints: [1],
  boardBefore: null,
  boardAfter: null,
  removeCheckpoint: vi.fn(),
};

async function mountHistory() {
  const history = document.createElement("puzzle-history");
  (history as unknown as { puzzle: object }).puzzle = puzzle;
  document.body.append(history);
  await history.updateComplete;
  const dropdown = history.shadowRoot?.querySelector("wa-dropdown");
  if (!dropdown) throw new Error("no dropdown");
  return dropdown as unknown as { getItems(): HTMLElement[] };
}

const text = (row: HTMLElement) => row.textContent?.replace(/\s+/g, " ").trim();

afterEach(() => {
  document.body.replaceChildren();
});

describe("the timeline by keyboard", () => {
  it("walks every move and then Save checkpoint", async () => {
    const dropdown = await mountHistory();
    expect(dropdown.getItems().map(text)).toEqual([
      "Start",
      "Checkpoint (2)",
      "Last move",
      "Save checkpoint",
    ]);
    // A library that stopped asking `getItems` would leave that answer unread.
    expect(Object.getPrototypeOf(dropdown)).toHaveProperty("getItems");
  });

  it("removes the focused checkpoint on Delete, and nothing else on it", async () => {
    const [start, checkpoint] = (await mountHistory()).getItems();
    const press = (row: HTMLElement) =>
      row.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete" }));
    press(start);
    expect(puzzle.removeCheckpoint).not.toHaveBeenCalled();
    press(checkpoint);
    expect(puzzle.removeCheckpoint).toHaveBeenCalledExactlyOnceWith(1);
  });
});
