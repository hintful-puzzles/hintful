/**
 * A board numbered along one path that is dealt links between its squares
 * (`play.sequence.links`), on the `winding` fixture's `Linked` boards: what
 * the deal and the ID hold, what the player can do beside a link, and what the
 * hint says of one.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { COL_ERROR } from "../../color/roles.ts";
import { UI_UPDATE } from "../../contract/game.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { NO_FLASH } from "../../render/win-wave.ts";
import { seeded } from "../../testing/dealt.ts";
import { opsOfKind, RecordingDrawing } from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../testing/render-scenario.ts";
import type { FillBoard } from "../board.ts";
import type { Edit } from "../edit.ts";
import { fillGame } from "../game.ts";
import { PATH_LINK } from "../marks.ts";
import { solveBoard } from "../solving.ts";
import { SEQUENCE_LINK, sequenceRender } from "./draw.ts";
import { sequenceHint } from "./hint.ts";
import { whyLinked, whyTurned } from "./links.ts";
import { readPath } from "./premises.ts";
import { runRoutes, runsOf } from "./runs.ts";
import { joinSlot, positionsOf, sequenceFacts } from "./sequence.ts";

const game = fillGame("winding", stepping);
const planner = sequenceHint(stepping, stepping.play.sequence);
const TS = 40;

const boardOf = (params: string, desc: string): FillBoard =>
  game.newState(game.decodeParams(params), desc);

/** A 4x4 board, corners included, with `desc`'s numbers and the links it
 * writes after its comma. */
const linked = (desc: string): FillBoard => boardOf("4x4mCKde", desc);
/** 1 on the first square, linked to the next, which is linked to the third. */
const CHAIN = "1o,2zn";

const read = (board: FillBoard) => {
  const f = sequenceFacts(stepping, board);
  return readPath(f, board.values, positionsOf(board.values, f));
};

const textsOf = (board: FillBoard): string[] => {
  const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
  draw(board, dr);
  return opsOfKind(dr.ops, "text").map((t) => t.text);
};

function draw(board: FillBoard, dr: RecordingDrawing): void {
  game.redraw(dr, game.newDrawState(board, TS), {
    prev: null,
    state: board,
    dir: 1,
    ui: game.newUi(board),
    animTime: 0,
    flash: NO_FLASH,
  });
}

/** `from` played by the pointer. */
function play(from: FillBoard) {
  let board = from;
  const ui = game.newUi(board);
  const ds = game.newDrawState(board, TS);
  const layout = sequenceRender(stepping).layout(board, TS);
  const moves: Edit[] = [];
  const send = (c: number, button: number): void => {
    const m = layout.center(c);
    const p = { x: Math.round(m.x), y: Math.round(m.y) };
    const made = game.interpretMove(board, ui, ds, p, button);
    if (made === null || made === UI_UPDATE) return;
    const next = game.executeMove(board, made as Edit);
    game.changedState?.(ui, board, next);
    board = next;
    moves.push(made as Edit);
  };
  return {
    moves,
    board: () => board,
    tap(c: number) {
      send(c, LEFT_BUTTON);
      send(c, LEFT_RELEASE);
    },
    right(c: number) {
      send(c, RIGHT_BUTTON);
      send(c, RIGHT_RELEASE);
    },
    drag(...cells: number[]) {
      send(cells[0], LEFT_BUTTON);
      for (const c of cells.slice(1)) send(c, LEFT_DRAG);
      send(cells[cells.length - 1], LEFT_RELEASE);
    },
  };
}

