/**
 * The player's mark on a face of a tiling (`play.faces`) and the clues beside
 * it, on the `penning` fixture: where a press and a key aim, what a mark
 * settles, how Check & Save, Solve and the hint read it, how a clue drawn as a
 * picture prints, and the deal that keeps one kind of clue a face.
 */

import { describe, expect, it } from "vitest";
import * as penning from "../../generated/engine/testing/fixtures/penning/penning.compiled.ts";
import { type GridType, gridNew } from "../board/grid/index.ts";
import { COL_ERROR } from "../color/roles.ts";
import { FACE_BLACK, generateLoop } from "../generate/loopgen.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import {
  type ClueList,
  joinedFaces,
  type Tiling,
  tilingSpace,
} from "../solve/describe-runtime.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import type { FillBoard } from "./board.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import type { FillMove } from "./notes.ts";
import { solveBoard } from "./solving.ts";
import { faceMiddles, tilingPoint } from "./tiling/geometry.ts";
import { tilingNoteSlot } from "./tiling/notes.ts";

const TS = 40;
const INSIDE = 1;
const OUTSIDE = 2;

const game = fillGame("penning", penning);
/** 3 by 3 squares: sheep at 0, 5 and 6, a wolf at 3, and a loop round every
 * face but 3 and 8. */
const PARAMS = { w: 3, h: 3, diff: 0, sizes: { type: 0 } };
const DESC = "S1aWaSS2a";
const fresh = (): FillBoard => game.newState(PARAMS, DESC);
const ds = game.newDrawState(fresh(), TS);
const grid = () => {
  const { tiling } = fresh();
  if (tiling === undefined) throw new Error("penning: no tiling");
  return tiling;
};

/** The pixel at the middle of face `f`. */
const middle = (f: number) => {
  const { x, y } = faceMiddles(grid())[f];
  return tilingPoint(grid(), TS, x, y);
};
/** The pixel at the middle of edge `e`. */
const along = (e: number) => {
  const { dot1, dot2 } = grid().edges[e];
  return tilingPoint(grid(), TS, (dot1.x + dot2.x) / 2, (dot1.y + dot2.y) / 2);
};
const press = (
  button: number,
  at: { x: number; y: number },
  board = fresh(),
): FillMove | null => {
  const made = game.interpretMove(board, game.newUi(board), ds, at, button);
  return made === null || typeof made === "symbol" ? null : (made as FillMove);
};
const facesOf = (b: FillBoard) => [...(tilingNoteSlot.of(b).faces ?? [])];

describe("where a press aims", () => {
  it("marks a face near its middle, inside by the left button and outside by the right", () => {
    expect(press(LEFT_BUTTON, middle(1))).toEqual({ face: [1, INSIDE] });
    expect(press(RIGHT_BUTTON, middle(1))).toEqual({ face: [1, OUTSIDE] });
  });

  it("takes a mark away by either button", () => {
    const marked = applyEdit(penning, fresh(), { face: [1, OUTSIDE] });
    for (const button of [LEFT_BUTTON, RIGHT_BUTTON])
      expect(press(button, middle(1), marked)).toEqual({ face: [1, 0] });
  });

  it("takes the edge at its middle, on every edge", () => {
    for (let e = 0; e < grid().numEdges; e++)
      expect(press(LEFT_BUTTON, along(e)), `edge ${e}`).toMatchObject({ set: [e, 1] });
  });

  it("leaves a face whose clue gives its mark, which an edit may not change", () => {
    expect(press(LEFT_BUTTON, middle(0))).toBeNull();
    expect(press(RIGHT_BUTTON, middle(3))).toBeNull();
    expect(() => applyEdit(penning, fresh(), { face: [0, OUTSIDE] })).toThrow(/given/);
  });

  it("drags a mark over the faces that held what the first did, and no edge", () => {
    let board = applyEdit(penning, fresh(), { face: [4, OUTSIDE] });
    const ui = game.newUi(board);
    for (const [button, at] of [
      [LEFT_BUTTON, middle(1)],
      [LEFT_DRAG, middle(4)],
      [LEFT_DRAG, middle(7)],
      [LEFT_RELEASE, middle(7)],
    ] as const) {
      const made = game.interpretMove(board, ui, ds, at, button);
      if (made !== null && typeof made !== "symbol")
        board = game.executeMove(board, made as FillMove);
    }
    expect(facesOf(board)).toEqual([0, INSIDE, 0, 0, OUTSIDE, 0, 0, INSIDE, 0]);
    expect([...board.values].every((v) => v === 0)).toBe(true);
  });
});

describe("the keys", () => {
  it("mark the face beside the cursor's edge, and take the mark away again", () => {
    let board = fresh();
    const ui = game.newUi(board);
    const at = { x: 0, y: 0 };
    game.interpretMove(board, ui, ds, at, CURSOR_RIGHT);
    game.interpretMove(board, ui, ds, at, CURSOR_DOWN);
    const key = "S".charCodeAt(0);
    const made = game.interpretMove(board, ui, ds, at, key) as Edit;
    expect(made.face?.[1]).toBe(INSIDE);
    board = game.executeMove(board, made);
    expect(game.interpretMove(board, ui, ds, at, key)).toEqual({
      face: [made.face?.[0], 0],
    });
  });
});

