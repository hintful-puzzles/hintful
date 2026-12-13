/** A walk from the left edge to the bottom edge through every line. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { rimWalk } from "./rim-walk.ts";

/** Whether some 1 stands at either end of `lines` or beside another. */
const lonely = (lines: ArrayLike<number>): boolean =>
  Array.from(lines).some(
    (n, i) => n === 1 && (i === 0 || i === lines.length - 1 || lines[i - 1] === 1),
  );

const walks = (spread: boolean) =>
  Array.from({ length: 200 }, (_, seed) =>
    rimWalk(6, 5, randomNew(`rim-${seed}`), spread),
  );

describe("a walk from rim to rim", () => {
  it("steps square to square, each once, from the left to the bottom", () => {
    for (const { path, lines } of walks(false)) {
      expect(path[0] % 6).toBe(0);
      expect(Math.floor(path[path.length - 1] / 6)).toBe(4);
      expect(new Set(path).size).toBe(path.length);
      for (let k = 1; k < path.length; k++) {
        const [a, b] = [path[k - 1], path[k]];
        const beside =
          Math.abs(a - b) === 6 ||
          (Math.abs(a - b) === 1 && a - (a % 6) === b - (b % 6));
        expect(beside).toBe(true);
      }
      const counted = new Array(11).fill(0);
      for (const c of path) {
        counted[c % 6]++;
        counted[6 + Math.floor(c / 6)]++;
      }
      expect([...lines]).toEqual(counted);
      expect(counted.every((n) => n > 0)).toBe(true);
    }
  });

  it("bends a spread walk until no 1 ends the numbers or neighbors another", () => {
    expect(walks(false).filter((w) => lonely(w.lines)).length).toBeGreaterThan(20);
    expect(walks(true).filter((w) => lonely(w.lines))).toEqual([]);
  });
});
