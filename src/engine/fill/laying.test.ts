/**
 * A board of lines with sides dealt as givens and two ways off it
 * (`play.lifted`, `play.lines.exits`, a line number's `ends`), on the `laying`
 * fixture: how its ID is read, what the givens fix, how an exit counts, how a
 * deal walks a track and adds its givens (`sample.walk`, a hidden kind's
 * `added`), and how the track, its exits and the line numbers are drawn.
 */

import { describe, expect, it } from "vitest";
import * as laying from "../../generated/engine/testing/fixtures/laying/laying.compiled.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { newBoard, paramSpaceOf, ruledValues } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { endsOf } from "./exits.ts";
import { fillGame } from "./game.ts";
import { paintEdgeValues } from "./render/layers/edge-values.ts";
import { loopOrder } from "./render/layers/loop-wave.ts";
import { fillPalette, fillSlots } from "./render/palette.ts";
import { EDGE_ERR_SHIFT, HINT_SIDE_SHIFT } from "./render/tile-word.ts";
import { solveBoard } from "./solving.ts";

const TS = 32;
const LINE = 1;
const CROSS = 2;

const game = fillGame("laying", laying);
const params = { w: 3, h: 3, diff: 0 };
const sp = paramSpaceOf(laying, params);
/** A track in from the left of the middle row, along it, and down out of the
 * bottom right square, whose middle square is dealt running left and right
 * (`5`). The columns' counts come first, then the rows', an `S` on each line
 * the track leaves by. */
const DESC = "d5d,1,1,S2,0,S3,1";
const fresh = () => game.newState(params, DESC);
const edge = (a: number, b: number) => sp.edgeOf(a, b);
const ds = game.newDrawState(fresh(), TS);

/** The pixel midway between squares `a` and `b`. */
const between = (a: number, b: number) => {
  const x = (a % 3) + (b % 3) + 1;
  const y = Math.floor(a / 3) + Math.floor(b / 3) + 1;
  const p = game.targetVerbs?.geometry.pointAt(
    fresh(),
    ds,
    { x, y },
    game.newUi(fresh()),
  );
  if (p === undefined) throw new Error("laying: no geometry");
  return p;
};
const press = (a: number, b: number, board = fresh()) => {
  const ui = game.newUi(board);
  return game.interpretMove(board, ui, ds, between(a, b), LEFT_BUTTON);
};

