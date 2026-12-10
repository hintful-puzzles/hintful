/**
 * A planning game's desc on the `tinting` fixture: a layer of free values a
 * digit a cell, a size the desc writes after it, and a count of the board
 * that starts at 0; and on `scoring`, free values with commas whose least is
 * above their domain's, on a board whose params give a size by a choice.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import * as scoring from "../../generated/engine/testing/fixtures/scoring/scoring.compiled.ts";
import * as tabling from "../../generated/engine/testing/fixtures/tabling/tabling.compiled.ts";
import * as tinting from "../../generated/engine/testing/fixtures/tinting/tinting.compiled.ts";
import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_REPEATED,
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
  descNeedsOne,
  validateDesc,
} from "../contract/desc-error.ts";
import { describeParams } from "../game-id/param-label.ts";
import { decodePosition, encodePosition, type PositionSegment } from "./desc.ts";
import { positionParts } from "./game.ts";

const game = positionParts("tinting", tinting);
const pegged = positionParts("pegging", pegging);
const glided = positionParts("gliding", gliding);
const tabled = positionParts("tabling", tabling);

/** `desc` on the board `params` gives, and what it starts from. */
const read = (params: string, desc: string) =>
  game.newState(game.decodeParams(params), desc);

describe("free values in a planning game's desc", () => {
  it("are a digit a cell, and the size after them is the board's", () => {
    const s = read("3x2c3", "012210,9");
    expect([...s.position.tint]).toEqual([0, 1, 2, 2, 1, 0]);
    expect(s.board.dealt.limit).toBe(9);
    expect(s.board.dealt.shades).toBe(3);
    expect(encodePosition(tinting.play.id, 3, { ...s.board, ...s })).toBe("012210,9");
  });

  it("are read as the rules read them, the size the desc writes included", () => {
    const pressed = (desc: string, cells: readonly number[]) => {
      let s = read("2x1c3", desc);
      for (const c of cells) s = game.executeMove(s, { move: "press", c });
      return game.status(s);
    };
    expect(pressed("20,1", [0])).toBe("solved");
    expect(pressed("20,0", [])).toBe("lost");
    expect(pressed("10,2", [0, 0])).toBe("solved");
    expect(pressed("10,1", [0])).toBe("lost");
  });

  it("start a count of the board, and a layer the desc leaves blank, at 0", () => {
    const s = read("2x2c3", "0112,9");
    expect([...s.position.presses]).toEqual([0]);
    expect(s.position.presses).toBeInstanceOf(Float64Array);
    expect([...s.position.pressed]).toEqual([0, 0, 0, 0]);
  });

  it("are bounded by the domain on the board's own sizes", () => {
    const error = (params: string, desc: string) =>
      validateDesc(game, game.decodeParams(params), desc);
    expect(error("2x2c3", "0120,5")).toBeNull();
    expect(error("2x2c3", "0130,5")).toBe(DESC_OUT_OF_RANGE);
    expect(error("2x2c4", "0130,5")).toBeNull();
    expect(error("2x2c3", "012")).toBe(DESC_TOO_SHORT);
    expect(error("2x2c3", "0120")).toBe(DESC_TOO_SHORT);
    expect(error("2x2c3", "01201")).toBe(descBadCharacter("1"));
    expect(error("2x2c3", "0120,")).toBe(DESC_TOO_SHORT);
    expect(error("2x2c3", "0120,5x")).toBe(DESC_TOO_LONG);
    expect(error("2x2c3", "01A0,5")).toBe(descBadCharacter("A"));
    expect(error("2x2c3", "0120,-5")).toBe(descBadCharacter("-"));
  });
});

describe("a carried layer the desc leaves blank", () => {
  it("is held exactly where any integer is its value, as a product of six numbers needs", () => {
    const id: readonly PositionSegment[] = [
      { values: "tint" },
      { blank: "made", open: true },
      { blank: "sign" },
    ];
    const bounds = () => ({ tint: [1, 9] as const });
    const start = decodePosition(
      id,
      { w: 2, h: 1, sizes: {} },
      "1,2",
      undefined,
      bounds,
    );
    if (!start.ok) throw new Error(String(start.error));
    const { made, sign } = start.value.position;
    expect(made).toBeInstanceOf(Float64Array);
    expect([...made]).toEqual([0, 0]);
    expect(sign).toBeInstanceOf(Int32Array);
  });

  it("is held exactly as free values of any integer, the dealt layer itself", () => {
    const start = decodePosition(
      [{ values: "value", open: true }],
      { w: 2, h: 1, sizes: {} },
      "1,100",
      undefined,
      () => ({ value: [1, 100] as const }),
    );
    if (!start.ok) throw new Error(String(start.error));
    expect(start.value.position["value"]).toBeInstanceOf(Float64Array);
    expect([...start.value.position["value"]]).toEqual([1, 100]);
  });
});

