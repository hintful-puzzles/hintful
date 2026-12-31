/**
 * Which kind of gesture each compiled planning game is played by. The
 * population is every compiled module whose `play` has one, games and fixtures
 * alike.
 */

import { describe, expect, it } from "vitest";
import { gestureKinds } from "./registry.ts";

const modules = import.meta.glob<{ readonly gesture?: object }>(
  "../../../generated/**/*.compiled.ts",
  { eager: true, import: "play" },
);
const gestures = Object.entries(modules).flatMap(([path, play]) =>
  play?.gesture === undefined ? [] : [[path, play.gesture] as const],
);

describe("the gesture a description states", () => {
  it("is one, in every compiled module, so the registry's order decides nothing", () => {
    for (const [path, gesture] of gestures)
      expect(() => gestureKinds.keyOf(gesture), path).not.toThrow();
  });

  it("reaches every registered gesture from some compiled module", () => {
    const reached = new Set(gestures.map(([, gesture]) => gestureKinds.keyOf(gesture)));
    expect([...reached].sort()).toEqual([...gestureKinds.keys].sort());
  });

  it("is refused where a gesture is told by no key, or by two", () => {
    expect(() => gestureKinds.keyOf({ move: "a" })).toThrow(/told by one key/);
    expect(() => gestureKinds.keyOf({ tap: "a", block: "b" })).toThrow(
      /told by one key/,
    );
  });
});
