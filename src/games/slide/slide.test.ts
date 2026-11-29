/**
 * Behavioral tests for the Slide port (tier 1 — pure logic).
 *
 * The param and desc codecs' *rejection* paths, the drag reachability rules, the move-counting
 * quirks, the interactive completion path, the Solve route and its step key,
 * and the deliberate divergences from the C.
 */
import { describe, expect, it } from "vitest";
import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  type DescError,
  descBadCharacter,
  validateDesc,
} from "../../engine/contract/desc-error.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import { NO_SOLUTION } from "../../engine/contract/solve-failure.ts";
import type { GameStatus } from "../../engine/contract/types.ts";
import { describeParams } from "../../engine/game-id/param-label.ts";
import { paramsError } from "../../engine/game-id/params.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../../engine/input/pointer.ts";
import { Midend } from "../../engine/midend/midend.ts";
import { decodePosition, encodePosition } from "../../engine/position/desc.ts";
import type { CarryingMove } from "../../engine/position/journey.ts";
import { randomNew } from "../../engine/random/index.ts";
import { describedSpace } from "../../engine/solve/describe-runtime.ts";
import { driveMidend } from "../../engine/testing/drive-midend.ts";
import { byRules, bySearch } from "../../engine/testing/journey-rules.ts";
import { preferredDrawState } from "../../engine/testing/preferred-draw-state.ts";
import * as slide from "../../generated/games/slide/slide.compiled.ts";
import { newSlideDesc } from "./generator.ts";
import { slideGame } from "./index.ts";
import {
  computeReachable,
  executeMove,
  positionOf,
  rulesOf,
  slid,
  status,
} from "./moves.ts";
import { PREFERRED_TILE_SIZE } from "./render.ts";
import { solveBoard } from "./solver.ts";
import {
  ANCHOR,
  boardTextFormat,
  decodeParams,
  defaultParams,
  EMPTY,
  encodeDesc,
  encodeParams,
  MAINANCHOR,
  MAX_CELLS,
  newState,
  newUi,
  type SlideMove,
  type SlideParams,
  type SlideState,
  type SlideUi,
  WALL,
} from "./state.ts";

const valid = (p: SlideParams) => paramsError(slideGame, p, true);

const P = (w: number, h: number, maxmoves: number): SlideParams => ({
  w,
  h,
  maxmoves,
});

type SlideMidend = Midend<SlideParams, SlideState, SlideMove, SlideUi, unknown>;

/** The live state, reached the way every other port's tests reach it. */
function stateOf(me: SlideMidend): SlideState {
  return (me as unknown as { state: SlideState }).state;
}

/** A midend plus a reader for the status it last notified. */
function makeMidend(): { m: SlideMidend; status: () => GameStatus | null } {
  const h = driveMidend(slideGame);
  const status = () => h.last("game-state-change")?.status ?? null;
  return { m: h.midend, status };
}

/** A midend already running `id`. */
function play(id: string): SlideMidend {
  const { m } = makeMidend();
  expect(m.newGameFromId(id)).toBeNull();
  return m;
}

// --- the shared hand-built fixture ------------------------------------

const FW = 6;
const FH = 5;
const FWH = FW * FH;
const idx = (x: number, y: number): number => y * FW + x;

/** A board of `fill` inside a wall border, with the main block anchored at
 * (1,1). */
function walledBoard(fill: number): Uint8Array {
  const board = new Uint8Array(FWH).fill(fill);
  for (let x = 0; x < FW; x++) {
    board[x] = WALL;
    board[(FH - 1) * FW + x] = WALL;
  }
  for (let y = 0; y < FH; y++) {
    board[y * FW] = WALL;
    board[y * FW + (FW - 1)] = WALL;
  }
  board[idx(1, 1)] = MAINANCHOR;
  return board;
}

/**
 * A 6×5 board with the main 2×2 in the corner and one singleton beside it:
 *
 * ```
 * # # # # # #
 * # M m A . #     M/m = the main 2x2's four squares
 * # m m . . #     A   = a 1x1 block
 * # . . . . #     .   = empty
 * # # # # # #
 * ```
 *
 * With the target at (2,1) the puzzle takes exactly two moves: nudge the
 * singleton out of (3,1), then slide the main block one square right. It is
 * *not* possible in one, which makes it a usable move-limit fixture too.
 *
 * (A 5×4 board — the smallest `validateParams` admits — is no good for this:
 * its interior is 3×2, the main 2×2 needs both remaining squares to travel, and
 * a lone singleton can only ever shuffle between them. Every 5×4 board is
 * either trivial or deadlocked, which is also why upstream aborts on them.)
 */
function fixtureBoard(): { board: Uint8Array; forcefield: Uint8Array } {
  const board = walledBoard(EMPTY);
  board[idx(2, 1)] = 1;
  board[idx(1, 2)] = FW - 1;
  board[idx(2, 2)] = 1;
  board[idx(3, 1)] = ANCHOR;
  return { board, forcefield: new Uint8Array(FWH) };
}

/** The same board with every interior square its own 1×1 block: nothing has
 * anywhere to go, so it is insoluble however you look at it. */
const packedBoard = (): Uint8Array => walledBoard(ANCHOR);

/** The fixture as a `SlideState`, with the target at `(tx, ty)`. */
function fixtureState(
  tx = 2,
  ty = 1,
  minmoves = 2,
  tweak?: (board: Uint8Array, forcefield: Uint8Array) => void,
): SlideState {
  const { board, forcefield } = fixtureBoard();
  tweak?.(board, forcefield);
  return newState(P(FW, FH, -1), encodeDesc(FWH, board, forcefield, tx, ty, minmoves));
}

