/**
 * A board whose grid is the sum of sizes the settings give, and a game ID
 * that writes each tube from its bottom up, on the `tubing` fixture: params
 * that write the first size bare (`7h4e2`), the sides they make, and a desc
 * of tubes split by commas. The hand-written Ball Sort is the oracle for
 * both, until it is flipped.
 */

import { describe, expect, it } from "vitest";
import * as ballsort from "../../games/ballsort/state.ts";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { paramsError } from "../game-id/params.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";

const game = positionParts("tubing", tubing);
const refusal = (id: string, full = true) =>
  paramsError(game, game.decodeParams(id), full);

describe("params that write a size bare", () => {
  it.each([
    "7h4e2",
    "4h4e2",
    "10h5e2",
    "5h4e1",
    "2h3e3",
    "1h1e1",
  ])("reads %s and writes it back, as the hand-written params do", (id) => {
    const p = game.decodeParams(id);
    const by = ballsort.decodeParams(id);
    expect(game.encodeParams(p, true)).toBe(id);
    expect(game.encodeParams(p, false)).toBe(id);
    expect(game.encodeParams(p, true)).toBe(ballsort.encodeParams(by, true));
    expect(p.w).toBe(by.colors + by.spare);
    expect(p.h).toBe(by.capacity);
  });

  it("reads a size left out as its default, as the hand-written params do", () => {
    for (const id of ["7", "7e1", "3h5"]) {
      const p = game.decodeParams(id);
      const by = ballsort.decodeParams(id);
      expect(game.encodeParams(p, true)).toBe(ballsort.encodeParams(by, true));
      expect([p.w, p.h]).toEqual([by.colors + by.spare, by.capacity]);
    }
  });

  it("makes its menu's sides from the sizes", () => {
    expect(game.menu.boards.map((p) => [p.w, p.h])).toEqual([
      [6, 4],
      [9, 4],
      [6, 4],
    ]);
  });

  it("refuses a size past its range, by the setting's own words", () => {
    expect(refusal("11h4e2")).toBe("Colors must be at most 10.");
    expect(refusal("7h4e4")).toBe("Empty tubes must be at most 3.");
    expect(refusal("7h4e2")).toBeNull();
  });

  it("changes the sides where a Custom field sets a size", () => {
    const p = game.decodeParams("7h4e2");
    const field = (kw: string) => {
      const f = game.paramConfig.find((i) => i.kw === kw);
      if (f === undefined || f.type !== "string") throw new Error(`no field ${kw}`);
      return f;
    };
    field("colors").set(p, "5");
    field("tube-size").set(p, "6");
    expect([p.w, p.h]).toEqual([7, 6]);
    expect(game.paramConfig.map((i) => i.kw)).toEqual(["colors", "tube-size", "spare"]);
  });
});

describe("a desc of tubes", () => {
  // Each is a board of its params: tubes, balls from the bottom up.
  const boards: [string, string][] = [
    ["3h4e2", "abca,bcab,cabc,,"],
    ["3h4e2", "abca,bcab,ca,bc,"],
    ["2h2e1", "ab,ba,"],
    ["1h3e1", "aaa,"],
  ];
  it.each(
    boards,
  )("reads %s's %s and writes it back, as the hand-written desc does", (id, desc) => {
    const p = game.decodeParams(id);
    const s = game.newState(p, desc);
    expect(encodePosition(tubing.play.id, p.w, { ...s.board, ...s })).toBe(desc);
    const by = ballsort.newState(ballsort.decodeParams(id), desc);
    expect(Array.from(s.position.ball)).toEqual(Array.from(by.ball));
  });

  it.each([
    ["3h4e2", "abca,bcab,cabc,,x"],
    ["3h4e2", "abca,bcab,cabc,"],
    ["3h4e2", "abca,bcab,cabcd,,"],
    ["3h4e2", "abc,bcab,cabc,,"],
    ["3h4e2", "abcab,bcab,cabc,,"],
    ["3h4e2", ""],
  ])("refuses %s's %s as the hand-written desc does", (id, desc) => {
    const refused = (read: () => unknown) => {
      try {
        read();
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    };
    const ours = refused(() => game.newState(game.decodeParams(id), desc));
    const theirs = refused(() => ballsort.newState(ballsort.decodeParams(id), desc));
    expect(ours).not.toBeNull();
    expect(ours).toBe(theirs);
  });
});
