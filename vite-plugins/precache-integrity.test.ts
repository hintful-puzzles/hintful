import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { integrityOf } from "../src/services/precache-rebuild.ts";
import { precacheIntegrity } from "./precache-integrity.ts";

describe("precacheIntegrity", () => {
  it("gives each entry the digest the service worker computes of its bytes", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "precache-integrity-"));
    try {
      fs.mkdirSync(path.join(dir, "assets"));
      const text = 'import"./b-BBBBBBBB.js";';
      fs.writeFileSync(path.join(dir, "assets", "a-AAAAAAAA.js"), text);
      fs.writeFileSync(path.join(dir, "index.html"), "<p>");
      const entries = [
        { url: "assets/a-AAAAAAAA.js", revision: null, size: 0 },
        { url: "index.html", revision: "r", size: 0 },
      ];
      const { manifest } = await precacheIntegrity(dir)(entries);
      const bytes = (s: string) => new Uint8Array(new TextEncoder().encode(s));
      expect(manifest).toEqual([
        { ...entries[0], integrity: await integrityOf(bytes(text)) },
        { ...entries[1], integrity: await integrityOf(bytes("<p>")) },
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });

  it("fails the build when two files share a name less their hash", () => {
    const entries = ["assets/game-AAAAAAAA.js", "assets/game-BBBBBBBB.js"].map(
      (url) => ({ url, revision: null, size: 0 }),
    );
    expect(() => precacheIntegrity("dist")(entries)).toThrow(/game-AAAAAAAA/);
  });
});
