/**
 * Numbers that are their region's size, on the `heaping` fixture: an answer
 * dealt as areas (`sample.areas`), a board of numbers whose ladder rules
 * numbers out of squares and shows no note, a selection of whichever
 * squares the player gathers (`select: any`), walls and a finished shade read
 * off the values (`play.walls`, `play.finished`), and a region's numbers
 * hidden together (`deal.hide`'s `together`).
 */

import { describe, expect, it } from "vitest";
import * as heaping from "../../generated/engine/testing/fixtures/heaping/heaping.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  BACKSPACE,
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { seeded } from "../testing/dealt.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { selectUi } from "./extras/select.ts";
import { fillGame } from "./game.ts";
import { applyMove, type FillMove, fillMoveOf } from "./notes.ts";
import { numberInput } from "./numbers/numbers.ts";
import type { FillUi } from "./play.ts";
import { finishedOf } from "./render/layers/finished.ts";
import { readWallsOf } from "./render/layers/read-walls.ts";
import { searchBoard } from "./search.ts";
import { solveBoard } from "./solving.ts";

type Board = FillBoard;

const game = fillGame("heaping", heaping);

function dealt(id: string, seed: string): { b: Board; answer: number[] } {
  const p = game.decodeParams(id);
  const { aux, state } = seeded(game, p, `heaping-${id}-${seed}`);
  return {
    b: state,
    answer: Array.from(aux ?? "", (ch) => Number.parseInt(ch, 36)),
  };
}

/** The size of the group of equal numbers holding each square of `g`. */
function groupSizes(g: ArrayLike<number>, w: number, h: number): number[] {
  const out = new Array<number>(w * h).fill(0);
  for (let from = 0; from < w * h; from++) {
    if (out[from] !== 0) continue;
    const group = [from];
    const seen = new Set(group);
    for (let i = 0; i < group.length; i++) {
      const c = group[i];
      const [x, y] = [c % w, Math.floor(c / w)];
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const o = ny * w + nx;
        if (
          nx >= 0 &&
          nx < w &&
          ny >= 0 &&
          ny < h &&
          !seen.has(o) &&
          g[o] === g[from]
        ) {
          seen.add(o);
          group.push(o);
        }
      }
    }
    for (const c of group) out[c] = group.length;
  }
  return out;
}

describe("numbers dealt as their region's size", () => {
  it("deals a board whose answer's groups each hold their number of squares", () => {
    for (const seed of ["a", "b", "c"]) {
      const { b, answer } = dealt("7x9de", seed);
      expect(answer).toHaveLength(63);
      expect(groupSizes(answer, b.w, b.h)).toEqual(answer);
      expect(Math.max(...answer)).toBeLessThanOrEqual(9);
      const got = solveBoard(heaping, b, heaping.TIER.easy);
      expect(got.verdict).toBe("solved");
      expect(Array.from(got.values)).toEqual(answer);
    }
  });

  it("holds the largest number to the longer side, three at least", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      for (const [id, largest] of [
        ["2x2de", 3],
        ["5x3de", 5],
      ] as const) {
        const { answer } = dealt(id, seed);
        expect(Math.max(...answer)).toBeLessThanOrEqual(largest);
      }
    }
  });

  it("hints a board to its end by steps that fill, never one that only strikes", () => {
    const { b, answer } = dealt("7x9de", "hint");
    const got = game.hint?.plan(b);
    if (!got?.ok) throw new Error("no hint");
    let state = b;
    for (let guard = 0; guard < 200; guard++) {
      const next = game.hint?.plan(state);
      if (!next?.ok) break;
      expect(next.steps[0].explanation).not.toBe("");
      state = game.executeMove(state, next.steps[0].move);
    }
    expect(Array.from(state.values)).toEqual(answer);
  });
});

