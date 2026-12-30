import { describe, expect, it } from "vitest";
import type { Color } from "../contract/types.ts";
import { mkhighlight, mkhighlightSpecific } from "./color-mkhighlight.ts";
import { darkValue, token } from "./color-token.ts";
import { BOARD } from "./palette.ts";

/** Boards a whole step from white. */
const MID_RANGE_BACKGROUNDS: [string, Color][] = [
  ["mid gray", [0.5, 0.5, 0.5]],
  ["typical dark host background", [0.13, 0.14, 0.16]],
  ["saturated color", [0.2, 0.4, 0.8]],
];

/** Boards within a step of white. */
const EXTREME_BACKGROUNDS: [string, Color][] = [
  ["a near white", [0.9, 0.9, 0.92]],
  ["the paper", BOARD],
];

const ALL_BACKGROUNDS = [...MID_RANGE_BACKGROUNDS, ...EXTREME_BACKGROUNDS];

describe("mkhighlight", () => {
  it.each(ALL_BACKGROUNDS)("leaves the board where it is on %s", (_name, bg) => {
    // The very array, so a board's authored dark value goes with it.
    expect(mkhighlight(bg).background).toBe(bg);
  });

  it.each(MID_RANGE_BACKGROUNDS)("steps each edge by K on %s", (_name, bg) => {
    const { highlight, lowlight } = mkhighlight(bg);
    const step = (c: Color) => Math.hypot(...c.map((v, i) => v - bg[i]));
    const K = Math.sqrt(3) / 6;
    expect(step(lowlight)).toBeCloseTo(Math.min(K, Math.hypot(...bg)), 9);
    expect(step(highlight)).toBeCloseTo(K, 9);
  });

  it("keeps the lowlight's whole step on the paper, where the highlight has little", () => {
    const { highlight, lowlight } = mkhighlight(BOARD);
    expect(highlight).toEqual([1, 1, 1]);
    expect(Math.hypot(...lowlight.map((v, i) => v - BOARD[i]))).toBeCloseTo(
      Math.sqrt(3) / 6,
      9,
    );
  });

  it("saturates the highlight to pure white on light backgrounds (upstream misc.c)", () => {
    for (const [, bg] of [
      ["pure white", [1, 1, 1]],
      ["typical light host background", [0.9, 0.9, 0.92]],
    ] as [string, Color][]) {
      expect(mkhighlight(bg).highlight).toEqual([1, 1, 1]);
    }
  });

  it("saturates the lowlight to pure black on a pure-black background (upstream misc.c)", () => {
    const { lowlight } = mkhighlight([0, 0, 0]);
    expect(lowlight[0]).toBeCloseTo(0, 12);
    expect(lowlight[1]).toBeCloseTo(0, 12);
    expect(lowlight[2]).toBeCloseTo(0, 12);
  });

  it.each(ALL_BACKGROUNDS)(
    "keeps highlight brighter and lowlight darker than the background on %s",
    (_name, bg) => {
      const { background, highlight, lowlight } = mkhighlight(bg);
      const luma = (c: Color) => c[0] + c[1] + c[2];
      expect(luma(highlight)).toBeGreaterThan(luma(background));
      expect(luma(lowlight)).toBeLessThan(luma(background));
    },
  );

  it.each(ALL_BACKGROUNDS)("stays in gamut on %s", (_name, bg) => {
    const { background, highlight, lowlight } = mkhighlight(bg);
    for (const c of [background, highlight, lowlight]) {
      for (const channel of c) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("mkhighlightSpecific", () => {
  // Two fixed bases: a near-white COL_0 (0.95 gray) and a dark COL_1 (0.2
  // gray). The near-white base is the case the existing mkhighlight helper
  // can't reproduce — it must shift the base itself.
  const COL_0: Color = [0.95, 0.95, 0.95];
  const COL_1: Color = [0.2, 0.2, 0.2];

  it("extrapolates a near-white base away from white and saturates the highlight", () => {
    const { base, highlight } = mkhighlightSpecific(COL_0);
    // Highlight saturates to pure white (the base was within K of white).
    expect(highlight).toEqual([1, 1, 1]);
    // The base is pushed darker so highlight/lowlight stay in gamut.
    expect(base[0]).toBeLessThan(COL_0[0]);
    expect(base[0]).toBeCloseTo(1 - Math.sqrt(3) / 6 / Math.sqrt(3), 6);
  });

  it("hands a base's authored dark value on to the trio built from it", () => {
    // A pinned tile must not invert. The base carries that decision as a token
    // and the trio derived from it must carry it too, or the pieces are three
    // untagged arrays adapted by calculation.
    const pinned = token([0.2, 0.2, 0.2], [0.2, 0.2, 0.2]);
    const trio = mkhighlightSpecific(pinned);
    const plain = mkhighlightSpecific([0.2, 0.2, 0.2]);
    expect([...trio.base]).toEqual([...plain.base]);
    expect(darkValue(trio.base)).toEqual(plain.base);
    expect(darkValue(trio.highlight)).toEqual(plain.highlight);
    expect(darkValue(trio.lowlight)).toEqual(plain.lowlight);
    // A base with no dark value hands on none: the trio stays calculable.
    expect(darkValue(plain.highlight)).toBeNull();
  });

  it("does not shift a base comfortably inside the gamut (dark COL_1)", () => {
    const { base, highlight, lowlight } = mkhighlightSpecific(COL_1);
    expect(base).toEqual(COL_1);
    const luma = (c: Color) => c[0] + c[1] + c[2];
    expect(luma(highlight)).toBeGreaterThan(luma(base));
    expect(luma(lowlight)).toBeLessThan(luma(base));
  });

  it.each([
    ["near-white", COL_0],
    ["dark", COL_1],
    ["mid gray", [0.5, 0.5, 0.5] as Color],
  ])("stays in gamut for the %s base", (_name, base) => {
    const r = mkhighlightSpecific(base);
    for (const c of [r.base, r.highlight, r.lowlight]) {
      for (const channel of c) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
  });

  it("equals mkhighlight on a mid-gray base modulo the base-vs-background shift", () => {
    // For a mid-gray base neither pass shifts, so specific's highlight/lowlight
    // match mkhighlight's (which also doesn't shift mid gray).
    const gray: Color = [0.5, 0.5, 0.5];
    const spec = mkhighlightSpecific(gray);
    const full = mkhighlight(gray);
    expect(spec.base).toEqual(gray);
    expect(spec.highlight).toEqual(full.highlight);
    expect(spec.lowlight).toEqual(full.lowlight);
  });
});
