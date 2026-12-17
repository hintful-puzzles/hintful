import { describe, expect, it } from "vitest";
import { CLEAR_BUTTON, clearKey, digitKeyCode } from "./key-labels.ts";

const C = (s: string) => s.charCodeAt(0);

describe("key labels", () => {
  it("types 1..9 as their digits, and past 9 as 'a','b',… (upstream `'a' + i - 9`)", () => {
    expect([1, 9, 10, 11].map(digitKeyCode)).toEqual(["1", "9", "a", "b"].map(C));
  });

  it("uses ASCII backspace as the clear button code", () => {
    expect(CLEAR_BUTTON).toBe(8);
    expect(clearKey).toEqual({ button: 8, label: "Clear" });
  });
});
