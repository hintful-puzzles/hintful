/**
 * A walk's order where a technique states where it is asked
 * (`CompiledEntry.asked`): one of each, on a row of squares each filled by one
 * firing.
 */
import { describe, expect, it } from "vitest";
import { CellMarks } from "./cell-marks.ts";
import {
  describedSpace,
  type Fire,
  type GridSpace,
  type Marks,
  PLACE,
} from "./describe-runtime.ts";
import { compiledRung, type LadderEntry, TIERS } from "./ladder-runtime.ts";
import { type Among, ladderWalk, type Taken } from "./ladder-walk.ts";

/** A technique that places 1 in each of `squares`, the first open one a call. */
const filling = (
  id: string,
  squares: readonly number[],
  asked?: "first" | "last",
): LadderEntry => ({
  id,
  name: id,
  tier: 0,
  ...(asked === undefined ? {} : { asked }),
  run: compiledRung(
    (b: Marks, _sp: GridSpace, _cl: null, fire: Fire<object> | null): number => {
      let made = 0;
      for (const at of squares) {
        if (b.grid[at] !== 0) continue;
        if (fire === null) b.placeAt(at, 1);
        else fire({}, [PLACE, at, 1]);
        made++;
        if (fire === null) break;
      }
      return made;
    },
    null,
  ),
});

/** The order a walk of `entries` takes them in, each firing reading its own
 * square and the one before it, so a firing beside the last continues it. */
const orderOf = (entries: readonly LadderEntry[]): string[] => {
  const m = new CellMarks(describedSpace([], 6, 1), 0b110, new Uint8Array(6));
  const walk = ladderWalk(m, entries, { [TIERS]: 0 }, (taken) => [
    taken.facts[1] - 1,
    taken.facts[1],
  ]);
  const order: string[] = [];
  for (;;) {
    const taken = walk.next();
    if (taken === null || taken === "contradiction") return order;
    order.push(`${taken.entry.id}${taken.facts[1]}`);
    if (order.length > 6) throw new Error("the walk runs on");
  }
};

describe("where a walk asks a technique", () => {
  const far = filling("far", [0, 4]);

  it("takes what continues its latest step where nothing is stated", () => {
    expect(orderOf([far, filling("near", [1])])).toEqual(["far0", "near1", "far4"]);
  });

  it("asks one stated last only once every technique before it has nothing", () => {
    expect(orderOf([far, filling("near", [1], "last")])).toEqual([
      "far0",
      "far4",
      "near1",
    ]);
  });

  it("asks nothing after one stated first while it has something", () => {
    // Square 2 continues from square 1 and square 5 does not, so only the
    // statement keeps the walk at the first technique.
    const beside = filling("beside", [2]);
    expect(orderOf([filling("near", [1, 5]), beside])).toEqual([
      "near1",
      "beside2",
      "near5",
    ]);
    expect(orderOf([filling("near", [1, 5], "first"), beside])).toEqual([
      "near1",
      "near5",
      "beside2",
    ]);
  });
});

describe("a walk among the firings of an earlier one", () => {
  const ladder = [filling("a", [0]), filling("b", [1]), filling("c", [4])];
  const walked = (among?: (all: readonly Taken[]) => Among<Taken>): Taken[] => {
    const over = (roles: { among?: Among<Taken> }): Taken[] => {
      const m = new CellMarks(describedSpace([], 6, 1), 0b110, new Uint8Array(6));
      const walk = ladderWalk(m, ladder, { [TIERS]: 0 }, (t) => [t.facts[1]], roles);
      const out: Taken[] = [];
      for (let t = walk.next(); t !== null && t !== "contradiction"; t = walk.next())
        out.push(t);
      return out;
    };
    const all = over({});
    return among === undefined ? all : over({ among: among(all) });
  };
  const ids = (taken: readonly Taken[]) => taken.map((t) => t.entry.id);

  it("takes those and no other, and stops once the marks hold them", () => {
    expect(ids(walked())).toEqual(["a", "b", "c"]);
    expect(
      ids(walked((all) => ({ firings: [all[0], all[2]], inOrder: false }))),
    ).toEqual(["a", "c"]);
  });

  it("takes them in the order listed where it is told to", () => {
    expect(
      ids(walked((all) => ({ firings: [all[2], all[0]], inOrder: true }))),
    ).toEqual(["c", "a"]);
  });
});
