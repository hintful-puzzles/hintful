#!/usr/bin/env node
/**
 * The guide-name guard: a name a guide cites still occurs in the tree.
 *
 * `guide-paths.mjs` asks this of a cited file. A guide also cites functions,
 * types and constants as exemplars, and code that is replaced by a game's
 * description or renamed in place takes them with it, leaving a sentence that
 * teaches something the reader cannot find.
 *
 * **The key is a shape.** A backticked identifier, or a dotted chain of them,
 * alone in its backticks and outside a code fence. Of its parts, those with an
 * internal capital, an underscore or a leading capital are read; a plain
 * lowercase word cannot be told from prose.
 *
 * **A name resolves where it occurs as a whole word** in a listed file that is
 * neither a guide, under `openspec/` nor under `metrics/`: a guide would
 * resolve its own citation, a change quotes the dead names it is removing, and
 * a metrics file records what the tree once held. This file is left out too,
 * or its ledger would resolve its own entries. It asks for no declaration: what
 * goes stale is a name gone from the code altogether, and a declaration index
 * would cost a TypeScript program.
 *
 * A name that is meant not to resolve is in `NOT_NAMES` with its reason,
 * asserted exactly equal to what does not resolve.
 *
 * In the gate's fast prefix with `guide-paths.mjs`, for its reasons.
 *
 * Usage: `node scripts/checks/guide-names.mjs`. Exit 1 on any report.
 */
import { readFileSync } from "node:fs";
import { listedFiles } from "./listed-files.mjs";

/** Cited names that occur nowhere in the tree, each with why. */
const NOT_NAMES = new Map([
  ["BigInt64Array", "a platform type, named to say it is not used"],
  ["FOO_RUNGS", "a placeholder for the game's own name"],
  ["MIDDLE_BUTTON", "upstream's button, named to say it is not here"],
  ["NARROW_BORDERS", "a define of upstream's C"],
  ["dragType", "an example of one concept under two spellings"],
  ["dsf_canonify", "a function of upstream's C"],
  ["dsf_minimal", "a function of upstream's C"],
]);

/** Below these, the reading is broken rather than the guides clean. */
const FLOORS = { guides: 15, cited: 1500, files: 1200 };

const fail = (msg) => {
  console.error(`guide-names: ${msg}`);
  process.exit(1);
};

const guides = listedFiles(["docs/*.md", "README.md", "AGENTS.md"]);
if (guides.length < FLOORS.guides)
  fail(`read ${guides.length} guides, under the floor of ${FLOORS.guides}`);

const NAME = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;
const checked = (part) =>
  /[a-z0-9][A-Z]|[A-Za-z0-9]_[A-Za-z0-9]|^[A-Z].*[a-z]/.test(part);

/** name -> the `guide:line`s that cite it. */
const cited = new Map();
let citations = 0;
for (const guide of guides) {
  let fenced = false;
  for (const [i, line] of readFileSync(guide, "utf8").split("\n").entries()) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    for (const [, span] of line.matchAll(/`([^`]+)`/g)) {
      const chain = span.replace(/\(\)$/, "");
      if (!NAME.test(chain)) continue;
      for (const part of chain.split(".").filter(checked)) {
        citations++;
        cited.set(part, [...(cited.get(part) ?? []), `${guide}:${i + 1}`]);
      }
    }
  }
}
if (citations < FLOORS.cited)
  fail(`read ${citations} cited names, under the floor of ${FLOORS.cited}`);

const unresolved = new Set(cited.keys());
const outside = /^(?:docs|openspec|metrics)\/|^scripts\/checks\/guide-names\.mjs$/;
let files = 0;
for (const file of listedFiles(["."])) {
  if (outside.test(file) || guides.includes(file) || file === "CLAUDE.md") continue;
  files++;
  if (unresolved.size === 0) continue;
  for (const [word] of readFileSync(file, "utf8").matchAll(/[A-Za-z_$][\w$]*/g))
    unresolved.delete(word);
}
if (files < FLOORS.files)
  fail(`read ${files} files of the tree, under the floor of ${FLOORS.files}`);

const problems = [];
for (const name of unresolved)
  if (!NOT_NAMES.has(name))
    problems.push(
      `${name} occurs nowhere in the code, cited at ${cited.get(name).join(", ")}`,
    );
for (const name of NOT_NAMES.keys())
  if (!unresolved.has(name))
    problems.push(
      `${name} is listed as no name, but resolves or is not cited: remove it`,
    );
if (problems.length > 0)
  fail(
    `\n  ${problems.join("\n  ")}\n` +
      "  Delete the stale detail, or name what carries the rule now; a name " +
      "that is meant not to resolve goes in NOT_NAMES with its reason.",
  );
console.log(`✓ guide-names: ${citations} cited names in ${guides.length} guides.`);