describe("a selection the player gathers", () => {
  const TS = 32;
  const ds = { tileSize: TS };
  const input = numberInput<typeof ds>(heaping, () => 0);
  const THREE = 51;
  /** A 4x4 board, empty but for a given 2 at square 1. */
  const board = (): Board => {
    const b = dealt("4x4de", "select").b;
    const values = new Int16Array(16);
    const fixed = new Uint8Array(16);
    values[1] = 2;
    fixed[1] = 1;
    return { ...b, values, fixed };
  };
  const at = (c: number) => ({
    x: (c % 4) * TS + TS / 2,
    y: Math.floor(c / 4) * TS + TS / 2,
  });
  const press = (b: Board, ui: FillUi, button: number, c = 0) =>
    input.interpretMove(b, ui, ds, at(c), button);
  /** A press on the first of `cells` and a drag over the rest. */
  const drag = (b: Board, cells: readonly number[]): FillUi => {
    const ui = game.newUi(b);
    press(b, ui, LEFT_BUTTON, cells[0]);
    // A quick pointer reports no drag on the square it pressed.
    for (const c of cells.slice(1)) press(b, ui, LEFT_DRAG, c);
    press(b, ui, LEFT_RELEASE, cells[cells.length - 1]);
    return ui;
  };
  const typed = (b: Board, ui: FillUi, button: number) => {
    const move = press(b, ui, button);
    expect(move).not.toBe(UI_UPDATE);
    return applyMove(heaping, b, fillMoveOf(move as FillMove, "test"));
  };

  it("takes every open square a drag passes over, and fills them as one move", () => {
    const b = board();
    const ui = drag(b, [0, 1, 2, 6, 10]);
    expect(selectUi.of(ui).cells).toEqual([0, 2, 6, 10]);
    const after = typed(b, ui, THREE);
    expect([0, 1, 2, 6, 10].map((c) => after.values[c])).toEqual([3, 2, 3, 3, 3]);
    expect(selectUi.of(ui).cells).toEqual([]);
    // Backspace empties them the same way.
    const emptied = typed(after, drag(after, [0, 2, 6]), BACKSPACE);
    expect([0, 2, 6, 10].map((c) => emptied.values[c])).toEqual([0, 0, 0, 3]);
  });

  it("starts from the square a press selected, or from none on a given", () => {
    const b = board();
    expect(selectUi.of(drag(b, [1, 2, 3])).cells).toEqual([2, 3]);
    const ui = drag(b, [0, 4]);
    press(b, ui, LEFT_BUTTON, 8);
    expect(selectUi.of(ui).cells).toEqual([]);
  });

  it("is gathered from the keyboard by Enter's drag and by Space", () => {
    const b = board();
    const ui = game.newUi(b);
    press(b, ui, CURSOR_SELECT);
    expect(selectUi.of(ui).cells).toEqual([]);
    press(b, ui, CURSOR_SELECT);
    press(b, ui, CURSOR_RIGHT);
    press(b, ui, CURSOR_RIGHT);
    press(b, ui, CURSOR_SELECT);
    press(b, ui, CURSOR_DOWN);
    // The given is passed over, and a move after the second Enter adds none.
    expect(selectUi.of(ui).cells).toEqual([0, 2]);
    press(b, ui, CURSOR_SELECT2);
    expect(selectUi.of(ui).cells).toEqual([0, 2, 6]);
    press(b, ui, CURSOR_SELECT2);
    expect(selectUi.of(ui).cells).toEqual([0, 2]);
    // The value goes to the selection, wherever the cursor is.
    const after = typed(b, ui, THREE);
    expect([0, 2, 6].map((c) => after.values[c])).toEqual([3, 3, 0]);
  });

  it("is let go by Escape, and by a move made some other way", () => {
    const b = board();
    const ui = drag(b, [0, 4, 8]);
    expect(press(b, ui, ESCAPE)).toBe(UI_UPDATE);
    expect(selectUi.of(ui).cells).toEqual([]);
    const gathered = drag(b, [0, 4]);
    game.changedState?.(gathered, b, b);
    expect(selectUi.of(gathered).cells).toEqual([]);
  });

  it("keeps a held press from becoming the other button, which has no action", () => {
    expect(game.input?.ignoresSecondaryButton).toBe(true);
    const b = board();
    const ui = drag(b, [0, 4]);
    for (const button of [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE])
      expect(press(b, ui, button, 8)).toBeNull();
    expect(selectUi.of(ui).cells).toEqual([0, 4]);
    expect(ui.cursor).toMatchObject({ x: 0, y: 1 });
  });
});

