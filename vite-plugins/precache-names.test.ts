import { describe, expect, it } from "vitest";
import { uniquePrecacheNames } from "./precache-names.ts";

describe("uniquePrecacheNames", () => {
  it("fails the build when two files share a name less their hash", () => {
    const entries = ["assets/game-AAAAAAAA.js", "assets/game-BBBBBBBB.js"].map(
      (url) => ({ url, revision: null, size: 0 }),
    );
    expect(() => uniquePrecacheNames()(entries)).toThrow(/game-AAAAAAAA/);
  });

  it("leaves a manifest of distinct names as it is", async () => {
    const entries = ["assets/a-AAAAAAAA.js", "assets/b-AAAAAAAA.js", "index.html"].map(
      (url) => ({ url, revision: null, size: 0 }),
    );
    expect((await uniquePrecacheNames()(entries)).manifest).toEqual(entries);
  });
});
