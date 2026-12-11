import { describe, expect, it } from "vitest";
import {
  DESC_OUT_OF_RANGE,
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
  validateDesc,
} from "../../engine/contract/desc-error.ts";
import type { Frame, HintStep } from "../../engine/contract/game.ts";
import {
  CELL,
  type MarkKind,
  mark,
  phrase,
  SQUARE,
  stepMarks,
  unshaped,
} from "../../engine/contract/hint-words.ts";
import { describeParams, presetMenu } from "../../engine/game-id/param-label.ts";
import { paramsError } from "../../engine/game-id/params.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  LEFT_BUTTON,
  MOD_NUM_KEYPAD,
} from "../../engine/input/pointer.ts";
import { encodePosition } from "../../engine/position/desc.ts";
import {
  positionDeal,
  positionGame,
  positionParts,
} from "../../engine/position/game.ts";
import { boardTiling } from "../../engine/position/rolls.ts";
import { sideClick } from "../../engine/position/side-aim-input.ts";
import {
  restClass,
  SOLIDS,
  SolidType,
  tilingOf,
} from "../../engine/position/solids.ts";
import { Direction, tilesOf, tilingArea } from "../../engine/position/tiling.ts";
import { randomNew, randomUpto } from "../../engine/random/index.ts";
import {
  type Flash,
  NO_FLASH,
  WIN_BODY,
  WIN_NONE,
} from "../../engine/render/win-wave.ts";
import {
  type DrawOp,
  RecordingDrawing,
} from "../../engine/testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../engine/testing/render-scenario.ts";
import * as paving from "../../generated/engine/testing/fixtures/paving/paving.compiled.ts";
import * as tumbling from "../../generated/engine/testing/fixtures/tumbling/tumbling.compiled.ts";
import { newDesc } from "./generator.ts";
import { hint } from "./hint.ts";
import { type CubeUi, cubeGame } from "./index.ts";
import type { CubeDrawState } from "./render.ts";
import { DIR_CHARS, dealtOf, executeMove, rollDest } from "./roll.ts";
import { finishingRolls, Packer, rollsOf } from "./solver.ts";
import {
  areaOf,
  type CubeMove,
  type CubeParams,
  type CubeState,
  decodeParams,
  defaultParams,
  encodeParams,
  newState,
  validateParams,
} from "./state.ts";

const PRESETS: CubeParams[] = [
  { solid: SolidType.Cube, d1: 4, d2: 4 },
  { solid: SolidType.Tetrahedron, d1: 1, d2: 2 },
  { solid: SolidType.Octahedron, d1: 2, d2: 2 },
  { solid: SolidType.Icosahedron, d1: 3, d2: 3 },
];

function totalBlue(state: CubeState): number {
  let n = 0;
  for (const b of state.blue) n += b;
  for (const f of state.faceColors) n += f;
  return n;
}

// Try each of the four orthogonal rolls and return the first that is
// legal from `state`, or null if the solid is somehow boxed in (never
// happens on a real grid).
function anyLegalRoll(state: CubeState): CubeState | null {
  for (const dir of ["L", "R", "U", "D"] as const) {
    try {
      return executeMove(state, { dir });
    } catch {
      // illegal from this square; try the next direction
    }
  }
  return null;
}

describe("cube params", () => {
  it("encodes with the solid letter and dimensions", () => {
    expect(encodeParams({ solid: SolidType.Cube, d1: 4, d2: 4 }, true)).toBe("c4x4");
    expect(encodeParams({ solid: SolidType.Tetrahedron, d1: 1, d2: 2 }, true)).toBe(
      "t1x2",
    );
  });

  it("decodes leniently: missing letter and missing xN", () => {
    // No leading solid letter ⇒ keep the default solid (cube).
    expect(decodeParams("4x4")).toEqual({ solid: SolidType.Cube, d1: 4, d2: 4 });
    // No `xN` ⇒ d2 defaults to d1.
    expect(decodeParams("o3")).toEqual({ solid: SolidType.Octahedron, d1: 3, d2: 3 });
  });

  it("validates presets and rejects degenerate params", () => {
    for (const p of PRESETS) expect(paramsError(cubeGame, p, true)).toBeNull();
    // A 1x1 square grid is too small for the cube.
    expect(
      paramsError(cubeGame, { solid: SolidType.Cube, d1: 1, d2: 1 }, true),
    ).not.toBeNull();
    // Negative dimensions.
    expect(paramsError(cubeGame, { solid: SolidType.Cube, d1: -1, d2: 4 }, true)).toBe(
      "Width / top must be at least 0.",
    );
  });

  it("names the solid alone at its preset grid, and the grid otherwise", () => {
    const titles = (presetMenu(cubeGame).submenu ?? []).map((e) => e.title);
    expect(titles).toEqual(["Cube", "Tetrahedron", "Octahedron", "Icosahedron"]);
    expect(describeParams(cubeGame, { solid: SolidType.Cube, d1: 5, d2: 5 })).toBe(
      "5x5 Cube",
    );
  });

  it("default params are the cube preset", () => {
    expect(defaultParams()).toEqual({ solid: SolidType.Cube, d1: 4, d2: 4 });
  });
});

