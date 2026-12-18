/**
 * The decimal digit fact. That no game restates it is a rule about source
 * (`scripts/checks/source-rules/digit-restatements.ts`).
 */
import { describe, expect, it } from "vitest";
import { digitOf } from "../input/pointer.ts";
import { digitValue, isDigit, parseLeadingInt } from "./decimal.ts";
import { c2n } from "./desc-alphabet.ts";

describe("isDigit / digitValue", () => {
  it("accepts exactly the ten digit characters", () => {
    let accepted = 0;
    for (let code = 0; code < 128; code++) {
      const ch = String.fromCharCode(code);
      if (!isDigit(ch)) {
        expect(digitValue(ch), JSON.stringify(ch)).toBeNull();
        continue;
      }
      accepted++;
      expect(digitValue(ch), JSON.stringify(ch)).toBe(Number(ch));
    }
    expect(accepted).toBe(10);
    // An empty string is a character that is not a digit, not an error.
    expect(isDigit("")).toBe(false);
    expect(digitValue("")).toBeNull();
  });

  it("agrees with the desc alphabet and the key map on every digit", () => {
    // Three spellings of one fact — a character, a desc character, a key —
    // held equal so the fact cannot fork between layers.
    for (let n = 0; n <= 9; n++) {
      const ch = String(n);
      expect(digitValue(ch)).toBe(n);
      expect(c2n(ch)).toBe(n);
      expect(digitOf(ch.charCodeAt(0))).toBe(n);
    }
  });
});

describe("parseLeadingInt", () => {
  it("parses a WxH param string in two hops", () => {
    const a = parseLeadingInt("10x7", 0);
    expect(a).toEqual({ value: 10, next: 2 });
    const b = parseLeadingInt("10x7", a.next + 1);
    expect(b).toEqual({ value: 7, next: 4 });
  });

  it("returns 0 with no advance on a non-digit, matching atoi", () => {
    // `next === start` is how a caller tells "no number here" from "zero".
    expect(parseLeadingInt("dn", 0)).toEqual({ value: 0, next: 0 });
    expect(parseLeadingInt("0,", 0)).toEqual({ value: 0, next: 1 });
  });

  it("stops at the first non-digit", () => {
    expect(parseLeadingInt("7x7dn", 2)).toEqual({ value: 7, next: 3 });
  });

  it("handles a digit run extending to the end of the string", () => {
    expect(parseLeadingInt("123", 0)).toEqual({ value: 123, next: 3 });
  });

  it("starts past the end without throwing", () => {
    expect(parseLeadingInt("12", 5)).toEqual({ value: 0, next: 5 });
  });
});
