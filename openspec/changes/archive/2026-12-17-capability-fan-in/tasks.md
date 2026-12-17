## 1. The tool

- [x] 1.1 `scripts/fan-in.ts` and `npm run fan-in`: V8 precise coverage per
      game over `src/engine/fill/` and `src/engine/position/`, a line per
      game as it runs, a `--game` filter.
- [x] 1.2 The deeper driver: every preset, three sampled Custom params,
      each preference toggled, three seeds, the hint walk to the end.
- [x] 1.3 Build-time code, reported apart from what ran in play (by coverage
      around the game's import; design.md says why not static inclusion).
- [x] 1.4 Description-schema keys per game, read after `load.ts`'s rewrites.
- [x] 1.5 Errors reported with game and step; the run keeps going. (The first
      full run reported 31, from three crashes, fixed in this change: a hint
      beside Undead's mirrors under letters, a hint ring on Mosaic's 50x50,
      and Sixteen's hint on a 7x8.)
- [x] 1.6 See the tool find a planted single-user module (a fresh module one
      game's path calls) and miss nothing the review's harness found.
- [x] 1.7 List the tool where the guides name the measuring tools
      (`docs/method.md` or `docs/testing.md`, whichever the index points at).

## 2. The next-games list

- [x] 2.1 Run the full report; record its headline counts in design.md.
- [x] 2.2 Prior-art subagent: one to three adopter genres per single-user
      capability, with sources; credit in `CREDITS.md` if taken into code.
      (Nothing was taken into code.)
- [x] 2.3 Write "Next games" in design.md, ranked as design.md says.
- [x] 2.4 Put the schema-slot question to the owner with the report. (It is
      in the debrief, `clean-after-the-restructuring` task 7.1, and in this
      session's report to the owner. It blocks nothing.)
