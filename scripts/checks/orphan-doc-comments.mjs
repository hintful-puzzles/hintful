#!/usr/bin/env node
/**
 * No doc comment describes a member that was deleted or moved out from under
 * it: a gate step, and `npm run orphan-docs` to run it alone.
 *
 * A doc comment does not go with its member. When the member is deleted, or a
 * split moves it, the comment slides against the next member and silently
 * becomes that one's documentation, read and believed. It compiles, formats
 * and passes every test. The shape is mechanical: a complete single-line
 * `/** … *\/` immediately followed by another doc comment at the same
 * indentation. A multi-line comment cannot leave this shape, and two
 * deliberate consecutive doc comments are not a thing anyone writes.
 *
 * A step rather than a vitest case because it is a regex over text, costing
 * milliseconds: as a test it shared a file the hooks' cost fit left to CI,
 * and splits left it to fail there. It reads every tracked script, not only
 * `src/`.
 *
 * It proves its pattern against a fixture on every run, and floors the files
 * it read, because a guard that stops matching reports a clean tree.
 */
import { readFileSync } from "node:fs";
import { listedFiles } from "./listed-files.mjs";

const FLOOR = 1000;

/** The following comment is matched by a lookahead, so three stale comments
 * in a row report as three, not one. */
const ORPHAN_RE = /^([ \t]*)\/\*\*.*\*\/[ \t]*\n(?=\1\/\*\*)/gm;

const fail = (msg) => {
  console.error(`orphan-doc-comments: ${msg}`);
  process.exit(1);
};

/** The lines of `text` where an orphaned doc comment sits. */
const orphans = (text) =>
  [...text.matchAll(ORPHAN_RE)].map((m) => ({
    line: text.slice(0, m.index).split("\n").length,
    text: m[0].trim(),
  }));

// Held as strings so this file does not itself carry the shape.
const FIXTURE = [
  "/** Stale. */",
  "/** Also stale. */",
  "/** Kept. */",
  "function a() {}",
  "  /** Stale, indented. */",
  "  /** Kept, indented. */",
  "  const b = 1;",
  "/** Not at the same indentation. */",
  "  /** Kept. */",
  "/** A multi-line comment",
  " * cannot be orphaned. */",
  "/** Kept. */",
  "",
].join("\n");
const got = orphans(FIXTURE).map((o) => o.line);
if (JSON.stringify(got) !== JSON.stringify([1, 2, 5]))
  fail(`self-check: expected orphans on lines 1, 2 and 5, got ${got}`);

const files = listedFiles(["*.ts", "*.mts", "*.mjs", "*.js"]);
if (files.length < FLOOR)
  fail(`listed only ${files.length} files (floor ${FLOOR}): the listing is broken`);

const found = [];
for (const file of files)
  for (const o of orphans(readFileSync(file, "utf8")))
    found.push(`${file}:${o.line}: ${o.text}`);

if (found.length) {
  console.error(
    `orphan-doc-comments: ${found.length} doc comment(s) sit on another's member:`,
  );
  for (const f of found) console.error(`  ${f}`);
  console.error(
    "  Move the comment to the member it describes, delete it, or merge the two into one.",
  );
  process.exit(1);
}
console.log(
  `✓ orphan-doc-comments: ${files.length} files, no doc comment stacked on another.`,
);
