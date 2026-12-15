## Next

Task 1.1: rebuild the review's coverage harness as `scripts/fan-in.ts`,
run through vitest as the scratch harness was. No open questions block it;
the schema-slot question (design.md) waits for the first report.

## 1. The tool

- [ ] 1.1 `scripts/fan-in.ts` and `npm run fan-in`: V8 precise coverage per
      game over `src/engine/fill/` and `src/engine/position/`, a line per
      game as it runs, a `--game` filter.
- [ ] 1.2 The deeper driver: every preset, three sampled Custom params,
      each preference toggled, three seeds, the hint walk to the end.
- [ ] 1.3 Static inclusion from each compiled module for build-time code,
      reported apart from what ran.
- [ ] 1.4 Description-schema keys per game, read after `load.ts`'s rewrites.
- [ ] 1.5 Errors reported with game and step; the run keeps going.
- [ ] 1.6 See the tool find a planted single-user module (a fresh module one
      game's path calls) and miss nothing the review's harness found.
- [ ] 1.7 List the tool where the guides name the measuring tools
      (`docs/method.md` or `docs/testing.md`, whichever the index points at).

## 2. The next-games list

- [ ] 2.1 Run the full report; record its headline counts in design.md.
- [ ] 2.2 Prior-art subagent: one to three adopter genres per single-user
      capability, with sources; credit in `CREDITS.md` if taken into code.
- [ ] 2.3 Write "Next games" in design.md, ranked as design.md says.
- [ ] 2.4 Put the schema-slot question to the owner with the report.
