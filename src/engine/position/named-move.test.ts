/** A move made and read by the names its description gives it. */

import { expect, it } from "vitest";
import { binderOf, namedMove } from "./named-move.ts";

it("gives back each binder it was made of", () => {
  const m = namedMove("carry", { from: 3, to: 0 });
  expect(m).toEqual({ move: "carry", from: 3, to: 0 });
  expect([binderOf(m, "from"), binderOf(m, "to")]).toEqual([3, 0]);
});

it("says which binder a move has not, and which move", () => {
  const m = namedMove("carry", { from: 3 });
  expect(() => binderOf(m, "form")).toThrow('no binder form in {"move":"carry"');
  // The move's own name is no binder.
  expect(() => binderOf(m, "move")).toThrow("no binder move");
});