describe("walls and a finished shade read off the values", () => {
  /** A 4x2 board holding `values`, by row. */
  const holding = (values: readonly number[]): Board => ({
    ...dealt("4x2de", "walls").b,
    values: Int16Array.from(values),
  });
  // prettier-ignore
  const b = holding([2, 2, 3, 0, 1, 0, 0, 0]);
  const walls = readWallsOf(heaping, b);
  /** The sides of cell `c` walled, the board's rim among them. */
  const sides = (c: number): string =>
    ["top", "left", "bottom", "right"]
      .filter((_, k) => (walls?.[c] ?? 0) & (1 << k))
      .join(" ");

  it("walls two numbers that differ, and a region that has its squares", () => {
    // The pair of 2s is whole: walled from the 3, the 1 and the empty square.
    expect(sides(0)).toBe("top left bottom");
    expect(sides(1)).toBe("top bottom right");
    // The 3 has one square of three: no wall to the empty squares beside it.
    expect(sides(2)).toBe("top left");
    // The 1 is whole alone.
    expect(sides(4)).toBe("top left bottom right");
    expect(sides(6)).toBe("bottom");
  });

  it("marks a corner where two other squares' walls meet", () => {
    // The empty square at 6 has no wall above it or to its left, and its
    // neighbors' walls meet at its top left corner, not at its top right.
    expect((walls?.[6] ?? 0) >> 4).toBe(0b0001);
  });

  it("shades the squares of a region holding as many as its number", () => {
    expect([...(finishedOf(heaping, b) ?? [])]).toEqual([1, 1, 0, 0, 1, 0, 0, 0]);
    // A region grown past its number is no longer finished.
    const over = holding([2, 2, 2, 0, 1, 0, 0, 0]);
    expect([...(finishedOf(heaping, over) ?? [])]).toEqual([0, 0, 0, 0, 1, 0, 0, 0]);
  });
});

describe("a search with no group to assume in", () => {
  // Assuming in the first open square in reading order runs out of positions
  // on this board; the square with the fewest values left does not.
  it("assumes in the square with the fewest values left", () => {
    const b = game.newState(
      game.decodeParams("7x9du"),
      "3a3a8e9a44a89b44a8d888b7d9a7a87c5b8877a7f87",
    );
    expect(searchBoard(heaping, b).kind).toBe("one");
  });
});

describe("numbers hidden a region at a time", () => {
  /** How many of the answer's regions, over `n` deals of `game`, are left
   * with no number. */
  type Singly = Omit<typeof heaping, "hideTogether"> &
    Partial<Pick<typeof heaping, "hideTogether">>;
  const bare = (module: Singly, n: number): number => {
    const from = fillGame("heaping", module);
    let count = 0;
    for (let k = 0; k < n; k++) {
      const p = from.decodeParams("5x5de");
      const { desc, aux } = from.newDesc(p, randomNew(`bare-${k}`));
      const b = from.newState(p, desc) as Board;
      const solved = from.solve(b, b, aux);
      if (!solved.ok) throw new Error(solved.error);
      const { values } = applyMove(module, b, fillMoveOf(solved.move, "test"));
      const seen = new Set<number>();
      const sp = spaceOf(module, b);
      for (const first of sp.cells) {
        if (seen.has(first)) continue;
        const region = [first];
        seen.add(first);
        for (const c of region)
          for (const o of sp.adj4[c])
            if (!seen.has(o) && values[o] === values[c]) {
              seen.add(o);
              region.push(o);
            }
        if (region.every((c) => b.fixed[c] === 0)) count++;
      }
    }
    return count;
  };

  it("leaves more regions with no number than a hide square by square", () => {
    const together = bare(heaping, 20);
    const { hideTogether: _, ...without } = heaping;
    const singly = bare(without, 20);
    // 26 and 12 on these deals. Skipping the shortest run alone gives 15, so
    // the sets being tried is what the factor of two asks of.
    expect(together).toBeGreaterThanOrEqual(2 * singly);
  });
});
