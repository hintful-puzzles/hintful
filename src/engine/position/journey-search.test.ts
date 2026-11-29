/**
 * The search for the fewest journeys, on the `hauling` fixture, compared with
 * its rules on whole positions.
 */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import type { PositionRules } from "../solve/position-runtime.ts";
import { byRules, bySearch } from "../testing/journey-rules.ts";
import type { CarryingMove } from "./journey.ts";
import { journeySearch, type SearchBounds } from "./journey-search.ts";

const CARRYING: CarryingMove = hauling.play.gesture;

type Rules = PositionRules<hauling.Position, hauling.Move>;

/** A board of rows: a crate's digit, `#` a wall and `.` an empty square. */
function board(...rows: string[]) {
  const squares = [...rows.join("")];
  const sp = describedSpace(hauling.units, rows[0].length, rows.length);
  const position: hauling.Position = {
    wall: Int32Array.from(squares, (c) => (c === "#" ? 1 : 0)),
    crate: Int32Array.from(squares, (c) => (c === "#" || c === "." ? 0 : Number(c))),
  };
  const rules: Rules = hauling.rules(sp, {}, []);
  return { sp, rules, position };
}

const search = (
  { sp, rules, position }: ReturnType<typeof board>,
  bounds: SearchBounds = { budget: 1000 },
) => journeySearch(CARRYING, 1, rules, sp, position).fewest(position, bounds);

const ROOMS: readonly (readonly [string, readonly string[]])[] = [
  ["nothing in the way", ["1..", "..."]],
  ["one crate in the way", ["12.", "#..", "#.."]],
  ["two crates of one shape to change places", ["1.2", "3..", "..."]],
  ["long and bent crates round a wall", ["1122", "3.#2", "33..", "...."]],
  ["a crate too wide to turn", ["11.", "##.", "##."]],
  ["no crate that can move", ["12", "34"]],
  ["two crates whose cells differ by as much across an edge", ["1.2", "23.", "..3"]],
];

describe("the fewest journeys that finish a board", () => {
  it.each(ROOMS)("are what the rules find with %s", (_, rows) => {
    const { sp, rules, position } = board(...rows);
    expect(bySearch(CARRYING, 1, rules, sp, position)).toEqual(
      byRules(CARRYING, 1, rules, sp, position),
    );
  });

  it("are compared on boards that finish and boards that cannot", () => {
    const fewest = ROOMS.map(([, rows]) => {
      const { sp, rules, position } = board(...rows);
      return byRules(CARRYING, 1, rules, sp, position).fewest;
    });
    expect(fewest).toContain(null);
    expect(Math.max(...fewest.map((n) => n ?? 0))).toBeGreaterThan(1);
  });

  it("differ from what rules that read another piece find", () => {
    // A crate moves only while crate 2 stands in the first row.
    const { sp, rules, position } = board("12.", "...");
    const reading: Rules = {
      ...rules,
      legal: (p, m) => rules.legal(p, m) && p.crate.indexOf(2) < sp.w,
    };
    expect(bySearch(CARRYING, 1, reading, sp, position)).not.toEqual(
      byRules(CARRYING, 1, reading, sp, position),
    );
  });

  it("are none on a finished board", () => {
    expect(search(board("..", ".1"))).toMatchObject({ kind: "found", line: [] });
  });

  it("are a line from the first journey to the last", () => {
    expect(search(board("12.", "#.."))).toMatchObject({
      kind: "found",
      line: [expect.anything(), { hold: 0, to: 5 }],
    });
  });

  it("are out of reach past the limit, and found at it", () => {
    const two = board("12.", "#..");
    expect(search(two, { budget: 1000, limit: 1 }).kind).toBe("out-of-reach");
    expect(search(two, { budget: 1000, limit: 2 }).kind).toBe("found");
  });

  it("are out of reach past the budget, and none where every position is kept", () => {
    // Crate 1 on three squares of its row, and nowhere else.
    const row = board("1..", "###");
    const { positions } = search(row);
    expect(positions).toBe(3);
    expect(search(row, { budget: 3 })).toEqual({ kind: "lost", positions: 3 });
    expect(search(row, { budget: 2 })).toEqual({ kind: "out-of-reach", positions: 2 });
  });

  it("ask the rules once of each shape and place, whatever boards are searched", () => {
    const { sp, rules, position } = board("1.2", "3..", "...");
    let asked = 0;
    const counting: Rules = {
      ...rules,
      legal: (p, m) => {
        asked++;
        return rules.legal(p, m);
      },
    };
    const find = journeySearch(CARRYING, 1, counting, sp, position).fewest;
    find(position, { budget: 10_000 });
    const first = asked;
    // Every square has been asked of crate 1 and of one single crate at most.
    const neighbors = sp.cells.reduce((n, c) => n + sp.adj4[c].length, 0);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(2 * neighbors);
    find(position, { budget: 10_000 });
    expect(asked).toBe(first);
  });
});

describe("a position furthest from finishing", () => {
  const furthest = (
    { sp, rules, position }: ReturnType<typeof board>,
    bounds: SearchBounds = { budget: 1000 },
  ) => journeySearch(CARRYING, 1, rules, sp, position).furthest(position, bounds);

  it("is as far as any the start reaches, by the rules", () => {
    const room = board("12.", "#..", "#..");
    const { sp, rules, position } = room;
    // Every position the rules reach, and how far each is.
    const reached = new Map([[position.crate.join(), position]]);
    for (const p of reached.values())
      for (const m of rules.moves(p)) {
        const q = rules.play(p, m);
        if (!reached.has(q.crate.join())) reached.set(q.crate.join(), q);
      }
    const far = [...reached.values()].map(
      (p) => byRules(CARRYING, 1, rules, sp, p).fewest ?? 0,
    );
    const found = furthest(room);
    expect(found?.journeys).toBe(Math.max(...far));
    expect(found?.journeys).toBeGreaterThan(1);
    expect(found && reached.has(found.position.crate.join())).toBe(true);
    expect(found && byRules(CARRYING, 1, rules, sp, found.position).fewest).toBe(
      found?.journeys,
    );
  });

  it("is within the limit", () => {
    const room = board("12.", "#..", "#..");
    expect(furthest(room, { budget: 1000, limit: 1 })?.journeys).toBe(1);
  });

  it("is none where nothing finishes, or past the budget", () => {
    expect(furthest(board("12", "34"))).toBeNull();
    const row = board("1..", "##.");
    expect(furthest(row, { budget: 4 })).not.toBeNull();
    expect(furthest(row, { budget: 3 })).toBeNull();
  });
});