describe("free values with commas between them", () => {
  const id: readonly PositionSegment[] = [
    { values: "tint" },
    { number: "limit", before: ";", least: 2, most: 30 },
  ];
  const bounds = () => ({ tint: [1, 12] as const });
  const board = { w: 3, h: 1, sizes: {} };
  const decoded = (desc: string) => decodePosition(id, board, desc, undefined, bounds);

  it("are as many as the cells, each in the bounds, and are written back", () => {
    const start = decoded("12,1,7;30");
    if (!start.ok) throw new Error(String(start.error));
    const { position, dealt, par } = start.value;
    expect([...position["tint"]]).toEqual([12, 1, 7]);
    expect(dealt["limit"]).toBe(30);
    expect(par).toBeNull();
    expect(encodePosition(id, 3, { position, dealt, par })).toBe("12,1,7;30");
  });

  it.each([
    ["a value past the most", "13,1,7;30", DESC_OUT_OF_RANGE],
    ["a value under the least", "0,1,7;30", DESC_OUT_OF_RANGE],
    ["too few", "12,1;30", descBadCharacter(";")],
    ["a size under its least", "12,1,7;1", DESC_OUT_OF_RANGE],
    ["a size past its most", "12,1,7;31", DESC_OUT_OF_RANGE],
  ])("are refused with %s", (_, desc, error) => {
    expect(decoded(desc)).toEqual({ ok: false, error });
  });

  it("past a digit are not written as digits", () => {
    const position = { tint: Int32Array.of(1, 10, 2) };
    expect(() =>
      encodePosition([{ values: "tint", digits: true }], 3, {
        position,
        dealt: {},
        par: null,
      }),
    ).toThrow("past a digit");
  });
});

describe("free values whose least is above their domain's, on `scoring`", () => {
  const scored = positionParts("scoring", scoring);
  const error = (params: string, desc: string) =>
    validateDesc(scored, scored.decodeParams(params), desc);

  it("are read from the least to the size, and written back", () => {
    const p = scored.decodeParams("2x2c3s2");
    const s = scored.newState(p, "1,3,2,1");
    expect([...s.position.tile]).toEqual([1, 3, 2, 1]);
    expect(encodePosition(scoring.play.id, 2, { ...s.board, ...s })).toBe("1,3,2,1");
    expect(error("2x2c3s2", "1,3,2,1")).toBeNull();
    expect(error("2x2c4s2", "1,4,2,1")).toBeNull();
  });

  it("refuse a value under the least, though the domain holds it", () => {
    expect(error("2x2c3s2", "1,0,2,1")).toBe(DESC_OUT_OF_RANGE);
    expect(error("2x2c3s2", "1,4,2,1")).toBe(DESC_OUT_OF_RANGE);
  });
});

describe("a size a choice gives, on `scoring`", () => {
  const scored = positionParts("scoring", scoring);
  const sub = (params: string) => scored.decodeParams(params).sizes?.["sub"];

  it("is written as its letter and the size, as Same Game's scoring is", () => {
    expect(sub("5x5c3s1")).toBe(1);
    expect(sub("5x5c3s2")).toBe(2);
    expect(sub("5x5c3")).toBe(2);
    for (const params of ["5x5c3s1", "10x15c4s2"]) {
      const p = scored.decodeParams(params);
      expect(scored.encodeParams(p, true)).toBe(params);
      expect(scored.encodeParams(p, false)).toBe(params);
    }
  });

  it("is its own field, said where it is not the default, and reads `r`", () => {
    const p = scored.decodeParams("5x5c3s1r");
    expect(describeParams(scored, p)).toBe("5x5, 3 colors, alt. scoring");
    expect(describeParams(scored, scored.decodeParams("5x5c3s2"))).toBe(
      "5x5, 3 colors",
    );
    expect(scored.paramConfig.map((i) => i.name)).toContain("Scoring system");
    expect(scored.encodeParams(p, true)).toBe("5x5c3s1");
  });
});

describe("a game ID of letters", () => {
  const DESC = "OPOPHPOPO";

  it("is read a letter a square and written back unchanged", () => {
    const p = pegged.decodeParams("3x3");
    const s = pegged.newState(p, DESC);
    expect([...s.position.grid]).toEqual([2, 1, 2, 1, 0, 1, 2, 1, 2]);
    expect(encodePosition(pegging.play.id, 3, { ...s.board, ...s })).toBe(DESC);
  });

  it("refuses a letter that is no value, and a desc of the wrong length", () => {
    const error = (desc: string) =>
      validateDesc(pegged, pegged.decodeParams("3x3"), desc);
    expect(error(DESC)).toBeNull();
    expect(error("OPOPXPOPO")).toBe(descBadCharacter("X"));
    expect(error("opopHpopo")).toBe(descBadCharacter("o"));
    expect(error("OPOPHPOP")).toBe(DESC_TOO_SHORT);
    expect(error(`${DESC}P`)).toBe(DESC_TOO_LONG);
  });
});

