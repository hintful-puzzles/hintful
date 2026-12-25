import { describe, expect, it } from "vitest";
import { CLEAR_BUTTON, clearKey, digitKeyCode, typedKeyValue } from "./key-labels.ts";

const C = (s: string) => s.charCodeAt(0);

describe("key labels", () => {
  it("types 1..9 as their digits, and past 9 as 'a','b',… (upstream `'a' + i - 9`)", () => {
    expect([1, 9, 10, 11].map(digitKeyCode)).toEqual(["1", "9", "a", "b"].map(C));
  });

  it("reads each value back from its key, in either case, and nothing past the last", () => {
    for (let v = 1; v <= 12; v++) expect(typedKeyValue(digitKeyCode(v), 12)).toBe(v);
    expect(["C", "d", "0", " "].map((k) => typedKeyValue(C(k), 12))).toEqual([
      12,
      null,
      null,
      null,
    ]);
    expect([8, 127].map((k) => typedKeyValue(k, 12))).toEqual([0, 0]);
  });

  it("uses ASCII backspace as the clear button code", () => {
    expect(CLEAR_BUTTON).toBe(8);
    expect(clearKey).toEqual({ button: 8, label: "Clear" });
  });
});