describe("links in the deal and the ID", () => {
  const seeds = ["a", "b", "c", "d"];

  it("deals some, each between a number of the answer and the next", () => {
    for (const params of ["5x5mCKdn", "5x5mSKde", "5x5mXKdn"])
      for (const seed of seeds) {
        const board = seeded(game, game.decodeParams(params), seed).state;
        const { values } = solveBoard(stepping, board, stepping.tiers.length - 1);
        const { links } = sequenceFacts(stepping, board);
        expect(links.size).toBeGreaterThan(0);
        for (const [a, b] of links.values())
          expect(Math.abs(values[a] - values[b])).toBe(1);
      }
  });

  it("deals none on a board without them, whose ID writes nothing of them", () => {
    for (const seed of seeds) {
      const { desc, state } = seeded(game, game.decodeParams("5x5mCdn"), seed);
      expect(sequenceFacts(stepping, state).links.size).toBe(0);
      expect(desc).not.toContain(",");
    }
  });

  it("refuses links in the ID of a board without them", () => {
    expect(() => boardOf("4x4mCde", CHAIN)).toThrow();
    expect(sequenceFacts(stepping, linked(CHAIN)).links.size).toBe(2);
  });

  it("keeps the numbers symmetrical, and lets the links lie as they fall", () => {
    let uneven = 0;
    for (const seed of seeds) {
      const board = seeded(game, game.decodeParams("5x5mCKdnS"), seed).state;
      const given = [...board.values].map((v) => v > 0);
      const { ties } = sequenceFacts(stepping, board);
      // The path's first number is kept with its orbit.
      expect([...given].reverse()).toEqual(given);
      if (ties.some((t, c) => t.length !== ties[24 - c].length)) uneven++;
    }
    expect(uneven).toBeGreaterThan(0);
  });
});

describe("playing beside a link", () => {
  it("offers what the links from a number count to, one way where one is left", () => {
    expect(textsOf(linked(CHAIN))).toEqual(["1", "3"]);
    // 5, linked twice over to the third square: 3 or 7.
    expect(textsOf(linked("5o,2zn"))).toEqual(["5", "3", "7"]);
    // With 4 placed elsewhere, only 7.
    expect(textsOf(linked("5o,2zn".replace("5o", "5c4k")))).toEqual(["5", "7", "4"]);
  });

  it("numbers no square, so one emptied stays empty", () => {
    const g = play(linked(CHAIN));
    g.tap(0);
    g.tap(1);
    expect([...g.board().values].slice(0, 3)).toEqual([1, 2, 0]);
    g.right(1);
    expect([...g.board().values].slice(0, 3)).toEqual([1, 0, 0]);
  });

  it("places the next number in a square that has both its links", () => {
    const g = play(linked(CHAIN));
    g.tap(0);
    g.tap(1);
    g.tap(2);
    expect([...g.board().values].slice(0, 3)).toEqual([1, 2, 3]);
  });

  it("is neither drawn over nor taken away, and a stroke goes on past it", () => {
    const g = play(linked(CHAIN));
    g.drag(1, 2);
    g.right(1);
    expect(g.moves).toEqual([]);
    g.drag(1, 2, 6);
    expect(g.moves).toEqual([{ join: [2, 6] }]);
    expect(joinSlot.of(g.board()).size).toBe(1);
  });

  it("takes no line in a square that has both its links", () => {
    const g = play(linked(CHAIN));
    g.drag(1, 5);
    expect(g.moves).toEqual([]);
  });

  it("is drawn as a bar, red where its two numbers do not follow", () => {
    const inks = (board: FillBoard) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      draw(board, dr);
      return new Set(opsOfKind(dr.ops, "line").map((l) => l.color));
    };
    const board = linked(CHAIN);
    expect(inks(board)).toContain(SEQUENCE_LINK);
    expect(inks(board)).not.toContain(COL_ERROR);
    expect(inks(game.executeMove(board, { set: [1, 5] }))).toContain(COL_ERROR);
    expect(inks(boardOf("4x4mCde", "1o"))).not.toContain(SEQUENCE_LINK);
  });
});

describe("a route keeping to the links", () => {
  /** Whether `route`, between the numbers at its ends, uses each link of its
   * squares. */
  const keeps = (ties: readonly (readonly number[])[], walk: readonly number[]) =>
    walk
      .slice(1, -1)
      .every((c, k) => ties[c].every((p) => p === walk[k] || p === walk[k + 2]));

  it("is each of the board's routes that keeps to them, and no other", () => {
    let dropped = 0;
    let kept = 0;
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const b = read(seeded(game, game.decodeParams("5x5mCKdh"), seed).state);
      for (const run of runsOf(b)) {
        if (!run.a || !run.b || run.hi - run.lo >= 5) continue;
        const { a, b: z } = run;
        const all = runRoutes(b, run, [], { limit: 5000 }) ?? [];
        const by = runRoutes(b, run, [], {
          limit: 5000,
          links: [...b.f.links.keys()],
        });
        const want = all.filter((r) => keeps(b.f.ties, [a.cell, ...r, z.cell]));
        expect(by).toEqual(want);
        dropped += all.length - want.length;
        kept += want.length;
      }
    }
    expect(kept).toBeGreaterThan(10);
    expect(dropped).toBeGreaterThan(10);
  });
});

