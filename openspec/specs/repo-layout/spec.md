# repo-layout Specification

## Purpose

How this repository is organized and kept honest: where code, help, docs and
tooling live, the script that scaffolds a game, the developer guides under
`docs/` and the agent brief, design-fiction documents, the form a spec's
requirement takes, and the checks and audits that hold module layering, an
open change's paths, bulk edits, comments, spelling and citations to what
they claim. It
is the contract for working in the tree. How behavior is tested is `testing`,
what the served help must cover is `help-pages`, and how a change is accepted
and archived is `docs/work-management.md`.

## Requirements

### Requirement: Repo root holds product-level config only

The repository root SHALL hold only what conventionally belongs at the top level
of a Node/TypeScript project: package manifests, language and tool config,
runtime, CI and tool declarations (`.gitignore`, `.gitattributes`, `.nvmrc`,
`.husky/`, `.github/`, `.claude/`), top-level documentation, the page entry
`unsupported.html`, and the entry-point directories `src/`, `public/`, `help/`,
`licenses/`, `scripts/`, `openspec/`, `templates/`, `vite-plugins/`, `docs/`
and `metrics/`.

#### Scenario: A new tooling artifact is added

- **WHEN** a contributor adds a build script, harness, or generated artifact
- **THEN** it goes in `scripts/`, `vite-plugins/`, or another role directory
- **AND** the repo root gains no new file unless it is product-level config

### Requirement: The repository declares no native tool

The repository root SHALL NOT hold a `Brewfile` or any other native-package
manifest, and `npm install` SHALL be the entire setup of a clean checkout. A
manifest that lists no dependency is an instruction to run an installer for
nothing.

#### Scenario: The repository declares no native tool

- **WHEN** a contributor sets the project up from a clean checkout
- **THEN** `npm install` is the entire setup
- **AND** the root holds no `Brewfile` or other native-package manifest

### Requirement: `metrics/` holds only live instruments

`metrics/` SHALL hold only live instruments: generated output that something
still reads. A finished round's dated snapshot is not a live instrument, and
`build-pipeline` governs where it goes.

#### Scenario: A generated report is still read

- **WHEN** a check regenerates a report that a guide or a session reads
- **THEN** the report is committed under `metrics/`

#### Scenario: A round's snapshot is finished

- **WHEN** a measurement round has finished and nothing reads its dated snapshot
- **THEN** the snapshot is not a live instrument and is filed where
  `build-pipeline` says

### Requirement: Source tree under `src/` groups files by UI role

`src/` SHALL group TypeScript files by the role they play, not by filename
pattern:

- `src/screens/` holds the top-level screen components, one per HTML page, and
  the base class they extend.
- `src/dialogs/` holds the modal and popover Lit components shown as overlays
  from one or more screens.
- `src/components/` holds the reusable leaf Lit components that are neither a
  screen nor a dialog.

#### Scenario: A new Lit component lands in the right bucket

- **WHEN** a contributor adds a new top-level screen, dialog, or leaf
  component
- **THEN** the file is placed under `src/screens/`, `src/dialogs/`, or
  `src/components/` respectively, or under `src/puzzle/components/` when it is
  puzzle-specific
- **AND** the file is NOT added loose at `src/` root, and NOT under
  `src/puzzle/` outside `components/`

### Requirement: Entry points and cross-cutting modules stay at the `src/` root

The following SHALL stay at `src/` root and not under a subdirectory, because
they are entry points or cross-cutting:

- the HTML page entries referenced by `templates/*.html.hbs`;
- the main bootstrap `main.ts`, the old-browser preflight gate `preflight.ts`,
  and the service worker `sw.ts`;
- cross-cutting modules with no single-screen owner, such as `routing.ts`,
  `color-scheme.ts` and `icons.ts`;
- ambient-type files such as `vite-env.d.ts`.

#### Scenario: Page-entry script URLs in HTML templates still resolve

- **WHEN** files under `src/` are reorganized
- **THEN** `templates/index.html.hbs` continues to load `/src/home-page.ts` and
  `templates/puzzle.html.hbs` continues to load `/src/puzzle-page.ts`
- **AND** neither file moves, because both are HTML page entries

### Requirement: The non-UI subdirectories of `src/` keep their scope

The subdirectories of `src/` with a non-UI scope SHALL keep their shape:
`src/assets/` for committed icons and images, `src/css/` for styles,
`src/store/` for the Dexie schema, `src/services/` for app modules that hold
state or use a store or a dialog, and `src/utils/` for general-purpose helpers,
which import no part of the app.

#### Scenario: A general-purpose helper is added

- **WHEN** a contributor adds a helper that belongs to no screen, dialog or
  puzzle
- **THEN** it goes under `src/utils/`, and a stylesheet goes under `src/css/`
- **AND** one that needs a store or a dialog goes under `src/services/`

### Requirement: `src/puzzle/` separates the two threads from its components

`src/puzzle/main/` SHALL hold the main thread's puzzle runtime,
`src/puzzle/worker/` what runs in the web worker, and `src/puzzle/components/`
the puzzle-specific Lit components. The worker's files SHALL be type-checked
without the DOM.

#### Scenario: A puzzle-specific component is added

- **WHEN** a contributor adds a Lit component that only the puzzle page uses
- **THEN** it goes under `src/puzzle/components/`

#### Scenario: The worker reaches for the DOM

- **WHEN** code under `src/puzzle/worker/` names `document` or `window`
- **THEN** the type check fails

### Requirement: A puzzle component's file does not repeat its directory, and its element name does not change

A file under `src/puzzle/components/` SHALL NOT repeat the directory in its
name: `components/view.ts`, not `components/puzzle-view.ts`. The custom element
names SHALL NOT change: `<puzzle-view>`, `<puzzle-keys>` and the rest are the
app's DOM vocabulary, used from `templates/*.html.hbs` and from every
component's templates, so renaming one changes the app's markup contract where
renaming a file is a refactor.

#### Scenario: A puzzle component moves without changing the markup

- **WHEN** a puzzle component's file is renamed or relocated
- **THEN** its `@customElement` tag name is unchanged
- **AND** `templates/*.html.hbs` and every template using `<puzzle-…>` are
  untouched

### Requirement: The puzzle logic lives in `src/engine/` and `src/games/<puzzleId>/`

The puzzle logic, everything that runs in the worker, SHALL live in two sibling
directories at `src/` root:

- `src/engine/`: the midend, the `Game` interface, the per-game registry, the
  save codec, the drawing, color and palette contracts, the engine's own type
  vocabulary (`types.ts`), and the shared solver and generator libraries, with
  behavioral tests colocated.
- `src/games/<puzzleId>/`: one folder per game, named by catalog `puzzleId`,
  with the `Game` implementation and its behavioral tests.

#### Scenario: The engine and a game land in the right place

- **WHEN** engine-level behavior is added and, later, a game is added
- **THEN** the midend, `Game` interface, registry, save codec and shared
  libraries live under `src/engine/`
- **AND** the game lives under `src/games/<puzzleId>/` with its
  behavioral tests colocated
- **AND** neither is added loose at `src/` root

### Requirement: A shared library lives under `src/engine/`

A shared leaf library, such as `random/`, is an engine library and SHALL live under `src/engine/`. There SHALL NOT be a separate top-level category for a shared or leaf module.

#### Scenario: A shared library is not given its own top-level directory

- **WHEN** a contributor adds a shared library used by the engine or by
  more than one game
- **THEN** it lands under `src/engine/`, not as a sibling of it

### Requirement: Developer guides live under docs/ and link to specs

Developer guides under `docs/` SHALL describe procedure, the followable how,
and SHALL NOT restate normative requirements. A guide MUST link to the
authoritative spec requirement rather than paraphrase it, and MUST name
exemplar files rather than copy code that would rot. The specs then stay the
single source of what is required, and a guide can go stale but cannot
silently contradict a requirement.

