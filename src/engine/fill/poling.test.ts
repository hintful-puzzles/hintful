/**
 * A part played whole, on the `poling` fixture, a board of numbers keeping
 * notes: a value placed in one square of a domino writes the other `4 - d`,
 * by a press, a key or any edit; outside notes each button's press goes
 * round its own values from the square pressed, and in notes it selects; the
 * hint's gesture makes its move by those presses.
 */

import { describe, expect, it } from "vitest";
import * as poling from "../../generated/engine/testing/fixtures/poling/poling.compiled.ts";
import { BLUE_BOLD, GREEN, RED } from "../color/colors.ts";
import { INK } from "../color/palette.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { type Flash, NO_FLASH, WIN_NONE } from "../render/win-wave.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import type { FillMove } from "./notes.ts";
import { numberInput } from "./numbers/numbers.ts";
import type { FillUi } from "./play.ts";
import { solveBoard } from "./solving.ts";

const game = fillGame("poling", poling);
type Board = FillBoard<poling.Dealt>;
const TS = 32;
const p = game.decodeParams("4x4");
/** A 4x4 board of dominoes side by side, the squares given at `givens`. */
const board = (givens: Record<number, number> = {}): Board =>
  game.newState(
    p,
    `${"LR".repeat(8)},${Array.from({ length: 16 }, (_, c) => givens[c] ?? ".").join(",")}`,
  );
const ds = { tileSize: TS };
const input = numberInput<poling.Dealt, typeof ds>(poling, () => 0);
/** The middle of square `c`, on the input's board drawn from the corner. */
const middle = (c: number): Point => ({
  x: (c % 4) * TS + TS / 2,
  y: Math.floor(c / 4) * TS + TS / 2,
});

/** The board after a press and release of `button` on square `c` from `ui`,
 * or `null` where they make no move. */
function clicked(
  b: Board,
  c: number,
  button = LEFT_BUTTON,
  ui: FillUi = game.newUi(b),
): Board | null {
  let out: Board | null = null;
  for (const k of [button, button === LEFT_BUTTON ? LEFT_RELEASE : RIGHT_RELEASE]) {
    const got = input.interpretMove(out ?? b, ui, ds, middle(c), k);
    if (got !== null && got !== UI_UPDATE)
      out = game.executeMove(out ?? b, got as FillMove);
  }
  return out;
}

/** Squares 0 and 1, a domino. */
const ends = (b: Board) => [b.values[0], b.values[1]];

const colors = game.colors(DEFAULT_BACKGROUND);

/** The ops of a first frame of board `b`, under `flash`. */
function drawn(b: Board, flash: Flash = NO_FLASH): readonly DrawOp[] {
  const dr = new RecordingDrawing(colors);
  game.redraw(dr, game.newDrawState(b, TS), {
    state: b,
    prev: null,
    dir: 1,
    ui: game.newUi(b),
    animTime: 0,
    flash,
  } as never);
  return dr.ops;
}

