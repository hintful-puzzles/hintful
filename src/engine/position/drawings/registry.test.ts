/**
 * Which kind of drawing each compiled planning game's board has. The
 * population is every compiled module whose `play` draws one, games and
 * fixtures alike.
 */

import { describe, expect, it } from "vitest";
import { drawingKinds } from "./registry.ts";

const modules = import.meta.glob<{ readonly gesture?: object; readonly draw?: object }>(
  "../../../generated/**/*.compiled.ts",
  { eager: true, import: "play" },
);
// A filling game's `play` has no gesture.
const drawings = Object.entries(modules).flatMap(([path, play]) =>
  play?.gesture !== undefined && play.draw !== undefined
    ? [[path, play.draw] as const]
    : [],
);

describe("the drawing a description names", () => {
  it("is one, in every compiled module, so the registry's order decides nothing", () => {
    for (const [path, draw] of drawings)
      expect(() => drawingKinds.keyOf(draw), path).not.toThrow();
  });

  it("reaches every registered drawing from some compiled module", () => {
    const reached = new Set(drawings.map(([, draw]) => drawingKinds.keyOf(draw)));
    expect([...reached].sort()).toEqual([...drawingKinds.keys].sort());
  });

  it("is refused where a drawing is named by no key, or by two", () => {
    expect(() => drawingKinds.keyOf({})).toThrow(/named by one key/);
    expect(() => drawingKinds.keyOf({ tubes: {}, cards: {} })).toThrow(
      /named by one key/,
    );
  });
});