describe("cube desc", () => {
  // A 3x1 square grid: one hex digit whose lowest bit is padding.
  const p: CubeParams = { solid: SolidType.Cube, d1: 3, d2: 1 };

  it("reads what the encoder writes", () => {
    expect(validateDesc(cubeGame, p, "A,1")).toBeNull();
    expect(validateDesc(cubeGame, p, "0,2")).toBeNull();
  });

  it("refuses a start square off the grid, lowercase hex, set padding bits and junk", () => {
    expect(validateDesc(cubeGame, p, "A,3")).toBe(DESC_OUT_OF_RANGE);
    expect(validateDesc(cubeGame, p, "a,1")).toBe(descBadCharacter("a"));
    expect(validateDesc(cubeGame, p, "B,1")).toBe(descBadCharacter("B"));
    expect(validateDesc(cubeGame, p, "AA,1")).toBe(descBadCharacter("A"));
    expect(validateDesc(cubeGame, p, "A,1x")).toBe(DESC_TOO_LONG);
    expect(validateDesc(cubeGame, p, "A,")).toBe(DESC_TOO_SHORT);
    expect(validateDesc(cubeGame, p, "A")).toBe(DESC_TOO_SHORT);
  });
});

describe("cube generation + description", () => {
  it("produces a valid, parseable description for every preset", () => {
    const rng = randomNew("cube-test-seed");
    for (const p of PRESETS) {
      const { desc } = newDesc(p, rng);
      expect(validateDesc(cubeGame, p, desc)).toBeNull();
      const state = newState(p, desc);
      // Exactly nfaces squares are painted blue at the start; none on faces.
      const solid = SOLIDS[p.solid];
      let blueSquares = 0;
      for (const b of state.blue) blueSquares += b;
      expect(blueSquares).toBe(solid.nfaces);
      expect(totalBlue(state)).toBe(solid.nfaces);
      // Start square is non-blue and in range.
      expect(state.current).toBeGreaterThanOrEqual(0);
      expect(state.current).toBeLessThan(state.grid.length);
      expect(state.blue[state.current]).toBe(0);
    }
  });

  it("enumerates the documented number of squares", () => {
    // Square grid: d1*d2. Triangular: d1^2 + d2^2 + 4*d1*d2.
    expect(tilesOf("squares", 4, 4).length).toBe(tilingArea("squares", 4, 4));
    expect(tilesOf("triangles", 1, 2).length).toBe(tilingArea("triangles", 1, 2));
    expect(tilesOf("triangles", 3, 3).length).toBe(tilingArea("triangles", 3, 3));
  });
});

describe("cube rolling", () => {
  it("conserves total paint and yields a full face permutation", () => {
    const rng = randomNew("cube-roll-seed");
    for (const p of PRESETS) {
      const { desc } = newDesc(p, rng);
      let state = newState(p, desc);
      const solid = SOLIDS[p.solid];

      for (let step = 0; step < 40; step++) {
        const next = anyLegalRoll(state);
        expect(next).not.toBeNull();
        if (!next) break;
        state = next;
        // Paint is swapped, never created or destroyed.
        expect(totalBlue(state)).toBe(solid.nfaces);
        // Every face received a color from the permutation (no -1 left).
        for (const f of state.faceColors) expect(f).toBeGreaterThanOrEqual(0);
        // Move counter advances.
        expect(state.movecount).toBe(step + 1);
      }
    }
  });

  it("does not mutate the source state", () => {
    const rng = randomNew("cube-immutable-seed");
    const p = PRESETS[0];
    const { desc } = newDesc(p, rng);
    const state = newState(p, desc);
    const before = {
      current: state.current,
      blue: Uint8Array.from(state.blue),
      faceColors: Int32Array.from(state.faceColors),
      movecount: state.movecount,
    };
    anyLegalRoll(state);
    expect(state.current).toBe(before.current);
    expect(state.movecount).toBe(before.movecount);
    expect(Array.from(state.blue)).toEqual(Array.from(before.blue));
    expect(Array.from(state.faceColors)).toEqual(Array.from(before.faceColors));
  });

  it("rolling right then left returns the cube to its start, paint restored", () => {
    // Place a cube where a right and then left roll are both legal: an
    // interior square of the 4x4 grid.
    const p: CubeParams = { solid: SolidType.Cube, d1: 4, d2: 4 };
    // Hand-built description: blue squares are irrelevant for reversal;
    // pick start square index 5 (interior: x=1,y=1) with no blue squares.
    const area = areaOf(p);
    const desc = `${"0".repeat(Math.floor((area + 3) / 4))},5`;
    const start = newState(p, desc);

    const rolledRight = executeMove(start, { dir: "R" });
    expect(rolledRight.current).not.toBe(start.current);
    const back = executeMove(rolledRight, { dir: "L" });
    expect(back.current).toBe(start.current);
    // Two paint swaps with the same square return the faces to start.
    expect(Array.from(back.faceColors)).toEqual(Array.from(start.faceColors));
  });

  it("completes when every face is painted blue (BFS to a real win)", () => {
    // A small all-blue cube grid: a bounded breadth-first search over
    // (square, face-paint, square-paint) states must find a roll
    // sequence that collects all six faces, and the engine must flag
    // completion exactly when it does. This exercises the full
    // roll → face-permutation → paint-swap → completion machinery.
    const p: CubeParams = { solid: SolidType.Cube, d1: 3, d2: 3 };
    const area = areaOf(p);
    const fullHexDigits = "F".repeat(Math.floor(area / 4));
    const rem = area % 4;
    const tail = rem ? "0123456789ABCDEF"[((1 << rem) - 1) << (4 - rem)] : "";
    const start = newState(p, `${fullHexDigits}${tail},0`); // all squares blue
    expect(cubeGame.status(start)).toBe("ongoing");

    const key = (s: CubeState): string => {
      let fm = 0;
      for (let i = 0; i < s.faceColors.length; i++) if (s.faceColors[i]) fm |= 1 << i;
      let bm = 0;
      for (let i = 0; i < s.blue.length; i++) if (s.blue[i]) bm |= 1 << i;
      return `${s.current}|${fm}|${bm}`;
    };

    const seen = new Set<string>([key(start)]);
    let frontier: CubeState[] = [start];
    let won: CubeState | null = null;
    for (let depth = 0; depth < 40 && !won && frontier.length; depth++) {
      const next: CubeState[] = [];
      for (const s of frontier) {
        for (const dir of ["L", "R", "U", "D"] as const) {
          let cand: CubeState;
          try {
            cand = executeMove(s, { dir });
          } catch {
            continue;
          }
          if (cubeGame.status(cand) === "solved") {
            won = cand;
            break;
          }
          const k = key(cand);
          if (!seen.has(k)) {
            seen.add(k);
            next.push(cand);
          }
        }
        if (won) break;
      }
      frontier = next;
    }

    expect(won).not.toBeNull();
    // At a win every face is blue; paint is conserved at the board's
    // initial total (all `area` squares were blue, more than the six
    // faces, so leftover blue squares remain — upstream lets the solved
    // cube keep rolling).
    if (won) {
      for (const f of won.faceColors) expect(f).toBe(1);
      expect(totalBlue(won)).toBe(totalBlue(start));
      // A finished solid rolls freely: no paint moves, and it stays solved.
      let rolled: CubeState | null = null;
      for (const dir of ["L", "R", "U", "D"] as const) {
        try {
          rolled = executeMove(won, { dir });
          break;
        } catch {}
      }
      if (rolled === null) throw new Error("the won solid cannot roll");
      expect(Array.from(rolled.blue)).toEqual(Array.from(won.blue));
      expect(cubeGame.status(rolled)).toBe("solved");
    }
  });
});

