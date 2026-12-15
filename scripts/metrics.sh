#!/usr/bin/env sh
# The refactoring metrics harness (`npm run metrics`).
#
# Records code-health measurements as raw tool output under metrics/<date>/.
#
# COMMIT THE SNAPSHOT UNDER YOUR OPENSPEC CHANGE, not at the repo root. It is
# evidence for one piece of work: read once, and impossible to refresh
# afterwards because it measures a tree that no longer exists. Left at the root
# it reads as a current measurement of the current tree. Top-level metrics/ is
# for live instruments only — output something still reads.
#
# Its value is the DIFF BETWEEN ROUNDS, not per-commit
# freshness — which is why it is deliberately NOT part of scripts/gate.sh or
# .husky/pre-commit. A slow whole-tree scan in a gate optimized for wall-clock
# would buy nothing; see the build-pipeline spec, "Refactoring metrics are
# measured on demand".
#
# What is measured, and what is deliberately not:
#
#   duplication  jscpd. Concentrated duplication is the actionable kind; the
#                headline percentage is not a target.
#   cycles       madge, CALIBRATED to runtime cycles only. A raw madge count is
#                not a runtime-cycle count on a codebase with verbatimModuleSyntax
#                — `import type` is erased and forms no runtime edge. Measured
#                2026-08-01: raw 20, runtime 1. See scripts/metrics-cycles.mjs.
#                Working, and pinned to that by TypeScript's major version —
#                see the loud arm in the madge section below before upgrading.
#   dead code    scripts/checks/unused-exports.mjs, the check the gate runs.
#   complexity   biome's noExcessiveCognitiveComplexity (the same published Sonar
#                algorithm eslint-plugin-sonarjs implements — do not add a second
#                lint toolchain for it). NOTE: biome's counter SATURATES AT 255,
#                verified by probing a synthetic function of true complexity 300.
#                The summary therefore reports 255 as ">=255", never as a maximum.
#
# NOT measured: `any` density (it is ~0 — 22 occurrences tree-wide, nearly all
# the English word — so a type-coverage ratchet would measure nothing), and LOC
# (reported by cloc if you want it, never targeted; a change that halves a file
# into dense conditional types has made things worse and LOC will applaud).
set -e