// --- params -----------------------------------------------------------

describe("slide params", () => {
  it("encodes a move limit as `m<n>` and no limit as `u`", () => {
    expect(encodeParams(P(7, 6, 25), true)).toBe("7x6m25");
    expect(encodeParams(P(8, 6, -1), true)).toBe("8x6u");
  });

  it("keeps the default move limit when the string carries neither m nor u", () => {
    // Upstream's `decode_params` mutates a `default_params()` struct, so an
    // absent suffix leaves the default rather than clearing it.
    expect(decodeParams("7x6")).toEqual(P(7, 6, defaultParams().maxmoves));
  });

  it("treats a bare number as a square board", () => {
    expect(decodeParams("6u")).toEqual(P(6, 6, -1));
  });

  it("rejects out-of-range params", () => {
    expect(valid(P(7, 6, 25))).toBeNull();
    expect(valid(P(300, 6, -1))).toBe("Width must be at most 251.");
    expect(valid(P(4, 6, -1))).toBe("Width must be at least 5.");
    expect(valid(P(7, 3, -1))).toBe("Height must be at least 4.");
  });

  it("rejects a board too large for the exhaustive solver", () => {
    // Not upstream's bound; see MAX_CELLS for the measurements behind it. It is
    // exactly the area of the largest upstream preset, so no preset is lost.
    expect(8 * 6).toBe(MAX_CELLS);
    expect(valid(P(8, 6, -1))).toBeNull();
    expect(valid(P(9, 6, -1))).toMatch(/at most 48/);
  });

  it("rejects a zero move limit, which nothing can satisfy", () => {
    expect(valid(P(7, 6, 0))).toMatch(/at least 1/);
    expect(valid(P(7, 6, 1))).toBeNull();
    expect(valid(P(7, 6, -1))).toBeNull();
  });

  it("labels params by size and move limit", () => {
    expect(describeParams(slideGame, P(7, 6, 25))).toBe("7x6, max 25 moves");
    expect(describeParams(slideGame, P(8, 6, -1))).toBe("8x6, no move limit");
  });

  it("round-trips the custom-params form, including a negative limit", () => {
    const items = slideGame.paramConfig;
    const p = P(7, 6, 25);
    const copy = { ...defaultParams() };
    for (const item of items) {
      if (item.type !== "string") throw new Error("unexpected item type");
      item.set(copy, item.get(p));
    }
    expect(copy).toEqual(p);

    const limit = items.find((i) => i.kw === "solution-length-limit");
    if (limit?.type !== "string") throw new Error("missing limit item");
    const edited = { ...defaultParams() };
    limit.set(edited, "-1");
    expect(edited.maxmoves).toBe(-1);
    // atoi semantics: a blank field is 0, which validateParams then rejects.
    limit.set(edited, "");
    expect(edited.maxmoves).toBe(0);
  });
});

// --- desc codec -------------------------------------------------------

describe("slide desc codec", () => {
  it("round-trips a board through encode and decode", () => {
    const { board, forcefield } = fixtureBoard();
    const p = P(FW, FH, -1);
    const desc = encodeDesc(FWH, board, forcefield, 2, 1, 2);
    expect(validateDesc(slideGame, p, desc)).toBeNull();
    const s = newState(p, desc);
    expect([...s.board]).toEqual([...board]);
    expect([...s.forcefield]).toEqual([...forcefield]);
    expect(s.tx).toBe(2);
    expect(s.ty).toBe(1);
    expect(s.minmoves).toBe(2);
  });

  it("encodes forcefield squares with an f prefix and round-trips them", () => {
    const s = fixtureState(2, 1, 2, (_board, ff) => {
      ff[idx(4, 1)] = 1;
    });
    expect(s.forcefield[idx(4, 1)]).toBe(1);
    expect(s.forcefield[idx(3, 2)]).toBe(0);
    const { board, forcefield } = fixtureBoard();
    forcefield[idx(4, 1)] = 1;
    expect(encodeDesc(FWH, board, forcefield, 2, 1, 2)).toContain("fe");
  });

  it("makes minmoves optional on read", () => {
    const { board, forcefield } = fixtureBoard();
    const p = P(FW, FH, -1);
    const full = encodeDesc(FWH, board, forcefield, 2, 1, 2);
    const trimmed = full.slice(0, full.lastIndexOf(","));
    expect(validateDesc(slideGame, p, trimmed)).toBeNull();
    expect(newState(p, trimmed).minmoves).toBe(-1);
  });

  it("starts a desc whose main block already sits on the target as complete", () => {
    const s = fixtureState(1, 1, 0);
    expect(slideGame.status(s)).toBe("solved");
  });

  it("rejects every malformed desc upstream rejects", () => {
    // Board data for a 5x4 (20-cell) board, so the counts below are readable.
    const p = P(5, 4, -1);
    const cases: [string, DescError][] = [
      // The letter branch's count overruns the board...
      ["w5a16,3,1", DESC_TOO_LONG],
      // ...and so does one more cell after a full board.
      ["w5ma14a,3,1", DESC_TOO_LONG],
      ["w5ma14", DESC_TOO_SHORT], // no target coordinates
      ["w5ma14,x", descBadCharacter("x")],
      ["w5ma13,3,1", descBadCharacter(",")], // 19 cells, then the tail
      ["w5mz13,3,1", descBadCharacter("z")],
      ["w5md,3,1", descBadCharacter(",")], // no number after 'd'
      ["w5md9a12,3,1", DESC_OUT_OF_RANGE], // dist 9 > i 6
      ["w5maed1a11,3,1", DESC_MALFORMED], // links back to an EMPTY square
      ["w5maf", DESC_TOO_SHORT], // nothing after 'f'
      // Forms the encoder never writes: an uppercase letter, a forcefield on a
      // block square, a count of 0 or 1, a signed or spaced coordinate, text
      // after the tail.
      ["w5Ma14,3,1", descBadCharacter("M")],
      ["w5mafd1a12,3,1", descBadCharacter("d")],
      ["w5ma1a13,3,1", DESC_OUT_OF_RANGE],
      ["w5me0a14,3,1", DESC_OUT_OF_RANGE],
      ["w5ma14,+3,1", descBadCharacter("+")],
      ["w5ma14, 3,1", descBadCharacter(" ")],
      ["w5ma14,3,1,-1", descBadCharacter("-")],
      ["w5ma14,3,1,2x", DESC_TOO_LONG],
      // The target lies on the board.
      ["w5ma14,5,1", DESC_OUT_OF_RANGE],
      ["w5ma14,3,4", DESC_OUT_OF_RANGE],
    ];
    for (const [desc, expected] of cases) {
      expect(validateDesc(slideGame, p, desc), desc).toBe(expected);
    }
    expect(validateDesc(slideGame, p, "w5a15,3,1")).toMatch(/no main piece/);
    expect(validateDesc(slideGame, p, "w5m2a13,3,1")).toMatch(
      /more than one main piece/,
    );
  });

  it("accepts a desc with the target coordinates but no minmoves", () => {
    expect(validateDesc(slideGame, P(5, 4, -1), "w5ma14,3,1")).toBeNull();
  });

  it("refuses an uppercase F forcefield prefix, which the encoder never writes", () => {
    const p = P(FW, FH, -1);
    const { board, forcefield } = fixtureBoard();
    forcefield[idx(4, 1)] = 1;
    const lower = encodeDesc(FWH, board, forcefield, 2, 1, 2);
    const upper = lower.replace("f", "F");
    expect(upper).not.toBe(lower);
    expect(validateDesc(slideGame, p, upper)).toBe(descBadCharacter("F"));
  });
});

