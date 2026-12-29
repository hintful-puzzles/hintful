## Where it is said (searched 2026-12-29; search again before relying on it)

| Place | What it says |
| --- | --- |
| `src/dialogs/share-dialog.ts` | the hint under Game ID, and `renderSGTLinks` |
| `src/dialogs/upstream-links.ts` and its test | builds the links to Simon Tatham's site |
| `src/dialogs/saved-game-dialogs.ts` | the help of the open and the save dialog: Import and Export and "any compatible portable puzzle collection app" |
| `help/features.md` | Game ID "for any compatible app", with Simon Tatham's manual; a link from his site opens here; the share dialog's links to it; Export "to another app that plays the collection" |
| `AGENTS.md` § "What the project is for", `docs/doctrine.md` § "Upstream" | refusing a desc upstream's generator writes is a compatibility break |
| `docs/solver-and-generator.md`, `docs/testing.md`, `docs/work-management.md` | cite `upstream-descs.test.ts` |
| `src/guards/upstream-descs.test.ts` and its fixture | hold that promise |
| specs `app-shell` ("Links to Simon Tatham's site"), `described-fill-game`, `engine-difficulty`, `engine-params`, `testing` | the same, as requirements or scenarios |

`help/differences.md`, `help/index.md` and `help/features.md`'s opening speak of the
puzzles' origin or his manual's shared chapter. Judge each by the proposal's line:
origin stays, "works with" goes.

The second search (2026-12-29) added: `src/puzzle/upstream-params.test.ts`, which held
upstream's params strings as this change's proposal says nothing should; the file
picker's `.sgt` extensions; and an import refusal that spoke of a "C-format save".

## Decisions taken

1. **The Game ID's hint says where this app takes it**: "In Pearl, paste it into Open a
   shared game to play this same game".
2. **A link to Simon Tatham's site is no longer read.** Reading its `#` part and its
   `.html` was code of its own.
3. **The corpus of descs stays, as this app's own IDs** (`src/guards/old-ids.test.ts`).
   All 711 descs are written back byte for byte by this app today, the first ports
   having matched upstream, so none is a spelling only upstream wrote. It holds what
   a round trip cannot: a codec changed on both its sides agrees with itself. The
   params table went whole, each retired letter being in its game's cases already.
4. **Three readers went, and the rest stay.** No build wrote Map's and Mines' decimal
   counts, Mines' `X#Y#` first square, or Dominosa's bare `a`. The public builds of
   September 2026 did write the "unchecked board" letters (`a`, `n`, `r`, `da`) and
   Unequal's Adjacent `a`, so a player may hold one and they are still read.
   `anyOrder` stays until the formats are looked at whole
   (`rethink-share-and-save-formats`).