#### Scenario: A guide states a normative rule

- **WHEN** a `docs/` guide mentions a rule that a spec owns (e.g. the hint
  quality bar)
- **THEN** the guide states it briefly and links to the owning spec
  requirement
- **AND** the guide does not contain the authoritative wording such that the
  two could diverge

#### Scenario: A guide shows a code pattern

- **WHEN** a `docs/` guide describes an implementation pattern (e.g. the
  `Int32Array` packed-bits render cache key)
- **THEN** it points at an exemplar file that demonstrates the pattern
- **AND** it does not paste a code snippet that would drift from the source

### Requirement: The game guides are organized by concern

The guides SHALL sit directly under `docs/`, one for each concern of a game
and one for each repo-wide subject. `docs/new-game.md` SHALL hold the route
through them by kind of game, the lifecycle of a game and the definition of
done. The table in `README.md` SHALL be the one index of the guides, one row
a guide, and no other file SHALL list them.

#### Scenario: A lesson about rendering is written down

- **WHEN** a change teaches something about how a game redraws
- **THEN** it is written into `docs/rendering.md`, the guide for that
  concern, and not into a guide named for the change

#### Scenario: A guide is added

- **WHEN** a concern gets a guide of its own
- **THEN** the table in `README.md` gains its row, and no index beside it does

### Requirement: A guide section is cited by its heading

A guide section SHALL be citable by named heading, as `<file> § "Heading"`. A
heading that is cited from code or specs SHALL be kept short, distinctive and
grep-stable. A positional section number SHALL NOT be used as a citation
target, because it shifts on insertion and strands every citation; the two
documents with numbered sections are named in "A numbered section or a design
tag names its document".

#### Scenario: A guide section is cited from code

- **WHEN** a source comment or spec cites a guide section
- **THEN** the citation names the guide file and the section's heading text
- **AND** renaming that heading repoints every citation in the same change

### Requirement: `docs/` holds only this project's own guides

`docs/` SHALL hold this project's own guides. Everything under it carries the
standing obligation `AGENTS.md` states, to update the guide in the change that
taught something, so material this project may not edit SHALL NOT be there.
`docs/` is developer-facing and SHALL NOT hold anything the app serves: a page
the app serves is a build input and lives under `help/`.

#### Scenario: A page for players is written

- **WHEN** a contributor writes a page the app will serve
- **THEN** it goes under `help/`, and nothing under `docs/` is a build input

### Requirement: A third-party explanation is a link, not a copy

A third-party explanation SHALL be carried as a link to its maintained source,
not as a copy in this repository. Where a linked explanation is load-bearing
for a module, the module SHALL carry the pointer, in the file a reader would
already have open, and not a line in `AGENTS.md`.

#### Scenario: A third-party explanation is needed by a module

- **WHEN** a module implements an algorithm explained by a third-party document
- **THEN** the module's own header links that document at its maintained source
- **AND** the repository does not carry a copy of it under `docs/`

#### Scenario: Deleting a copy does not delete the explanation

- **WHEN** a copied third-party reference is removed
- **THEN** the link that replaces it is confirmed present in the implementing
  modules first
- **AND** anything the linked source does not cover is moved into the code as a
  comment where a reader of that code would look

### Requirement: A scaffolding script stamps out a new game from the skeleton

The repository SHALL hold a skeleton game under `src/skeleton/` as source the
gate's typecheck and test run read, and `scripts/new-game.sh <gameId>` SHALL
create `src/games/<gameId>/` as a renamed copy of it, its description and the
help page that description carries included, and its stored snapshots left
out. The skeleton SHALL NOT be registered as a game or shipped. The script
SHALL refuse to overwrite an existing game.

#### Scenario: Scaffolding a new game

- **WHEN** a contributor runs `scripts/new-game.sh singles`
- **THEN** `src/games/singles/` holds the skeleton's modules and tests, named
  for the new game, and `singles.description.yaml` its help page
- **AND** the copy registers itself as `singles`
- **AND** its snapshots are written by its own tests, not copied

#### Scenario: The contract moves under the skeleton

- **WHEN** a member of `Game` that the skeleton does not have becomes required
- **THEN** the gate's typecheck fails on the skeleton, before any game is
  stamped

#### Scenario: The skeleton is not a game of the collection

- **WHEN** the suite runs and the app is built
- **THEN** no registry-derived guard has the skeleton in its population
- **AND** the bundle does not contain it

#### Scenario: The game directory already exists

- **WHEN** the script is run with the id of a game that has a directory
- **THEN** it refuses and writes nothing

### Requirement: The scaffold checks its copy and prints what it leaves undone

The scaffolding script SHALL type-check, lint and test the copy and fail if
any does. It SHALL print, and SHALL NOT perform, what the copy leaves undone:
running the game's verdict first, replacing the puzzle and the catalog
entry's words, pinning its hint again, its help page's words, its two icons
and its spec. `docs/new-game.md` SHALL name the skeleton as what a new game
starts from, and SHALL run the game's verdict straight after the scaffold.

#### Scenario: The copy is checked where it is made

- **WHEN** the script has written a game's files
- **THEN** it runs the typecheck, the linter and the copy's own tests
- **AND** it exits non-zero if any of them fails

#### Scenario: The checklist is printed, not performed

- **WHEN** the script finishes
- **THEN** it prints each remaining edit, the verdict first
- **AND** the icons and the help page's words are unchanged

### Requirement: The scaffold registers its copy and owes its spec

The scaffolding script SHALL register the copy by writing its
`src/games/<gameId>/catalog.ts` and the `registerGame` call at the end of its
`index.ts`, and SHALL edit no shared file to do it. The entry describes the
skeleton's puzzle in the catalog family the skeleton's kind names, so that
every cross-game guard reads the game from its first verdict. Where the
game's change `openspec/changes/add-<gameId>/` declares `skip_specs`, the
script SHALL remove it.

#### Scenario: The game is registered by the scaffold

- **WHEN** the script finishes
- **THEN** the game is in the registry and the catalog
- **AND** no file outside the game's directory was edited to put it there
- **AND** `npm run game -- <gameId>` runs every cross-game guard's case for
  it, naming every record it owes in one run

#### Scenario: The change owes the spec

- **WHEN** the script is run for a game whose change declares `skip_specs`
- **THEN** the change no longer declares it, and the verdict names the spec
  as owed from its first run

#### Scenario: The family is the catalog's

- **WHEN** a skeleton's description names a family the catalog does not have,
  as the code skeleton's `code` is not one
- **THEN** the copy's catalog entry carries its kind's catalog family, and the
  copy typechecks

### Requirement: The scaffold promises no C oracle

The scaffold SHALL NOT emit a C-differential stub or instruct a contributor to
write a trace harness: a new game has no upstream oracle to record a fixture
against, and no game's generator is held to upstream's output.

#### Scenario: The scaffold does not promise an oracle that no longer exists

- **WHEN** the scaffold is generated
- **THEN** it contains no C-differential stub and no trace-harness instruction
- **AND** the generation-test stub states that the game's assurance is
  behavioral

### Requirement: The module layering is enforced, not merely observed

The source tree's layering SHALL be enforced by an automated check, a step of
the gate's fast checks, which a hook runs outside its ceiling of CPU time. No
game SHALL import another game: each game under `src/games/<puzzleId>/` is
independent, and shared behavior belongs in `src/engine/`. `preflight.ts` SHALL
import nothing that breaks its Baseline 2023 gate. The check SHALL read the
compiled descriptions too, which git does not track.

#### Scenario: A game reaches into another game

- **WHEN** a change adds an import from one game directory into another
- **THEN** the layering check fails in the commit hook and in CI
- **AND** the shared code is moved to `src/engine/` instead

#### Scenario: A commit closes an import cycle

