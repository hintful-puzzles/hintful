import { describe, expect, it } from "vitest";
import * as path from "../../generated/games/path/path.compiled.ts";
import { game as pathGame } from "../../generated/games/path/path.game.ts";
import * as seismic from "../../generated/games/seismic/seismic.compiled.ts";
import { fillGame } from "../fill/game.ts";
import { marksOf } from "../fill/solving.ts";
import { randomNew } from "../random/index.ts";
import { seeded } from "../testing/dealt.ts";
import {
  MARK,
  PLACE,
  RELATE,
  relationKey,
  STRIKE,
  STRIKE_EDGE,
} from "./describe-runtime.ts";
import { FactGraph, placeNotes, readsOf } from "./fact-graph.ts";
import { TIERS } from "./ladder-runtime.ts";
import { ladderWalk } from "./ladder-walk.ts";

/** A Path ruleset board, 7x7 at Normal. */
const PATH = { w: 7, h: 7, diff: path.TIER.normal, sizes: { ruleset: 0 } };

const reads = (cells: number[], edges: number[] = []) => ({ cells, edges });

describe("a placing hook's facts", () => {
  it("are a firing of their own, resting on the placed cell, with the value struck", () => {
    const game = fillGame("seismic", seismic);
    let hooks = 0;
    for (const seed of ["a", "b", "c"]) {
      const p = { w: 6, h: 6, mode: 0, diff: seismic.TIER.easy };
      const state = seeded(game, p, `h${seed}`).state;
      const { marks, entries } = marksOf(seismic, state);
      // Every number noted, so a placement has notes to strike.
      marks.cands.fill(marks.domain);
      const walk = ladderWalk(marks, entries, { [TIERS]: p.diff }, () => []);
      while (walk.next() !== null);
      const { graph } = walk;
      for (const f of graph.facts) {
        if (f.kind !== STRIKE || f.parents === null) continue;
        // A strike made by a placement rests on the fact placing the cell.
        const placed = f.parents
          .map((id) => graph.facts[id])
          .filter((q) => q.kind === PLACE);
        if (placed.length === 0) continue;
        hooks++;
        expect(graph.restsOn(f.id).facts.some((q) => q.kind === PLACE)).toBe(true);
        // The hook's firing is not the placement's own.
        expect(placed.every((q) => q.firing < f.firing)).toBe(true);
      }
    }
    // Three boards of six squares a side place dozens of numbers.
    expect(hooks).toBeGreaterThan(20);
  });
});

