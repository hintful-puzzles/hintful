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

## Decisions to take

1. **What the Game ID hint says instead.** It should say what the ID is for in this app,
   where *Open a shared game* takes it; or nothing, if the label is enough. Look at it
   in the running app at a phone's width.
2. **Whether a pasted link from Simon Tatham's site is still read.**
   `src/dialogs/game-link.test.ts` has one. Recommended: stop saying that it works, and
   remove the reading only where it is code of its own. If it falls out of reading any
   link, leave it.
3. **Whether `upstream-descs.test.ts` goes whole.** Its reason goes, but first find what
   else it is the only guard of. A desc in its fixture may also be the spelling this
   app wrote for a player who still holds it. Move such a case to the guard for this
   app's own IDs, under that reason, and then delete the rest. `params-stability.test.ts`
   and `old-saves.test.ts` are the neighbors to compare with.
4. **What code exists only to read upstream's spellings.** Some description fields say
   so of themselves in `description.schema.json` ("upstream map.c's old IDs"). Remove
   one only where this app never wrote that spelling.