describe("Show solution", () => {
  const solve = cubeGame.solve as NonNullable<typeof cubeGame.solve>;

  /** The board Show solution leaves from `s`, after checking it is one move. */
  const solveFrom = (s: CubeState): CubeState => {
    const res = solve(s, s);
    if (!res.ok) throw new Error(res.error);
    if (!("solution" in res.move)) throw new Error("not a line of rolls");
    const after = executeMove(s, res.move);
    expect(after.via.length).toBe(res.move.solution.length - 1);
    expect(after.movecount).toBe(s.movecount + res.move.solution.length);
    return after;
  };

  it("finishes every preset from the deal and from a board part-played", () => {
    for (const p of PRESETS) {
      for (const seed of ["s-a", "s-b", "s-c"]) {
        let s = newState(p, newDesc(p, randomNew(seed)).desc);
        expect(cubeGame.status(solveFrom(s)), `${seed} ${encodeParams(p, true)}`).toBe(
          "solved",
        );
        // Wander, putting paint down on the way, and solve from there.
        const rng = randomNew(`${seed}-rolls`);
        for (let i = 0; i < 25; i++) {
          const legal = DIR_CHARS.filter((_, r) => rollDest(s, r) >= 0);
          s = executeMove(s, { dir: legal[randomUpto(rng, legal.length)] });
        }
        if (cubeGame.status(s) === "solved") continue;
        expect(cubeGame.status(solveFrom(s)), `${seed} ${encodeParams(p, true)}`).toBe(
          "solved",
        );
      }
    }
  });

  it("refuses rather than offer a line that stops short of the finish", () => {
    const p = PRESETS[3];
    const s = newState(p, newDesc(p, randomNew("short")).desc);
    // An allowance the planner spends before its first line ends.
    expect(finishingRolls(s, { left: 50 }).kind).toBe("out-of-reach");
    expect(finishingRolls(s).kind).toBe("found");
  });

  it("refuses a solution that is not a list of rolls", () => {
    const s = newState(PRESETS[0], newDesc(PRESETS[0], randomNew("x")).desc);
    const foreign = { solution: "LR" } as unknown as CubeMove;
    expect(() => executeMove(s, foreign)).toThrow(/cube: executeMove: unrecognized/);
  });
});

describe("turning the board", () => {
  const turn = cubeGame.transposeParams as NonNullable<typeof cubeGame.transposeParams>;

  it("turns a cube's grid and no triangle grid", () => {
    expect(turn({ solid: SolidType.Cube, d1: 4, d2: 6 })).toEqual({
      solid: SolidType.Cube,
      d1: 6,
      d2: 4,
    });
    for (const solid of [
      SolidType.Tetrahedron,
      SolidType.Octahedron,
      SolidType.Icosahedron,
    ])
      expect(turn({ solid, d1: 2, d2: 3 })).toBeNull();
  });
});

