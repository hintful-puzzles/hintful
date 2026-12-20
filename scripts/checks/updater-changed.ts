/**
 * Whether a change set touches the offline updater: reads paths
 * (repo-relative, one a line) on stdin and prints `yes` or `no`.
 *
 * The updater is every file `UPDATER_ROOTS` reach (`reach.ts`), so a module
 * the service worker comes to import joins it with no list to keep. Any
 * error prints `yes`: the push then runs the smoke it might have skipped.
 */
import { readFileSync } from "node:fs";
import { UPDATER_ROOTS } from "../offline-smoke.ts";
import { reach } from "./reach.ts";

function touchesUpdater(changed: readonly string[]): boolean {
  const updater = new Set<string>();
  for (const root of UPDATER_ROOTS) {
    const r = reach(root);
    if (r.everything) return true;
    for (const file of [...r.files, ...r.texts]) updater.add(file);
  }
  return changed.some((file) => updater.has(file));
}

let answer = "yes";
try {
  const changed = readFileSync(0, "utf8").split("\n").filter(Boolean);
  answer = touchesUpdater(changed) ? "yes" : "no";
} catch (error) {
  console.error(`updater-changed: ${String(error)}; the smoke runs`);
}
console.log(answer);