// --- text format ------------------------------------------------------

describe("slide text format", () => {
  it("draws block boundaries and marks the main block distinctly", () => {
    const { board } = fixtureBoard();
    const text = boardTextFormat(FW, FH, board);
    const lines = text.split("\n");
    expect(lines).toHaveLength(2 * FH + 1 + 1); // trailing "" after the last \n
    expect(lines[0]).toHaveLength(2 * FW + 1);
    // The main block is drawn `*`, the singleton beside it `%`. Upstream decides
    // this from the dsf *root's* byte, which for a merged block is a DIST — so
    // it could never draw `*` for a multi-square main block at all. We compare
    // class membership instead.
    //
    // A 2x2 block renders as a 3x3 run of its character: its four cell
    // interiors, the two gaps along each internal edge, and the interior corner
    // where all four meet all resolve to the same class.
    expect(text.split("*").length - 1).toBe(9);
    expect(text).toContain("***");
    expect(text).toContain("%");
    expect(text).toContain("#");
  });

  it("is available through the Game hook", () => {
    const text = play("5x5u#slide-text").formatAsText();
    expect(typeof text).toBe("string");
    expect(text).toContain("*");
  });
});

// --- solver -----------------------------------------------------------

describe("slide solver", () => {
  it("finds the minimum move count on a hand-built board", () => {
    const { board, forcefield } = fixtureBoard();
    const { moves, path } = solveBoard(FW, FH, board, forcefield, 2, 1, -1, true);
    expect(moves).toBe(2);
    expect(path).toHaveLength(2);

    // Replaying the reported path, by the description's shifts, must
    // actually reach the target.
    let cur = fixtureState();
    for (const step of path ?? []) {
      const next = slid(cur, step.from, step.to);
      expect(next).not.toBeNull();
      cur = { ...cur, board: next ?? cur.board };
    }
    expect(cur.board[idx(2, 1)]).toBe(MAINANCHOR);
  });

  it("returns -1 when nothing can move", () => {
    expect(solveBoard(FW, FH, packedBoard(), new Uint8Array(FWH), 3, 2, -1).moves).toBe(
      -1,
    );
  });

  it("honors a move limit, and still finds a solution exactly at it", () => {
    const { board, forcefield } = fixtureBoard();
    expect(solveBoard(FW, FH, board, forcefield, 2, 1, 2).moves).toBe(2);
    expect(solveBoard(FW, FH, board, forcefield, 2, 1, 1).moves).toBe(-1);
  });

  it("makes a non-main block take the long way round a forcefield", () => {
    const { board, forcefield } = fixtureBoard();
    // Fence the singleton in: its only two free neighbors become forcefields,
    // which only the main block may cross. It can no longer step aside in one
    // move, so the main block has to vacate its corner first, the singleton
    // slides into it, and only then can the main block reach the target — three
    // moves instead of two.
    forcefield[idx(4, 1)] = 1;
    forcefield[idx(3, 2)] = 1;
    expect(solveBoard(FW, FH, board, forcefield, 2, 1, -1).moves).toBe(3);
  });

  it("does let the *main* block cross a forcefield", () => {
    const { board, forcefield } = fixtureBoard();
    // Same forcefields, but with the singleton gone the main block can slide
    // straight over them in one move.
    board[idx(3, 1)] = EMPTY;
    forcefield[idx(3, 1)] = 1;
    forcefield[idx(3, 2)] = 1;
    expect(solveBoard(FW, FH, board, forcefield, 2, 1, -1).moves).toBe(1);
  });

  /**
   * The solver keeps its own slides over packed boards, which the generator
   * runs on every candidate; this holds them to the description's shifts: on
   * each board, a breadth-first search whose moves are every block slid to
   * every square the shifts reach finds the solver's shortest count, and the
   * solver's path plays by those shifts.
   */
  it("moves as the description's shifts do", () => {
    const boards: SlideState[] = [
      fixtureState(),
      fixtureState(2, 1, 2, (_, ff) => {
        ff[idx(4, 1)] = 1;
        ff[idx(3, 2)] = 1;
      }),
      ...[0, 1, 2, 3].map((k) => {
        const p = P(5, 5, -1);
        return newState(p, newSlideDesc(p, randomNew(`held ${k}`)).desc);
      }),
    ];
    for (const s of boards) {
      const { moves, path } = solveBoard(
        s.w,
        s.h,
        s.board,
        s.forcefield,
        s.tx,
        s.ty,
        -1,
        true,
      );
      // Shortest by the description's moves.
      const seen = new Map<string, number>([[s.board.join(), 0]]);
      const queue = [s.board];
      let found = -1;
      for (let q = 0; q < queue.length && found < 0; q++) {
        const board = queue[q];
        const at: SlideState = { ...s, board };
        const depth = seen.get(board.join()) as number;
        for (let from = 0; from < board.length && found < 0; from++) {
          const reach = new Uint8Array(board.length);
          computeReachable(at, from, reach);
          for (let to = 0; to < board.length; to++) {
            if (!reach[to] || to === from) continue;
            const next = slid(at, from, to) as Uint8Array;
            if (seen.has(next.join())) continue;
            seen.set(next.join(), depth + 1);
            if (status({ ...s, board: next }) === "solved") {
              found = depth + 1;
              break;
            }
            queue.push(next);
          }
        }
      }
      expect(moves).toBe(found);
      let cur = s;
      for (const step of path ?? []) cur = executeMove(cur, { kind: "move", ...step });
      expect(status(cur)).toBe(moves < 0 ? "ongoing" : "solved");
    }
  });
});