describe("cube Game wiring", () => {
  it("advertises the right capabilities", () => {
    expect(cubeGame.id).toBe("cube");
    expect(cubeGame.textFormat).toBeUndefined();
    expect(cubeGame.statusbarText).toBeDefined();
    expect(cubeGame.findMistakes).toBeUndefined();
  });

  it("status reflects completion", () => {
    const p = PRESETS[0];
    const rng = randomNew("cube-status-seed");
    const { desc } = newDesc(p, rng);
    const state = newState(p, desc);
    expect(cubeGame.status(state)).toBe("ongoing");
    const painted = new Int32Array(state.faceColors.length).fill(1);
    expect(cubeGame.status({ ...state, faceColors: painted })).toBe("solved");
  });

  it("reports a directions mask for square grids with no diagonals", () => {
    const sq = tilesOf("squares", 4, 4)[0];
    expect(sq.directions[Direction.UpLeft]).toBe(0);
    expect(sq.directions[Direction.Left]).not.toBe(0);
  });

  it("triangular grids carry diagonal direction masks", () => {
    const squares = tilesOf("triangles", 1, 2);
    // At least one triangle exposes a diagonal roll.
    expect(squares.some((s) => s.directions[Direction.UpLeft] !== 0)).toBe(true);
  });
});

// --- input -----------------------------------------------------------

const newUi = cubeGame.newUi.bind(cubeGame);
const interpretMove = cubeGame.interpretMove.bind(cubeGame);
const newDrawState = cubeGame.newDrawState as NonNullable<typeof cubeGame.newDrawState>;
const cubeRedraw = cubeGame.redraw as NonNullable<typeof cubeGame.redraw>;

/** A 4×4 cube board with the solid on the interior square (1,1) (index 5)
 * where all four orthogonal rolls are legal, sized so `ds` has a real
 * grid scale + origin for click-bearing maths. */
function interiorCube(): { state: CubeState; ui: CubeUi; ds: CubeDrawState } {
  const p: CubeParams = { solid: SolidType.Cube, d1: 4, d2: 4 };
  const area = areaOf(p);
  const state = newState(p, `${"0".repeat(Math.floor((area + 3) / 4))},5`);
  const ds = newDrawState(state, cubeGame.preferredTileSize);
  return { state, ui: newUi(state), ds };
}

describe("cube input", () => {
  it("maps cursor keys to the matching roll", () => {
    const { state, ui, ds } = interiorCube();
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, CURSOR_RIGHT)).toEqual({
      dir: "R",
    });
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, CURSOR_LEFT)).toEqual({
      dir: "L",
    });
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, CURSOR_UP)).toEqual({
      dir: "U",
    });
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, CURSOR_DOWN)).toEqual({
      dir: "D",
    });
  });

  it("maps the numeric keypad to rolls", () => {
    const { state, ui, ds } = interiorCube();
    // '6' = right, '4' = left, '8' = up, '2' = down on the keypad.
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, MOD_NUM_KEYPAD | 0x36)).toEqual(
      {
        dir: "R",
      },
    );
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, MOD_NUM_KEYPAD | 0x38)).toEqual(
      {
        dir: "U",
      },
    );
    const pad = (digit: string) =>
      interpretMove(
        state,
        ui,
        ds,
        { x: 0, y: 0 },
        MOD_NUM_KEYPAD | digit.charCodeAt(0),
      );
    expect([pad("4"), pad("2")]).toEqual([{ dir: "L" }, { dir: "D" }]);
    // A square grid has no diagonal roll, and the pad's middle names none.
    expect(["7", "9", "1", "3", "5"].map(pad)).toEqual([null, null, null, null, null]);
  });

  it("rolls toward a left-click's bearing from the square center", () => {
    const { state, ui, ds } = interiorCube();
    // Square 5 center in pixels: x*gs+ox, y*gs+oy.
    const sq = state.grid[5];
    const cx = Math.trunc(sq.x * ds.tileSize) + ds.ox;
    const cy = Math.trunc(sq.y * ds.tileSize) + ds.oy;
    const click = (dx: number, dy: number) =>
      interpretMove(state, ui, ds, { x: cx + dx, y: cy + dy }, LEFT_BUTTON);
    expect(click(40, 0)).toEqual({ dir: "R" });
    expect(click(-40, 0)).toEqual({ dir: "L" });
    expect(click(0, 40)).toEqual({ dir: "D" });
    expect(click(0, -40)).toEqual({ dir: "U" });
  });

  it("ignores a dead-center click and unhandled buttons", () => {
    const { state, ui, ds } = interiorCube();
    const sq = state.grid[5];
    const cx = Math.trunc(sq.x * ds.tileSize) + ds.ox;
    const cy = Math.trunc(sq.y * ds.tileSize) + ds.oy;
    expect(interpretMove(state, ui, ds, { x: cx, y: cy }, LEFT_BUTTON)).toBeNull();
    expect(interpretMove(state, ui, ds, { x: 0, y: 0 }, 0x9999)).toBeNull();
  });
});