describe("a layer held once, written as a letter in the stream of another", () => {
  const params = glided.decodeParams("3x2");
  const error = (desc: string) => validateDesc(glided, params, desc);

  it("is read as the value's letter and the layer's 1 on that cell", () => {
    const s = glided.newState(params, "bgSwwb");
    expect([...s.position.kind]).toEqual([0, 1, 3, 4, 4, 0]);
    expect([...s.position.ball]).toEqual([0, 0, 1, 0, 0, 0]);
    expect(encodePosition(gliding.play.id, 3, { ...s.board, ...s })).toBe("bgSwwb");
  });

  it("holds the desc to one such cell, and to its letter standing on that value", () => {
    expect(error("bgSwwb")).toBeNull();
    expect(error("bgswwb")).toBe(DESC_MALFORMED);
    expect(error("bgSwSb")).toBe(DESC_REPEATED);
    expect(error("bgSwwS")).toBe(DESC_REPEATED);
  });
});

describe("layers written together as a letter a cell", () => {
  const params = tabled.decodeParams("3x2");
  const error = (desc: string) => validateDesc(tabled, params, desc);

  it("are the tuple each letter stands for, a run as the letter and its count", () => {
    const s = tabled.newState(params, "uAwBpC");
    expect([...s.position.ground]).toEqual([0, 0, 1, 0, 2, 0]);
    expect([...s.position.flag]).toEqual([0, 1, 0, 1, 0, 1]);
    expect([...s.position.tag]).toEqual([0, 1, 0, 2, 0, 3]);
    expect([...s.position.piece]).toEqual([1, 0, 0, 0, 0, 0]);
    const runs = tabled.newState(params, "s3pvw");
    expect([...runs.position.ground]).toEqual([0, 0, 0, 2, 0, 1]);
    expect([...runs.position.piece]).toEqual([0, 0, 0, 0, 1, 0]);
    expect([...runs.position.flag]).toEqual([0, 0, 0, 0, 1, 0]);
  });

  it("are written as a desc reads, a run counted from two", () => {
    for (const desc of ["uAwBpC", "us3fw", "s4uw", "wwwwwu"]) {
      const s = tabled.newState(params, desc);
      const written = encodePosition(tabling.play.id, 3, { ...s.board, ...s });
      expect(tabled.newState(params, written).position).toEqual(s.position);
    }
    const s = tabled.newState(params, "s2uwss");
    expect(encodePosition(tabling.play.id, 3, { ...s.board, ...s })).toBe("s2uws2");
    const alone = tabled.newState(params, "uw2s3");
    expect(encodePosition(tabling.play.id, 3, { ...alone.board, ...alone })).toBe(
      "uw2s3",
    );
  });

  it("refuse a letter no row has, a count past the board, and a board of no piece or two", () => {
    expect(error("us3fw")).toBeNull();
    expect(error("usxfw")).toBe(descBadCharacter("x"));
    expect(error("us4fw")).toBe(DESC_TOO_LONG);
    expect(error("us3f")).toBe(DESC_TOO_SHORT);
    expect(error("us3fwu")).toBe(DESC_TOO_LONG);
    expect(error("s6")).toBe(descNeedsOne("starting square for the piece", 0));
    expect(error("uu5")).toBe(descNeedsOne("starting square for the piece", 6));
    expect(error("u2s4")).toBe(descNeedsOne("starting square for the piece", 2));
    expect(error("uvs4")).toBe(descNeedsOne("starting square for the piece", 2));
  });

  it("have no desc for a board with a cell no letter stands for", () => {
    const s = tabled.newState(params, "uAwBpC");
    const named = { ...s.position, ground: Int32Array.of(3, 0, 0, 0, 0, 0) };
    expect(() =>
      encodePosition(tabling.play.id, 3, { ...s.board, ...s, position: named }),
    ).toThrow("no letter");
  });
});

describe("a list board's desc, as upstream cube.c writes it", () => {
  const id: readonly PositionSegment[] = [
    { bits: "blue", upper: true },
    { at: "at", before: ",", once: 1, index: true },
    { blank: "paint", faces: "nfaces" },
  ];
  const board = { w: 6, h: 1, sizes: { nfaces: 4 } };

  it("writes a layer of bits in capital hex, a cell as its index and the faces as none", () => {
    const start = decodePosition(id, board, "A4,3");
    if (!start.ok) throw new Error(String(start.error));
    const { position } = start.value;
    expect([...position["blue"]]).toEqual([1, 0, 1, 0, 0, 1]);
    expect([...position["at"]]).toEqual([0, 0, 0, 1, 0, 0]);
    expect([...position["paint"]]).toEqual([0, 0, 0, 0]);
    expect(encodePosition(id, 6, { ...start.value, dealt: {} })).toBe("A4,3");
  });

  it("refuses lowercase hex, an index past the list, and a column and row", () => {
    for (const desc of ["a4,3", "A4,6", "A4,3,0"])
      expect(decodePosition(id, board, desc).ok).toBe(false);
  });
});