/** The engine's search asks the rules of one piece at a time. */
describe("the engine's search of slide's boards", () => {
  const how: CarryingMove = {
    carries: "shift",
    pieces: "block",
    hold: "a",
    toward: "n",
  };
  const boards: SlideState[] = [
    fixtureState(),
    fixtureState(2, 1, 2, (_, ff) => {
      ff[idx(4, 1)] = 1;
      ff[idx(3, 2)] = 1;
    }),
    ...[0, 1, 2, 3].map((k) => {
      const p = P(5, 5, -1);
      return newState(p, newSlideDesc(p, randomNew(`held ${k}`)).desc);
    }),
  ];

  it("starts from the boards the game's IDs do, and writes them alike", () => {
    const id = [
      { pieces: "block", main: 1, wall: "ground", gate: "field" },
      { at: "goal", before: ",", once: 1 },
      { number: "par", before: ",", optional: true },
    ] as const;
    const ids = [P(5, 4, -1), P(6, 5, 12), P(6, 6, 25)].flatMap((p) =>
      [0, 1, 2].map((k) => ({ p, desc: newSlideDesc(p, randomNew(`id ${k}`)).desc })),
    );
    for (const { p, desc } of ids) {
      const read = decodePosition(id, p, desc);
      if (!read.ok) throw new Error(read.error);
      const s = newState(p, desc);
      expect(read.value.position).toEqual(positionOf(s));
      expect(read.value.par).toBe(s.minmoves);
      expect(encodePosition(id, p.w, read.value)).toBe(desc);
      // An ID from before the fewest moves were written.
      const bare = desc.slice(0, desc.lastIndexOf(","));
      const old = decodePosition(id, p, bare);
      if (!old.ok) throw new Error(old.error);
      expect(old.value).toEqual({ ...read.value, par: null });
      expect(newState(p, bare).minmoves).toBe(-1);
    }
  });

  it("finds what the description's shifts and the game's search find", () => {
    for (const s of boards) {
      const sp = describedSpace(slide.units, s.w, s.h);
      const start = positionOf(s);
      const found = bySearch(how, 1, rulesOf(s), sp, start);
      expect(found).toEqual(byRules(how, 1, rulesOf(s), sp, start));
      const { moves } = solveBoard(s.w, s.h, s.board, s.forcefield, s.tx, s.ty, -1);
      expect(found.fewest ?? -1).toBe(moves);
    }
  });
});

// --- generator --------------------------------------------------------