describe("a fill board of lines with sides dealt and ways off it", () => {
  it("reads its ID's sides and exits, and writes them back", () => {
    const board = fresh();
    expect(laying.play.lifted).toBe("sides");
    expect([
      (board.dealt as laying.Dealt).sides.at[0],
      (board.dealt as laying.Dealt).sides.v[0],
    ]).toEqual([4, 5]);
    expect([...(board.dealt as laying.Dealt).end.at]).toEqual([3, 8]);
    expect([...(board.dealt as laying.Dealt).end.v]).toEqual([3, 2]);
    expect(game.textFormat?.(board)).toContain("|");
    expect(loadVerdict(game, params, DESC)).toBeNull();
    expect(encodeDesc(laying, laying.deal, sp, board.dealt as laying.Dealt)).toBe(DESC);
  });

  // Left and down are 12, `C`: the sides past 9 are letters.
  it("writes sides past nine as a letter", () => {
    const desc = "dCd,1,1,S2,0,S3,1";
    const dealt = game.newState(params, desc).dealt as laying.Dealt;
    expect([...dealt.sides.v]).toEqual([12]);
    expect(encodeDesc(laying, laying.deal, sp, dealt)).toBe(desc);
  });

  it("refuses an ID whose sides or exits no track fits", () => {
    const refused = (desc: string) => loadVerdict(game, params, desc);
    // Sides not two, and one past the alphabet's sides.
    expect(refused("d7d,1,1,S2,0,S3,1")).not.toBeNull();
    expect(refused("dDd,1,1,S2,0,S3,1")).not.toBeNull();
    // One way off the board, and a count no track meets.
    expect(refused("d5d,1,1,2,0,S3,1")).not.toBeNull();
    expect(refused("d5d,1,1,S2,1,S3,1")).not.toBeNull();
  });

  it("fixes a given square's sides, the line and the blank alike", () => {
    const board = fresh();
    const sides = [edge(3, 4), edge(4, 5), edge(1, 4), edge(4, 7)];
    expect(sides.map((e) => board.values[e])).toEqual([LINE, LINE, CROSS, CROSS]);
    expect(sides.map((e) => board.fixed[e])).toEqual([1, 1, 1, 1]);
    expect(press(4, 5)).toBeNull();
    // A side of no given square is the player's.
    expect(press(5, 8)).toEqual({ set: [edge(5, 8), LINE] });
  });

  it("counts an exit as one of a square's two lines", () => {
    // Square 3 holds its given line and its way off the board.
    expect(ruledValues(laying, fresh())[edge(0, 3)]).toBe(CROSS);
    expect(press(0, 3)).toBeNull();
    expect(press(3, 6)).toBeNull();
  });

  it("is solved by the track from one way off to the other", () => {
    const drawn = applyEdit(laying, fresh(), { set: [edge(5, 8), LINE] });
    expect(game.status(fresh())).toBe("ongoing");
    expect(game.status(drawn)).toBe("solved");
    const got = game.solve?.(fresh(), fresh());
    if (got === undefined || !got.ok) throw new Error("laying: no solve");
    expect(game.status(game.executeMove(fresh(), got.move))).toBe("solved");
  });

  it("is solved by the hint's steps", () => {
    let board = fresh();
    while (game.status(board) !== "solved") {
      const got = game.hint.plan(board);
      if (!got.ok) throw new Error(got.error);
      board = game.executeMove(board, got.steps[0].move);
    }
    expect(board.values[edge(5, 8)]).toBe(LINE);
  });

  /** Deals of a `w` by `h` board, each read back. */
  const deals = (w: number, h: number, more: object = {}) =>
    Array.from({ length: 30 }, (_, seed) => {
      const size = { w, h, diff: 0, ...more };
      const { desc } = game.newDesc(size, randomNew(`laying-${seed}`));
      expect(loadVerdict(game, size, desc)).toBeNull();
      return game.newState(size, desc);
    });

  it("deals a track in from the left and out at the bottom, each end given", () => {
    for (const board of deals(4, 4)) {
      const { end, sides } = board.dealt as laying.Dealt;
      expect([...end.v]).toEqual([3, 2]);
      expect(end.at[0] % 4).toBe(0);
      expect(Math.floor(end.at[1] / 4)).toBe(3);
      for (const at of end.at) expect([...sides.at]).toContain(at);
      expect(game.status(board)).toBe("ongoing");
    }
  });

  it("gives no square it does not need, and draws no other square's two sides", () => {
    for (const board of deals(5, 4)) {
      const dealt = board.dealt as laying.Dealt;
      const finishes = (shown: readonly number[]) => {
        const kept = {
          ...dealt,
          sides: clueList(
            shown.map((i) => dealt.sides.at[i]),
            shown.map((i) => dealt.sides.v[i]),
            20,
          ),
        };
        return (
          solveBoard(laying, newBoard(laying, 5, 4, kept, []), 0).verdict === "solved"
        );
      };
      const all = [...dealt.sides.at.keys()];
      expect(finishes(all)).toBe(true);
      const at = paramSpaceOf(laying, { w: 5, h: 4 });
      for (let c = 0; c < 20; c++) {
        if (dealt.sides.at.includes(c)) continue;
        const rails = at.cellEdges[c].filter(
          (e) => board.fixed[e] && board.values[e] === LINE,
        );
        expect(rails.length).toBeLessThan(2);
      }
    }
  });

  it("takes off again what the board finishes without", () => {
    const givens = deals(5, 4).reduce(
      (n, b) => n + (b.dealt as laying.Dealt).sides.at.length,
      0,
    );
    // 6.2 squares a board with the strip, 7.3 without it (2026-12-13).
    expect(givens / 30).toBeLessThan(6.7);
  });

  it("keeps the line numbers' 1s apart unless told otherwise", () => {
    /** Whether a 1 stands at either end of the numbers or beside another. */
    const lonely = (board: ReturnType<typeof fresh>) => {
      const { count } = board.dealt as laying.Dealt;
      const listed = [...count.at]
        .map((L, i) => ({ L: L < 4 ? L + 4 : L - 4, n: count.v[i] }))
        .sort((x, y) => x.L - y.L)
        .map((x) => x.n);
      return listed.some(
        (n, i) => n === 1 && (i === 0 || i === 7 || listed[i - 1] === 1),
      );
    };
    expect(deals(4, 4).filter(lonely)).toEqual([]);
    expect(
      deals(4, 4, game.decodeParams("4x4o")).filter(lonely).length,
    ).toBeGreaterThan(0);
  });

  it("writes the flag's letter only where 1s may meet", () => {
    const off = game.decodeParams("4x4o");
    expect(game.encodeParams(off, true)).toContain("o");
    expect(game.encodeParams(game.decodeParams("4x4"), true)).not.toContain("o");
    expect(game.encodeParams(off, false)).not.toContain("o");
  });

  it("draws a given square lifted", () => {
    const given = fillSlots(laying.play, true).COL_GIVEN;
    const { recording } = renderScenario({ game, id: `3x3:${DESC}` });
    const lifted = recording.ops.filter((o) => o.op === "rect" && o.color === given);
    expect(lifted.length).toBeGreaterThan(0);
  });

  const texts = (moves: Parameters<typeof renderScenario>[0]["moves"] = []) =>
    renderScenario({ game, id: `3x3:${DESC}`, moves }).recording.ops.flatMap((o) =>
      o.op === "text" ? [o] : [],
    );
  /** The board's near and far edges in the frame, at this tile size. */
  const near = TS;
  const far = TS * 4;

  it("letters the exits, the row's first, and draws no clue of theirs", () => {
    const all = texts();
    const [a, b] = ["A", "B"].map((t) => all.find((o) => o.text === t));
    expect(a?.x).toBeLessThan(near);
    expect(b?.y).toBeGreaterThan(far);
    // The letters and the six line numbers: neither an exit's side nor a
    // dealt square's is written on it.
    expect(all.length).toBe(8);
  });

  it("puts a line's number across from its axis's exits", () => {
    const numbers = texts().filter((o) => /\d/.test(o.text));
    expect(numbers.filter((o) => o.y < near).map((o) => o.text)).toEqual([
      "1",
      "1",
      "2",
    ]);
    expect(numbers.filter((o) => o.x > far).map((o) => o.text)).toEqual([
      "0",
      "3",
      "1",
    ]);
  });

  // Rails run along the board's lines or bend round a corner, and sleepers
  // lie across them.
  it("draws a square's two sides as one piece of track", () => {
    /** The sleepers in the bottom right square. */
    const sleepers = (moves: Parameters<typeof texts>[0]) => {
      const { recording } = renderScenario({ game, id: `3x3:${DESC}`, moves });
      const wood = fillSlots(laying.play, true).COL_GIVEN;
      return recording.ops.flatMap((o) =>
        o.op === "line" &&
        o.color !== wood &&
        o.thickness === 3 &&
        o.x1 > 3 * TS &&
        o.y1 > 3 * TS
          ? [o]
          : [],
      );
    };
    // Its way off the board alone: two short ends, and no sleeper.
    expect(sleepers([])).toEqual([]);
    const bent = sleepers([{ set: [edge(7, 8), LINE] }]);
    expect(bent.length).toBeGreaterThan(0);
    expect(bent.every((o) => o.x1 !== o.x2 && o.y1 !== o.y2)).toBe(true);
    const straight = sleepers([{ set: [edge(5, 8), LINE] }]);
    expect(straight.length).toBeGreaterThan(0);
    expect(straight.every((o) => o.y1 === o.y2)).toBe(true);
  });

  it("runs the win along the track from its first way off", () => {
    const solved = applyEdit(laying, fresh(), { set: [edge(5, 8), LINE] });
    const order = loopOrder(
      { module: laying, play: laying.play, ends: endsOf(laying.deal) } as never,
      solved,
    );
    expect([3, 4, 5, 8].map((c) => order[c])).toEqual([0, 1, 2, 3]);
    expect(order[0]).toBe(-1);
  });

  // A side a step reasons from that holds no line: tried where it is open,
  // barred where the board fixes it so.
  it("bars a cited side the board fixes at no line", () => {
    const pal = fillPalette(laying.play, {
      numbered: false,
      walled: false,
      onEdges: true,
      filled: false,
      centered: false,
      cornered: false,
    });
    const drawn = (edgeWord: number) => {
      const dr = new RecordingDrawing(pal.colors([1, 1, 1]));
      paintEdgeValues(
        pal,
        {
          dr,
          ts: TS,
          tile: { x: 0, y: 0, w: TS, h: TS },
          edgeWord,
          hintWord: 1 << HINT_SIDE_SHIFT,
          tint: 0,
          word: 0,
          chain: 0,
        } as never,
        laying.play,
      );
      return dr.ops.map((o) => o.op);
    };
    expect(drawn(0)).toEqual(["line", "line"]);
    expect(drawn(1 << EDGE_ERR_SHIFT)).toEqual(["rect"]);
  });
});
