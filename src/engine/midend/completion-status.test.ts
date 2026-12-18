import { describe, expect, it } from "vitest";
import {
  AUTO_SOLVED,
  AUTO_SOLVER_USED,
  COMPLETED,
  completionStatus,
} from "./completion-status.ts";

describe("completionStatus", () => {
  it("names each of the four states, and only the rest when there is nothing to say", () => {
    expect(completionStatus(false, false, "Moves: 3")).toBe("Moves: 3");
    expect(completionStatus(true, false, "Moves: 3")).toBe(`${COMPLETED} Moves: 3`);
    expect(completionStatus(true, true, "Moves: 3")).toBe(`${AUTO_SOLVED} Moves: 3`);
    expect(completionStatus(false, true, "Moves: 3")).toBe(
      `${AUTO_SOLVER_USED} Moves: 3`,
    );
  });

  it("leaves no trailing space when the rest is empty", () => {
    expect(completionStatus(true, false)).toBe(COMPLETED);
    expect(completionStatus(false, false)).toBe("");
  });
});
