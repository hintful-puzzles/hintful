# Help pages

The rules for the help the app serves. What must hold is the
[`help-pages`](../openspec/specs/help-pages/spec.md) capability. The renderer
(`src/describe/help-page.ts`) writes a game page's skeleton, and
`src/guards/help-coverage.test.ts` checks most of the rest; read it for what is
checked. This guide is the part a test cannot say.

## Owned by this project

Every page the app serves is this project's own markdown, whoever first wrote
the words: site-level pages in `help/`, and each game's page in the `help` of
its description, `src/games/<id>/<id>.description.yaml`
([`descriptions.md`](./descriptions.md)).

- **Never split help by authorship.** A page about a game this project changes
  has to be correctable by the change that alters it.
- **A change that alters what a page describes updates the page in the same
  change.** That covers a feature that diverges from upstream, a hint's marks
  or words, and a parameter.
- **Never ship a page that documents a platform this app is not.** No
  printing, no command-line options, no claim that nothing is saved.
- **Never name a help source directory after a URL directory the build emits
  pages into.** A real directory shadowing a generated page namespace fails
  `vite build` with `EISDIR`; every source renders to the top level,
  `/help/<name>`.

## A game's page

The renderer writes the page's title, its headings and their order from the
description's `help` fields; `src/describe/help-page.ts` shows which field
lands where. A field writes no `#` or `##` heading and none of the
renderer's placeholders, and the renderer refuses one that does; a `###`
subheading is the section's own. The test requires `hints` exactly when the
game has a `hint()`.

- **Write every field as a `|-` block scalar.** In a plain scalar, markdown
  starting with `*`, `[` or `{{` reads as something else. The schema comment
  on the file's first line lets an editor check the fields as you type.
- **Read the page in the running app, not the YAML.** An editor shows a block
  scalar as a string, and nothing formats it.
- **A puzzle's inventor, its other names and a link to more of it go in
  `origins`, never in the rules.** A reader on the way to the controls wants
  to know how to play. A game with rulesets is several puzzles, and `origins`
  names each one by `{{choice:ruleset:<index>}}`.
- **Move a credit's words; do not rewrite them.** They credit the people who
  designed the puzzle.
- **The check finds a credit left in the rules by its words, which is a
  floor.** A credit phrased in none of them passes; read the page.
- **A ruleset does not carry its origin.** A generated list would need each
  credit recast as a "Name: …" line, and a credit or link can belong to the
  whole game or to a ruleset with a modifier. The
  placeholder already keeps a renamed ruleset's credit with it.
- **The page names every mode the game's Type menu offers.** The pages adopted
  from upstream describe the headline rule only, and an omission inherited
  that way is ours to fix: "keeps upstream's wording" protects the words that
  are there.
- **A check on modes keys on the dialog's fields (`paramConfig`), never on
  preset titles.** A title is a label someone composed, not the field it
  sets.