- **WHEN** a commit's imports close a runtime cycle, and the tests it selects
  cost more than the commit hook's ceiling
- **THEN** the commit hook fails, naming the cycle

#### Scenario: A commit changes documentation alone

- **WHEN** every path a commit stages is one no test and no build reads
- **THEN** the hook does not run the layering check, since no import changed

### Requirement: `engine/` imports `games/` only from named test-only files

`engine/` SHALL NOT import `games/`, except from the test-only files under
`engine/testing/` that derive a cross-game guard's population from the
registry, each of which has to import the modules that populate it. Each
exception SHALL be listed explicitly with its reason, and SHALL NOT be granted
by a wildcard over `engine/testing/`.

#### Scenario: Another engine file imports a game

- **WHEN** a file under `engine/` that the check does not name imports from
  `games/`
- **THEN** the layering check fails
- **AND** the named files' permission reaches no other file under
  `engine/testing/`

### Requirement: The engine and the games import nothing else under `src/`

`engine/` and `games/` SHALL import nothing under `src/` outside those two
directories: the puzzle engine runs in a worker and must not depend on the app
shell. The check SHALL express this as that invariant and SHALL NOT express it
as a list of forbidden directories, because a blocklist permits by default and
a directory added later is then allowed silently.

#### Scenario: An engine module reaches into a directory the rule never named

- **WHEN** an engine or game module imports from any directory under `src/`
  other than `src/engine/` or `src/games/`, including one added after the rule
  was written
- **THEN** the layering check fails
- **AND** it fails without the rule having been updated to know about that
  directory

### Requirement: The layering check guards its own reach

The layering check SHALL assert what it actually inspected: that every relative
source specifier in the tree resolves, and that the number resolved is far
above zero. Every rule reports offenders, and a resolver that resolves nothing
finds none. Each run SHALL also put planted trees through every rule, at least
one of which that rule refuses, by the code that reads the real tree.

#### Scenario: The checker is broken rather than the code

- **WHEN** the layering check's import resolution stops working, because a
  refactor edited it or the tree moved under it
- **THEN** the check fails, naming the specifiers it could not resolve
- **AND** it does NOT report zero violations, which is what a checker that
  inspected nothing would otherwise report

#### Scenario: The cycle search stops finding cycles

- **WHEN** an edit stops the search from reporting a cycle, and the tree has
  none
- **THEN** the check fails on its planted cycles

### Requirement: A check that counts violations also counts what it looked at

An instrument that answers "how many violations?" SHALL also answer "how many
things did I look at?", so that "none found" and "nothing checked" are
different results. A count asserted this way SHALL be a floor set well below
the true value and not a ratchet: its job is to separate working from resolving
nothing, and a tight number would wobble on every legitimate deletion.

#### Scenario: A cross-cutting invariant test states its own coverage

- **WHEN** a test asserts that a set of violations is empty across the tree
- **THEN** it also asserts how many items it examined to reach that conclusion
- **AND** the count is a floor set well below the true value, so it distinguishes
  "nothing was wrong" from "nothing was checked" without ratcheting on a number
  that legitimate deletions change

### Requirement: The import-cycle metric counts runtime cycles

The repository's import-cycle measurement SHALL report cycles that exist at
runtime, and SHALL NOT count a cycle whose every instance in one direction is a
type-only import, which `verbatimModuleSyntax` erases at build time. Runtime
cycles SHALL be ratcheted at zero, and the check SHALL be verified to still
detect a genuine cycle, so that a reported zero means a real absence rather
than a broken detector.

#### Scenario: A type-only back-reference is not reported

- **WHEN** a game's `render.ts` imports its game's hint type from `index.ts`
  while `index.ts` imports render functions as values
- **THEN** the cycle metric does not report a cycle
- **BECAUSE** the type import is erased and no runtime cycle exists

#### Scenario: A genuine value cycle is reported

- **WHEN** two modules import values from each other
- **THEN** the cycle metric reports it and the ratchet fails
- **AND** the calibrated check is periodically confirmed to catch such a case,
  so that a zero reading is evidence rather than silence

### Requirement: A change that moves or deletes a path updates the unarchived changes that name it

A change that relocates, renames or deletes a path SHALL sweep the pending
changes under `openspec/changes/`, those not yet archived, and correct every
reference the move invalidates, as part of its own definition of done: a
pending change's tasks are steps someone will execute verbatim. An archived
change is a record and SHALL be left as written.

#### Scenario: A path is moved while work is queued against it

- **WHEN** a change moves, renames or deletes a path
- **THEN** every unarchived change under `openspec/changes/` naming that path is
  corrected in the same change
- **AND** archived changes are left as written, being a record of what was true

### Requirement: A path sweep of a pending change is scoped

The sweep of a pending change SHALL correct references to the moved paths and
nothing else.

#### Scenario: The sweep is scoped to what the move actually invalidated

- **WHEN** the sweep is performed
- **THEN** it corrects references to the moved paths and nothing else
- **AND** a pending change's reasoning, scope and tasks are otherwise untouched:
  a path fix is not an occasion to revise someone else's plan

### Requirement: A path sweep covers every construct that names a file

Within the source tree, a path sweep SHALL cover every construct that names a
file, not only import statements: `import.meta.glob`, whose unmatched glob
yields an empty object so the file's assertions pass over nothing;
`new URL(…, import.meta.url)`; and path arithmetic keyed to depth, such as
`p.split("/")[3]` or a fixed prefix stripped from a key, which no string sweep
can see.

#### Scenario: A moved file names a sibling by something other than an import

- **WHEN** a file that uses `import.meta.glob`, `new URL(…, import.meta.url)` or
  a depth-keyed path derivation is relocated
- **THEN** each of those is repointed in the same change as the imports

### Requirement: A path derivation states its assumption and fails when it does not hold

A path derivation keyed to depth SHALL state its assumption and SHALL fail when
the assumption does not hold, rather than degrade: cutting a glob key at
`/games/` and throwing when the match fails is correct at any depth, where
stripping a fixed prefix silently yields a wrong game id.

#### Scenario: A glob key no longer has the expected shape

- **WHEN** a file that derives a game id from a glob key is moved to another
  depth
- **THEN** the derivation either still yields the game id or throws
- **AND** it does not yield `".."` or another wrong id

### Requirement: No tool writes its output into a change directory

A tool SHALL NOT write its output into an `openspec/changes/<id>/` directory:
archiving renames that directory the day the change ships. Durable generated
artifacts SHALL go under `metrics/`.

#### Scenario: A generated artifact outlives the change that asked for it

- **WHEN** a script writes a reviewable artifact
- **THEN** it writes under `metrics/`, not into a change directory

### Requirement: A comment stating a procedure is executable, or is marked as history

A comment that tells a reader to do something SHALL be executable as written,
or SHALL say plainly that it is a record of something that can no longer be
done. A dead instruction, which is a command block naming a binary, a source
tree, a build flag or an output directory that no longer exists, SHALL be
removed, and so SHALL a present-tense statement that is false.

#### Scenario: A change removes the machinery a comment describes

- **WHEN** a toolchain, build or harness is deleted
- **THEN** every comment instructing a reader to invoke it is rewritten as
  history or removed
- **AND** comments recording provenance, or explaining why the machinery is
  absent, are kept

### Requirement: A comment of provenance or absence is kept

A comment that records where something came from, or why something is absent,
is not a procedure and SHALL be kept as it is. Provenance names the upstream
source a behavior was derived from, and is the only remaining answer to where
the behavior came from. An absence guard stops removed machinery being
re-added, and lives as long as the file that hosts it.

#### Scenario: A comment names the upstream source of a behavior

- **WHEN** a sweep removes mentions of a retired build
- **THEN** a comment saying which upstream file a port derives from stays
- **AND** so does a note saying that a piece of machinery was removed on purpose

### Requirement: A file marked generated names a generator that exists