describe("what a fact rests on", () => {
  it("is the facts about what its firing read, transitively, and the elements no fact made", () => {
    const g = new FactGraph();
    // Firing 0 reads cell 9 (a root) and strikes cell 1.
    const [a] = g.record([STRIKE, 1, 0], reads([9]));
    // Firing 1 reads cell 1 and places cell 2.
    const [b] = g.record([PLACE, 2, 1], reads([1]));
    // Firing 2 reads cell 2 and edge 5, and strikes cell 3 and edge 6.
    const [c, d] = g.record([STRIKE, 3, 0, STRIKE_EDGE, 6, 1], reads([2], [5]));
    // Firing 3 reads cell 7, which nothing made.
    const [e] = g.record([PLACE, 4, 1], reads([7]));
    expect(g.facts[c].parents).toEqual([b]);
    expect(g.facts[d].parents).toEqual([b]);

    const rests = g.restsOn(c);
    expect(rests.facts.map((f) => f.id)).toEqual([a, b]);
    expect(rests.roots).toEqual({ cells: [9], edges: [5], relations: [] });
    expect(rests.complete).toBe(true);
    // A firing that reads the element it then strikes read it as the board
    // showed it: a root, not its own fact.
    const [f] = g.record([STRIKE, 8, 0], reads([8]));
    expect(g.restsOn(f).roots.cells).toEqual([8]);
    // The unrelated firing rests on nothing the walk made.
    expect(g.restsOn(e)).toMatchObject({ facts: [], roots: { cells: [7] } });
    // From any position: a fact earlier in the walk answers as it did.
    expect(g.restsOn(b).facts.map((f) => f.id)).toEqual([a]);
  });

  it("takes every earlier fact about an element a firing read, and none made after", () => {
    const g = new FactGraph();
    const [s1] = g.record([STRIKE, 1, 0], reads([]));
    const [s2] = g.record([STRIKE, 1, 1], reads([]));
    const [p] = g.record([PLACE, 2, 1], reads([1]));
    g.record([STRIKE, 1, 2], reads([]));
    expect(g.facts[p].parents).toEqual([s1, s2]);
  });

  it("rests on the facts that related two edges, either way round, and on a relation no fact made", () => {
    const g = new FactGraph();
    // Firing 0 relates edges 3 and 7 as opposites (4·7 + 2).
    const [r] = g.record([RELATE, 3, 4 * 7 + 2], reads([]));
    expect(g.facts[r]).toMatchObject({
      value: 2,
      about: { space: "relations", at: relationKey(7, 3) },
    });
    // Firing 1 uses that relation, and one the walk began with.
    const [p] = g.record([PLACE, 5, 1], {
      cells: [],
      edges: [],
      relations: [relationKey(7, 3), relationKey(1, 2)],
    });
    expect(g.facts[p].parents).toEqual([r]);
    expect(g.restsOn(p)).toMatchObject({
      facts: [{ id: r }],
      roots: { relations: [relationKey(1, 2)] },
      complete: true,
    });
    // A relation made by a firing that reported no reads is no complete answer.
    const [q] = g.record([RELATE, 8, 4 * 9 + 1], null);
    const [s] = g.record([PLACE, 6, 1], {
      cells: [],
      edges: [],
      relations: [relationKey(8, 9)],
    });
    expect(g.facts[q].parents).toBeNull();
    expect(g.restsOn(s).complete).toBe(false);
  });

  it("rests on one struck value of an edge mark where a firing reads only that, and on a value no fact struck as a root", () => {
    const g = new FactGraph();
    // Edge 4's candidates 0 and 2 are struck by firings of their own.
    const [zero] = g.record([STRIKE_EDGE, 4, 0], reads([]));
    const [two] = g.record([STRIKE_EDGE, 4, 2], reads([]));
    const [p] = g.record([PLACE, 9, 1], {
      cells: [],
      edges: [],
      edgeValues: [
        [4, 2],
        [5, 0],
      ],
    });
    // Reading the whole mark would have taken `zero` too.
    expect(g.facts[p].parents).toEqual([two]);
    expect(zero).not.toBe(two);
    expect(g.restsOn(p)).toMatchObject({
      facts: [{ id: two }],
      roots: { edges: [5] },
      complete: true,
    });
  });

  it("rests each fact of a firing on its own reads where the firing gives one for each", () => {
    const g = new FactGraph();
    const [a] = g.record([STRIKE_EDGE, 1, 0], reads([]));
    const [b] = g.record([STRIKE_EDGE, 2, 0], reads([]));
    // One firing strikes edges 5 and 6, each resting on a different edge.
    const [x, y] = g.record(
      [STRIKE_EDGE, 5, 2, STRIKE_EDGE, 6, 2],
      [reads([], [1]), reads([], [2, 3])],
    );
    expect(g.facts[x].parents).toEqual([a]);
    expect(g.facts[y].parents).toEqual([b]);
    expect(g.restsOn(x)).toMatchObject({ facts: [{ id: a }], roots: { edges: [] } });
    expect(g.restsOn(y)).toMatchObject({ facts: [{ id: b }], roots: { edges: [3] } });
    expect(g.facts[x].firing).toBe(g.facts[y].firing);
  });

  it("says it is not complete where a firing reported no reads", () => {
    const g = new FactGraph();
    const [a] = g.record([STRIKE, 1, 0], null);
    const [b] = g.record([PLACE, 2, 1], reads([1]));
    expect(g.restsOn(b)).toMatchObject({ complete: false });
    expect(g.facts[a].parents).toBeNull();
  });

  it("rests, on Path's walk, on facts about elements the firing read", () => {
    let checked = 0;
    let withParents = 0;
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const desc = pathGame.newDesc(PATH, randomNew(`g${seed}`)).desc;
      const { marks, entries } = marksOf(path, pathGame.newState(PATH, desc));
      const walk = ladderWalk(marks, entries, { [TIERS]: 99 }, () => []);
      const firingReads = new Map<number, ReturnType<typeof readsOf>>();
      for (;;) {
        const before = walk.graph.facts.length;
        const taken = walk.next();
        if (taken === null || taken === "contradiction") break;
        firingReads.set(walk.graph.facts[before].firing, readsOf(taken));
      }
      for (const f of walk.graph.facts) {
        const r = firingReads.get(f.firing) ?? null;
        // A parent is earlier, and about an element the firing read.
        if (f.parents === null) {
          expect(r).toBeNull();
          continue;
        }
        expect(r).not.toBeNull();
        for (const id of f.parents) {
          const parent = walk.graph.facts[id];
          expect(parent.firing).toBeLessThan(f.firing);
          expect(parent.about?.space).toBe("cells");
          expect(r?.cells).toContain(parent.about?.at);
          withParents++;
        }
        checked++;
      }
    }
    // What the check looked at: lineBreaks fired, and with parents.
    expect(checked).toBeGreaterThan(5);
    expect(withParents).toBeGreaterThan(0);
  });

  it("rests, where the game says what a firing cites, on that and not on what the formula read", () => {
    const walkWith = (citing?: () => ReturnType<typeof reads> | null) => {
      const desc = pathGame.newDesc(PATH, randomNew("g1")).desc;
      const { marks, entries } = marksOf(path, pathGame.newState(PATH, desc));
      const walk = ladderWalk(marks, entries, { [TIERS]: 99 }, () => [], { citing });
      while (true) {
        const taken = walk.next();
        if (taken === null || taken === "contradiction") break;
      }
      return walk.graph.facts;
    };
    const plain = walkWith();
    // Without the hook some fact rests on an earlier one; with a hook that
    // cites nothing none does, and with `null` the walk is as it was.
    expect(plain.some((f) => (f.parents?.length ?? 0) > 0)).toBe(true);
    expect(walkWith(() => reads([])).every((f) => (f.parents?.length ?? 0) === 0)).toBe(
      true,
    );
    expect(walkWith(() => null).map((f) => f.parents)).toEqual(
      plain.map((f) => f.parents),
    );
  });
});

