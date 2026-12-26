/**
 * A deal of tetrominoes with a region grown round each, on the `quartering`
 * fixture (`sample.tetrominoes`, `deal/tetrominoes.ts`), the pieces laid and
 * drawn (`play.pieces`), and the rules read by `tetrominoes_in(S)` and
 * `tetromino(x)`.
 */

import { describe, expect, it } from "vitest";
import * as quartering from "../../generated/engine/testing/fixtures/quartering/quartering.compiled.ts";
import { TETROMINOES } from "../board/tetrominoes.ts";
import { descValue } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import {
  describedSpace,
  type Partition,
  tetromino,
  tetrominoCells,
  tetrominoesIn,
  tetrominoShape,
} from "../solve/describe-runtime.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { PIECE_FILLS } from "./render/palette-slots.ts";
import { BACK_KEY } from "./shaping/input.ts";
import { finishedPieces } from "./shaping/shade.ts";
import { solveBoard } from "./solving.ts";

describe("a deal of tetrominoes", () => {
  it("deals a board its tier finishes and the tier below does not", () => {
    for (const diff of [quartering.TIER.easy, quartering.TIER.normal])
      for (const seed of ["four-a", "four-b", "four-c"]) {
        const p = { w: 7, h: 6, diff };
        const { desc, aux } = dealFill(quartering, quartering.deal, p, randomNew(seed));
        const sp = paramSpaceOf(quartering, p);
        const { clues } = descValue(
          decodeDesc(quartering.deal, sp, quartering.clueMax, desc),
        );
        const board = newBoard(quartering, 7, 6, clues);
        const got = solveBoard(quartering, board, diff);
        expect(got.verdict).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        if (diff > 0)
          expect(solveBoard(quartering, board, diff - 1).verdict).not.toBe("solved");
        for (const cells of (clues["region"] as Partition).cells) {
          const shape = tetromino(
            sp,
            cells.filter((c) => got.values[c] === 1),
          );
          expect(TETROMINOES.letters[shape]).toMatch(/[ILST]/);
        }
      }
  });
});

describe("a part's piece drawn as one body", () => {
  it("joins the shaded squares of one region, and not of two", () => {
    const game = fillGame("quartering", quartering);
    const p = { w: 6, h: 6, diff: quartering.TIER.easy };
    const { desc } = dealFill(quartering, quartering.deal, p, randomNew("drawn"));
    const { clues } = descValue(
      decodeDesc(
        quartering.deal,
        paramSpaceOf(quartering, p),
        quartering.clueMax,
        desc,
      ),
    );
    const { of } = clues["region"] as Partition;
    /** How many corners the two squares' pieces have, `a` and the next. */
    const corners = (a: number): number =>
      renderScenario({
        game,
        id: `6x6de:${desc}`,
        moves: [{ set: [a, 1, a + 1, 1] }],
      }).recording.ops.reduce(
        (n, o) => (o.op === "polygon" ? n + o.points.length : n),
        0,
      );
    const pairs = Array.from({ length: 36 }, (_, c) => c).filter((c) => c % 6 < 5);
    const same = pairs.find((c) => of[c] === of[c + 1]) as number;
    const apart = pairs.find((c) => of[c] !== of[c + 1]) as number;
    // A side that joins is square, where one that ends is rounded.
    expect(corners(same)).toBeLessThan(corners(apart));
  });
});