A file marked "generated, do not edit by hand" SHALL name a generator that
exists. Where the generator has been removed, the file becomes ordinary
committed source and its header SHALL say so, since the alternative leaves a
contributor no permitted way to change it.

#### Scenario: A generated file outlives its generator

- **WHEN** a file's generator is deleted
- **THEN** the file's header stops claiming it is generated and stops forbidding
  hand edits
- **AND** any invariant the generator used to assert on its output is confirmed
  to be asserted somewhere that still runs

### Requirement: A comment-only sweep is verified by count, not by green

A change that edits comments across many test files SHALL compare the test and
assertion counts before and after, and SHALL NOT take a green suite as the
check: a comment edit that swallows a `describe` leaves a passing suite with
fewer tests in it.

#### Scenario: A comment-only sweep is verified by count, not by green

- **WHEN** a change edits comments across many test files
- **THEN** the test and assertion counts are compared before and after, not
  merely observed to be green

### Requirement: A bulk mechanical edit is checked for shape and for scope

A bulk mechanical edit, which is a file move, an import repoint or a rename
sweep, SHALL be verified by two checks before it is committed. Shape: every
changed line is the kind of line the edit was meant to change. Scope: every
changed file has some connection to what moved. Neither subsumes the other.

#### Scenario: A rewriter edits a line of the right kind in the wrong file

- **WHEN** a bulk import repoint is verified
- **THEN** the scope check reports every changed file that mentions none of the
  moved paths, such as one whose extensionless specifier gained an extension

#### Scenario: A rewriter edits prose that looks like code

- **WHEN** a bulk import repoint is verified
- **THEN** the shape check reports every changed line that is not an import line,
  such as an import written as an example inside a doc comment

### Requirement: A rename is checked by folding the new names back

For the renaming of an identifier, where shape says almost nothing because the
edit changes lines of every kind, the tool SHALL offer a stronger check: map
each new name back to the old one it replaced and require the result to be the
committed file, byte for byte. Anything else in the diff survives that fold and
SHALL be reported.

#### Scenario: An edit rides along with a rename sweep

- **WHEN** a vocabulary rename is verified with the fold check
- **AND** one changed file also carries an unrelated edit
- **THEN** that file is named as not explained by the rename

### Requirement: Two old names that fold to one are resolved per file

Where two old names fold to one new one, which is what merging two
vocabularies looks like, the tool SHALL choose per file whichever old name that
file actually used, because folding both would rewrite the other name into it.
It SHALL report rather than guess at a file that used both.

#### Scenario: A file used both old names

- **WHEN** two old names fold to one new name and a changed file used both
- **THEN** the tool reports that file and does not choose between them

### Requirement: A rewrap residue is reported apart from a content difference

A rename lengthens identifiers, so the formatter rewraps lines, and a rewrap is
not invertible. The tool SHALL report a residue explained only by line breaks
and trailing commas separately from a difference in content, so that neither is
silently folded into the other.

#### Scenario: A renamed object literal no longer fits its line

- **WHEN** a rename makes the formatter expand an object literal, which gains a
  trailing comma
- **THEN** the fold check reports that file as a rewrap residue, apart from any
  file whose content differs

### Requirement: The rename-shape tool is run on demand, and says what it inspected

`scripts/check-rename-shape.mjs` performs the shape, scope and fold checks. It
SHALL NOT be a commit-gate step: only the author knows a diff was meant to be a
pure rename, so its report is a prompt to look and not a verdict. It SHALL
report how many lines it inspected alongside how many offended, and how many
files the fold check compared.

#### Scenario: The tool parsed nothing

- **WHEN** the tool's diff parser yields no changed lines
- **THEN** its report says that no lines were inspected, and does not read as a
  clean bill of health

### Requirement: Design-fiction docs are labeled and quarantined

Design-fiction documents, which describe a designed but unimplemented
architecture, SHALL be labeled and quarantined: they SHALL live under a
directory whose name marks them as vision material, and every file in it SHALL
open with a status banner stating that it describes a system that does not
exist yet and naming the change or session that authored it.

#### Scenario: A reader opens a vision doc

- **WHEN** any file under a design-fiction directory is opened
- **THEN** its first visible block states it is design fiction, not a
  description of the current system

### Requirement: Design fiction is not cited as shipped behavior

A design-fiction doc SHALL NOT be cited from code, specs or the
current-architecture guides as if it described shipped behavior. Where a
current-architecture guide links to one, the link SHALL name it explicitly as
future direction.

#### Scenario: A guide points at a vision doc

- **WHEN** a current-architecture guide links a design-fiction doc
- **THEN** the link says the doc is future direction
- **AND** no source comment or spec cites the doc for how the system behaves

### Requirement: Shipped fiction moves into the real guides and specs

When part of the fiction ships, the shipped part SHALL move into the real
guides or specs in the shipping change, and the fiction SHALL be updated or
retired rather than left claiming the present tense. A vision doc SHALL NOT be
the home of a rule that has become live: the rule moves to `AGENTS.md`, a
`docs/` guide or a spec, and the vision links to it, because a rule
stated only in a document labeled as fiction cannot be cited by the code that
obeys it.

#### Scenario: Fiction ships

- **WHEN** a change implements a mechanism the fiction describes
- **THEN** that change moves the now-true material into the real guides or
  specs and updates the fiction so no file claims unshipped behavior in the
  present tense

### Requirement: A withdrawn or completed vision item is struck through and kept

While a vision is live, a withdrawn or completed item SHALL be struck through
and kept with its argument, never deleted: a deletion leaves the next session
free to propose it again. Each withdrawal SHALL also have its postmortem under
`openspec/postmortems/`, which is where the argument outlives the vision.

#### Scenario: A vision item is withdrawn

- **WHEN** an item a live vision argues for is withdrawn
- **THEN** its passage is struck through and its argument stays on the page
- **AND** a postmortem for the withdrawal is written under
  `openspec/postmortems/`

### Requirement: The openspec CLI is pinned by the repository and its floor is asserted

The `openspec` CLI SHALL be declared as a dependency of this repository at a
stated version, and a minimum version SHALL be asserted mechanically, so that a
machine running an older CLI is told rather than allowed to proceed. The floor
SHALL be at least the version at which `openspec archive` refuses to drop a
scenario a live requirement still has, since below that the archiver can
silently delete committed work.

#### Scenario: An older CLI is refused rather than trusted

- **WHEN** the assertion runs against an openspec CLI below the stated floor
- **THEN** it fails, naming the installed version and the required one

#### Scenario: The repository states the version it expects

- **WHEN** a reader asks which openspec the workflow assumes
- **THEN** the answer is in the repository's own dependency declaration, not in
  whatever happens to be installed on the machine

#### Scenario: Setup is still a single install step

- **WHEN** a fresh checkout is prepared for work
- **THEN** the documented setup command installs the pinned CLI along with
  everything else, with no separate global install required

### Requirement: The gate validates the specs and every open change

The commit gate SHALL run the CLI's own validation over the specs and every
open change, so that a delta which would lose work blocks a commit rather than
surfacing at archive time.

#### Scenario: A stale delta blocks the commit, not the archive

- **WHEN** an open change carries a MODIFIED delta omitting a scenario the live
  requirement still has
- **THEN** the commit gate fails, naming the scenarios to copy back

### Requirement: Source, documentation and specs use American English spelling

Every word this project writes SHALL use American English spelling: in
TypeScript identifiers, in file and directory names, in comments, in `docs/`,
in the root markdown, in `scripts/`, in `openspec/specs/`, and in pending
changes under `openspec/changes/`. The stems are `color`, `center`, `gray`,
`neighbor`, `behavior`, `initialize`, `serialize`, `normalize`, `license`,
`catalog`, `analyze`, `artifact` and the rest of the table in
`scripts/checks/spelling-table.mjs`.

#### Scenario: A British spelling enters a swept area

