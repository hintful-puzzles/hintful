/** What the deals of a board of pieces share. */

import { expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { NONE } from "../game-id/settings/number.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { limitOf, piecesOn } from "./laid.ts";

it("lays each layer out beside the pieces", () => {
  const sp = describedSpace([], 2, 2);
  const on = piecesOn<hauling.Position>({ wall: () => [1, 2] }, "crate", sp);
  const crate = Int32Array.of(1, 0, 0, 2);
  expect(on(crate)).toEqual({ wall: Int32Array.of(0, 1, 1, 0), crate });
});

it("bounds a board by its limit, and by nothing where there is none", () => {
  const p = (limit: number) => ({ w: 4, h: 3, diff: 0, settings: { limit } });
  expect(limitOf("limit", hauling.play, p(7))).toEqual({ limit: 7 });
  expect(limitOf("limit", hauling.play, p(NONE))).toEqual({});
  expect(limitOf(null, hauling.play, p(7))).toEqual({});
});