describe("where the notes go", () => {
  // A MARK fact is a note (the player cannot see it); a PLACE is a step.
  const isNote = (f: { kind: number }) => f.kind === MARK;

  /** Firing 0: note on cell 1 (reads 10). 1: note on cell 2 (reads 1).
   * 2: note on cell 3, cited by nothing. 3: step reading cell 1.
   * 4: step reading cell 2, whose note rests on the note of cell 1. */
  const walk = () => {
    const g = new FactGraph();
    g.record([MARK, 1, 0], reads([10]));
    g.record([MARK, 2, 0], reads([1]));
    g.record([MARK, 3, 0], reads([10]));
    g.record([PLACE, 20, 1], reads([1]));
    g.record([PLACE, 21, 1], reads([2]));
    return g;
  };

  it("puts a note before its first consumer, in firing order, and none that nothing cites", () => {
    const { steps, before } = placeNotes(walk(), { isNote });
    expect(steps).toEqual([3, 4]);
    // Note 0 is cited by step 3; note 1 (resting on 0) by step 4; note 2 by none.
    expect(before).toEqual([[0], [1]]);
  });

  it("places a note ahead of the note that rests on it, even when the first consumer is later", () => {
    const g = new FactGraph();
    g.record([MARK, 1, 0], reads([10]));
    g.record([MARK, 2, 0], reads([1]));
    g.record([PLACE, 20, 1], reads([30]));
    g.record([PLACE, 21, 1], reads([2]));
    expect(placeNotes(g, { isNote }).before).toEqual([[], [0, 1]]);
  });

  it("puts an expired note at its own tick, with the notes it rests on", () => {
    const g = new FactGraph();
    g.record([MARK, 1, 0], reads([10]));
    g.record([MARK, 2, 0], reads([1]));
    g.record([PLACE, 20, 1], reads([30]));
    g.record([PLACE, 21, 1], reads([2]));
    g.record([PLACE, 22, 1], reads([2]));
    const { before } = placeNotes(g, { isNote, expired: (note) => note === 1 });
    expect(before).toEqual([[0, 1], [], []]);
  });

  it("puts an expired note as late as its sentence holds, counting from its own tick", () => {
    const g = new FactGraph();
    g.record([MARK, 1, 0], reads([10]));
    g.record([MARK, 2, 0], reads([1]));
    g.record([PLACE, 20, 1], reads([30]));
    g.record([PLACE, 21, 1], reads([30]));
    g.record([PLACE, 22, 1], reads([2]));
    // Note 1 holds before the second step, and has expired by the third.
    const { steps, before } = placeNotes(g, {
      isNote,
      expired: (note, step) => note === 1 && step >= 4,
    });
    expect(steps).toEqual([2, 3, 4]);
    expect(before).toEqual([[], [0, 1], []]);
  });

  it("places only the facts a step rests on, where its firing made others", () => {
    const g = new FactGraph();
    // One firing strikes two bits of edge 1; the step reads only the second.
    g.record([STRIKE_EDGE, 1, 0, STRIKE_EDGE, 1, 2], reads([], []));
    g.record([PLACE, 20, 1], {
      cells: [],
      edges: [],
      edgeValues: [[1, 2]],
    });
    const { before } = placeNotes(g, {
      isNote: (f) => f.kind === STRIKE_EDGE,
    });
    expect(before).toEqual([[1]]);
  });
});