describe("cube rolling on triangular grids", () => {
  // Rolling over an edge and back must restore the solid exactly — on
  // the triangular grid this exercises the flipped-triangle seating
  // (`flipPoly`/`alignPolyKeys`) the square-grid cube never hits.
  it("a roll is reversible across the shared edge (tetrahedron)", () => {
    const rng = randomNew("cube-tri-reverse");
    const p: CubeParams = { solid: SolidType.Tetrahedron, d1: 1, d2: 2 };
    const { desc } = newDesc(p, rng);
    const start = newState(p, desc);

    const out = anyLegalRoll(start);
    expect(out).not.toBeNull();
    if (!out) return;

    // Find the roll from `out` that lands back on the start square.
    let back: CubeState | null = null;
    for (const dir of ["L", "R", "U", "D"] as const) {
      try {
        const cand = executeMove(out, { dir });
        if (cand.current === start.current) {
          back = cand;
          break;
        }
      } catch {
        // illegal from here
      }
    }
    expect(back).not.toBeNull();
    if (!back) return;
    // Orientation and paint are exactly restored.
    expect(Array.from(back.faceColors)).toEqual(Array.from(start.faceColors));
    expect(Array.from(back.blue)).toEqual(Array.from(start.blue));
  });

  it("every preset's solid seats on every grid square (alignment never fails)", () => {
    // newState aligns the solid on its start square; do it for *every*
    // square to prove the geometry seats across the whole arena, both
    // triangle orientations included.
    for (const p of PRESETS) {
      const area = areaOf(p);
      const hexlen = Math.floor((area + 3) / 4);
      for (let sq = 0; sq < area; sq++) {
        // No blue squares; start the solid on square `sq`.
        expect(() => newState(p, `${"0".repeat(hexlen)},${sq}`)).not.toThrow();
      }
    }
  });
});

/**
 * The planner keeps its own roll over packed positions, since its searches
 * store hundreds of thousands of them; this holds it to the description's
 * roll: from random positions on every preset, with too little paint, a
 * solid's worth and paint to spare, each roll lands on the same square and
 * leaves the same paint on the arena and the faces.
 */
describe("the planner's roll", () => {
  it("rolls as the description says", () => {
    let rolls = 0;
    let swaps = 0;
    for (const p of PRESETS) {
      const rng = randomNew(`held ${encodeParams(p, true)}`);
      const dealt = newState(p, newDesc(p, rng).desc);
      const packer = new Packer(rollsOf(dealt));
      for (let k = 0; k < 60; k++) {
        const odds = [0.2, 0.5, 0.8][k % 3];
        const s: CubeState = {
          ...dealt,
          current: randomUpto(rng, dealt.grid.length),
          blue: Int32Array.from(dealt.blue, () =>
            randomUpto(rng, 100) < odds * 100 ? 1 : 0,
          ),
          faceColors: Int32Array.from(dealt.faceColors, () => randomUpto(rng, 2)),
        };
        packer.packState(s);
        const from = packer.buf.slice();
        for (const r of [0, 1, 2, 3] as const) {
          const legal = rollDest(s, r) >= 0;
          expect(packer.roll(from, r)).toBe(legal);
          if (!legal) continue;
          rolls++;
          const after = executeMove(s, { dir: DIR_CHARS[r] });
          packer.packState(after);
          const want = packer.buf.slice();
          packer.roll(from, r);
          expect([...packer.buf]).toEqual([...want]);
          if (after.blue[after.current] !== s.blue[after.current]) swaps++;
        }
      }
    }
    expect(rolls).toBeGreaterThan(500);
    expect(swaps).toBeGreaterThan(100);
  });
});

describe("the engine's tiling of a list board (the `paving` fixture)", () => {
  const pave = positionParts("paving", paving);
  // Every menu board, and custom boards each side of every bound but the
  // room the deal needs for the painted squares and the solid (c2x2, t2x0
  // and o0x3 the hand-written refuses), which is the deal's.
  const written = [
    ...cubeGame.menu.boards.map((p) => encodeParams(p, true)),
    "4x4",
    "7",
    "c3x5",
    "c2x4",
    "c1x9",
    "t0x0",
    "t3x0",
    "o0x4",
    "i40x40",
    "c100x100",
    "c101x100",
    "i41x41",
  ];

  it.each(written)("reads %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = pave.decodeParams(text);
    expect(p.sizes).toEqual({
      solid: own.solid,
      d1: own.d1,
      d2: own.d2,
      tiles: areaOf(own),
    });
    expect(p.w).toBe(areaOf(own));
    expect(pave.encodeParams(p, true)).toBe(encodeParams(own, true));
    expect(pave.validateParams(p, true)).toBe(validateParams(own, true));
    expect(describeParams(pave, p)).toBe(describeParams(cubeGame, own));
    const turned = pave.transposeParams?.(p) ?? null;
    const ownTurned = cubeGame.transposeParams?.(own) ?? null;
    expect(turned === null ? null : pave.encodeParams(turned, true)).toBe(
      ownTurned === null ? null : encodeParams(ownTurned, true),
    );
  });

  it("offers the hand-written's Custom fields, in its order", () => {
    expect(pave.paramConfig.map((i) => [i.kw, i.name])).toEqual(
      cubeGame.paramConfig.map((i) => [i.kw, i.name]),
    );
  });
});

