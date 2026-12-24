import { describe, expect, it } from "vitest";
import {
  lengthTo,
  lineDist2,
  passed,
  pointAlong,
  segDist2,
  segmentsCross,
  segmentsTouch,
} from "./plane.ts";

const at = (x: number, y: number) => ({ x, y });
/** Right 3, then down 4. */
const BENT = [at(0, 0), at(3, 0), at(3, 4)];

describe("distance to a segment and a line", () => {
  it("is to the nearer end past it, and across beside it", () => {
    expect(segDist2(at(5, 0), at(0, 0), at(2, 0))).toBe(9);
    expect(segDist2(at(1, 2), at(0, 0), at(2, 0))).toBe(4);
    expect(segDist2(at(3, 4), at(0, 0), at(0, 0))).toBe(25);
  });

  it("is to the nearest stretch of a line", () => {
    expect(lineDist2(at(5, 3), BENT)).toBe(4);
    expect(lineDist2(at(3, 4), [at(0, 0)])).toBe(25);
  });
});

describe("two segments", () => {
  const across = [at(0, 0), at(4, 0)] as const;
  it("cross inside both", () => {
    expect(segmentsCross(...across, at(2, -1), at(2, 1))).toBe(true);
    expect(segmentsCross(...across, at(5, -1), at(5, 1))).toBe(false);
  });

  it("touch, and do not cross, at an end or along each other", () => {
    for (const [c, d] of [
      [at(2, 0), at(2, 1)],
      [at(3, 0), at(6, 0)],
    ]) {
      expect(segmentsCross(...across, c, d)).toBe(false);
      expect(segmentsTouch(...across, c, d)).toBe(true);
    }
    expect(segmentsTouch(...across, at(5, 0), at(6, 0))).toBe(false);
  });
});

describe("along a line, by length", () => {
  it("measures it, whole and to a place on it", () => {
    expect(lengthTo(BENT)).toBe(7);
    expect(lengthTo(BENT, 1.5)).toBe(5);
  });

  it("finds a point round a bend, and its ends", () => {
    expect(pointAlong(BENT, 5 / 7)).toEqual(at(3, 2));
    expect(pointAlong(BENT, 0)).toEqual(at(0, 0));
    expect(pointAlong(BENT, 1)).toEqual(at(3, 4));
    expect(pointAlong([at(1, 1), at(1, 1)], 0.5)).toEqual(at(1, 1));
  });
});

describe("a pointer's way", () => {
  it("ends where the pointer is, no step over 3", () => {
    const way = passed(at(0, 0), at(10, 0));
    expect(way).toEqual([at(2.5, 0), at(5, 0), at(7.5, 0), at(10, 0)]);
    expect(passed(at(1, 1), at(1, 1))).toEqual([at(1, 1)]);
  });
});