- **A mode's name is typed once.** Rulesets and modifiers are declared on
  `paramConfig`, and the page writes `{{rulesets}}`, `{{modifiers}}` or
  `{{choice:<kw>:<index>}}` where it names one
  ([`mechanics.md`](./mechanics.md) § "Params are declared once,
  on `paramConfig`").
- **A piece or a state is named by the rules or its shape, never its color**,
  which is the theme's. A page about pieces of the two-state pair writes
  `{{pair:0}}` and `{{pair:1}}`, and the build says each piece's shape word
  (`PAIR_NAMES` in `src/engine/render/piece.ts`): "a {{pair:0}} or a {{pair:1}}". A
  shading game's page says "shaded" and "clear".
- **A sentence several pages would each write is the engine's.** The Mark-all
  press is `{{mark-all}}`, sticky pencil mode is `{{sticky-pencil}}` and a
  clue marked done is `{{done-clues}}`, from the game's `doneClues`
  (`vite-plugins/note-controls.ts`); the page adds after it only what is the
  game's own, such as what a second press crosses out.
- **Before writing a sentence about a key, a preference's default or a shared
  control on a second page, ask what declaration it could be rendered from.**
  Hand-copied, it goes stale on every page at once.
- **Read hand-written Controls prose against `interpretMove`, key by key,
  when the game's input changes.** Nothing else holds it: a page can name a
  key the game does not answer, and leave out one it does.
- **A link to a site-level help page is its bare name** (`features#hints`),
  and `../x` is the game `x`. Every page is served from `/help/`, so a link
  written to the source tree's shape renders and leads nowhere.
- **A callout (`help.callouts`) is said twice from one statement**: on the
  solved example, with its parts marked, and on the page, with no board.
  Every game states one. So a
  reference's words read without its mark ("a number", never "this number").
  Say only what the solved board shows (a shaded Singles square hides its
  number). Bind one so that it holds on every board the game deals, and so
  that the first binding is worth showing: **a filter that picks a better
  instance can leave a small board with none**. Prefer a superlative (Mosaic's
  largest number) to a threshold, and where a deal may leave the part out, add
  a rule every board has (Unequal's row). The guard plays one deal of a type,
  so count a filter's misses over some forty deals of the smallest types.
  A part only a variation's boards have says so (`on: Killer`, Solo's cage).
  `src/engine/hint/callouts.ts` says which games wire anything;
  `src/guards/play-out.test.ts` holds the rest.
- **The Hints section goes on from the engine's first sentence**, that a hint
  explains its step (`HINT_HELP`), so write what this hint reads and how it
  chooses: "It reasons only from the numbers…". What a dead end is, the
  engine says too, and so what an Unreasonable level means: a game with one
  gives only its advice on what to try there (`help.tryFirst`). The section is checked for presence, not content. It says what
  the hint's marks mean in that game, which are the player's own notation,
  and the words its sentences use for them
  ([`hints.md`](./hints.md) § "The help teaches the marks").

## A page stands alone for a newcomer

A game's first open shows its rules in a card over the board, so they are
written for someone who has never played it and is reading on a phone. Apply
this list to a page you write or change; items marked *checked* are in
`src/guards/help-coverage.test.ts`.

1. **The rules are a summary** (*checked*: a word count of the rules as the
   card shows them, set to what fits a phone unscrolled). The generated lists
   of rulesets and modifiers count, so a ruleset's or a modifier's `rule` is a
   phrase, not a paragraph. The first sentence states the goal in the board's
   terms. Detail, examples past the first and asides go under a heading of
   their own, which moves words and changes none.
2. **No other game is needed** (*checked*: the rules and Controls name no
   other game). "The same controls as Solo" sends a newcomer to a game they
   have not played; say the controls here.
3. **The rules hold rules and link nowhere** (*checked*: no link). A credit
   or a link out is `origins`; a definition with a link is a section.
4. **No author's voice** (*checked*: no first person outside `origins`). A
   newcomer does not know who "I" is. Cut an aside that discourages or scolds
   them ("think harder!"), or say it plainly.
5. **A control is named as the app names it** (*checked* for the command
   list's labels in bold). Name the button a phone has, **Fill marks**, not
   only the key a keyboard has, M.
6. **Every term is plain or defined where it is first used, and one thing has
   one name** across the rules, Controls and Hints.
7. **A counting clue gets a worked example**, as Towers' 2,1,4,3,5 does.

Touch needs no item. The renderer writes `{{touch}}` as the first paragraph
of every Controls section, and the build says a tap, a long press and the
on-screen keys from what the game declares (`src/engine/input/touch-help.ts`). So
write a page's own Controls for a mouse and keyboard.

## A generated section reads the game when it renders

A transform that reads a game takes the collection from
`gameCode(addWatchFile)` (`vite-plugins/game-code.ts`) when it renders, passing
its own `addWatchFile` so that editing a game rebuilds the page, and what it
needs from the engine
is re-exported by `src/build-facts.ts`. Nothing under
`vite-plugins/`, and nothing `vite.config.ts` imports, imports `src/games/`
or `src/engine/`, not even lazily or for one constant.

- **Why: a config import makes every edit a restart.** Vite restarts the dev
  server on any edit to a file the config imports, and every restart keeps the
  old config in memory for good, so a day of game edits ran the server out of
  memory. Read the game at render time, and an edit is a hot reload the page
  picks up on its next load.
- **`vite-plugins/config-imports.test.ts` refuses an import and names the
  files it pulled in.** It asks Vite for the config's dependencies, so a
  re-export or a literal `import()` is caught too.
- **Measure the dev server's heap with `scripts/dev-server-heap.mjs`**:
  forced restarts by default, or `--touch <file>` for what an edit to that
  file costs. Re-run it after changing a plugin that runs in dev.
