/**
 * The archived changes there have been, for the checks that resolve a change
 * id. The archive is pruned from time to time and git history keeps it, so
 * the directory alone is not the list: it holds what was archived since the
 * last pruning, committed or not.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";

const ARCHIVE = "openspec/changes/archive";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });

/**
 * Every archive entry's directory name, dated (`2026-08-01-some-change`), from
 * the tree and from history. It throws on a shallow clone, where history would
 * answer short and a live citation would read as dead.
 */
export function archivedChanges() {
  if (git("rev-parse", "--is-shallow-repository").trim() === "true")
    throw new Error(
      "change-ids: a shallow clone has no archive history; fetch it all (`fetch-depth: 0` in CI).",
    );
  const added = git(
    "log",
    "--pretty=format:",
    "--name-only",
    "--diff-filter=A",
    "--no-renames",
    "--",
    ARCHIVE,
  )
    .split("\n")
    .map((path) => path.split("/")[3])
    .filter(Boolean);
  const present = existsSync(ARCHIVE) ? readdirSync(ARCHIVE) : [];
  return [...new Set([...added, ...present])];
}

/** The same without the date prefix, as a change is usually cited. */
export const undated = (name) => name.replace(/^\d{4}-\d{2}-\d{2}-/, "");