describe("slide generator", () => {
  for (const [w, h, maxmoves] of [
    [5, 5, -1],
    [6, 5, -1],
    [6, 5, 10],
  ] as const) {
    it(`${w}x${h} generates a soluble board whose minmoves is exact`, () => {
      const p = P(w, h, maxmoves);
      const { desc } = newSlideDesc(p, randomNew(`slide-gen-${w}-${h}-${maxmoves}`));
      expect(validateDesc(slideGame, p, desc)).toBeNull();
      const s = newState(p, desc);
      const { moves } = solveBoard(w, h, s.board, s.forcefield, s.tx, s.ty, -1);
      expect(moves).toBeGreaterThan(0);
      expect(moves).toBe(s.minmoves);
      if (maxmoves >= 0) expect(moves).toBeLessThanOrEqual(maxmoves);
    });
  }

  it("generates the smallest legal boards, where upstream aborts", () => {
    // Upstream tests solubility before each singleton removal and never after
    // the last, so a board that only becomes soluble once the final singleton
    // goes hits `assert(!"We shouldn't get here")` — which is every 5x4 and 6x4
    // board. Running the missing final check gives an answer where the C had
    // none (docs/solver-and-generator.md § "Divergence and what it costs" rule 1); the boards it yields are trivially easy, which
    // is inherent to a 3x2 interior holding a 2x2 main block.
    for (const [w, h] of [
      [5, 4],
      [6, 4],
    ] as const) {
      const p = P(w, h, -1);
      const { desc } = newSlideDesc(p, randomNew(`slide-tiny-${w}-${h}`));
      expect(validateDesc(slideGame, p, desc)).toBeNull();
      const s = newState(p, desc);
      expect(s.minmoves).toBeGreaterThan(0);
      expect(solveBoard(w, h, s.board, s.forcefield, s.tx, s.ty, -1).moves).toBe(
        s.minmoves,
      );
    }
  });
});

// --- drag reachability ------------------------------------------------

describe("slide drag reachability", () => {
  it("marks exactly the squares the block can slide to", () => {
    const s = fixtureState();
    const reachable = new Uint8Array(FWH);

    // The singleton can wander the whole connected empty region, plus the
    // square it currently occupies.
    computeReachable(s, idx(3, 1), reachable);
    const reached = [...reachable.keys()]
      .filter((i) => reachable[i])
      .sort((a, b) => a - b);
    expect(reached).toEqual(
      [
        idx(3, 1),
        idx(4, 1),
        idx(3, 2),
        idx(4, 2),
        idx(1, 3),
        idx(2, 3),
        idx(3, 3),
        idx(4, 3),
      ].sort((a, b) => a - b),
    );
  });

  it("will not let a non-main block onto a forcefield", () => {
    const s = fixtureState(2, 1, 2, (_board, ff) => {
      ff[idx(4, 1)] = 1;
      ff[idx(3, 2)] = 1;
    });
    const reachable = new Uint8Array(FWH);
    computeReachable(s, idx(3, 1), reachable);
    // Fenced in: only its own square.
    expect([...reachable.keys()].filter((i) => reachable[i])).toEqual([idx(3, 1)]);
  });

  it("does let the main block onto a forcefield", () => {
    const s = fixtureState(2, 1, 1, (board, ff) => {
      board[idx(3, 1)] = EMPTY;
      ff[idx(3, 1)] = 1;
      ff[idx(3, 2)] = 1;
    });
    const reachable = new Uint8Array(FWH);
    computeReachable(s, idx(1, 1), reachable);
    expect(reachable[idx(2, 1)]).toBe(1);
  });

  it("keeps a block inside the board and out of other blocks", () => {
    const s = fixtureState();
    const reachable = new Uint8Array(FWH);
    computeReachable(s, idx(3, 1), reachable);
    // Never onto the main block, a wall, or off the board.
    expect(reachable[idx(1, 1)]).toBe(0);
    expect(reachable[idx(2, 2)]).toBe(0);
    expect(reachable[idx(0, 1)]).toBe(0);
    expect(reachable[idx(5, 1)]).toBe(0);
  });
});

// --- move counting ----------------------------------------------------

describe("slide move counting", () => {
  const singleton = idx(3, 1);

  it("counts a fresh block's slide as one move", () => {
    const after = executeMove(fixtureState(), {
      kind: "move",
      from: singleton,
      to: idx(4, 1),
    });
    expect(after.movecount).toBe(1);
    expect(after.lastmoved).toBe(idx(4, 1));
    expect(after.lastmovedPos).toBe(singleton);
  });

  it("does not count nudging the same block again", () => {
    let s = fixtureState();
    s = executeMove(s, { kind: "move", from: singleton, to: idx(4, 1) });
    s = executeMove(s, { kind: "move", from: idx(4, 1), to: idx(4, 2) });
    expect(s.movecount).toBe(1); // one slide, made in two nudges
    expect(s.lastmovedPos).toBe(singleton); // still where it started
    expect(s.lastmoved).toBe(idx(4, 2));
  });

  it("decrements the count when a block goes back where it started", () => {
    let s = fixtureState();
    s = executeMove(s, { kind: "move", from: singleton, to: idx(4, 1) });
    s = executeMove(s, { kind: "move", from: idx(4, 1), to: singleton });
    expect(s.movecount).toBe(0);
    expect(s.lastmoved).toBe(-1);
    expect(s.lastmovedPos).toBe(-1);
  });

  it("is solved exactly while the main block sits on the target", () => {
    let s = fixtureState();
    expect(slideGame.status(s)).toBe("ongoing");
    s = executeMove(s, { kind: "move", from: singleton, to: idx(4, 1) });
    s = executeMove(s, { kind: "move", from: idx(1, 1), to: idx(2, 1) });
    expect(s.movecount).toBe(2);
    expect(slideGame.status(s)).toBe("solved");
    // Sliding the main block away again un-solves the board.
    s = executeMove(s, { kind: "move", from: idx(2, 1), to: idx(1, 1) });
    expect(slideGame.status(s)).toBe("ongoing");
  });

  it("refuses an illegal move rather than corrupting the board", () => {
    // Onto a square the main block occupies.
    expect(() =>
      executeMove(fixtureState(), { kind: "move", from: singleton, to: idx(1, 2) }),
    ).toThrow(/illegal move/);
  });
});

// --- input ------------------------------------------------------------