- **WHEN** a file under `src/`, `docs/`, `scripts/` or `openspec/specs/` gains
  an identifier, path or word spelled the British way
- **THEN** the spelling guard fails, naming the file and line

### Requirement: The spelling table is the convention's one copy

`scripts/checks/spelling-table.mjs` SHALL be the convention's one copy: the
guard scans for every stem in it, and `scripts/checks/spelling-fold.mjs`
applies it to stdin, which is how a respelling diff is proved to be nothing
else.

#### Scenario: A respelling diff is proved to be only that

- **WHEN** the removed and the added lines of a respelling diff are both folded
- **THEN** every removed line equals its added line

### Requirement: The record and other people's words keep their spelling

Text that is this project's record, is not its words, or is generated SHALL
be exempt:

- `openspec/changes/archive/` and `openspec/postmortems/`. A live document
  that cites an archived change by a British id is not reported.
- The two notices under `licenses/`; the upstream C kept as a reading
  reference under a change's `reference/`; and the lockfile.
- Generated output: what is under `metrics/`, and test snapshots.
- The spelling tooling itself, whose table has to name every British stem.

#### Scenario: The archive is left in its own words

- **WHEN** the guard runs
- **THEN** nothing under `openspec/changes/archive/` or `openspec/postmortems/`
  is scanned or rewritten
- **AND** an archived change with a British word in its name keeps that name,
  and a live document citing it by that name is not reported

#### Scenario: This project's own file beside the notices

- **WHEN** `licenses/README.md`, which this project wrote, gains a British
  spelling
- **THEN** the guard reports it, since only the two notices there are someone
  else's words

#### Scenario: A snapshot holds a British word

- **WHEN** a test snapshot or a report under `metrics/` holds a British
  spelling
- **THEN** the guard does not report it, since the file is written by a tool
  from source the guard does read, and is corrected by correcting that source

#### Scenario: An image or a font

- **WHEN** the tracked files include an image or a font
- **THEN** the guard does not read it, since it holds no words

#### Scenario: A C file outside a change's reference directory

- **WHEN** a `.c` or `.h` file is tracked anywhere but under a change's
  `reference/`
- **THEN** the guard scans it like any other file

### Requirement: A name this project does not own is allowed where it is expected

A name this project does not own SHALL be exempt: an upstream C function such
as `game_colours`, named in a comment as what a port implements, and a
third-party API member. A quotation respelled is a pointer falsified, and an
API member respelled does not compile. The table SHALL carry an explicit
allowance for each, scoped to the file it is expected in.

#### Scenario: A quotation of an upstream symbol is allowed where it is expected

- **WHEN** a comment names `game_colours` in the file the allowance lists
- **THEN** the guard accepts it
- **AND** the same token in a file the allowance does not list is reported

### Requirement: The spelling guard scans every tracked file and counts them

The spelling guard SHALL scan every tracked file outside the exemptions for
every stem in the table, as a substring and case-insensitively, so that a stem
inside a longer identifier is found and not only the whole word. It SHALL
report file and line for each hit outside an allowance, and SHALL assert that
the number of files it scanned exceeds a floor, so a broken listing cannot
report health over nothing.

#### Scenario: The guard counts what it looked at

- **WHEN** the guard's file listing yields fewer files than its floor
- **THEN** it fails on the count before asserting anything about spelling

### Requirement: The spelling guard runs in the gate's fast prefix, not as a test

The spelling convention SHALL be enforced by the gate, not by review. The guard
SHALL run in the gate's fast prefix, ahead of the documentation-only shortcut,
and SHALL NOT be a vitest file: a test may not read `docs/` or `openspec/`,
which the shortcut's safety rests on, and those are the directories a British
spelling most easily re-enters.

#### Scenario: A documentation-only commit is still checked

- **WHEN** a commit that touches no source adds a British spelling to a guide
- **THEN** the pre-commit gate blocks the commit

### Requirement: Generated output is spell-checked at its source

Generated output SHALL be checked at its source and not at its product:
`metrics/` and the render snapshots under `__snapshots__/` are excluded from
the scan because their generators are scanned.

#### Scenario: A snapshot carries a word

- **WHEN** a render snapshot or a generated report holds a word
- **THEN** the guard does not read it, and reads the file that generated it

### Requirement: A change id cited outside the archive SHALL resolve

A change id written in `docs/` or `AGENTS.md` SHALL resolve to an open change
directory, an archive entry, cited with or without its date prefix, a
postmortem, or a capability under `openspec/specs/`. An archive entry counts
whether it is in the tree or was pruned from it and is in git history. A guard
in the gate's fast prefix SHALL assert this.

#### Scenario: A change is renamed

- **WHEN** a change directory is renamed or withdrawn while prose still names the
  old id
- **THEN** the gate fails on that id, naming the file and line, before the commit
  lands

#### Scenario: A cited change has been pruned from the archive

- **WHEN** prose names a change whose archive directory was deleted in a pruning
- **THEN** the id resolves from git history

### Requirement: A change id cited in source resolves, on the same terms as one in docs

A change id written in a comment, a test title or an error string under `src/`
SHALL resolve on the same terms as one written in `docs/`, and the same guard
SHALL assert it.

#### Scenario: a dead citation is added to a source comment

- **WHEN** a comment, test title or error string under `src/` cites a change that
  is renamed or withdrawn
- **THEN** the gate fails, naming the file and line, before the commit lands

### Requirement: Tokens that are not change ids are held in an exact ledger

The tokens the citation scan catches that are not change ids SHALL be held in a
ledger, each with the reason it is there. The ledger SHALL be asserted to be
exactly the unresolved set, so an entry cannot silently absorb a real dead
citation and an entry that starts resolving fails as loudly as a new dead one.

#### Scenario: A token is not a change id

- **WHEN** the scan's key catches a CSS feature, a git tag, a script name, a DOM
  event, a preference key, a command id, a solver rung name or a params string
- **THEN** it is carried in the ledger with the reason it is there
- **AND** the ledger is asserted to be exactly the unresolved set, so it fails
  if the token later starts resolving or if a genuinely dead citation is added
  to it

### Requirement: The citation scan leaves the archive and the specs alone

`openspec/changes/archive/` SHALL be out of the citation scan's scope: an
archived change is history, and forcing its citations to track later renames
falsifies the record. `openspec/specs/` SHALL be out of scope too, because a
spec's kebab-cased tokens are the product's own vocabulary and not change ids.
A scan SHALL be widened only where the measurement that excluded the specs,
how many of a root's tokens fail to resolve and how many of those are change
ids, comes back the other way.

#### Scenario: An archived change cites an id that was later renamed

- **WHEN** the guard runs over a tree whose archive names a renamed change
- **THEN** the archive is neither reported nor edited

### Requirement: The citation scan is floored

The citation scan SHALL carry a vacuity number: the files scanned and the
tokens found SHALL be floored, so a docs restructure that stops the scan
matching fails loudly rather than passing over nothing.

#### Scenario: The scan matches nothing

- **WHEN** a docs restructure moves the files out from under the scan's glob
- **THEN** the floors on files scanned and tokens found fail, rather than every
  downstream assertion passing over an empty set

### Requirement: A numbered section or a design tag names its document

A citation of a numbered section, or of a design tag such as `D5`, SHALL say
which document's numbering it means. The `docs/` guides have no numbered
headings, so a `§<number>` pointing into one is dead by construction; a
numbered section resolves only in `docs/test-strength.md` and in an archived
change's own document.

#### Scenario: a design tag names no document

- **WHEN** a source comment or test title carries a `D<n>` or `§<n>` tag
- **THEN** it names the change or the file whose numbering it means, so it
  resolves through the citation scan rather than needing a scan of its own
- **AND** where the tag appears in test titles, the change is named once in the
  file's header comment, so no test title changes and no snapshot key is orphaned