describe("the engine's solid rolled over its tiling (the `tumbling` fixture)", () => {
  const tumble = positionParts("tumbling", tumbling);
  const deal = positionDeal(tumbling);
  const menuBoards = cubeGame.menu.boards.map((p) => encodeParams(p, true));

  // The room the deal needs is refused as the hand-written refuses it: a
  // class short of squares (c2x2's cube on four, t2x0's tetrahedron on one
  // a class), and no square left for the solid (o0x3, c2x3).
  it.each([
    ...menuBoards,
    "c2x2",
    "c2x3",
    "c3x3",
    "t2x0",
    "t3x0",
    "o0x3",
    "o0x4",
    "i1x1",
  ])("refuses %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = tumble.decodeParams(text);
    expect(p.sizes?.["nfaces"]).toBe(SOLIDS[own.solid].nfaces);
    expect(tumble.validateParams(p, true)).toBe(validateParams(own, true));
  });

  it("says the room in the second side's doc", () => {
    const doc = tumble.paramConfig.find((i) => i.kw === "height-bottom")?.doc ?? "";
    expect(doc).toContain(
      "the grid needs room for every painted square with a square to spare for the solid to start on",
    );
  });

  it.each(menuBoards)("loads each of %s's game IDs as the same board", (text) => {
    const own = decodeParams(text);
    const p = tumble.decodeParams(text);
    const rng = randomNew(`tumbling ${text}`);
    for (let k = 0; k < 20; k++) {
      const { desc } = newDesc(own, rng);
      const hand = newState(own, desc);
      const s = tumble.newState(p, desc);
      expect([...s.position.blue]).toEqual([...hand.blue]);
      expect(s.position.at.indexOf(1)).toBe(hand.current);
      expect([...s.position.paint]).toEqual([...hand.faceColors]);
      expect(
        encodePosition(tumbling.play.id, p.w, { ...s.board, position: s.position }),
      ).toBe(desc);
      // The tables the rules read are the hand-written's.
      const { dest, source, down } = dealtOf(hand);
      expect(s.board.dealt).toMatchObject({ dest, source, down });
    }
  });

  it("refuses an ID in lowercase hex, as the hand-written does", () => {
    const p = tumble.decodeParams("c4x4");
    expect(validateDesc(tumble, p, "0f00,5")).not.toBeNull();
    expect(validateDesc(tumble, p, "0F00,5")).toBeNull();
    expect(validateDesc(cubeGame, decodeParams("c4x4"), "0f00,5")).not.toBeNull();
  });

  it.each(menuBoards)("deals %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = tumble.decodeParams(text);
    const solid = SOLIDS[own.solid];
    const tiles = tilesOf(tilingOf(own.solid), own.d1, own.d2);
    const rng = randomNew(`tumbling deal ${text}`);
    const starts = new Set<number>();
    for (let k = 0; k < 40; k++) {
      const { desc } = deal(p, rng);
      // A board the hand-written loads, a face's worth of paint in each
      // class and the solid on a plain square.
      const hand = newState(own, desc);
      const perClass = new Array<number>(solid.classes).fill(0);
      hand.blue.forEach((b, c) => {
        perClass[restClass(solid, tiles[c])] += b;
      });
      expect(perClass).toEqual(
        new Array(solid.classes).fill(solid.nfaces / solid.classes),
      );
      expect(hand.blue[hand.current]).toBe(0);
      starts.add(hand.current);
    }
    expect(starts.size).toBeGreaterThan(5);
  });

  // Every key, and presses all round the solid near and far, from the solid
  // on every square of a dealt board: the same roll as the hand-written, or
  // none where it makes none. The angles miss every corner's ray, where the
  // two part sectors on either side of a tie. A hint's click beyond the side
  // makes that roll.
  it.each(menuBoards)("aims across a side of %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = tumble.decodeParams(text);
    const tiled = boardTiling(tumbling.play, p);
    if (tiled === null) throw new Error("a tiled board");
    const ts = cubeGame.preferredTileSize;
    const { desc } = newDesc(own, randomNew(`tumbling aim ${text}`));
    const painted = desc.split(",")[0];
    const keys = [
      CURSOR_LEFT,
      CURSOR_RIGHT,
      CURSOR_UP,
      CURSOR_DOWN,
      ...[..."123456789"].map((d) => MOD_NUM_KEYPAD | d.charCodeAt(0)),
    ];
    let rolls = 0;
    for (let at = 0; at < tiled.tiles.length; at++) {
      const hand = newState(own, `${painted},${at}`);
      const handDs = newDrawState(hand, ts);
      const s = tumble.newState(p, `${painted},${at}`);
      const ui = tumble.newUi(s);
      const ds = tumble.newDrawState(s, ts);
      const { x, y } = tiled.tiles[at];
      const center = {
        x: Math.trunc(x * ts) + handDs.ox,
        y: Math.trunc(y * ts) + handDs.oy,
      };
      const presses = [0.3, 0.7, 1.6].flatMap((r) =>
        Array.from({ length: 36 }, (_, k) => {
          const angle = ((k * 10 + 5.5) * Math.PI) / 180;
          return {
            x: center.x + r * ts * Math.cos(angle),
            y: center.y + r * ts * Math.sin(angle),
          };
        }),
      );
      const asks = [
        ...keys.map((k) => [center, k] as const),
        ...presses.map((at) => [at, LEFT_BUTTON] as const),
        [center, LEFT_BUTTON] as const,
      ];
      for (const [point, button] of asks) {
        const made = tumble.interpretMove(s, ui, ds, point, button);
        const expected = interpretMove(hand, newUi(hand), handDs, point, button);
        const way =
          made !== null && typeof made === "object" && "r" in made ? made.r : null;
        expect(way === null ? null : { dir: DIR_CHARS[way as number] }).toEqual(
          expected,
        );
        if (way !== null) rolls++;
      }
      expect(tumble.keysActAt?.(s, ui, ds)).toEqual(center);
      for (let r = 0; r < 4; r++) {
        if (rollDest(hand, r) < 0) continue;
        const click = sideClick(tiled, ts, at, r);
        const made = tumble.interpretMove(s, ui, ds, click, LEFT_BUTTON);
        expect(made).toMatchObject({ s: at, r });
      }
    }
    expect(rolls).toBeGreaterThan(tiled.tiles.length * 50);
  });

  type Tumbled = ReturnType<typeof tumble.newState>;
  /** What a frame shows beside the board. */
  type Shown = { readonly flash?: Flash; readonly hint?: HintStep<unknown> };
  const TS = cubeGame.preferredTileSize;

  /** The hand-written's ops for a frame from `prev` to `state`. */
  function handOps(
    prev: CubeState | null,
    state: CubeState,
    dir: number,
    animTime: number,
    shown: Shown = {},
  ): DrawOp[] {
    const dr = new RecordingDrawing(cubeGame.colors(DEFAULT_BACKGROUND));
    cubeRedraw(dr, newDrawState(state, TS), {
      prev,
      state,
      dir,
      ui: newUi(state),
      animTime,
      flash: NO_FLASH,
      ...shown,
    } as Frame<CubeState, CubeUi, CubeMove>);
    return dr.ops;
  }

  /** The fixture's ops for the same frame. */
  function engineOps(
    prev: Tumbled | null,
    state: Tumbled,
    dir: number,
    animTime: number,
    shown: Shown = {},
  ): DrawOp[] {
    const dr = new RecordingDrawing(tumble.colors(DEFAULT_BACKGROUND));
    tumble.redraw(dr, tumble.newDrawState(state, TS), {
      prev,
      state,
      dir,
      ui: tumble.newUi(state),
      animTime,
      flash: NO_FLASH,
      ...shown,
    } as Parameters<typeof tumble.redraw>[2]);
    return dr.ops;
  }

  /** The hint's words, a ring on `ring` and an outline on `outline`, each a
   * tile marked as `kind` names one. */
  function marked<E>(
    kind: MarkKind<E>,
    of: (t: number) => E,
    ring: number,
    outline: number,
  ): HintStep<unknown> {
    const sentence = unshaped(
      phrase`${mark.as("ring", kind, [of(ring)], "the ring")} beside ${mark.as("outline", kind, [of(outline)], "the outline")}.`,
      "callout",
    );
    return { move: null, rung: "test", explanation: sentence.text, words: sentence };
  }

  // The board drawn at rest and at a hint's marks with the solid on every
  // tile, every roll from there forward and undone at two points of it, and
  // the win flash: the same ops as the hand-written, so the palette, layout,
  // the solid's pose and the roll about its edge are the hand-written's.
  it.each(menuBoards)("draws %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = tumble.decodeParams(text);
    expect(tumble.preferredTileSize).toBe(TS);
    expect(tumble.computeSize(p, TS)).toEqual(cubeGame.computeSize(own, TS));
    expect(tumble.colors(DEFAULT_BACKGROUND)).toEqual(
      cubeGame.colors(DEFAULT_BACKGROUND),
    );
    const { desc } = newDesc(own, randomNew(`tumbling draw ${text}`));
    const painted = desc.split(",")[0];
    const flash: Flash = {
      time: 0.1,
      winning: true,
      win: (step) => (step > 0 ? WIN_BODY : WIN_NONE),
    };
    let rolls = 0;
    for (let at = 0; at < areaOf(own); at++) {
      const h = newState(own, `${painted},${at}`);
      const s = tumble.newState(p, `${painted},${at}`);
      expect(engineOps(null, s, 1, 0)).toEqual(handOps(null, h, 1, 0));
      expect(engineOps(null, s, 1, 0, { flash })).toEqual(
        handOps(null, h, 1, 0, { flash }),
      );
      const ring = (at + 1) % areaOf(own);
      const onTile = (t: number) => ({ x: t, y: 0 });
      expect(
        engineOps(null, s, 1, 0, { hint: marked(CELL, onTile, ring, at) }),
      ).toEqual(handOps(null, h, 1, 0, { hint: marked(SQUARE, (t) => t, ring, at) }));
      for (let r = 0; r < 4; r++) {
        if (rollDest(h, r) < 0) continue;
        const h2 = executeMove(h, { dir: DIR_CHARS[r] });
        const s2 = tumble.executeMove(s, { move: "roll", s: at, r });
        expect(tumble.animLength?.(s, s2, 1, {})).toBeCloseTo(
          cubeGame.animLength?.(h, h2, 1, {}) ?? -1,
        );
        for (const t of [0.04, 0.09]) {
          expect(engineOps(s, s2, 1, t)).toEqual(handOps(h, h2, 1, t));
          expect(engineOps(s2, s, -1, t)).toEqual(handOps(h2, h, -1, t));
        }
        rolls++;
      }
    }
    expect(rolls).toBeGreaterThan(areaOf(own) * 2);
  });

  // A line of rolls, short and long enough to be quickened, played roll by
  // roll forward and undone, as the hand-written plays Solve's line.
  it.each([
    ["a short line", 3],
    ["a long line, quickened", 60],
  ])("plays %s roll by roll as the hand-written does", (_name, length) => {
    const own = decodeParams("c4x4");
    const p = tumble.decodeParams("c4x4");
    const { desc } = newDesc(own, randomNew("tumbling line"));
    const h = newState(own, desc);
    const s = tumble.newState(p, desc);
    // Back and forth along a side the solid can roll across.
    const r = [1, 0, 3, 2].find((w) => rollDest(h, w) >= 0) ?? -1;
    const back = r ^ 1;
    const ways = Array.from({ length }, (_, k) => (k % 2 ? back : r));
    const letters = ways.map((w) => DIR_CHARS[w]);
    const hLine = executeMove(h, { solution: letters });
    const line = ways.map((w, k) => ({
      move: "roll" as const,
      s: k % 2 ? rollDest(h, r) : h.current,
      r: w,
    }));
    const sLine = tumble.executeMove(s, { line });
    expect(sLine.via).toHaveLength(length - 1);
    const total = cubeGame.animLength?.(h, hLine, 1, {}) ?? -1;
    expect(tumble.animLength?.(s, sLine, 1, {})).toBeCloseTo(total);
    expect(tumble.animLength?.(sLine, s, -1, {})).toBeCloseTo(total);
    for (const k of [0, 0.4, 1.5, length - 0.6]) {
      const at = (k * total) / length;
      expect(engineOps(s, sLine, 1, at)).toEqual(handOps(h, hLine, 1, at));
      expect(engineOps(sLine, s, -1, at)).toEqual(handOps(hLine, h, -1, at));
    }
  });
});

