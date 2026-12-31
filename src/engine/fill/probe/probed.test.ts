/**
 * A probed clue kind, on the `sounding` fixture: stones found by beams sent in
 * from the rim.
 */

import { describe, expect, it } from "vitest";
import * as sounding from "../../../generated/engine/testing/fixtures/sounding/sounding.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import { CURSOR_DOWN, CURSOR_SELECT, CURSOR_UP } from "../../input/pointer.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { renderScenario } from "../../testing/render-scenario.ts";
import { spaceOf } from "../board.ts";
import { fillGame } from "../game.ts";
import { probedList, probedText } from "./probe.ts";

const game = fillGame("sounding", sounding);
const P = { w: 4, h: 4, diff: 0, sizes: { fewest: 1, most: 16 } };
const probed = sounding.probed;

/** The desc of a board with stones at `places`. */
const desc = (places: readonly (readonly [number, number])[]) => {
  const bytes = Uint8Array.from([4, 4, ...places.flat()]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};
// One stone, in the second column of the third row.
const fresh = () => game.newState(P, desc([[1, 2]]));
const probe = (slots: number[], board = fresh()) =>
  game.executeMove(board, { probe: slots });
const written = (board: ReturnType<typeof fresh>) =>
  Array.from({ length: 16 }, (_, s) => probedText(probed, board, s));
// Slots run above each column, below each, left of each row, right of each.
const TOP = 0;

describe("a probed clue kind", () => {
  it("is dealt no clue", () => {
    expect(probedList(probed, fresh()).at).toHaveLength(0);
  });

  it("reveals a pair at both its slots, numbered in the order probed", () => {
    // Down column 3, past the stone's diagonal neighbor in column 2, which
    // turns it away to the right; and down column 4, straight through.
    const board = probe([3], probe([TOP + 2]));
    expect(Array.from(probedList(probed, board).at)).toEqual([2, 13, 3, 7]);
    expect(written(board)).toEqual(
      Object.assign(Array(16).fill(null), { 2: "1", 13: "1", 3: "2", 7: "2" }),
    );
  });

  it("writes a beam absorbed as H and one sent back as R", () => {
    // Down the stone's own column; and down the first one of a board whose
    // stone sits beside that entry.
    expect(written(probe([1]))[1]).toBe(probed.twins.none);
    const beside = game.newState(P, desc([[1, 0]]));
    expect(written(probe([TOP], beside))[TOP]).toBe(probed.twins.back);
  });

  it("is a move a probe of a revealed slot does not repeat", () => {
    const board = probe([TOP + 2]);
    expect(probe([13], board).dealt as sounding.Dealt).toEqual(
      board.dealt as sounding.Dealt,
    );
    expect(() => probe([16])).toThrow("no slot 16");
  });

  it("is drawn as its letter or its pair's number", () => {
    const { recording } = renderScenario({
      game,
      id: `w4h4m1M16:${desc([[1, 2]])}`,
      moves: [{ probe: [2] }, { probe: [1] }],
    });
    const texts = recording.ops.flatMap((o) => (o.op === "text" ? [o.text] : []));
    expect(texts.sort()).toEqual(["1", "1", "H"]);
  });

  it("has the search assume at the square most beams wait on", () => {
    // Down the second and fourth columns and leftward along the top row: on an
    // open board the first stops at the second square, the other two at the
    // fourth.
    const board = fresh();
    const beamed = clueList([1, 3, 12], [0, 0, 0], 16);
    const sp = spaceOf(sounding, board);
    const open = new Int16Array(16);
    expect(
      sounding.waitsAt(open, sp, { ...(board.dealt as sounding.Dealt), beamed }),
    ).toBe(3);
  });

  it("is pressed by the cursor, which walks the rim", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const ds = { tileSize: 32 } as Parameters<typeof game.interpretMove>[2];
    const key = (button: number) =>
      game.interpretMove(board, ui, ds, { x: 0, y: 0 }, button);
    key(CURSOR_UP);
    expect(ui.cursor).toMatchObject({ x: 0, y: -1, visible: true });
    // Past the rim the cursor stays.
    key(CURSOR_UP);
    expect(ui.cursor).toMatchObject({ x: 0, y: -1 });
    expect(key(CURSOR_SELECT)).toEqual({ probe: [TOP] });
    key(CURSOR_DOWN);
    expect(ui.cursor).toMatchObject({ x: 0, y: 0 });
  });
});