ROOT=$(cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

DATE=${METRICS_DATE:-$(date +%Y-%m-%d)}
OUT="metrics/$DATE"
mkdir -p "$OUT"

echo "→ metrics into $OUT"

# --- duplication ------------------------------------------------------------
# min-tokens 60 is the level at which a clone is a shared decision rather than a
# coincidence of shape (two grid loops will always look alike). Tests, snapshots
# and fixtures are excluded: a snapshot and a compiled module are generated
# data and a fixture is frozen, so duplication in any of them is not a
# refactoring signal.
echo "  jscpd…"
npx jscpd src \
  --min-tokens 60 \
  --reporters json \
  --output "$OUT/jscpd" \
  --ignore '**/*.test.ts,**/__snapshots__/**,**/__fixtures__/**,src/generated/**' \
  >"$OUT/jscpd.txt" 2>&1 || true

# --- import cycles ----------------------------------------------------------
# madge works today and DIES on TypeScript 7; this branch is the tripwire.
# Measured 2026-08-05: under typescript@7.0.2 madge dies on load with
# `TypeError: Cannot read properties of undefined (reading 'Intrinsic')`,
# because `ts-api-utils` (reached via precinct → @typescript-eslint) reads
# `ts.TypeFlags` and TS 7's package resolves `require("typescript")` to a bare
# version file — the classic compiler API moved to `./unstable/*` and is not
# stable until 7.1. Ten packages in this tree consume that API; all cap at <7.
# That is why `typescript` stays on 5.x even though the compiler in the gate is
# TypeScript 7: the two coexist deliberately — 7 does the checking, installed
# as `typescript-7`, while `typescript` is kept as the programmatic API those
# ten packages import and the `tsserver.js` a language server runs, neither of
# which 7's package ships. Do not "tidy" it away.
# Its exit code cannot be the discriminator — `--circular` exits 1 when it
# *finds* cycles too — so the crash is detected by signature. The point of the
# loud arm: a plain `|| true` leaves an empty cycles.txt, which reads exactly
# like "no cycles found".
echo "  madge…"
npx madge --circular --extensions ts --ts-config tsconfig.json src \
  >"$OUT/cycles-raw.txt" 2>&1 || true
if grep -qE 'Cannot read properties of undefined|^TypeError' "$OUT/cycles-raw.txt"; then
  {
    echo "cycles: UNAVAILABLE — madge crashed, it did NOT report zero cycles."
    echo "  Cause: madge reads ts.TypeFlags; TypeScript 7's Go port does not"
    echo "  expose it (node_modules/ts-api-utils). Recheck when madge and"
    echo "  ts-api-utils support TS 7, or run this target against TS 5.x."
    echo "  Until then import cycles are NOT measured — do not read the"
    echo "  absence of a cycle list as evidence there are none."
  } | tee "$OUT/cycles.txt"
else
  node scripts/metrics-cycles.mjs "$OUT/cycles-raw.txt" >"$OUT/cycles.txt" 2>&1 || true
fi

# --- dead code --------------------------------------------------------------
# The gate's own unused-export check, so the harness and the gate cannot
# disagree about what is dead. It exits non-zero when it finds something, and
# what it found is the measurement, so the exit code is not the discriminator:
# the summary reports an empty file as missing output, never as a clean tree.
echo "  unused exports…"
node scripts/checks/unused-exports.mjs >"$OUT/unused-exports.txt" 2>&1 || true

# --- function shape: complexity, length, parameters -------------------------
# The thresholds here are MEASURING thresholds (complexity at biome's default
# 15, length and parameters at their targets 120 and 6), deliberately lower than
# the RATCHETS in biome.json. The harness wants the whole distribution; the gate
# wants "no new function worse than the worst one we have".
#
# CAVEAT, learned the hard way. scripts/metrics-complexity.json sets
# `recommended: false` so only the three shape rules run — which means every
# `biome-ignore` comment in the tree for any OTHER rule shows up in this output
# as `suppressions/unused`. It is an artifact of the measuring config, not a
# finding: measured against the ROOT config the count is 0. This cost one
# spurious "35 free deletions" line in a change proposal before anyone checked.
# metrics-summary.mjs therefore reads ONLY the three rules' diagnostics from
# this file. Never read a suppression count out of it.
echo "  complexity, length, parameters…"
# Measured against a SUPPRESSION-STRIPPED COPY of the source, deliberately.
#
# The gate honors `biome-ignore` — that is what an accepted exception means. The
# *harness* must not: a suppressed function vanishing from the measurement is how
# a baseline records "our worst function is 145" when nineteen functions are
# worse, and how a later round reads a fall in the maximum as progress it did not
# make. The gate enforces policy; the harness measures reality. Biome has no flag
# to report through suppressions, so strip them from a throwaway copy.
# The measuring config is COPIED INTO the temp root as `biome.json` rather than
# passed with --config-path: its `files.includes` patterns resolve relative to the
# config's own directory, so pointing at it from outside the tree silently changes
# which files are scanned (776 instead of 477, tests included). Let biome discover
# it in place and the patterns mean what they say.
STRIP=$(mktemp -d)
trap 'rm -rf "$STRIP"' EXIT
# The directories are the ones the gate's lint holds to the ratchet. The copy
# is not a git tree, so what the root config leaves out through .gitignore
# (src/generated/, the compiled descriptions) the measuring config names.
SHAPED="src scripts vite-plugins research"
for d in $SHAPED; do cp -R "$d" "$STRIP/$d"; done
cp scripts/metrics-complexity.json "$STRIP/biome.json"
find "$STRIP" -name '*.ts' -exec sed -i '' -E \
  '/biome-ignore lint\/complexity\/(noExcessiveCognitiveComplexity|noExcessiveLinesPerFunction|useMaxParams)/d' {} +
# shellcheck disable=SC2086 # SHAPED is a word list.
(cd "$STRIP" && "$ROOT/node_modules/.bin/biome" lint \
  --max-diagnostics=none \
  --reporter=json \
  $SHAPED) >"$OUT/complexity.json" 2>/dev/null || true

# jscpd's raw report embeds the full source text of every clone (~456 KB, ~90% of
# the snapshot) and a snapshot is committed once per round. Distill it to what a
# later round actually diffs against — where each clone is and how long it is.
# The source itself is in git already.
node -e '
  const fs = require("fs"), p = process.argv[1];
  if (!fs.existsSync(p)) process.exit(0);
  const r = JSON.parse(fs.readFileSync(p, "utf8"));
  const slim = (f) => ({ name: f.name, start: f.start, end: f.end });
  fs.writeFileSync(p, JSON.stringify({
    statistics: r.statistics,
    duplicates: (r.duplicates ?? []).map((d) => ({
      format: d.format, lines: d.lines, tokens: d.tokens,
      firstFile: slim(d.firstFile), secondFile: slim(d.secondFile),
    })),
  }));
' "$OUT/jscpd/jscpd-report.json"
# The console log duplicates the JSON; keep only the machine-readable form.
rm -f "$OUT/jscpd.txt"

# Same for biome's report: keep the rules' own findings (rule, file, line,
# score: the complexity, line count or parameter count) and
# drop the suppression noise the measuring config manufactures (see the caveat
# above) plus biome's per-diagnostic advice payloads.
node -e '
  const fs = require("fs"), p = process.argv[1];
  if (!fs.existsSync(p)) process.exit(0);
  const r = JSON.parse(fs.readFileSync(p, "utf8"));
  const rules = ["noExcessiveCognitiveComplexity", "noExcessiveLinesPerFunction", "useMaxParams"];
  const keep = (r.diagnostics ?? [])
    .map((d) => ({ d, rule: rules.find((x) => String(d.category).endsWith(x)) }))
    .filter(({ rule }) => rule !== undefined)
    .map(({ d, rule }) => ({
      rule,
      file: d.location?.path?.file ?? d.location?.path,
      line: d.location?.start?.line,
      score: Number(/\d+/.exec(d.message ?? "")?.[0] ?? 0),
    }));
  fs.writeFileSync(p, JSON.stringify({ diagnostics: keep }));
' "$OUT/complexity.json"

# --- summary ----------------------------------------------------------------
node scripts/metrics-summary.mjs "$OUT" >"$OUT/summary.md"
echo ""
cat "$OUT/summary.md"