describe("the hint on a board with links", () => {
  /** How many links `step` marks, each the board's, its numbers held to the
   * answer `values`. */
  const checked = (
    board: FillBoard,
    step: Parameters<typeof planner.keepTrack>[1],
    values: ArrayLike<number>,
  ): number => {
    const asked = stepMarks(step).of("outline", PATH_LINK);
    const { links } = sequenceFacts(stepping, board);
    for (const e of asked) expect(links.has(e)).toBe(true);
    if (step.rung !== undefined && /^(along|linked)/.test(step.rung))
      expect(asked.length, step.explanation).toBeGreaterThan(0);
    const { set = [] } = step.move as { set?: number[] };
    for (let i = 0; i < set.length; i += 2)
      expect(set[i + 1], step.explanation).toBe(values[set[i]]);
    return asked.length;
  };

  it("says why a linked square holds the number it does", () => {
    const why = (desc: string, n: number, cell: number) =>
      whyLinked(read(linked(desc)), n, cell)?.why;
    expect(why(CHAIN, 2, 1)).toEqual({ why: "end" });
    expect(why("5c4k,2zn", 6, 1)).toEqual({ why: "placed", q: 4, cell: 4 });
    // 5 and 3 leave one number between them, and the links run on through two.
    expect(why("5c3k,2zn", 6, 1)).toMatchObject({ why: "room", missing: 1 });
    // From the far row, 3 is too far for the square to be 4.
    expect(why("5g3g,2zn", 6, 1)).toEqual({ why: "far", q: 3, cell: 8 });
    // 5's links lead to 8.
    expect(why("5b8l,3zm", 6, 1)).toMatchObject({ why: "leads", q: 8, cell: 3 });
    expect(why("5o,2zn", 6, 1)).toBeUndefined();
  });

  it("rules out a square whose link leads where the path cannot go on", () => {
    // 1 on the first square of the top row and 3 on the third: 2 is beside
    // both in the second square of either row, and the lower one is linked
    // down, where neither number is.
    const down = game.newState(game.decodeParams("4x4mCKde"), "1a3m,qx");
    const f = sequenceFacts(stepping, down);
    expect([...f.links.values()]).toEqual([[5, 9]]);
    expect(whyTurned(read(down), 2, 1)?.wrong).toEqual([5]);
    // Without the link, both squares are as good.
    expect(whyTurned(read(boardOf("4x4mCde", "1a3m")), 2, 1)).toBeNull();
    // Asked of the linked square itself, the other has no link to turn it.
    expect(whyTurned(read(down), 2, 5)).toBeNull();
  });

  it("walks to the end, each number the answer's, resting on links it marks", () => {
    const reached = new Set<string>();
    let marked = 0;
    for (const params of ["5x5mCKdn", "5x5mCKdh", "5x5mSKdh", "6x6mCKdh"])
      for (const seed of ["a", "b", "c", "d", "e"]) {
        let board = seeded(game, game.decodeParams(params), seed).state;
        const { values } = solveBoard(stepping, board, stepping.tiers.length - 1);
        for (let round = 0; round < 80 && game.status(board) !== "solved"; round++) {
          const plan = planner.plan(board);
          if (!plan.ok) throw new Error(`${params} ${seed}: the planner ran dry`);
          const [step] = plan.steps;
          reached.add(step.rung ?? "");
          marked += checked(board, step, values);
          board = game.executeMove(board, step.move);
        }
        expect(game.status(board)).toBe("solved");
      }
    expect(marked).toBeGreaterThan(0);
    for (const rung of ["linked", "along", "alongOnly"])
      expect(reached).toContain(rung);
  });
});