describe("a part played whole", () => {
  it("goes round empty, a 1 where pressed and a 3 where pressed, by the left button", () => {
    let b = board();
    const seen: number[][] = [];
    for (let k = 0; k < 3; k++) {
      b = clicked(b, 0) ?? b;
      seen.push(ends(b));
    }
    expect(seen).toEqual([
      [1, 3],
      [3, 1],
      [0, 0],
    ]);
    // A press at the other end puts the 1 there.
    expect(ends(clicked(board(), 1) ?? board())).toEqual([3, 1]);
    // And a press on a magnet's 3 end empties it, as upstream's does.
    const magnet = clicked(board(), 0) as Board;
    expect(ends(clicked(magnet, 1) ?? magnet)).toEqual([0, 0]);
  });

  it("makes a domino 2s by the right button, and leaves a magnet to it", () => {
    const neutral = clicked(board(), 0, RIGHT_BUTTON) as Board;
    expect(ends(neutral)).toEqual([2, 2]);
    expect(ends(clicked(neutral, 1, RIGHT_BUTTON) ?? neutral)).toEqual([0, 0]);
    // Each button leaves what the other placed.
    expect(clicked(neutral, 0)).toBeNull();
    expect(clicked(clicked(board(), 0) as Board, 0, RIGHT_BUTTON)).toBeNull();
  });

  it("goes on from neutral to a `?` by the right button: neutral struck from both ends", () => {
    const notes = (b: Board) => [b.pencil?.[0], b.pencil?.[1]];
    const poles = (1 << 1) | (1 << 3);
    const neutral = clicked(board(), 0, RIGHT_BUTTON) as Board;
    const marked = clicked(neutral, 1, RIGHT_BUTTON) as Board;
    expect([ends(marked), notes(marked)]).toEqual([
      [0, 0],
      [poles, poles],
    ]);
    // The next press gives neutral back, notes holding every value cleared;
    // the left button's places a pole.
    const back = clicked(marked, 0, RIGHT_BUTTON) as Board;
    expect([ends(back), notes(back)]).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(ends(clicked(marked, 0, LEFT_BUTTON) as Board)).toEqual([1, 3]);
    // A square the player noted + alone has neutral given back, and an end
    // with neutral still in its notes is left as it is.
    const own = game.executeMove(board(), {
      type: "pencilAdd",
      marks: [{ x: 0, y: 0, n: 1 }],
    } as never);
    expect(notes(clicked(own, 0, RIGHT_BUTTON) as Board)).toEqual([
      (1 << 1) | (1 << 2),
      0,
    ]);
  });

  it("writes the other end by a key, and by any edit, and leaves a given", () => {
    const ui = game.newUi(board());
    Object.assign(ui.cursor, { x: 1, y: 0, visible: true });
    const typed = input.interpretMove(
      board(),
      ui,
      ds,
      { x: -1, y: -1 },
      "3".charCodeAt(0),
    );
    if (typed === null || typed === UI_UPDATE) throw new Error("the key made no move");
    expect(ends(game.executeMove(board(), typed as FillMove))).toEqual([1, 3]);
    expect(ends(applyEdit(poling, board(), { set: [0, 2] }))).toEqual([2, 2]);
    // A given end stays as dealt.
    const given = board({ 1: 2 });
    expect(ends(applyEdit(poling, given, { set: [0, 1] }))).toEqual([1, 2]);
  });

  it("draws a placed tile's halves joined, red + to ink − or green both ends", () => {
    const draw = (b: Board) =>
      drawn(b).filter(
        (op): op is Extract<DrawOp, { op: "polygon" }> => op.op === "polygon",
      );
    /** Each piece's fill and its right edge, left to right. */
    const pieces = (b: Board) =>
      draw(b)
        .map((op) => ({
          fill: op.fill,
          left: Math.min(...op.points.map(([x]) => x)),
          right: Math.max(...op.points.map(([x]) => x)),
        }))
        .sort((a, z) => a.right - z.right);
    const magnet = pieces(applyEdit(poling, board(), { set: [0, 1] }));
    const neutral = pieces(applyEdit(poling, board(), { set: [0, 2] }));
    expect([...magnet, ...neutral].map((m) => colors[m.fill])).toEqual([
      RED,
      INK,
      GREEN,
      GREEN,
    ]);
    // The + half reaches the line between the squares, where the − half
    // begins, so the two read as one tile.
    expect(magnet[0].right).toBe(magnet[1].left);
    expect(neutral[0].right).toBe(neutral[1].left);
    // An open half joins nothing: a given end alone stands in from its edge.
    const lone = pieces(board({ 0: 2 }));
    expect(lone[0].right).toBeLessThan(magnet[0].right);
  });

  it("notes a + red, a neutral green and a − in ink, each its mark alone and small", () => {
    const noted = game.executeMove(board(), {
      type: "pencilAdd",
      marks: [1, 2, 3].map((n) => ({ x: 0, y: 0, n })),
    } as never);
    const ops = drawn(noted);
    // The first square's ops: the board's origin is its border, so every op
    // the board draws lies at or past it.
    const x0 = Math.min(...ops.flatMap((op) => ("x" in op ? [op.x] : [])));
    const inSquare = (x: number, y: number) =>
      x > x0 && x < x0 + TS && y > x0 && y < x0 + TS;
    const marks = ops.flatMap((op) => {
      if (op.op === "rect" && inSquare(op.x, op.y) && op.w < TS / 2)
        return [
          { color: colors[op.color], box: [op.x, op.y, op.x + op.w, op.y + op.h] },
        ];
      if (op.op === "line" && inSquare(op.x1, op.y1))
        return [{ color: colors[op.color], box: [op.x1, op.y1, op.x2, op.y2] }];
      return [];
    });
    // No tile half is drawn small: a note is no polygon.
    expect(ops.some((op) => op.op === "polygon")).toBe(false);
    // The + is two bars, the − one, the neutral cross two strokes.
    const of = (color: readonly number[]) => {
      const own = marks.filter((m) => m.color === color).map((m) => m.box);
      const xs = own.flatMap((b) => [b[0], b[2]]);
      const ys = own.flatMap((b) => [b[1], b[3]]);
      return {
        n: own.length,
        box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      };
    };
    const [p, n, m] = [of(RED), of(GREEN), of(INK)];
    expect([p.n, n.n, m.n]).toEqual([2, 2, 1]);
    // Each is small, and clear of the others: notes read apart.
    for (const { box } of [p, n, m]) expect(box[2] - box[0]).toBeLessThan(TS / 2);
    const apart = (a: number[], z: number[]) =>
      a[2] < z[0] || z[2] < a[0] || a[3] < z[1] || z[3] < a[1];
    expect([apart(p.box, n.box), apart(p.box, m.box), apart(n.box, m.box)]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("draws a domino with neutral struck from both ends as one `?` across it, in bold blue", () => {
    const marked = clicked(
      clicked(board(), 0, RIGHT_BUTTON) as Board,
      0,
      RIGHT_BUTTON,
    ) as Board;
    const asks = (b: Board) =>
      drawn(b).flatMap((op) => (op.op === "text" && op.text === "?" ? [op] : []));
    // Each end draws the whole `?`, clipped to its square, at the line
    // between them: the two halves read as one.
    const [left, right] = asks(marked);
    expect(asks(marked)).toHaveLength(2);
    expect([right.x - left.x, right.y - left.y]).toEqual([0, 0]);
    expect(colors[left.color]).toEqual(BLUE_BOLD);
    // In place of the ends' notes: no + is drawn small.
    const notesOf = (b: Board) =>
      drawn(b).filter(
        (op) => op.op === "rect" && colors[op.color] === RED && op.w < TS / 2,
      ).length;
    expect(notesOf(marked)).toBe(0);
    // An end that notes + alone keeps its notes, and the domino draws no `?`.
    const own = game.executeMove(marked, {
      type: "pencilStrike",
      marks: [{ x: 0, y: 0, n: 3 }],
    } as never);
    expect(asks(own)).toHaveLength(0);
    expect(notesOf(own)).toBe(4);
  });

  it("lights a domino whole in the win flash, at the middle of its two squares", () => {
    // Each square asks where it lies on the flash's route: both ends of a
    // domino side by side ask its middle, half a diagonal past the first.
    const asked: number[] = [];
    drawn(board(), {
      time: 0,
      winning: true,
      win: (position) => {
        asked.push(position);
        return WIN_NONE;
      },
    });
    expect(asked).toHaveLength(16);
    // Row y's dominoes lie at 0.5 - y and 2.5 - y: never a square's own.
    expect(new Set(asked)).toEqual(new Set([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]));
  });

  it("repeats a press across the squares a drag passes that held what the pressed one held", () => {
    // Squares 0, 4 and 8 are the left ends of three dominoes down a column;
    // 4 is neutral, so the drag passes over it.
    let b = applyEdit(poling, board(), { set: [4, 2] });
    const ui = game.newUi(b);
    const send = (c: number, button: number) => {
      const got = input.interpretMove(b, ui, ds, middle(c), button);
      if (got !== null && got !== UI_UPDATE) b = game.executeMove(b, got as FillMove);
    };
    send(0, LEFT_BUTTON);
    send(4, LEFT_DRAG);
    send(8, LEFT_DRAG);
    send(8, LEFT_RELEASE);
    expect([b.values[0], b.values[1]]).toEqual([1, 3]);
    expect([b.values[4], b.values[5]]).toEqual([2, 2]);
    expect([b.values[8], b.values[9]]).toEqual([1, 3]);
    // Released, a drag makes nothing.
    send(12, LEFT_DRAG);
    expect(b.values[12]).toBe(0);
  });

  it("selects a square in notes, where a key strikes a note, and a press leaves the value", () => {
    const ui = game.newUi(board());
    expect(input.interpretMove(board(), ui, ds, middle(0), PENCIL_MODE_BUTTON)).toBe(
      UI_UPDATE,
    );
    // Either button's press selects a square, and places nothing.
    for (const [button, c] of [
      [RIGHT_BUTTON, 2],
      [LEFT_BUTTON, 0],
    ]) {
      expect(clicked(board(), c, button, ui)).toBeNull();
      expect(ui.cursor).toMatchObject({ x: c, y: 0, visible: true });
      expect(ui.pencilMode).toBe(true);
    }
    const noted = game.executeMove(
      board(),
      input.interpretMove(board(), ui, ds, middle(0), "1".charCodeAt(0)) as FillMove,
    );
    expect(ends(noted)).toEqual([0, 0]);
    expect(noted.pencil?.[0]).toBe(1 << 1);
    // Out of notes again, a press goes round the cycle, and the hidden
    // cursor follows it.
    input.interpretMove(board(), ui, ds, middle(0), PENCIL_MODE_BUTTON);
    expect(ends(clicked(noted, 1, LEFT_BUTTON, ui) as Board)).toEqual([3, 1]);
    expect(ui.cursor).toMatchObject({ x: 1, y: 0, visible: false });
  });

  it("builds a tenth of the squares 2s first, then a 1 wherever one fits", () => {
    // 16 squares: one seeded 2, its domino's other end a 2 by the ladder,
    // and every later domino a magnet, which a 1 always fits.
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const b = game.newState(p, game.newDesc(p, randomNew(seed)).desc);
      const g = solveBoard(poling, b, 0).values;
      expect(Array.from(g).filter((v) => v === 2).length).toBe(2);
    }
    expect(poling.buildCount(spaceOf(poling, board()), {})).toBe(1);
    const big = { ...spaceOf(poling, board()), w: 11, h: 10 };
    expect(poling.buildCount(big, {})).toBe(5);
  });

  it("deals boards the ladder finishes, each domino a 1 and 3 or two 2s", () => {
    for (const seed of ["a", "b", "c"]) {
      const b = game.newState(p, game.newDesc(p, randomNew(seed)).desc);
      const g = solveBoard(poling, b, 0).values;
      for (const cells of b.dealt.tile.cells)
        if (cells.length === 2) expect(g[cells[0]] + g[cells[1]]).toBe(4);
        else expect(g[cells[0]]).toBe(2);
      // Solve's edit, every square at once, leaves the answer as it is.
      const solved = applyEdit(poling, b, {
        set: spaceOf(poling, b).cells.flatMap((c) => (b.fixed[c] ? [] : [c, g[c]])),
      });
      expect(Array.from(solved.values)).toEqual(Array.from(g));
    }
  });
});

describe("the hint's gesture on a board of cycles", () => {
  const td = () => game.newDrawState(board(), TS);
  /** The board the gesture `actions` leaves `b` as, from `ui`. */
  function replay(b: Board, ui: FillUi, actions: readonly PointerAction[]): Board {
    let at = b;
    const send = (pt: Point, button: number) => {
      const got = game.interpretMove(at, ui, td(), pt, button);
      if (got !== null && got !== UI_UPDATE) at = game.executeMove(at, got);
    };
    for (const a of actions) {
      if (a.kind === "key") send({ x: 0, y: 0 }, a.code);
      else if (a.kind === "click") {
        const [down, up] =
          a.button === "primary"
            ? [LEFT_BUTTON, LEFT_RELEASE]
            : [RIGHT_BUTTON, RIGHT_RELEASE];
        send(a.at, down);
        send(a.at, up);
      } else throw new Error(`a ${a.kind}`);
    }
    return at;
  }
  const gesture = (b: Board, ui: FillUi, move: FillMove) => {
    const g = game.hint.play.gesture;
    if (g === undefined) throw new Error("poling: no hint gesture");
    return g(b, ui, td(), move, { move, explanation: "", highlights: {} } as never);
  };

  it("places a value by the fewest presses from what the square holds", () => {
    const magnet = applyEdit(poling, board(), { set: [0, 1] });
    for (const [from, move, want] of [
      [board(), { set: [0, 3] }, [3, 1]],
      [board(), { set: [1, 2] }, [2, 2]],
      [magnet, { set: [0, 2] }, [2, 2]],
      [magnet, { set: [1, 1] }, [3, 1]],
    ] as [Board, Edit, number[]][]) {
      const ui = game.newUi(from);
      const actions = gesture(from, ui, move);
      expect(actions.every((a) => a.kind === "click")).toBe(true);
      expect(ends(replay(from, ui, actions))).toEqual(want);
    }
    // A − is one press, of the left button on the domino's other end, which
    // makes a + there. A magnet goes neutral by two, on its − end: the left
    // button empties it and the right makes it neutral.
    const minus = gesture(board(), game.newUi(board()), { set: [0, 3] });
    expect(minus).toHaveLength(1);
    expect(minus).toEqual(gesture(board(), game.newUi(board()), { set: [1, 1] }));
    expect(gesture(magnet, game.newUi(magnet), { set: [0, 2] }).length).toBe(2);
  });

  it("makes a note in notes, switched on first and off after", () => {
    const b = board();
    const ui = game.newUi(b);
    const move: FillMove = { type: "set", x: 2, y: 0, n: 3, pencil: true };
    const actions = gesture(b, ui, move);
    expect(actions[0]).toEqual({ kind: "key", code: PENCIL_MODE_BUTTON });
    expect(actions.at(-1)).toEqual({ kind: "key", code: PENCIL_MODE_BUTTON });
    const after = replay(b, ui, actions);
    expect(Array.from(after.values)).toEqual(Array.from(b.values));
    expect(after.pencil?.[2]).toBe(1 << 3);
    expect(ui.pencilMode).toBe(false);
  });
});
