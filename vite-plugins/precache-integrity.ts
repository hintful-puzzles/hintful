/**
 * Gives each precache manifest entry its digest, `integrity`, and fails the
 * build when two precached files share a name less their hash.
 *
 * The digest is what lets the service worker keep a file it rebuilt from its
 * cached copy (`src/services/precache-rebuild.ts`), and Workbox checks every
 * file it downloads against it too. The rebuild finds a file's predecessor by
 * its name less the hash, so that name must say which file it is.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ManifestTransform } from "workbox-build";
import { sharedIdentities } from "../src/services/precache-rebuild.ts";

export function precacheIntegrity(outDir: string): ManifestTransform {
  return (entries) => {
    const clashes = sharedIdentities(entries.map((entry) => entry.url));
    if (clashes.length > 0) {
      throw new Error(
        "precached files share a name less their hash, so an update cannot " +
          "tell which is which: " +
          clashes.map((group) => group.join(" and ")).join("; "),
      );
    }
    const manifest = entries.map((entry) => {
      const file = path.join(outDir, entry.url.split(/[?#]/)[0] ?? entry.url);
      const digest = crypto.createHash("sha384").update(fs.readFileSync(file));
      return { ...entry, integrity: `sha384-${digest.digest("base64")}` };
    });
    return { manifest };
  };
}