describe("the engine's planner gathers (the `tumbling` fixture)", () => {
  const game = positionGame("tumbling", tumbling);
  const menuBoards = cubeGame.menu.boards.map((p) => encodeParams(p, true));
  /** The hand-written's rung, as the description names its step. */
  const stepOf = (rung: string) =>
    rung.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

  // Along a walk that follows the hint's first roll to the finish, the whole
  // plan at every position the same as the hand-written's: each roll, its
  // step, words and marks, and where a leg begins; and Solve's line the same
  // from the deal.
  it.each(menuBoards)("plans %s as the hand-written does", (text) => {
    const own = decodeParams(text);
    const p = game.decodeParams(text);
    const rng = randomNew(`gathers judged ${text}`);
    let steps = 0;
    for (let k = 0; k < 2; k++) {
      const { desc } = newDesc(own, rng);
      let h = newState(own, desc);
      let s = game.newState(p, desc);
      const hSolve = cubeGame.solve?.(h, h);
      const sSolve = game.solve?.(s, s);
      if (!hSolve?.ok || !sSolve?.ok) throw new Error(`${desc}: unsolved`);
      const line = (sSolve.move as { line: readonly { r: number }[] }).line;
      expect(line.map((m) => DIR_CHARS[m.r]).join(""), desc).toBe(
        (hSolve.move as { solution: readonly string[] }).solution.join(""),
      );
      while (cubeGame.status(h) !== "solved") {
        expect(steps, desc).toBeLessThan(2000);
        const hp = hint(h);
        const sp = game.hint.plan(s);
        if (!hp.ok || !sp.ok) throw new Error(`${desc}: a hint refused`);
        expect(sp.steps.length, desc).toBe(hp.steps.length);
        sp.steps.forEach((st, i) => {
          const hs = hp.steps[i];
          expect(DIR_CHARS[(st.move as { r: number }).r], desc).toBe(
            (hs.move as { dir: string }).dir,
          );
          expect(st.rung, desc).toBe(stepOf(hs.rung));
          expect(st.explanation, desc).toBe(hs.explanation);
          expect(st.continuesPrevious === true, desc).toBe(
            hs.continuesPrevious === true,
          );
          for (const role of ["ring", "outline"] as const)
            expect(
              stepMarks(st)
                .of(role, CELL)
                .map((c) => c.x),
              desc,
            ).toEqual(stepMarks(hs).of(role, SQUARE));
        });
        h = executeMove(h, hp.steps[0].move);
        s = game.executeMove(s, sp.steps[0].move);
        steps++;
      }
      expect(game.status(s), desc).toBe("solved");
    }
    expect(steps).toBeGreaterThan(10);
  });
});