describe("what a mark is worth", () => {
  const solved = (): FillBoard => {
    const { verdict, values } = solveBoard(penning, fresh(), 0);
    expect(verdict).toBe("solved");
    return { ...fresh(), values };
  };

  it("is a mistake where the answer has the face on the other side", () => {
    const wrong = applyEdit(penning, fresh(), { face: [8, INSIDE, 2, INSIDE] });
    expect(game.mistakes?.find?.(wrong)).toEqual([{ kind: "face", cell: 8 }]);
  });

  it("counts for nothing once the loop is drawn", () => {
    const board = applyEdit(penning, solved(), { face: [8, INSIDE] });
    expect(game.status(board)).toBe("solved");
  });

  it("is what the hint goes on from", () => {
    const first = (b: FillBoard) => {
      const plan = game.hint?.plan(b, undefined);
      if (plan?.ok !== true) throw new Error("penning: no plan");
      return plan.steps;
    };
    const asked = first(fresh()).filter(
      ({ move }) => (move as Edit).face !== undefined,
    );
    expect(asked.length).toBeGreaterThan(0);
    // Made beforehand, no step asks for it.
    const [f, v] = (asked[0].move as Edit).face as readonly number[];
    const marked = applyEdit(penning, fresh(), { face: [f, v] });
    for (const { move } of first(marked)) expect((move as Edit).face?.[0]).not.toBe(f);
  });
});

describe("a clue drawn as a picture", () => {
  /** What the board with `values` set draws in the error role. */
  const inError = (values: readonly number[]): number => {
    const board = applyEdit(penning, fresh(), { set: [...values] });
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(board, TS), {
      prev: null,
      state: board,
      dir: 1,
      ui: game.newUi(board),
      animTime: 0,
      flash: NO_FLASH,
    });
    return opsOfKind(dr.ops, "polygon").filter((op) => op.outline === COL_ERROR).length;
  };

  it("is drawn in the error color once a loop leaves it on the wrong side", () => {
    const round = (f: number) =>
      grid().faces[f].edges.flatMap((e) => (e === null ? [] : [e.index, 1]));
    // A loop round the wolf alone shuts it in, and every sheep out.
    expect(inError([])).toBe(0);
    expect(inError(round(3))).toBeGreaterThan(0);
  });

  it("prints as its name's capital", () => {
    const text = game.textFormat?.(fresh()) ?? "";
    expect(text).toContain("S");
    expect(text).toContain("W");
  });
});

describe("one kind of clue a face", () => {
  it("deals no face two, and both kinds", () => {
    const kinds = { number: 0, animal: 0 };
    for (let seed = 0; seed < 10; seed++) {
      const { desc } = game.newDesc({ ...PARAMS, w: 5, h: 5 }, randomNew(`p${seed}`));
      const { dealt } = game.newState({ ...PARAMS, w: 5, h: 5 }, desc);
      const number = dealt["number"] as ClueList;
      const animal = dealt["animal"] as ClueList;
      for (const f of number.at) expect(animal.at).not.toContain(f);
      kinds.number += number.at.length;
      kinds.animal += animal.at.length;
    }
    expect(kinds.number).toBeGreaterThan(20);
    expect(kinds.animal).toBeGreaterThan(20);
  });
});

describe("the way out of a face", () => {
  const TYPES: readonly (readonly [GridType, number, number])[] = [
    ["square", 6, 6],
    ["honeycomb", 5, 5],
    ["cairo", 5, 5],
    ["kites", 4, 4],
    ["octagonal", 4, 4],
  ];

  it.each(TYPES)(
    "crosses an odd number of lines from inside alone, on %s",
    (type, w, h) => {
      const g = gridNew(type, w, h, null);
      const sp = tilingSpace(g as unknown as Tiling);
      const inside = new Int8Array(g.numFaces);
      generateLoop(g, inside, randomNew(`way-out ${type}`));
      const isLine = (e: number): boolean => {
        const { face1, face2 } = g.edges[e];
        const color = (f: { index: number } | null) =>
          f === null ? FACE_BLACK : inside[f.index];
        return color(face1) !== color(face2);
      };
      const sides = new Set<boolean>();
      for (const f of sp.faces) {
        const odd = sp.faceWayOut[f].filter(isLine).length % 2 === 1;
        expect(odd, `face ${f}`).toBe(inside[f] !== FACE_BLACK);
        sides.add(odd);
      }
      expect(sides.size).toBe(2);
      // The lines part the faces into the two sides, each reached whole.
      const open = sp.edges.filter((e) => !isLine(e));
      const from = sp.faces.find((f) => inside[f] !== FACE_BLACK) as number;
      expect(joinedFaces(sp, from, open)).toEqual(
        sp.faces.filter((f) => inside[f] !== FACE_BLACK),
      );
    },
  );
});