const ts = PREFERRED_TILE_SIZE;
/** The middle of cell `(cx, cy)`, in pixels. */
const at = (cx: number, cy: number) => ({
  x: cx * ts + ts / 2,
  y: cy * ts + ts / 2,
});

function scenario(): { s: SlideState; ui: SlideUi } {
  const s = fixtureState();
  return { s, ui: newUi(s) };
}

function pointer(
  s: SlideState,
  ui: SlideUi,
  cell: { x: number; y: number },
  button: number,
) {
  return slideGame.interpretMove(s, ui, preferredDrawState(slideGame, s), cell, button);
}

describe("slide input", () => {
  it("grabs a block, follows the pointer and commits on release", () => {
    const { s, ui } = scenario();
    expect(pointer(s, ui, at(3, 1), LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(ui.grabbed).toBe(true);
    expect(ui.grabAnchor).toBe(idx(3, 1));
    expect(ui.reachable[ui.grabAnchor]).toBe(1);

    // Drag towards the far corner; the block snaps to the nearest reachable
    // square, which here is the corner itself.
    expect(pointer(s, ui, at(4, 3), LEFT_DRAG)).toBe(UI_UPDATE);
    expect(ui.grabCurrpos).toBe(idx(4, 3));

    expect(pointer(s, ui, at(4, 3), LEFT_RELEASE)).toEqual({
      kind: "move",
      from: idx(3, 1),
      to: idx(4, 3),
    });
    expect(ui.grabbed).toBe(false);
    expect([...ui.reachable].every((v) => v === 0)).toBe(true);
  });

  it("grabs a multi-square block by any of its squares", () => {
    const { s, ui } = scenario();
    // Press the main block's bottom-right square; the drag anchors on its
    // top-left one, and the grab offset remembers which square was held.
    pointer(s, ui, at(2, 2), LEFT_BUTTON);
    expect(ui.grabAnchor).toBe(idx(1, 1));
    expect(ui.grabOffsetX).toBe(1);
    expect(ui.grabOffsetY).toBe(1);
  });

  it("releases without a move when the block never left its square", () => {
    const { s, ui } = scenario();
    pointer(s, ui, at(3, 1), LEFT_BUTTON);
    expect(pointer(s, ui, at(3, 1), LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(ui.grabbed).toBe(false);
  });

  it("ignores a press on empty space, a wall, or off the board", () => {
    const { s, ui } = scenario();
    expect(pointer(s, ui, at(0, 0), LEFT_BUTTON)).toBeNull();
    expect(pointer(s, ui, at(4, 3), LEFT_BUTTON)).toBeNull();
    expect(pointer(s, ui, { x: -5, y: -5 }, LEFT_BUTTON)).toBeNull();
    expect(ui.grabbed).toBe(false);
  });

  it("does not repaint when a drag event leaves the block where it was", () => {
    const { s, ui } = scenario();
    pointer(s, ui, at(3, 1), LEFT_BUTTON);
    expect(pointer(s, ui, at(3, 1), LEFT_DRAG)).toBeNull();
  });

  it("ignores a drag or release that no press started", () => {
    const { s, ui } = scenario();
    expect(pointer(s, ui, at(3, 1), LEFT_DRAG)).toBeNull();
    expect(pointer(s, ui, at(3, 1), LEFT_RELEASE)).toBeNull();
  });

  it("cancels a dangling drag when the board changes under it", () => {
    // Upstream's `game_changed_state` is empty, so a drag held across an undo
    // left `game_redraw` asserting on a block that no longer fits.
    const { s, ui } = scenario();
    pointer(s, ui, at(3, 1), LEFT_BUTTON);
    expect(ui.grabbed).toBe(true);
    slideGame.changedState?.(ui, s, s);
    expect(ui.grabbed).toBe(false);
    expect(ui.grabAnchor).toBe(-1);
    expect([...ui.reachable].every((v) => v === 0)).toBe(true);
  });
});

// --- keyboard ----------------------------------------------------------

describe("slide keyboard control", () => {
  const ORIGIN = { x: 0, y: 0 };

  /** A keypress. Keyboard input carries no coordinates, so the point passed is
   * deliberately the origin: anything the cursor branch read off it would show
   * up as a wrong cell rather than as a silently-correct one. */
  function press(s: SlideState, ui: SlideUi, button: number) {
    return slideGame.interpretMove(
      s,
      ui,
      preferredDrawState(slideGame, s),
      ORIGIN,
      button,
    );
  }

  /** Walk the cursor to `(x, y)` from wherever it is, one press per cell. */
  function cursorTo(s: SlideState, ui: SlideUi, x: number, y: number) {
    while (ui.cursor.x < x) press(s, ui, CURSOR_RIGHT);
    while (ui.cursor.x > x) press(s, ui, CURSOR_LEFT);
    while (ui.cursor.y < y) press(s, ui, CURSOR_DOWN);
    while (ui.cursor.y > y) press(s, ui, CURSOR_UP);
  }

  /**
   * The requirement, asserted as the equality it actually is. Checking the
   * keyboard path *in isolation* would pass just as happily against a second,
   * subtly different movement model — the one thing the keyboard must not be.
   * So the same journey is made twice, by keyboard and by drag, and the two
   * results are compared.
   */
  it("produces the same move, board and move count as the equivalent drag", () => {
    const byKey = scenario();
    cursorTo(byKey.s, byKey.ui, 3, 1);
    expect(press(byKey.s, byKey.ui, CURSOR_SELECT)).toBe(UI_UPDATE);
    // Walk the block right one and down two — three presses, one move.
    press(byKey.s, byKey.ui, CURSOR_RIGHT);
    press(byKey.s, byKey.ui, CURSOR_DOWN);
    press(byKey.s, byKey.ui, CURSOR_DOWN);
    const keyMove = press(byKey.s, byKey.ui, CURSOR_SELECT);

    const byDrag = scenario();
    pointer(byDrag.s, byDrag.ui, at(3, 1), LEFT_BUTTON);
    pointer(byDrag.s, byDrag.ui, at(4, 3), LEFT_DRAG);
    const dragMove = pointer(byDrag.s, byDrag.ui, at(4, 3), LEFT_RELEASE);

    expect(keyMove).toEqual({ kind: "move", from: idx(3, 1), to: idx(4, 3) });
    expect(keyMove).toEqual(dragMove);

    const afterKey = executeMove(byKey.s, keyMove as SlideMove);
    const afterDrag = executeMove(byDrag.s, dragMove as SlideMove);
    expect([...afterKey.board]).toEqual([...afterDrag.board]);
    expect(afterKey.movecount).toBe(afterDrag.movecount);
    expect(afterKey.movecount).toBe(1); // three presses, one move
  });

  it("refuses a step that would leave the reachable set, and keeps the grab", () => {
    const { s, ui } = scenario();
    cursorTo(s, ui, 3, 1);
    press(s, ui, CURSOR_SELECT);
    const held = ui.grabCurrpos;

    // Up from (3,1) is the top wall: outside the set, so nothing moves.
    expect(ui.reachable[idx(3, 0)]).toBe(0);
    expect(press(s, ui, CURSOR_UP)).toBeNull();
    expect(ui.grabCurrpos).toBe(held);
    expect(ui.grabbed).toBe(true);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([3, 1]);
  });

  it("hands the block back on Escape, and the cursor with it", () => {
    const { s, ui } = scenario();
    cursorTo(s, ui, 3, 1);
    press(s, ui, CURSOR_SELECT);
    press(s, ui, CURSOR_DOWN);
    press(s, ui, CURSOR_DOWN);
    expect(ui.grabCurrpos).toBe(idx(3, 3));

    expect(press(s, ui, 27)).toBe(UI_UPDATE);
    expect(ui.grabbed).toBe(false);
    // The cursor rode the block, so it comes back with it rather than being
    // stranded where the abandoned journey ended.
    expect([ui.cursor.x, ui.cursor.y]).toEqual([3, 1]);
    expect(ui.cursor.visible).toBe(true);
  });

  it("treats a select back at the start as putting the block down, not a move", () => {
    const { s, ui } = scenario();
    cursorTo(s, ui, 3, 1);
    press(s, ui, CURSOR_SELECT);
    press(s, ui, CURSOR_DOWN);
    press(s, ui, CURSOR_UP);
    expect(ui.grabCurrpos).toBe(ui.grabAnchor);
    expect(press(s, ui, CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.grabbed).toBe(false);
  });

  it("carries the grab offset, so the cursor stays on the square picked up", () => {
    const { s, ui } = scenario();
    // The main block anchors at (1,1); grab it by its bottom-right square.
    cursorTo(s, ui, 2, 2);
    press(s, ui, CURSOR_SELECT);
    expect(ui.grabAnchor).toBe(idx(1, 1));
    expect([ui.grabOffsetX, ui.grabOffsetY]).toEqual([1, 1]);

    // Right is blocked by the 1×1 at (3,1); down is the way this block goes.
    press(s, ui, CURSOR_DOWN);
    expect(ui.grabCurrpos).toBe(idx(1, 2));
    expect([ui.cursor.x, ui.cursor.y]).toEqual([2, 3]);
  });

  it("reveals the cursor on the first press and moves it in the same press", () => {
    // Flip and Mosaic both move-and-reveal rather than spending a press on the
    // reveal alone; Slide follows them.
    const { s, ui } = scenario();
    expect(ui.cursor.visible).toBe(false);
    expect(press(s, ui, CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(ui.cursor.visible).toBe(true);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([1, 0]);
  });

  it("clamps the cursor to the board and repaints nothing at a held edge", () => {
    const { s, ui } = scenario();
    press(s, ui, CURSOR_RIGHT); // reveals, and moves off (0,0)
    press(s, ui, CURSOR_LEFT);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([0, 0]);
    expect(press(s, ui, CURSOR_LEFT)).toBeNull();
    expect(press(s, ui, CURSOR_UP)).toBeNull();
  });

  it("selects nothing on an empty square, but still shows the cursor", () => {
    const { s, ui } = scenario();
    cursorTo(s, ui, 4, 3); // empty floor
    expect(press(s, ui, CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.grabbed).toBe(false);
    expect(ui.cursor.visible).toBe(true);
  });

  it("hides the cursor and drops a keyboard grab when a pointer takes over", () => {
    // Without this the grab would survive under a pointer press that grabbed
    // nothing, and the next LEFT_DRAG would fling the held block at the pointer.
    const { s, ui } = scenario();
    cursorTo(s, ui, 3, 1);
    press(s, ui, CURSOR_SELECT);
    expect(ui.grabbed).toBe(true);

    expect(pointer(s, ui, at(4, 3), LEFT_BUTTON)).toBe(UI_UPDATE); // empty floor
    expect(ui.grabbed).toBe(false);
    expect(ui.cursor.visible).toBe(false);
    expect(pointer(s, ui, at(1, 3), LEFT_DRAG)).toBeNull();
  });

  it("still reports no effect for a press on empty floor with nothing held", () => {
    const { s, ui } = scenario();
    expect(pointer(s, ui, at(4, 3), LEFT_BUTTON)).toBeNull();
  });

  it("keeps the cursor when a grab is canceled under it", () => {
    // The grab dies with the board it was computed against; the cursor is a
    // position on a grid whose size has not changed, so it survives. Losing it
    // here would read to a keyboard player as a dropped keypress.
    const { s, ui } = scenario();
    cursorTo(s, ui, 1, 1);
    press(s, ui, CURSOR_SELECT);
    expect(ui.grabbed).toBe(true);

    slideGame.changedState?.(ui, s, s);
    expect(ui.grabbed).toBe(false);
    expect(ui.cursor.visible).toBe(true);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([1, 1]);
  });
});

// --- Solve, through a real Midend --------------------------------------

/** Slide some block other than `avoid`, through the midend. Returns whether it
 * found one it could move. */
function slideSomeBlock(me: SlideMidend, avoid = -1): boolean {
  const s = stateOf(me);
  const reachable = new Uint8Array(s.w * s.h);
  for (let i = 0; i < s.w * s.h; i++) {
    if (i === avoid) continue;
    if (s.board[i] !== ANCHOR && s.board[i] !== MAINANCHOR) continue;
    computeReachable(s, i, reachable);
    const to = [...reachable.keys()].find((k) => reachable[k] && k !== i);
    if (to === undefined) continue;
    me.playMoves([{ kind: "move", from: i, to }]);
    return true;
  }
  return false;
}

describe("slide solve", () => {
  it("plays the shortest route to the exit", () => {
    const { m, status } = makeMidend();
    expect(m.newGameFromId("5x5u#slide-solve")).toBeNull();
    const minmoves = stateOf(m).minmoves;
    expect(minmoves).toBeGreaterThan(0);

    expect(m.solve()).toBeNull();
    expect(status()).toBe("solved-with-help");
    expect(stateOf(m).movecount).toBe(minmoves);
  });

  it("solves from the current position, not the starting one", () => {
    // Upstream passes `state` (the *initial* board) to its solver although its
    // own comment says "from the current position", and a route from the start
    // is illegal from a later position.
    const me = play("5x5u#slide-solve-mid");
    expect(slideSomeBlock(me)).toBe(true);

    expect(me.solve()).toBeNull();
    expect(slideGame.status(stateOf(me))).toBe("solved");
  });

  it("calls a board that starts with the main block home solved", () => {
    // So the midend refuses Solve on it as `ALREADY_SOLVED`. Asked anyway,
    // `solve_board` tests the goal only on a *newly generated* board, and on a
    // finished one reports the one irrelevant move that leaves the main block
    // where it is.
    expect(slideGame.status(fixtureState(1, 1, 0))).toBe("solved");
  });

  it("reports an insoluble board", () => {
    const packed = packedBoard();
    packed[idx(1, 1)] = MAINANCHOR;
    const s = newState(
      P(FW, FH, -1),
      encodeDesc(FWH, packed, new Uint8Array(FWH), 3, 2, 0),
    );
    expect(slideGame.solve(s, s)).toEqual({
      ok: false,
      error: NO_SOLUTION,
    });
  });
});

// --- statusbar and save ------------------------------------------------

describe("slide statusbar", () => {
  it("shows the move count against the generator's minimum", () => {
    const s = fixtureState();
    const ui = newUi(s);
    expect(slideGame.statusbarText?.(s, ui)).toBe("Moves: 0 (min 2)");
    // The count is the board's own; the completion words are the engine's.
    expect(slideGame.statusbarText?.({ ...s, movecount: 4 }, ui)).toBe(
      "Moves: 4 (min 2)",
    );
    // A desc that carried no minmoves shows none.
    expect(slideGame.statusbarText?.({ ...s, minmoves: -1 }, ui)).toBe("Moves: 0");
  });
});

describe("slide save round-trip", () => {
  it("restores the board and the move count after Solve", () => {
    const me = play("5x5u#slide-save");
    expect(slideSomeBlock(me)).toBe(true);
    expect(me.solve()).toBeNull();

    const before = stateOf(me);
    expect(before.movecount).toBeGreaterThan(1);
    const saved = me.saveGame();

    const me2: SlideMidend = new Midend(slideGame);
    expect(me2.loadGame(saved)).toBeNull();
    const after = stateOf(me2);

    expect([...after.board]).toEqual([...before.board]);
    expect(after.movecount).toBe(before.movecount);
    expect(after.lastmoved).toBe(before.lastmoved);
    expect(after.lastmovedPos).toBe(before.lastmovedPos);
    expect(me2.formatAsText()).toBe(me.formatAsText());
  });
});

// --- capabilities -----------------------------------------------------

describe("slide capabilities", () => {
  it("ships no findMistakes: every reachable position is legal", () => {
    // Slide has no notion of a wrong-but-legal board — you are simply nearer to
    // or further from the exit — so Check & Save correctly degrades to a plain
    // quick-save, exactly as for the permutation games (docs/solver-and-generator.md § "The solvable-game contract").
    expect(slideGame.findMistakes).toBeUndefined();
    const m = new Midend(slideGame);
    m.newGame();
    expect(m.check()).toMatchObject({ mistakesChecked: false });
  });

  it("ships no keypad", () => {
    expect(slideGame.requestKeys).toBeUndefined();
  });

  it("does not animate a slide", () => {
    // Blocks jump to where they were dragged, as upstream's do: the live
    // feedback is the block following the pointer, so the game declares no
    // animation and the midend plays none.
    expect(slideGame.animLength).toBeUndefined();
  });
});