### Requirement: A comment says what the code cannot, and a name answers its own question

Source under `src/` SHALL carry a comment only where it tells a reader
something the code does not: why the code is the way it is, a constraint that
still binds, where a behavior came from, or why something is absent. A comment
that restates the code, narrates a past edit, or justifies a constraint that no
longer binds SHALL be removed, and a comment that stays SHALL be no longer than
what it has to say.

#### Scenario: A comment defends a byte-match

- **WHEN** a comment justifies reproducing upstream's logic so that upstream's
  output is matched
- **THEN** it is kept only where a test still checks that output, as the grid
  numbering and upstream's game IDs are checked
- **AND** otherwise it is removed, or reduced to a statement of provenance

#### Scenario: A comment records provenance or an absence

- **WHEN** a comment says which upstream behavior a piece of code derives from,
  or why some machinery is deliberately absent
- **THEN** it is kept, as the requirement on procedural comments already
  provides

### Requirement: An identifier is renamed only when a domain reader has to ask

An identifier SHALL be renamed if and only if a reader who knows the domain has
to ask what it stands for and the surrounding code does not answer. A short
name the context makes obvious, and that the codebase uses the same way
elsewhere, SHALL be kept: `x` and `y` for a position, `w` and `h` for a size,
`r`, `g` and `b` in a color calculation, a loop index. Where a name carries
domain knowledge the reader needs, the descriptive name SHALL be preferred over
a comment explaining a terse one.

#### Scenario: A terse name is judged by its context

- **WHEN** a function computing over a grid names its dimensions `w` and `h`
- **THEN** the names are kept
- **WHEN** a two-letter name stands for a domain concept that the reader cannot
  recover from the lines around it
- **THEN** it is renamed to the domain word, and any comment that existed only
  to explain the abbreviation is removed

### Requirement: A style pass changes no behavior and adds no abstraction

A pass made to meet the comment and naming requirements SHALL NOT change
behavior, and SHALL NOT add an abstraction. A simplification is one that leaves
the code both shorter and easier to read; shorter alone does not qualify.

#### Scenario: A style pass over a game is committed

- **WHEN** a commit makes only comment, naming or simplifying edits to a game
- **THEN** the game's hint-walk snapshots and render snapshots pass without
  being re-recorded
- **AND** the commit removes more lines than it adds

### Requirement: Cloudflare Pages deploy tooling lives in the CI deploy job

The app SHALL be published to Cloudflare Pages by direct upload from the CI
deploy job, which runs `cloudflare/wrangler-action` at a pinned
`wranglerVersion` against the gate's own build artifact; `build-pipeline`
governs the gating and the verification. The repository SHALL NOT otherwise
carry Cloudflare Pages tooling: no `wrangler.toml` at the root, no `wrangler`
package in `dependencies` or `devDependencies`, and no script that invokes
`wrangler`. `npm run preview` is the local preview.

#### Scenario: Wrangler is confined to the deploy job

- **WHEN** the repository is inspected
- **THEN** there is no `wrangler.toml` and `package.json` names no `wrangler`
  package or script
- **AND** the only invocation of wrangler is the deploy job's
  `cloudflare/wrangler-action` step in `.github/workflows/ci.yml`, with its
  version pinned

### Requirement: Agent instructions have one root file, and no record of completed work is hand-maintained

The repository SHALL keep one agent-facing instruction file at its root,
`AGENTS.md`, and `CLAUDE.md` SHALL be a symbolic link to it so that tools
reading either name see the same content. No tool SHALL generate a second
agent-facing instruction file inside the repository: a generated file that must
be edited to be correct is a file whose corrections have an expiry date.

#### Scenario: CLAUDE.md and AGENTS.md never drift

- **WHEN** a contributor reads `CLAUDE.md`
- **THEN** the content is identical to `AGENTS.md`
- **AND** `readlink CLAUDE.md` resolves to `AGENTS.md`

#### Scenario: openspec generates no second instruction file

- **WHEN** the repository is searched for an openspec-generated instruction file
- **THEN** neither `openspec/AGENTS.md` nor `openspec/OPENSPEC_AGENTS.md` exists
- **AND** the workflow is reached through the installed `openspec-*` skills

### Requirement: No record of completed work is hand-maintained

No record of work already completed SHALL be hand-maintained anywhere: not in
`AGENTS.md`, not in `README.md`, not in a guide. The record is
`openspec/changes/archive/`, `openspec/postmortems/` and the git log, all
produced by the workflow as a side effect of doing the work.

#### Scenario: A completed change is recorded by the workflow, not by hand

- **WHEN** a change is archived
- **THEN** its record is the archived change directory and the git log, with no digest of it written into any maintained document
- **AND** whatever rule the change established is stated in the present tense in the guide for the part of the tree it binds

### Requirement: A rule is lifted out before the history around it is removed

When history is removed from a maintained document, any rule stated only inside
it SHALL be lifted out first. A sweep of the removed text for normative
language is what catches a lesson embedded in an incident write-up.

#### Scenario: Removing history does not lose a rule

- **WHEN** history is removed from a maintained document
- **THEN** the removed text is first swept for normative statements, and each is either already present in a retained section, lifted into one, or confirmed to be a fact about the past rather than a rule

### Requirement: The root brief is bounded, and the project's rules live in the README and the guides

`AGENTS.md` at the repository root SHALL be no longer than 200 lines and 20,000
bytes; a line count alone is met by a file that never wraps. The gate SHALL
fail, in its fast prefix, when it exceeds either bound, naming the overage. Any
other instruction file an agent loads without being asked SHALL be held to the
same bound by the same check. `AGENTS.md` SHALL open by saying that a change
which would make it longer is made only when there is no better way to achieve
the same thing.

#### Scenario: a change adds a paragraph past the bound

- **WHEN** a commit leaves `AGENTS.md` over 200 lines or over 20,000 bytes
- **THEN** the gate fails before any test runs, naming the file and by how much

#### Scenario: the check stops seeing the file

- **WHEN** `AGENTS.md` is missing or `CLAUDE.md` no longer resolves to it
- **THEN** the check fails and says so, rather than passing over nothing

### Requirement: `AGENTS.md` holds what binds every session, and the rest lives where any reader finds it

`AGENTS.md` SHALL hold three things: the rules that apply whatever a session is
working on, how a session uses the guides, and what is specific to a coding
agent. Everything else SHALL live where any reader finds it: what the project
is, how it is laid out, how it is built and the index of its guides in
`README.md`, and how work is done here in a guide under `docs/`.

#### Scenario: A contributor asks how the project is built

- **WHEN** a reader wants to know what the project is or how it is built
- **THEN** `README.md` says so, and `AGENTS.md` does not hold it

#### Scenario: A session looks for the guide to a part of the tree

- **WHEN** a session is about to touch a part of the tree
- **THEN** `AGENTS.md` sends it to the table in `README.md`, which names the guide

### Requirement: A completed change's rule goes in the guide for the part of the tree it binds

Where a completed change establishes a rule, the rule SHALL go in the guide for
the part of the tree it binds, and in `AGENTS.md` only when it binds every
session.

#### Scenario: A change establishes a rule about one part of the tree

- **WHEN** a completed change establishes a rule that binds only hint work
- **THEN** the rule is written into the hints guide and not into `AGENTS.md`

### Requirement: Material addressed to one tool holds only what is specific to that tool

Material addressed to one tool SHALL be used only for what is inherently
specific to that tool, and SHALL NOT be the only place a rule of this project
is written.

#### Scenario: a rule is readable without the tool

- **WHEN** a contributor who uses no coding agent looks for the rule that governs a part of the tree
- **THEN** it is in `README.md` or under `docs/`, and no file under a tool's own directory is needed to find it

### Requirement: A fact the tree states is not restated