describe("the tetrominoes in the player's hand", () => {
  const TS = 32;
  const game = fillGame("quartering", quartering);
  // Rows of six: the top two one part, the next two halves of three columns,
  // and the last two one part.
  const p = { w: 6, h: 6, diff: quartering.TIER.easy };
  const board = (() => {
    const sp = paramSpaceOf(quartering, p);
    const cells = [
      sp.cells.filter((c) => c < 12),
      sp.cells.filter((c) => c >= 12 && c < 24 && c % 6 < 3),
      sp.cells.filter((c) => c >= 12 && c < 24 && c % 6 >= 3),
      sp.cells.filter((c) => c >= 24),
    ];
    const of = sp.cells.map((c) => cells.findIndex((G) => G.includes(c)));
    return newBoard(quartering, 6, 6, {
      region: { of: Int32Array.from(of), cells, parts: cells.map((_, k) => k) },
    } as never);
  })();
  const border = (game.computeSize(p, TS).w - 6 * TS) / 2;
  /** The middle of square `c`, or `null` a point off the board. */
  const at = (c: number | null): Point =>
    c === null
      ? { x: -200, y: 60 }
      : {
          x: Math.floor(border + TS * ((c % 6) + 0.5)),
          y: Math.floor(border + TS * (Math.floor(c / 6) + 0.5)),
        };

  function playing() {
    let b = board;
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    const send = (point: Point, button: number): void => {
      const made = game.interpretMove(b, ui, ds, point, button);
      if (made === null || made === UI_UPDATE) return;
      const was = b;
      b = game.executeMove(b, made);
      game.changedState?.(ui, was, b);
    };
    const drag =
      (press: number, move: number, release: number) =>
      (...path: (number | null)[]): void => {
        send(at(path[0]), press);
        for (const c of path) send(at(c), move);
        send(at(path[path.length - 1]), release);
      };
    return {
      ui,
      key: (button: string | number) =>
        send(
          { x: 0, y: 0 },
          typeof button === "string" ? button.charCodeAt(0) : button,
        ),
      left: drag(LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE),
      lay: drag(RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE),
      board: () => b,
      shaded: () => [...b.values].flatMap((v, c) => (v === 1 ? [c] : [])),
    };
  }

  it("are the keys the board names, the last putting one back", () => {
    const g = playing();
    const keys = game.input?.requestKeys?.(p) ?? [];
    expect(keys.map((k) => k.label)).toEqual(["L", "I", "T", "S", "Shade"]);
    const picked = () =>
      (game.input?.keyStatus?.(g.board(), g.ui) ?? []).flatMap((s) =>
        s.look === "picked" ? [s.button] : [],
      );
    expect(picked()).toEqual([BACK_KEY]);
    g.key("S");
    expect(picked()).toEqual(["S".charCodeAt(0)]);
    g.key(BACK_KEY);
    // With none picked a press shades one square again.
    g.left(14);
    expect(g.shaded()).toEqual([14]);
  });

  it("are laid within the part under the pointer, turned where they must be", () => {
    const g = playing();
    // The I stands on its key, and the top part is two rows.
    g.key("I");
    g.lay(null, 14, 2);
    expect(g.shaded()).toEqual([0, 1, 2, 3]);
    const { pieces } = quartering.play;
    expect(finishedPieces(g.board(), pieces, 1)).toEqual([
      { shape: pieces.letters.indexOf("I"), cells: [0, 1, 2, 3] },
    ]);
    // The I fits no part three squares by two, however it is turned.
    g.lay(null, 14);
    g.lay(null, 14, null);
    expect(g.shaded()).toEqual([0, 1, 2, 3]);
    g.key("T");
    g.left(13);
    expect(g.shaded().filter((c) => c >= 12)).toHaveLength(4);
    expect(
      g
        .shaded()
        .filter((c) => c >= 12)
        .every((c) => c < 24 && c % 6 < 3),
    ).toBe(true);
  });

  it("take the place of what their part had, crosses under them too", () => {
    const g = playing();
    g.left(0);
    const crossed = game.executeMove(g.board(), { set: [8, 2, 5, 2] });
    expect([...crossed.values].filter((v) => v === 2)).toHaveLength(2);
    g.key("I");
    g.left(9);
    expect(g.shaded()).toEqual([7, 8, 9, 10]);
  });

  it("are taken up by a tap, and laid where a drag off them ends", () => {
    const g = playing();
    g.key("I");
    g.left(9);
    // Off the piece it is no tap.
    g.left(9, 27);
    expect(g.shaded()).toHaveLength(8);
    g.left(9);
    expect(g.shaded().every((c) => c >= 24)).toBe(true);
    expect(g.shaded()).toHaveLength(4);
  });

  it("are laid and taken up from the keyboard", () => {
    const g = playing();
    g.key("I");
    // The first arrow shows the cursor or moves it, and stays in the top part.
    g.key(CURSOR_DOWN);
    g.key(CURSOR_SELECT);
    const laid = g.shaded();
    expect(laid).toHaveLength(4);
    g.key(CURSOR_SELECT);
    expect(g.shaded()).toEqual([]);
    g.key(CURSOR_SELECT2);
    expect(g.shaded()).toEqual(laid);
    g.key(CURSOR_SELECT2);
    expect(g.shaded()).toEqual(laid);
  });

  it("wear their color once whole, and the shaded color before", () => {
    const palette = game.colors(DEFAULT_BACKGROUND);
    const { desc } = dealFill(quartering, quartering.deal, p, randomNew("drawn"));
    const start = game.newState(p, desc);
    const { cells } = (start.dealt as unknown as { region: Partition }).region;
    const sp = paramSpaceOf(quartering, p);
    const places = cells
      .map((G) => tetrominoesIn(sp, G))
      .find((of) => of.length > 0) as number[];
    const [place] = places;
    const G = tetrominoCells(sp, place);
    const worn = (on: readonly number[]): Set<number> =>
      new Set(
        renderScenario({
          game,
          id: `6x6de:${desc}`,
          moves: [{ set: on.flatMap((c) => [c, 1]) }],
        }).recording.ops.flatMap((o) =>
          o.op === "polygon" ? [PIECE_FILLS.indexOf(palette[o.fill])] : [],
        ),
      );
    const letter = TETROMINOES.letters[tetrominoShape(sp, place)];
    expect([...worn(G)].filter((k) => k >= 0)).toEqual([
      quartering.play.pieces.letters.indexOf(letter),
    ]);
    expect([...worn(G.slice(1))].filter((k) => k >= 0)).toEqual([]);
  });
});

describe("the places of a tetromino within a set of squares", () => {
  const sp = describedSpace([], 4, 4);

  it("are every way one lies in them, each of the shape its squares are", () => {
    // On a 4x4: 8 I, 9 O, and 48 L, 24 S and 24 T, a place a box they fit.
    const all = tetrominoesIn(sp, sp.cells);
    const count = [0, 0, 0, 0, 0];
    for (const p of all) {
      count[tetrominoShape(sp, p)]++;
      expect(tetromino(sp, tetrominoCells(sp, p))).toBe(tetrominoShape(sp, p));
    }
    expect(count).toEqual([8, 48, 9, 24, 24]);
  });

  it("take no square outside them", () => {
    const S = [0, 1, 2, 3, 6];
    expect(tetrominoesIn(sp, S).map((p) => tetrominoCells(sp, p))).toEqual(
      expect.arrayContaining([
        [0, 1, 2, 3],
        [0, 1, 2, 6],
        [1, 2, 3, 6],
      ]),
    );
    expect(tetrominoesIn(sp, S)).toHaveLength(3);
    expect(tetrominoesIn(sp, [0, 1, 6, 7])).toEqual([]);
  });
});
