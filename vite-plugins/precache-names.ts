/**
 * Fails the build when two precached files share a name less their hash.
 *
 * An update rebuilds a file from its cached copy, which it finds by that name
 * (`src/services/precache-rebuild.ts`), so the name must say which file it is.
 */
import type { ManifestTransform } from "workbox-build";
import { sharedIdentities } from "../src/services/precache-rebuild.ts";

export function uniquePrecacheNames(): ManifestTransform {
  return (entries) => {
    const clashes = sharedIdentities(entries.map((entry) => entry.url));
    if (clashes.length > 0) {
      throw new Error(
        "precached files share a name less their hash, so an update cannot " +
          "tell which is which: " +
          clashes.map((group) => group.join(" and ")).join("; "),
      );
    }
    return { manifest: entries };
  };
}