A fact the tree itself states SHALL NOT be restated in `AGENTS.md`, `README.md`
or a guide: which directories exist, what a script runs, what a file contains.
The source answers these and cannot go stale, and `AGENTS.md` SHALL tell a
reader to go to it. What is written down is what the source cannot say: a rule,
a decision, a reason, or a trap the code does not warn about.

#### Scenario: a fact about the tree is asked of the tree

- **WHEN** a session needs to know what the gate runs or where a kind of file lives
- **THEN** it reads the script or lists the directory, and no instruction file or guide carries a copy to disagree with it

### Requirement: A third-party tool's behavior is not described

How a third-party tool behaves SHALL NOT be described in `AGENTS.md`,
`README.md` or a guide, openspec included: its commands, its file formats and
what its versions accept are documented by the tool and change with it. This
repository states which tool it uses and what it has decided about its own
workflow.

#### Scenario: A session needs an openspec command

- **WHEN** a session needs to know what an openspec command accepts
- **THEN** it reads the tool's own documentation, and the guides say only which
  tool the workflow uses and what this project decided about it

### Requirement: No history is written into `AGENTS.md` or a guide

History SHALL NOT be written into `AGENTS.md` or carried from it into a guide:
the incident that taught a rule, when it happened, what a file used to say.
What is kept from an incident is what a later session acts on, which is the
rule and any concrete shape to look for. The record is the archive and the git
log.

#### Scenario: An incident teaches a rule

- **WHEN** a session writes down what an incident taught
- **THEN** the guide gains the rule and the shape to look for
- **AND** it gains no account of the incident or of when it happened

### Requirement: A requirement states a rule, and nothing else

A requirement under `openspec/specs/` SHALL state what must hold, in the
present tense, with at most one sentence of reason. It SHALL NOT hold how the
decision was reached, what the rule replaced, a measured figure, a date or a
change id. A change to a subject a capability already covers SHALL modify that
requirement and SHALL NOT add a second beside it.

#### Scenario: A change adds a rule to a subject the spec covers

- **WHEN** a change alters how a game's hint behaves, and the game's spec has a
  requirement for that part of its hint
- **THEN** the change's delta modifies that requirement
- **AND** the merged requirement reads as the rule that now holds, with no
  mention of the change

#### Scenario: A rule needs a long argument

- **WHEN** a rule cannot be justified in one sentence
- **THEN** the requirement states the rule and the guide carries the argument

### Requirement: The gate holds a spec to its form

The gate SHALL fail when a requirement's text before its first scenario is
longer than the validator allows, and when a `spec.md` contains a date or the
id of a change. The check SHALL read every `spec.md` under `openspec/specs/`,
and SHALL say in its failure what a requirement holds.

#### Scenario: A delta is archived into an over-long requirement

- **WHEN** archiving a change leaves a requirement over the validator's bound
- **THEN** the commit that archives it fails the gate

#### Scenario: A delta's words name its change

- **WHEN** archiving a change leaves its id or a date in a `spec.md`
- **THEN** the commit fails the gate, naming the file and the line

### Requirement: A requirement cited by its title resolves

A requirement cited by its capability and its title, in `src/`, `docs/`,
`scripts/` or `AGENTS.md`, SHALL resolve to a requirement of that capability,
and the gate SHALL fail on one that does not.

#### Scenario: A requirement is renamed

- **WHEN** a change renames a requirement that a source comment cites by title
- **THEN** the gate fails until the comment cites the new title

### Requirement: A guide opens with its how-to and a table of its sections

A guide that a game's author looks things up in SHALL open with one
paragraph, a section `What every game does`, and a section `Sections` whose
table names every `##` and `###` heading below it beside when a game needs
it. The gate SHALL fail, in its fast prefix, when a heading has no row, a row
names no heading, or the opening exceeds its budget of bytes. A guide without
the table SHALL be named in the check with its reason.

#### Scenario: A section is added to a guide

- **WHEN** a commit adds a `###` section to `docs/input.md` and no row for it
- **THEN** the gate fails before any test runs, naming the guide and the heading

#### Scenario: A new guide has no table

- **WHEN** a guide is added under `docs/` with no `Sections` table and no entry
  among the guides read whole
- **THEN** the gate fails, naming it

#### Scenario: The check stops seeing the guides

- **WHEN** the guides move out from under the check
- **THEN** it fails on having held none, rather than passing over nothing

### Requirement: A guide section is one rule, readable alone

A guide's `What every game does` SHALL say what a game does for the concern,
in the order it is done, pointing at the skeleton. Every section after it
SHALL state one rule, contract or helper and SHALL be readable without the
sections around it, with at most one sentence of reason beside a rule. A
guide SHALL NOT tell how a named game came to teach a rule; a game is named
as the exemplar to read.

#### Scenario: A rule was learned from one game

- **WHEN** a change teaches a rule on one game that other games must follow
- **THEN** the guide gains the rule and names the game as its exemplar
- **AND** what is true of that game alone goes to its spec or to a comment on
  the lines it explains

#### Scenario: A guide describes a cross-game guard

- **WHEN** a guard holds every game to a rule
- **THEN** the guide says what a game owes the guard and the command that runs it
- **AND** how the guard finds its population and what it once missed is in the
  guard's own header

### Requirement: A citation of a guide section resolves

A citation `<guide>.md § "Heading"` in a tracked file outside the archive and
the postmortems SHALL name a heading that guide has, and the gate SHALL fail,
in its fast prefix, on one that does not. A guide's headings SHALL be
distinct and SHALL hold no double quote, a citation being the text between
two.

#### Scenario: A cited heading is reworded

- **WHEN** a commit rewords a heading that a source comment cites and leaves
  the comment as it was
- **THEN** the gate fails before any test runs, naming the comment's file and
  the heading it asks for

#### Scenario: A section moves to another guide

- **WHEN** a section moves from one guide to another
- **THEN** every citation of it names the guide it moved to

### Requirement: A game's spec is ordered by subject

The title of every requirement in a game's capability SHALL lead with its
subject and a colon. The subject SHALL be one of Rules, Params, Description,
Generation, Solver, Controls, Preferences, Hint, Status bar and Look, and the
requirements SHALL stand in that order, so that work on one concern of a game
reads that concern's requirements and not the file.

#### Scenario: Work on a game's hint

- **WHEN** a session is about to change how a game's hint words a step
- **THEN** the requirements it has to read are the ones titled `Hint:`, which
  stand together

#### Scenario: A requirement about two subjects

- **WHEN** a requirement says which cells are mistakes and also how one is
  drawn
- **THEN** it is filed under one subject by `docs/new-game.md` § "What a
  game's spec holds", here Rules

### Requirement: The gate holds a game's spec to its subjects and to what its game owes

The gate SHALL fail when a game has no spec, nor one in an open change's
delta, when a title leads with no subject, and when the subjects are out of
order. It SHALL fail when a spec has nothing under Rules, Params, Description
or Controls, or under Hint, Status bar or Generation for a game with `hint`,
`statusbarText` or `difficulty`, reading what a game has from the record of
each `Game` object that a test holds to it.

#### Scenario: A change adds a requirement to a game's spec

- **WHEN** a change is archived whose delta adds a `Controls:` requirement to
  a game's spec, which the archive appends after the `Look:` requirements
- **THEN** the commit fails the gate until the spec is put in order, which
  `node scripts/checks/spec-subjects.mjs --fix` does without changing a word

#### Scenario: A new game's spec leaves out its hint

- **WHEN** a game is added with a `hint` and its spec has no `Hint:`
  requirement
- **THEN** the gate fails, naming the spec and the subject

#### Scenario: A new game waits on the owner's acceptance

- **WHEN** a game is committed while the change that adds it is open, and its
  spec is that change's delta
- **THEN** the gate holds the delta to the subjects, and archiving the change
  merges it as any delta is merged

#### Scenario: A requirement is filed under the wrong subject

- **WHEN** a requirement about a drag is titled `Look:`
- **THEN** the gate passes, since it reads the title and not the body, and
  the session that reads the spec moves it

### Requirement: A game's spec does not restate what its game declares or what the collection states

A game's capability SHALL hold no second copy of what the game declares to
the engine, of a rule an engine capability states for every game, or of what
the `Game` type says of every game. It SHALL state what the code cannot: what
a hand-written function does, a departure from a shared rule, and a promise a
save or a link depends on that no test pins.

#### Scenario: A game on the declared params codec

- **WHEN** a game's params are a field list handed to `paramsCodec`
- **THEN** its spec names no letter and no bound, and says what a string that
  leaves a field out decodes to

#### Scenario: A sentence that would read the same of another game

- **WHEN** a requirement says that a hint is refused on a board with a
  mistake
- **THEN** it is an engine capability's, and the game's spec does not hold it

#### Scenario: A preference's key

- **WHEN** a game declares a preference and no test compares its key
- **THEN** the spec states the key, since a stored preference depends on it

### Requirement: A subject a game owes says what the game does there or where it is said

Where everything a game would say under a subject it owes is a declaration's
or the collection's, the subject SHALL keep one requirement that names the
declaration or the shared requirement and states each departure the game
makes, or that it makes none. A game's spec SHALL hold no other sentence
whose only content is that a shared rule applies.

#### Scenario: A game that takes its input whole from a shared mechanic

- **WHEN** a game's buttons, drag and cursor are all those of a shared input
  layer
- **THEN** its `Controls` holds one requirement that names the layer's
  requirements, and a reader of that subject alone knows where to look

#### Scenario: A subject with content of the game's own

- **WHEN** a game's `Generation` says what its tiers mean
- **THEN** it does not also say that a dealt board's promise is the
  collection's

### Requirement: An edges game is stamped from a skeleton of its own

The repository SHALL hold a second skeleton, `src/skeleton/edges/`, a small game whose player draws lines along the edges between squares, written on the engine's square-edge geometry, line drag and edge hint marks, and `scripts/new-game.sh <gameId> edges` SHALL stamp a game from it as it does from the grid skeleton.

#### Scenario: Scaffolding an edges game

- **WHEN** a contributor runs `scripts/new-game.sh loops edges`
- **THEN** `src/games/loops/` holds the edges skeleton's modules and tests, named for the new game, and the copy plays

### Requirement: A hidden-answer game is stamped from a skeleton of its own

The repository SHALL hold a third skeleton, `src/skeleton/code/`, a small game whose answer is hidden and found by guessing rows scored against it, written on the engine's working row and answer row of rule-outs (`code-rows.ts`), with a hint that rules out what the scores prove and then counts a guess. It SHALL have no generator and no solver, its answer being the desc, and `scripts/new-game.sh <gameId> code` SHALL stamp a game from it as it does from the grid skeleton.

#### Scenario: Scaffolding a hidden-answer game

- **WHEN** a contributor runs `scripts/new-game.sh mind code`
- **THEN** `src/games/mind/` holds the code skeleton's modules and tests, named for the new game, and the copy plays
- **AND** its catalog entry is in the Hidden information family

#### Scenario: The hint is held to the kind's walk

- **WHEN** the skeleton's tests run
- **THEN** a plan followed from the first guess finds every code of every preset within its rows
- **AND** every code that fits the scores at a position is given the same plan there

### Requirement: A game is registered by its directory

A game SHALL be registered and cataloged by its own directory alone: its
`index.ts` registers it and its `catalog.ts` exports its entry, or, for a
game born from its description, the `<id>.game.ts` and `<id>.catalog.ts`
the compiler writes from it. No shared file SHALL list the games. Loading
the games SHALL fail when a game registers under another name or has no
catalog entry, or when a catalog entry has no game.

#### Scenario: A game directory has no catalog entry

- **WHEN** a directory under `src/games/` has an `index.ts` and no
  `catalog.ts`
- **THEN** importing `src/games/index.ts` throws, naming the directory
- **AND** the Vite config fails to load

#### Scenario: A game registers under another name

- **WHEN** a directory's `index.ts` registers no game whose id is the
  directory's name
- **THEN** importing `src/games/index.ts` throws, naming the directory

#### Scenario: A born game needs no TypeScript of its own

- **WHEN** a game's directory holds its description and no `index.ts`
- **THEN** the game is registered and cataloged from what the compiler wrote

### Requirement: Engine modules are grouped by concern into layered directories

Every module under `src/engine/` SHALL sit in a directory declared, bottom
to top, in `src/engine/testing/engine-directories.ts`, and SHALL be imported
by its own path. A module SHALL import at run time only from its own
directory or one earlier in that list; a type-only import is erased and MAY
name any directory, except from `contract/`, whose modules that ship SHALL
import from no other engine directory, not even a type.

#### Scenario: A promoted helper lands in its concern

- **WHEN** a contributor promotes a helper a second game needs
- **THEN** it lands in the declared directory of what it is for, not at the
  top of `src/engine/`
- **AND** a helper made of parts is a directory inside its concern, as
  `board/grid/` is

#### Scenario: There is no engine-wide barrel

- **WHEN** a game imports the `Midend` or the `Game` contract
- **THEN** it names `midend/midend.ts` or `contract/game.ts`

#### Scenario: An upward runtime import is refused

- **WHEN** a module in `render/` imports the midend at run time
- **THEN** `scripts/checks/module-layering.ts` fails, naming the import

#### Scenario: A type the contract names from above is refused

- **WHEN** a module in `contract/` adds an `import type` from `render/`
- **THEN** `scripts/checks/module-layering.ts` fails, naming the import

#### Scenario: A new directory states its place

- **WHEN** a contributor adds a directory under `src/engine/` without
  declaring it
- **THEN** the layering guard fails

### Requirement: The TypeScript under src/games/ only shrinks

The gate SHALL count the lines of TypeScript under `src/games/`, tests
excluded, and refuse a count other than the committed ceiling, so a change
that adds a game's hand-written code fails and the change that removes some
lowers the ceiling.

#### Scenario: A planted line

- **WHEN** a line is added to a TypeScript file under `src/games/` that is not
  a test
- **THEN** the gate's `game-lines` check fails, naming the count and the
  ceiling

### Requirement: A change's tasks open with what is next

Every change in progress under `openspec/changes/` SHALL begin its `tasks.md` with a `## Next` section naming the next task, what it waits for and the open questions, within 20 lines and 1,600 bytes. A finished task SHALL take at most three lines, naming its commits; its reasoning is in the commit, the change's design or the guide it binds. The gate SHALL fail, in its fast prefix, on a change that breaks either bound, naming the file and the line.

#### Scenario: A finished task keeps its working notes

- **WHEN** a commit checks a task and leaves its ten lines of notes beneath it
- **THEN** the gate fails, naming the task's line and saying to condense it

#### Scenario: A change opens with its history

- **WHEN** a change's `tasks.md` begins with its first section of tasks
- **THEN** the gate fails, naming the file

### Requirement: A name a guide cites resolves in the tree

A backticked identifier-shaped name in `docs/`, `README.md` or `AGENTS.md`
SHALL occur in a tracked file outside `openspec/`, the guides and `metrics/`,
unless a ledger names it with its reason, and the gate SHALL fail in its fast
prefix on one that does not. The ledger SHALL equal what does not resolve.

#### Scenario: A game's code is replaced by its description

- **WHEN** a commit deletes the last occurrence of a function that a guide
  cites as an exemplar
- **THEN** the gate fails, naming the guide and the name
- **AND** it passes once the sentence is deleted or names the capability that
  now carries the rule

#### Scenario: A guide gives an example name

- **WHEN** a guide writes a name only as an illustration, with no code behind it
- **THEN** that name is in the ledger with its reason, and a ledger entry that
  starts resolving fails the gate as an entry that no longer earns its place
