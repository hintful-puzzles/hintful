# build-pipeline Specification

## Purpose

How this repository decides that a tree is fit to commit, publish and run, and
what that decision is allowed to cost: the gate that `scripts/gate.sh` defines
and that the pre-commit hook and CI both run; the rule that no correctness
check is dropped or weakened to buy speed, and the scopings by role permitted
instead; what the hook may select, narrow or defer to the push, and what a
deferral must leave covered; the guards the gate carries of its own; the
metrics harness, which is not a gate; the compiler-strictness decisions; the
build's independence from any native toolchain, and what the build asserts of
its own output; and the deploy, which publishes the gate's own artifact and is
verified against the deployed origin. What any single test asserts belongs to
the capability that test serves, how tests are written and judged is
`testing`, and what a crash report sends is `error-reporting`.

## Requirements

### Requirement: Continuous integration runs the full gate on push to main

The repository SHALL provide a GitHub Actions workflow that, on every push to
`main`, runs the same gate as the husky pre-commit hook: `npm run gate`, whose
steps `scripts/gate.sh` defines. The project is trunk-based, with no
pull-request flow, so the gate runs after the push and not before a merge, and
it is what catches a `--no-verify` commit or a clone whose hooks never
installed.

#### Scenario: A push to main is gated

- **WHEN** a commit is pushed to `main` (including one made with `--no-verify`)
- **THEN** the workflow runs `npm run gate` and fails the run on any gate failure

### Requirement: The pre-commit gate minimizes wall-clock without dropping checks

The pre-commit gate SHALL run every check `scripts/gate.sh` defines and SHALL
block a commit on any failure, except as the scopings by role in this spec
permit. The cheap checks SHALL run first as a fail-fast prefix, cheapest first,
so that a type, lint, formatting or guard failure costs seconds and not the
whole gate.

#### Scenario: A cheap check fails

- **WHEN** a commit stages a type error
- **THEN** the gate fails in its prefix, before `vitest run` or `vite build`
  start, and the commit is blocked

### Requirement: The two heavy checks run concurrently, whatever the machine load

`vitest run` and `vite build` share no inputs or outputs and SHALL run
concurrently, so the gate's wall-clock is the longer of the two and not their
sum. The gate SHALL fail if either fails. The gate SHALL NOT make that
concurrency conditional on machine load.

#### Scenario: The independent heavy steps run concurrently

- **WHEN** the pre-commit gate runs after its fail-fast prefix passes
- **THEN** `vitest run` and `vite build` execute concurrently, regardless of
  machine load
- **AND** the commit is rejected if either the tests or the production build
  fails

### Requirement: The gate's checks are listed in one place

The list of the gate's checks SHALL have one definition, `scripts/gate.sh`,
which carries the reason for each step in a comment. A spec, a guide and a
workflow's comment SHALL state the gate's properties and SHALL NOT restate the
list. Membership is normative per check: a guard belongs in the gate because
its own capability requirement says so, and this capability says only that the
gate runs all of them, fails closed and is ordered fast-first.

#### Scenario: A reader asks which checks the gate runs

- **WHEN** a session needs the gate's steps or the reason for one
- **THEN** `scripts/gate.sh` answers, and no spec or guide carries a second
  list to disagree with it

#### Scenario: The CI workflow describes a job that runs the gate

- **WHEN** the CI workflow's comment or a step's name says what the gate job
  runs, or what the build job runs of the gate before it builds
- **THEN** it names `scripts/gate.sh` as where the steps are, and lists no step

#### Scenario: A check is deleted from the gate

- **WHEN** a change removes a guard's step from `scripts/gate.sh`
- **THEN** it contradicts the requirement of the capability that put the guard
  there, and that requirement is what the change has to answer

### Requirement: The gate verifies that every probe case still applies

The gate SHALL verify that every case in the local-feedback corpus still
applies: its anchor is present and unique in the module it names. The check
SHALL run no tests and SHALL assert nothing about the corpus's result. The
corpus is verbatim excerpts of engine source, so a refactor of a probed line
otherwise leaves the harness measuring a smaller corpus and reporting success.

#### Scenario: A refactor moves a line the probe corpus anchors on

- **WHEN** a commit changes an engine line that a probe case quotes as its anchor
- **THEN** the gate fails naming the case, and the case is re-anchored (or
  retired) as part of that commit
- **AND** re-anchoring is the moment a person decides whether the case still
  states the defect it claims to

### Requirement: The gate's biome step checks formatting and import order

The gate's biome step SHALL check formatting and import order as well as lint
rules, in the read-only form of `biome check`, so a file that is lint-clean but
unformatted cannot be committed. The fixer command `npm run check` SHALL NOT
stand in for it, because nothing requires the fixer to be run.

#### Scenario: A staged unformatted file is rejected by the hook

- **WHEN** a commit stages a file that satisfies every lint rule but is not
  formatted (or has unsorted imports) to the repository's biome configuration
- **THEN** the per-commit hook's staged biome check fails in the fail-fast
  prefix and the commit is blocked, before the heavy checks are spent

### Requirement: The biome step is scoped by role

The automatic per-commit hook SHALL check only the staged files
(`biome check --staged`), since a commit can make a file unformatted only by
touching it. CI and a manual `npm run gate` SHALL check the whole tree
(`biome ci`), and that SHALL NOT be scoped down: CI is the only gate a
`--no-verify` commit passes through, and the whole-tree pass is what forces a
tree-wide reformat when a biome upgrade restyles files no single commit
touched.

#### Scenario: An unformatted file that is not staged

- **WHEN** the tree holds an unformatted file that the commit does not stage
- **THEN** the hook does not block the commit on it, since it is outside what
  the commit introduces

#### Scenario: The whole-tree backstop still catches a bypass

- **WHEN** an unformatted file reaches `main` via a `--no-verify` commit, or a
  biome upgrade restyles files no single commit touched
- **THEN** the whole-tree `biome ci` in CI (and in a manual `npm run gate`) fails
- **BECAUSE** the per-commit scope is a per-commit optimization, not a relaxation
  of the guarantee that `main` stays formatted

### Requirement: A documentation-only commit skips the heavy checks in the hook

The automatic per-commit hook skips `vitest run` and `vite build` only when
every staged path is documentation that is neither a test input nor a build
input; one staged path outside that set SHALL run the whole gate. A staged
path is any path the commit changes: a deleted file's, and both paths of a
moved one. CI and a manual `npm run gate` SHALL run everything. `help/` SHALL
NOT be skippable: it is a `vite build` input. A run that takes the shortcut
SHALL say what it skipped.

#### Scenario: A documentation-only commit skips the heavy checks

- **WHEN** every path staged for a commit is documentation that no test and no
  build input reads
- **THEN** the per-commit hook runs the fast prefix and skips `vitest run` and
  `vite build`
- **AND** it says so, naming what it skipped and where the full gate still runs

#### Scenario: One source file cancels the exception

- **WHEN** a commit stages documentation together with any other path
- **THEN** the whole gate runs, because the exception is an all-or-nothing test
  on the staged set and not a per-file filter

#### Scenario: A source file is deleted beside a documentation edit

- **WHEN** a commit stages an edit under `docs/` and the deletion of a file
  under `src/`
- **THEN** the whole gate runs, as it does for a file moved from `src/` into
  `docs/`, whose old path is staged with its new one

#### Scenario: A commit that only deletes documentation

- **WHEN** every path a commit stages is a deletion under `docs/`
- **THEN** the hook takes the shortcut, as it does for an edit there

#### Scenario: A root markdown file that something reads

- **WHEN** a commit stages only `README.md`, which a test reads, or only
  `LICENSE.md`, which the About dialog imports
- **THEN** the whole gate runs, as it does not for `CREDITS.md`, which nothing
  reads

### Requirement: The skippable paths are asserted to have no reader

The set of paths the documentation-only shortcut skips SHALL be asserted and
not assumed: a source rule of the gate SHALL fail if a module the skipped steps
load acquires a read of a path in that set. The rule SHALL take the set from
the shortcut's own pattern in `scripts/gate.sh`, and SHALL key on the shape of
a read (a file-reading call or an import whose path is written out) and not on
the paths' names, since the documentation is cited in prose throughout the
sources.

#### Scenario: A skippable path acquires a reader

- **WHEN** a test, source or build-side module begins reading a path the gate
  may skip
- **THEN** the gate's fast checks fail, naming the file and the path
- **BECAUSE** the exception's whole basis is that those paths reach nothing, and
  a check skipped for a path that has become real is a dropped check reporting
  success

#### Scenario: What the skipped steps load

- **WHEN** the rule gathers the modules to scan
- **THEN** they are the sources and tests under `src/`, the build's
  configuration and its plugins, the test runner's configuration, and the
  TypeScript under `scripts/`: the test selector, the source rules and the test
  files run on demand

#### Scenario: A check in the fast prefix reads the documentation

- **WHEN** a node check the gate runs ahead of the shortcut reads `docs/`, as
  the engine catalog's and the spelling guard's do
- **THEN** the rule does not scan it, since the shortcut does not skip it

#### Scenario: A path is added to the shortcut's pattern

- **WHEN** a path that a test globs, or that a module imports as text, is added
  to the pattern in `scripts/gate.sh`
- **THEN** the rule fails on that path with no second list to update

#### Scenario: A path assembled as the code runs

- **WHEN** a module reads a file whose path it builds from parts and does not
  write out
- **THEN** the rule does not see that read, which is the bound of what it
  measures

### Requirement: An assertion defers to push only when it checks decay

An individual assertion SHALL defer from the per-commit hook to the push only
when it checks decay: whether something has stopped being true. The half of a
guard that catches what the author just wrote SHALL stay on the per-commit
path. Where an assertion's verdict depends on expensive work elsewhere in its
file, that work and the assertion SHALL defer together: an assertion run
against a walk narrowed beneath it reports a finding it has not measured.

#### Scenario: A decay check defers to push while its partner stays per-commit

- **WHEN** a guard has one half that catches a defect the commit just introduced
  and another whose verdict needs expensive work and reports decay
- **THEN** the per-commit hook runs the first half and skips the second, and the
  second runs in CI on every push and in a manual `npm run gate`

#### Scenario: A deferred assertion and the work it reads defer together

- **WHEN** an assertion's verdict is decided against a walk that the per-commit
  hook narrows
- **THEN** the assertion is skipped on that run and not evaluated against the
  narrowed walk
- **BECAUSE** an assertion run against a sample that cannot contain its subject
  reports a finding it never measured

### Requirement: A deferred assertion runs on every push and is reported as skipped

A deferred assertion SHALL run in CI on every push to `main`: it SHALL be
selected by the role toggle the hook sets and by nothing else. Deferring into a
tier that runs only on request is the slow tier's business. In the hook the
assertion SHALL be skipped at the runner level, so a run that did not check it
says so; it SHALL NOT be left to pass over a sample it could not take.

#### Scenario: The hook skips a deferred assertion

- **WHEN** the per-commit hook runs a test file that holds a deferred assertion
- **THEN** the test runner reports that assertion as skipped, and CI runs it on
  the push

### Requirement: The role toggle is the hook's alone, and the gate holds it there

The CI backstop SHALL be asserted by a source rule of the gate: it SHALL fail
if the role toggle is ever set in CI, or if either local hook stops setting it.
Set in both places, the deferred assertions run nowhere while both runs report
green. The same rule SHALL hold the push hook to passing the gate its base
commit, and the per-commit hook to passing none.

#### Scenario: The role toggle leaks into CI

- **WHEN** the CI workflow is edited to set the role toggle, or a local hook
  stops setting it
- **THEN** the gate's fast checks fail naming it
- **BECAUSE** every deferral rests on CI being the backstop, and a toggle set in
  both places means the deferred assertions run nowhere while both runs report
  green

### Requirement: No correctness check is removed or weakened to buy speed

No correctness check SHALL be removed or weakened to buy speed, and none SHALL
be moved off the per-commit path except by a scoping by role that keeps the
push-time backstop intact. Such a scoping is not a weakening, because the
whole-tree, whole-suite run in CI and in `npm run gate` still holds `main` to
the guarantee. `vite build` SHALL remain in the gate: it is the only step that
exercises the production build.

#### Scenario: A step is proposed for removal to save time

- **WHEN** a change proposes dropping `vite build` from the gate because it is
  slow
- **THEN** it is refused, because nothing else in the gate exercises the
  production build

### Requirement: Pool tuning keeps the suite deterministic, or is reverted

Any vitest pool or isolation tuning adopted to reduce per-file module-load
overhead SHALL preserve the `testing` requirement "The test suite is
deterministic under parallel load", verified by a green full run repeated
under the new configuration, including under file-order shuffle, which
stresses the shared module state a non-isolated pool exposes. Otherwise it
SHALL be reverted.

#### Scenario: A speed change never weakens the gate

- **WHEN** a pool/isolation setting is changed to speed up `vitest run`
- **THEN** the full suite is shown to remain green and deterministic under the
  new setting (repeated runs, including under file-order shuffle)
- **AND** if it does not, the setting is reverted and not shipped

### Requirement: The gate is one script, and the hook selects its role by environment

The gate SHALL be a single script, `scripts/gate.sh`, run by both local hooks
and `npm run gate`, so they cannot drift. A hook's narrower role SHALL be
selected by environment toggles it sets, never by a second copy of the gate:
`GATE_BIOME_STAGED` for the biome scope, `GATE_PRECOMMIT` for everything else
a hook does less of, and `GATE_SINCE`, the push hook's alone, for the commit
the remote holds. `GATE_PRECOMMIT` SHALL be the only signal a deferred
assertion reads.

#### Scenario: The gate is run by hand

- **WHEN** `npm run gate` is run with no toggle set
- **THEN** the same script runs as in the hooks, with biome over the whole tree
  and the whole suite

### Requirement: Refactoring metrics are measured on demand

The repository SHALL provide an on-demand metrics harness, `npm run metrics`,
orchestrated by `scripts/metrics.sh`, that records code-health measurements
(duplication, import cycles, dead code and cognitive complexity) as the
tools' own output, reduced only where a later round has nothing to diff
against, and committed with the work it measured. The harness SHALL NOT be
part of the pre-commit gate or of CI's blocking checks: its value is the diff
between rounds, not per-commit freshness.

#### Scenario: The metrics harness is not in the gate

- **WHEN** a commit is made
- **THEN** the pre-commit gate does not run the metrics harness
- **AND** the round-over-round diff remains the harness's purpose

#### Scenario: A reading that is reduced

- **WHEN** the harness records duplication and cognitive complexity
- **THEN** the duplication report keeps where each clone is and how long, and
  not the source text the tool repeats
- **AND** the complexity report keeps each function's file, line and score,
  measured on a copy of the source with the rule's suppressions removed, so a
  suppressed function is still counted

#### Scenario: The import-cycle reading

- **WHEN** the harness records import cycles
- **THEN** the tool's raw output is kept beside the reading made from it,
  which counts only the cycles that exist at run time

#### Scenario: The dead-code reading

- **WHEN** the harness records dead code
- **THEN** the reading is the output of the gate's own unused-export check
- **AND** a reading that is missing is reported as missing and not as a clean
  tree

### Requirement: A round's metrics snapshot is filed under the change that ordered it

A round's dated snapshot SHALL be committed under the openspec change that
produced it, once it is final, and SHALL travel into the archive with that
change: it is evidence for one piece of work, and it measures a tree that no
longer exists. The harness itself SHALL write to the stable path
`metrics/<date>/`, and the change's author files the finished snapshot, which
keeps `repo-layout`'s rule that a tool SHALL NOT write its output into an
`openspec/changes/<id>/` directory.

#### Scenario: A refactoring round records its baseline

- **WHEN** a change orders a metrics round
- **THEN** `npm run metrics` writes the raw tool output and a summary
- **AND** the snapshot is committed under that change's directory, not at the
  repository root

### Requirement: Cognitive complexity comes from Biome

Cognitive complexity SHALL be obtained from Biome's
`complexity/noExcessiveCognitiveComplexity`, which implements the published
Sonar algorithm in the linter already installed. A second lint toolchain SHALL
NOT be added to compute it.

#### Scenario: A round measures cognitive complexity

- **WHEN** the metrics harness measures cognitive complexity
- **THEN** it runs Biome with that rule, and no other linter is installed for it

### Requirement: A static-analysis finding is triaged against the type information behind it

Type-aware analysis that reports a condition as impossible SHALL have each such
finding triaged before any code is removed, as exactly one of three things: a
guard made redundant by a type tightened after it was written, which is
deleted; a check that was intended to fire and cannot, which is a defect, fixed
with the behavior change reported; or a correct runtime guard that the type
system misrepresents, which is kept, with the reason recorded so the next
audit does not raise it again.

#### Scenario: A never-firing check turns out to be load-bearing

- **WHEN** triage finds a reported condition was genuinely written to reject an
  invalid state and cannot do so
- **THEN** the condition is corrected so that it fires as intended, with a test
- **AND** any resulting change in generated boards is reported, not absorbed

### Requirement: A guard the type system misrepresents is kept

A correct runtime guard that analysis reports as dead SHALL be kept. It is the
common case in this repository, by two mechanisms. Narrowing is not
invalidated by a mutating call, so a solver's second check of a mutable flag,
after a technique that can set it, reads as dead. Index access is typed as
total while `noUncheckedIndexedAccess` is off, so a comparison of an indexed
read against `undefined` reads as having no overlap; these are mostly
description parsers validating a pasted game ID.

#### Scenario: A bounds check in a description parser is reported as dead

- **WHEN** type-aware analysis reports `if (c === undefined)` after an indexed
  read as having no overlap
- **THEN** the guard is kept, because the read can return `undefined` at runtime
  regardless of its declared type
- **AND** the finding is recorded as an analysis artifact and not triaged again
  on every later audit

#### Scenario: A solver's second contradiction check is reported as always falsy

- **WHEN** a solver checks a mutable flag, calls a technique that can set it, and
  checks it again
- **THEN** the second check is kept
- **BECAUSE** the narrowing that makes it look dead does not survive the call at
  runtime, and removing it would let an impossible board be reported as solved

### Requirement: An analysis that depends on a declined compiler flag is not a gate

An analysis whose soundness depends on a compiler flag the project has declined
SHALL NOT be adopted as a blocking gate. Without the flag it is wrong in a
specific and confident direction, and a mechanical fix pass would delete
exactly the validation the declined flag existed to enforce.

#### Scenario: A type-aware rule is proposed for the gate

- **WHEN** a rule that reports impossible conditions, and is sound only under
  `noUncheckedIndexedAccess`, is proposed as a blocking check
- **THEN** it is not adopted as one, and what it reports is triaged finding by
  finding

### Requirement: Compiler strictness is adopted on measured evidence, not from a checklist

Additional TypeScript strictness flags SHALL be adopted on the evidence of what
they cost and what they buy, measured against this tree, and the reasoning for
a declined flag SHALL be recorded in `tsconfig.json` beside the ones that are
on, so the next reader gets the measurement and does not derive it again.

#### Scenario: A strictness flag is proposed from a checklist

- **WHEN** a change proposes enabling a compiler strictness flag
- **THEN** its error count against the current tree is measured first
- **AND** the flag is adopted only if the errors represent distinctions the code
  genuinely blurs, and not assertions restating what the surrounding control
  flow already guarantees, or widenings that restore the semantics already in
  force

#### Scenario: A declined flag is proposed again later

- **WHEN** a contributor considers enabling a flag that was previously declined
- **THEN** `tsconfig.json` states the measured cost and the reason
- **AND** the decision is revisited only on new evidence, such as a format that
  begins to distinguish a missing key from an explicit null

### Requirement: noUncheckedIndexedAccess stays off, and a boundary checks explicitly

`noUncheckedIndexedAccess` SHALL NOT be enabled tree-wide. It applies to typed
arrays, the house pattern for game state and render cache keys, and where an
index comes from the loop bounds above it the only fix is a non-null assertion
at every access. Where the guarantee is earned (decoding a save,
parsing a game ID or a user-supplied description) it SHALL be obtained with an
explicit check at that boundary, and such checks SHALL NOT be removed on the
word of an analysis that cannot see them.

#### Scenario: A description parser reads past its input

- **WHEN** a description parser reads a character by index
- **THEN** it tests the read explicitly before using it, and that test stays
  whatever a type-aware analysis says of it

### Requirement: The app builds from a clean checkout with no toolchain but Node

A clean checkout SHALL build the complete app (every game, every help page, the
service worker and the PWA assets) with `npm install` as the entire setup, and
SHALL pass the gate in CI with `npm ci` as the entire setup. No native
toolchain, no system package and no generated artifact SHALL be required, at
config-load time or at build time, and CI SHALL NOT provision or cache one.

#### Scenario: A clean checkout builds with nothing installed but Node

- **WHEN** the app is built from a fresh clone on a machine with no native
  toolchain and no system package beyond Node
- **THEN** `npm install && npm run build` produces the complete app
- **AND** every game and every help page is present in `dist/`
- **AND** nothing is missing or degraded relative to a machine that has such
  tools

#### Scenario: The workflow installs no system package

- **WHEN** the CI workflow's steps are inspected
- **THEN** the only setup is `actions/setup-node` and `npm ci`
- **AND** no `apt-get`, `brew` or other native-tool provisioning step is present

### Requirement: The typechecker sees every TypeScript file in the repository

Every `.ts` / `.mts` file in the repository SHALL belong to a TypeScript
project the gate checks, and the gate SHALL fail, naming the file, on a tracked
one that belongs to none. A file outside every project's `include` is checked
by nothing, and the compiler cannot say so, since it reports on the files it
was given.

#### Scenario: A build-side file gains a type error

- **WHEN** a change introduces a type error in a vite config, a vite plugin, or
  a check under `scripts/checks/`
- **THEN** the gate's typecheck fails

#### Scenario: A script is added beside the checks

- **WHEN** a TypeScript file is added under `scripts/` and no project's
  `include` is edited
- **THEN** it is in the build-side project, which includes that directory whole

#### Scenario: A TypeScript file in a new top-level directory

- **WHEN** a TypeScript file is tracked in a directory no project includes
- **THEN** the gate fails before anything else can pass over it, and names the
  file

### Requirement: The build-side files are a separate project, as strict as the app's

The build-side files (the vite and vitest configs, the vite plugins, and the
advisory checks that run outside the gate) SHALL be a separate project from
the app and not folded into it, because the app's project is deliberately
browser-shaped (`"types": []`, a DOM lib) and tests read source through
`import.meta.glob` to stay inside it. The separation SHALL be by runtime only:
every strictness flag SHALL be identical, so a file does not become more
permissive by being a build file.

#### Scenario: The app's type world stays browser-shaped

- **WHEN** the build-side project is configured
- **THEN** it is a separate project with a Node runtime
- **AND** the app's project still declares no ambient Node types

### Requirement: A live build option the tool's type does not declare is kept

Where a build tool's published type is narrower than its implementation, the
option SHALL be kept and its type widened at the one property, with the
evidence that the option is live recorded beside it. It SHALL NOT be deleted on
the strength of the type alone, and it SHALL NOT be preserved by asserting the
type of its whole containing object, which stops checking every sibling key.
The type says the same thing about a dead option and a live one.

#### Scenario: An option the bundler's type does not declare

- **WHEN** the typechecker rejects a build option as an unknown property
- **THEN** whether the tool's implementation still reads it is established
  before anything is changed
- **AND** a dead option is deleted, while a live one is kept with its type
  widened at that property alone and the evidence recorded

### Requirement: Every asset the build emits is precached, or the build fails

The production build SHALL verify that every file it writes to the output
directory appears in the service worker's precache manifest, and SHALL fail
otherwise. The check SHALL run against the built output and the generated
service worker, not against the configuration, which is the thing being
checked. An asset whose extension is missing from the precache allowlist still
builds and ships, and is only missing offline, where nothing else can see it.

#### Scenario: A new asset type ships outside the offline cache

- **WHEN** the build emits a file whose extension is not in the precache
  allowlist and is not deliberately excluded
- **THEN** the build fails, naming the extension and an example file

### Requirement: The precache check's exclusions are shared and held exactly

A file deliberately kept out of the precache SHALL be excluded through the
same declaration Workbox's own `globIgnores` reads, and not by a second copy
beside it. The check's own ledger of build machinery, which is never
precached, SHALL be held to being exactly right: an unconditional entry
matching no file fails the build, and an entry emitted only under some
configurations SHALL be marked as such, so the check does not have to be
weakened to survive an ordinary local build.

#### Scenario: A file is deliberately kept out of the precache

- **WHEN** a file the build emits, such as the 404 page, is deliberately kept
  out of the precache
- **THEN** the same declaration is what Workbox skips and what the check skips

#### Scenario: An excuse outlives its file

- **WHEN** an unconditional entry of the check's ledger matches no file the
  build emits
- **THEN** the build fails, naming the entry

### Requirement: The precache check reports extensions and cannot pass over nothing

The check SHALL report the offending file extensions and not the files, since
the fix is always to the allowlist and a list of hashed filenames buries it. It
SHALL fail on its own input count, so a listing that matches nothing cannot
report health.

#### Scenario: The check cannot pass over nothing

- **WHEN** the output listing finds implausibly few files
- **THEN** the build fails on the count and does not report coverage

### Requirement: A host that cannot deliver the security headers is a recorded decision

The build emits `dist/_headers` (the Content-Security-Policy, the cache-control
policy for immutable asset paths, and the rest of the security headers) in the
format one specific host reads. A host that cannot set response headers, or
that reads a different format, SHALL NOT be adopted silently: either the rules
are translated into that host's own configuration, or the loss is stated as a
decision with its cost. An inert `_headers` in the build output looks exactly
like a working one.

#### Scenario: Adopting a host without header support

- **WHEN** a host is chosen that cannot deliver the emitted headers
- **THEN** the loss is recorded in the change's design with what it costs, and
  the headers are not left looking as though they apply

### Requirement: The cache-control rules are translated with the CSP

The cache-control rules SHALL be translated alongside the CSP when a
translation is needed. Hashed asset paths are `immutable` for a year and the
HTML entry points are not; inverting that ships an app that cannot update
itself.

#### Scenario: The header rules are translated for another host

- **WHEN** the emitted rules are rewritten in another host's configuration
- **THEN** the hashed asset paths are still served `immutable` and the HTML
  entry points are still not

### Requirement: The content security policy grants only origins the app loads

Every origin named in the CSP SHALL correspond to something the app actually
loads, and an origin that is conditional on configuration SHALL be added
conditionally, as the Sentry origin is added only when `VITE_SENTRY_DSN` is
set. A policy that whitelists an unused third-party script origin is strictly
weaker than one that does not, for no benefit.

#### Scenario: An unused vendor origin is not whitelisted

- **WHEN** the app is built with no analytics block configured
- **THEN** the emitted CSP names no analytics vendor origin

### Requirement: The emitted header rules do not grow with the catalog

The `_headers` file the build emits SHALL contain a number of rules that does
not depend on how many puzzles the catalog holds, and the build SHALL fail if
the rendered file exceeds the host's rule limit or holds no rule at all. That
limit is a parser limit and not a quota: it cannot be raised by migrating or
by paying, and rules past it are dropped with no error and no visible change,
so one rule per puzzle page would turn it into a limit on the number of games.

#### Scenario: Adding a puzzle does not add a header rule

- **WHEN** a puzzle is added to the catalog
- **THEN** the number of rules in the emitted `_headers` file is unchanged

#### Scenario: A build whose header rules would be silently truncated

- **WHEN** the rendered `_headers` file contains more rules than the host will
  parse, or no rule at all
- **THEN** the build fails, naming the count and the limit

### Requirement: A test is retired or deferred by measurement, never by category

A test SHALL be judged by what it would catch in a refactor that no cheaper
test would, and never by the era or the category it belongs to. "It was written
for the port" is not by itself a reason. A test that held the code only to
upstream's output SHALL be retired once each thing it was the only net under is
held by another test, named in the change.

#### Scenario: A configuration would lose its last cover

- **WHEN** retiring or deferring a test would leave a mode, grid type, difficulty
  or board size with nothing asserting it on every commit
- **THEN** the test stays, however slow, unless the change names the test that
  still covers that configuration at the site of the change
- **BECAUSE** a silently removed configuration reads identically to one that was
  never covered

### Requirement: Import-graph selection alone is unsound here, and is used only in a union

Selecting which tests a commit runs by walking the static import graph alone
(`vitest related`, `vitest --changed`, or any equivalent) SHALL NOT be adopted.
A cross-game guard reads what a game is, its source text included, through
`import.meta.glob(..., "?raw")`, and a file read as text forms no import edge.
The graph SHALL be used only as one term of a union with a glob-reach channel,
which "The pre-commit hook may run a selected subset of the suite" specifies.

#### Scenario: A commit touches only help pages

- **WHEN** a selector reports no tests for a change under `help/`
- **THEN** the selector is rejected, and the guards are not skipped
- **BECAUSE** `help/` is a build input and the subject of the help-coverage
  guard, which is why it is already excluded from the documentation-only
  shortcut

### Requirement: A test selector is accepted only against two experiments

Any scheme that selects the tests a commit runs, one that selects on what a
test actually read at runtime included, SHALL be accepted only against two
experiments, a change to one game's source and a change to a `help/` page, and
only if it selects the glob-based guards for both. It SHALL treat an
unclassifiable change as "run everything" and never as "run nothing".

#### Scenario: A test-impact selector is proposed

- **WHEN** a change proposes to run only the tests downstream of a commit
- **THEN** it is run against a game source change and a `help/` change, and
  adopted only if it selects the glob-based guards for both
- **BECAUSE** the guards this project most relies on are exactly the ones a
  static graph cannot see, and switching them off is silent

### Requirement: The pre-commit hook may run a selected subset of the suite

The local hooks run only the test files a commit or a push can have broken.
CI and a manual `npm run gate` SHALL continue to run the whole suite, so the
guarantee on `main` is unchanged. The selection SHALL be the union of two
channels, because neither is sufficient alone: the static import graph, via
`vitest list --changed`; and every test whose walk reaches a changed path.

#### Scenario: A commit changes a help page

- **WHEN** only files under `help/` are staged
- **THEN** the guards that glob `help/` are selected and run
- **BECAUSE** the import graph alone selects nothing for such a change

### Requirement: A glob is matched by its literal base directory

The glob channel SHALL match by the pattern's literal base directory, the
prefix before its first wildcard, and SHALL NOT evaluate the pattern: a
matcher that is subtly wrong silently skips a guard. It takes two narrowings,
true of every file the pattern matches. A match ends in the pattern's
literal last segment, or in the literal after a last segment of the form
`*<literal>`. And a match lies as many segments below the base as the pattern
has outside `**`, or more where it has a `**`.

#### Scenario: A staged file lies under a glob's base directory

- **WHEN** a test globs a directory with wildcards in the middle of its pattern,
  and a staged path lies under the literal prefix and ends as the pattern ends
- **THEN** the test is selected, whether or not the full pattern would match
  the path

#### Scenario: A file lies above every match of a glob

- **WHEN** a test globs `generated/games/*/*.ts` and the changed path is
  `generated/games.ts`
- **THEN** the glob does not select the test
- **BECAUSE** every file the pattern matches lies in a directory below
  `generated/games/`

### Requirement: The selector fails closed

The selector SHALL fail closed. A push's plan SHALL be the whole suite
whenever a changed path lies outside the directories the selector models, the
union is empty, or anything at all goes wrong. A commit that stages such a
path SHALL run every test file outside the other games' directories, and SHALL
run the whole suite when the selector itself fails.

#### Scenario: A commit touches a file the selector does not model

- **WHEN** a staged path lies outside the modeled directories: a config file, a
  template, a script
- **THEN** the commit runs every test file that is not a game's own, with no
  game's cases
- **AND** the push that carries it runs the whole suite
- **BECAUSE** a wrong "everything" costs minutes and a wrong subset costs a guard

### Requirement: No test reaches its subject through a channel the selector cannot model

A test SHALL NOT reach its subject through a channel the selector cannot
model. A guard SHALL assert this by reading the tree, failing on a computed
`import.meta.glob` pattern or on a direct filesystem read from a test inside
the gate's `include`, and SHALL be shown to fail before it is trusted.

#### Scenario: A test acquires an unmodeled read channel

- **WHEN** a test is written with a computed glob pattern, or reads the
  filesystem directly
- **THEN** the guard fails the build and names the file
- **BECAUSE** the coupling would otherwise be invisible to the selector, and the
  commit that broke it would pass without ever running it

### Requirement: The gate holds the selector's walk to known couplings

The gate SHALL hold the walk to known couplings on the real tree, among them a
glob reached only through a helper, so that a walk gone blind fails and does
not report a small selection.

#### Scenario: The walk stops seeing a helper's glob

- **WHEN** a change to the walk makes it miss a glob that a test reaches only
  through a helper
- **THEN** the gate fails on the known coupling

### Requirement: A complexity ceiling is set from the tree's own distribution

The cognitive-complexity ceiling SHALL equal the highest unsuppressed score in the tree, and a commit that lowers that score SHALL lower the ceiling with it; no commit SHALL raise it. It stops at 40, the owner's choice: below that the branching left is mostly the puzzles' own. A site above the ceiling SHALL be split, or suppressed with a comment stating why its shape is inherent (an input arbitrator, a redraw diff, a deduction loop or a table) or naming the open change that replaces it.

#### Scenario: a new function exceeds the ceiling

- **WHEN** a function is added whose cognitive complexity is above the ceiling
- **THEN** the gate fails, and the author either simplifies it or records at the
  site why the shape is inherent

#### Scenario: a split leaves the ceiling above the tree

- **WHEN** a commit splits the function with the highest score, and leaves the
  ceiling where it was
- **THEN** the ceiling is lowered to the new highest score in that commit

#### Scenario: an existing site is accepted rather than simplified

- **WHEN** a site named by the rule is an input arbitrator, a redraw diff or a
  deduction loop whose branching is inherent
- **THEN** it stays, with a comment at the site stating the reason it is that
  shape
- **AND** the comment states the constraint, not the history of the decision

#### Scenario: a site another change rewrites stands in the ceiling's way

- **WHEN** the ceiling's next value is below a function that an open change
  replaces
- **THEN** the function is suppressed with a comment naming that change, and
  is not split
- **AND** that change deletes the suppression, so its replacement is held to
  the ceiling of the day

### Requirement: Nothing exports a symbol no other file imports

The gate's fast prefix SHALL refuse an export under `src/`, `vite-plugins/` or
`scripts/` that no other file imports, or that only test files import while its
own file does not read it. Each of the two SHALL have a ledger of the exports
kept anyway, with the reason for each, asserted exactly equal to the findings.

#### Scenario: an export loses its last importer

- **WHEN** the only import of an exported symbol is deleted
- **THEN** the gate fails, naming the symbol and its file
- **AND** deleting the export, or importing it again, makes the gate pass

#### Scenario: an export is imported only by tests

- **WHEN** an exported engine function's every importer is a test file, and
  nothing in its own file calls it
- **THEN** the gate fails, naming the symbol, unless the test ledger keeps it
  with a reason

#### Scenario: a live export is also unit-tested

- **WHEN** an exported function is called by its own file and imported only by
  its unit test
- **THEN** the check says nothing of it

### Requirement: The unused-export check floors what it read

The check SHALL carry vacuity floors on the files it parsed, the exports it
found and the fraction of internal import specifiers it resolved.

#### Scenario: the resolver stops following this tree's imports

- **WHEN** a change makes internal `.ts` specifiers stop resolving
- **THEN** the floor on the resolved fraction fails, and the check does not
  report a clean tree

### Requirement: What counts as a use of an export is a rule, never a list

A use SHALL be defined by rule each time and never by a list: a named or
namespace import, a re-export, an entry file, a glob whose modules are really
imported, and a name mentioned in the signature of another export that is
itself reached, because a caller writing the object literal an exported
function takes reaches that type whether or not it imports the name. Being
reached only through `export * from` a barrel, or through a `?raw` glob that
reads the module as text, SHALL NOT count as a use.

#### Scenario: a relay is counted as a consumer

- **WHEN** a module is reached only through `export * from` a barrel, or through
  an `import.meta.glob` that reads it as text with `?raw`
- **THEN** its exports are NOT thereby counted as used, because neither is a use
- **AND** the check's report is verified against a deliberately planted dead
  export, since both of those blind spots are silent and not wrong

### Requirement: The unused-export check is the repository's own, not knip

The check SHALL be the repository's own script and SHALL NOT be `knip`. This
repository writes every import with a `.ts` specifier, which knip's resolver
does not follow, so its module graph stops at each entry file and its clean
report is a scan of nothing.

#### Scenario: knip is proposed for dead exports again

- **WHEN** a change proposes installing knip to find unused exports
- **THEN** it is declined, because on this tree knip follows no import past an
  entry file and so reports no unused export at all

### Requirement: The gate holds absence to one spelling

The repository SHALL carry `scripts/checks/absence-spelling.mjs`, run in the
gate's fast prefix, and it SHALL fail on two shapes across every tracked
TypeScript file. First, `undefined` written as a member of a union type
anywhere but inside a cast, which is the `ts-engine` rule "Absence has one
spelling" held by syntax. Second, a strict comparison against `null` or
`undefined` whose other operand's type holds the other word and not this one:
always false, and what a respelling leaves behind.

#### Scenario: a respelled helper leaves a dead comparison

- **WHEN** a function's declared return moves from `T | undefined` to `T | null` and a caller still tests `=== undefined`
- **THEN** the gate fails naming the comparison and the operand's type, although the typechecker passes

### Requirement: The absence guard derives its exceptions and proves itself

The guard's exceptions SHALL be derived from syntax and never listed: a cast
describes a value the language produced, a comparison against an index read is
a bounds check while `noUncheckedIndexedAccess` is off, and an operand whose
type is generic, `any` or `unknown` has no absent word the checker can know.
The guard SHALL prove both halves on every run against fixtures parsed in
memory, and SHALL floor the files, unions and comparisons it examined.

#### Scenario: a cast is not a declaration

- **WHEN** a render function reads `hint?.highlights as MyHint | undefined`
- **THEN** the guard does not report it, however deep inside an inline type the union sits

#### Scenario: the guard stops seeing the tree

- **WHEN** the file listing, the parse or the program load examines fewer files, unions or comparisons than its floor
- **THEN** the guard fails and says which floor, and does not pass

### Requirement: The app is published once the fast checks and the build pass

The app SHALL be deployed to a public HTTPS origin, and the deploy SHALL wait
on the gate's checks up to and including the production build: the typecheck,
the lint, the source checks and openspec validation, run by `scripts/gate.sh`
itself with `GATE_BUILD_ONLY=1`, so the deploy and the gate cannot disagree
about what those checks are. The build that runs there SHALL be the artifact
published.

#### Scenario: A commit that fails the fast checks does not reach the public URL

- **WHEN** a commit lands on `main` whose typecheck, lint, source checks or build
  fail
- **THEN** no deploy is published for that commit

### Requirement: The test suite runs beside the deploy and does not hold it back

The test suite SHALL run in CI beside the deploy, as the full `npm run gate`
in a workflow of its own, and a failure there SHALL mark the commit red
without holding back the deploy. A newer push SHALL NOT cancel a run of it in
progress: the local hooks leave the sweeps' wider boards to this run alone.

#### Scenario: The suite does not hold back the deploy

- **WHEN** a commit lands on `main`
- **THEN** it is published once the fast checks and the build pass, and the
  suite's result arrives afterwards

#### Scenario: A newer commit lands while the suite runs

- **WHEN** a second commit is pushed while the first one's suite is running
- **THEN** the first run finishes and reports, and the second waits its turn
- **AND** a third push replaces the second in the queue, so the tree is judged
  at most one run behind `main`

### Requirement: The publish is verified on the deployed origin

Verification SHALL be performed against the deployed origin, not against a
local build, for what fails silently there. A route SHALL load by its clean URL
(`/pegs` served from `pegs.html`): extensionless resolution is host behavior,
so it is checked and never assumed. The security headers SHALL be seen to
arrive, by inspecting the response and not inferred from `dist/_headers`
existing in the output.

#### Scenario: A puzzle route is reachable by its clean URL

- **WHEN** the deployed origin is asked for a puzzle route with no `.html`
  extension
- **THEN** the corresponding page is served

### Requirement: The service worker and the crawler files are verified on the deployed origin

On the deployed origin the service worker SHALL be seen to register and the app
to open with the network off, since registration is scope- and
`base`-sensitive and a local preview exercises neither. `sitemap.xml` SHALL be
seen to be present, with the `robots.txt` written beside it: the sitemap
plugin runs only when `VITE_CANONICAL_BASE_URL` is set, and without it the
build ships no sitemap and the committed default `robots.txt`, which nothing
visible reports.

#### Scenario: A deploy is built without the canonical URL

- **WHEN** the published build was made with `VITE_CANONICAL_BASE_URL` unset
- **THEN** the check of the deployed origin finds no `sitemap.xml`, which the
  build itself did not report

### Requirement: The game scope travels as one value beside the role toggle

The scope SHALL travel as a single value, `GATE_GAME_SCOPE`, honored only
beside `GATE_PRECOMMIT=1`, so it inherits that toggle's backstop. The name
filter that skips the cases and the helpers that narrow the assertions spanning
a sweep SHALL both be derived from it, so they cannot disagree about which
games ran. It SHALL have a value for no game at all, distinct from unset,
which is every game's. It SHALL list the engine's fixtures, together, where
their cases run.

#### Scenario: The scope is set without the role toggle

- **WHEN** a run has `GATE_GAME_SCOPE` set and `GATE_PRECOMMIT` unset
- **THEN** no case is skipped and no assertion is narrowed

#### Scenario: A commit stages no game

- **WHEN** the per-commit hook runs for a commit that stages no game's file
- **THEN** every case titled for a game is skipped, and reported as skipped

#### Scenario: A run about one game

- **WHEN** a commit stages one game's files alone, or a verdict on it is asked
- **THEN** the cases titled for a fixture are skipped with the other games'
- **BECAUSE** nothing in a game's own files can turn a fixture's case red

### Requirement: An assertion that reads across a sweep is narrowed with the sweep

An assertion that reads across a sweep SHALL be narrowed with the sweep. A
ledger compared against what the cases found SHALL be filtered to the games
that ran, so the touched game's entry is still held to its case. A floor over
the whole population that no subset can be expected to meet SHALL be skipped
on a narrowed run, unless a touched game could move it on its own; such a floor
SHALL be computed over the whole population without the narrowed work, so that
it still runs.

#### Scenario: A ledger is compared on a narrowed run

- **WHEN** the hook narrowed the run to one game, and a guard compares an
  exemption ledger against the games its cases found
- **THEN** the comparison is made over the ledger's entries for the games that
  ran
- **BECAUSE** skipping it would drop a check of the touched game's own entry,
  and making it whole would fail on every game whose case never ran

#### Scenario: A game drops out of a population no case can see

- **WHEN** a commit touching only one game removes that game's keypad, so it
  has no on-screen-key case left to fail
- **THEN** the floor on the number of games offering a keypad is still
  evaluated over every game, exactly as on an unnarrowed run
- **BECAUSE** that floor is read from the games without building a board, so
  narrowing the cases does not narrow it

### Requirement: A commit runs the per-game work of the games it stages

The per-commit hook SHALL run per-game work for the games whose directories
hold a staged path, and for each game whose code reaches one, and for no
other: the cases titled `<id>: …` in the cross-game guards. A staged test
file SHALL run with every game's cases, and every selected test not titled
for a game SHALL run, a fixture's cases among them where a staged path is code
outside the games. When no game reaches a staged path the hook SHALL NOT
narrow.

#### Scenario: A commit touches a module every guard reads itself

- **WHEN** the only staged path is the midend
- **THEN** the hook runs the tests that reach it with the cases of the games
  whose code reaches it
- **BECAUSE** a game has no file of its own for such a commit to stage

#### Scenario: A commit touches the engine and one game

- **WHEN** the staged paths are an engine module and Pearl's description
- **THEN** the hook runs Pearl's cases, the cases of the games that reach the
  module, and no other game's

#### Scenario: A fill-engine or compiler change that moves a snapshot

- **WHEN** a commit stages only a change to the fill engine or to the
  description compiler that alters what the capability surface records
- **THEN** the commit is refused by the capability-surface guard
- **BECAUSE** a compiled module reads what the compiler wrote, so the walk
  takes the compiler's inputs as read by every reader of a compiled module

#### Scenario: A commit stages a cross-game guard

- **WHEN** a staged path is a test file outside the game directories
- **THEN** that file runs with every game's cases
- **BECAUSE** it is what the author just wrote

### Requirement: The push runs what its commits left out, and nothing when they left nothing

A pre-push hook SHALL run the gate's fast checks and, of the tests its
commits can have broken, the guards outside the game directories that hold a
snapshot, with the cross-game cases of the games that reach a changed path,
and no build. Asked to (`GATE_PUSH_TESTS=1`), it SHALL run every such test and
the build, and nothing for a push of documentation alone. CI SHALL remain the
only run of the rest.

#### Scenario: A session's push carries a commit to the engine

- **WHEN** a push carries a commit that changed the midend
- **THEN** the hook runs the fast checks and the snapshot guards that read
  the midend, with every game's cases
- **AND** with `GATE_PUSH_TESTS=1` it runs every cross-game guard that reads it,
  with every game's cases, once however many commits the push carries

#### Scenario: A session's push carries only one game's commits

- **WHEN** every path a push changes lies in one game's directory and the push
  was asked to run tests
- **THEN** the hook runs no test
- **BECAUSE** each commit ran that game's cases and nothing else was at stake

### Requirement: A push is judged on the commits it carries

The pre-push hook's tests, where asked for, read the working tree, so the hook
SHALL refuse to run them over uncommitted changes to tracked files, and SHALL
run nothing for a push of a commit other than the one checked out.

#### Scenario: A push is made over uncommitted work

- **WHEN** a push that owes a test run and asked for it is made while a tracked
  file is modified
- **THEN** the hook fails and says to commit or stash the change
- **BECAUSE** a pass would be a verdict on code the push does not carry

### Requirement: A push's scope is the games that reach a changed path

A push's scope SHALL be the games that reach a changed path: a game whose
directory holds it, and a game whose own files' walk reaches it through
imports, globs or text imports. A test file outside the game directories whose
walk reaches a changed path without passing through a game directory SHALL run
with every game's cases, in a test run of its own, because the name filter is
one per run.

#### Scenario: A push changes an engine module some games use

- **WHEN** the changed path is an engine module that the Latin-square games
  import and no guard imports itself
- **THEN** the cross-game guards run the cases of the games that reach it and
  skip the rest
- **AND** a test file that imports the module itself runs with every game's
  cases
- **BECAUSE** a game that does not reach the module cannot have changed
  verdict, while a file that reads the module itself can fail in any case

### Requirement: A case skipped in a push is one its commits could not have turned red

A case a push skips SHALL be one its commits could not have turned red, which
needs both: the case's file reaches no changed path except through a game, and
every such game is in scope; and a case titled `<id>: …` depends on no game
but `<id>`, which holds because a game cannot import another game and no case
reads a second one on purpose. A case SHALL be recognized by that title and by
nothing else, so a guard that titles its cases otherwise is not narrowed, which
only costs time.

#### Scenario: A guard titles its cases another way

- **WHEN** a cross-game guard's per-game cases do not begin `<id>: `
- **THEN** none of them is skipped on a narrowed run

### Requirement: A change to comments alone selects the tests that read the text

A source file outside the game directories whose code tokens are the same
before and after a change SHALL select only the tests that read it as text.
The comparison SHALL be made on the parser's tokens and never by matching
comment syntax. A test file SHALL NOT be treated this way, since a comment in
one can instruct the runner. The import graph cannot say which path selected a
file, so it SHALL be consulted only when some path changed in more than its
comments.

#### Scenario: A comment is corrected in the registry

- **WHEN** a change to `src/engine/midend/registry.ts` alters a comment and no
  token of code
- **THEN** the guards that scan it as text are selected, and no guard that
  only imports it

#### Scenario: A comment marker sits inside a regular expression

- **WHEN** a change alters the text of a regular expression that contains `/*`
- **THEN** the change is treated as a change to code

### Requirement: No one test file sets the gate's wall clock

No test file in the gate, and no share of a file the suite spreads over the workers, SHALL take more than half a shard's run on the CI runner, so that the run's time follows the shard's total over the workers rather than one file's.

#### Scenario: The cross-game hint walks share the workers

- **WHEN** the gate runs on CI
- **THEN** no share of the hint-resume walk or of the hint-quality walk takes more than half its shard's run

#### Scenario: A spread sweep's census holds in every share

- **WHEN** a spread sweep closes over what its walk heard, such as a ledger of sentences a game still speaks
- **THEN** each share holds the games it walked to what it heard, and every game is walked by exactly one share
- **BECAUSE** no share can see another's walk, and a census over a share's own games is the same census the whole sweep made

### Requirement: The gate holds each test file to a cost budget

The gate SHALL record the CPU time each test file costs, a spread file's share counting as one file, scaled by the run's own time for a fixed workload. It SHALL name a file over its budget, and in CI the shards' mean over a shard's budget, and SHALL fail the run when one exceeds it by more than the error measured between runners, naming the cost, its budget and the treatments `docs/testing.md` gives. It SHALL judge CPU time, never wall time, in CI and in the local hooks alike.

#### Scenario: A file grows past its budget

- **WHEN** a commit adds boards to a cross-game sweep until its file costs more CPU time than its budget allows, the runners' error included
- **THEN** the gate fails on that file, naming its cost, its budget and the treatments for an expensive test
- **BECAUSE** a suite's cost is otherwise noticed only once it has slowed every session

#### Scenario: A slower runner runs a tree within its budget

- **WHEN** the same tree runs on a runner that takes half again as long for the fixed workload
- **THEN** its scaled costs stay within the error the gate allows, and the run passes, naming any cost over its budget
- **BECAUSE** GitHub's runners differ in speed, and a check that a tree passes on one runner and fails on the next is a coin toss, not a budget

#### Scenario: A busy machine runs a file within its budget

- **WHEN** a file whose work is within its budget runs on a machine so loaded that its wall time is several times its solo time
- **THEN** the budget check passes it
- **BECAUSE** CPU time measures the work, and wall time measures the machine's spare capacity

### Requirement: A hook's run is held to a ceiling

The commit hook and the push hook SHALL each price their plan, before running any test, from the CPU time its files cost in the last runs recorded on that machine, and SHALL run only what fits the hook's ceiling, naming what they leave out. What a commit leaves out SHALL be CI's, and a push's that is asked to run tests; what a push leaves out SHALL be CI's.

#### Scenario: A commit selects most of the suite

- **WHEN** a commit stages a path that selects every test file outside the games, and their recorded cost exceeds the commit hook's ceiling
- **THEN** the hook runs the cheapest of them that fit and names the dearest it left out
- **BECAUSE** a commit that waits minutes on tests it did not ask for is the cadence this budget exists to protect, and a plan that cannot be split must still be committable without bypassing the gate

#### Scenario: A commit stages dear test files of its own

- **WHEN** a game's commit stages test files whose cost exceeds the ceiling, and a cheap cross-game guard records that game's capabilities
- **THEN** the guard still runs, with the game's cases
- **BECAUSE** charged with the staged files the ceiling left nothing for the guards, and a capability the commit removed was found by CI on `main`

#### Scenario: A commit left files to the push

- **WHEN** a commit hook left files out, every commit of the push was a game's own, and the push was asked to run tests
- **THEN** the push runs its whole plan rather than nothing
- **BECAUSE** the commits' plans no longer show what they ran

### Requirement: The default suites walk one board of each kind, and the slow tier the rest

A cross-game sweep SHALL walk the same boards in the local hooks as in CI: a board of every params set it walks and of every value of every mode, tier and choice a game offers, as `gatePresets` returns them. What it leaves out SHALL be more of the same, run in the slow tier: a later board of one params set, a game's largest board, a plan's later steps. It SHALL NOT leave out the only board of a kind, and the call site SHALL say what the default amount walks.

#### Scenario: A sweep walks several boards of one params set

- **WHEN** a cross-game sweep's property is checked on four boards of each tier
- **THEN** the hooks and CI walk one of each, and the slow tier walks the four
- **BECAUSE** the first board catches a defect that shows on every board of the tier, and a heavy test useful for development stays in no default suite

#### Scenario: A mode is offered only on a game's largest preset

- **WHEN** a value of a boolean or choice setting appears on no preset but the largest
- **THEN** the default suites still walk a board with that value
- **BECAUSE** the lever takes off size, never a mode

### Requirement: The build configuration imports no game or engine code

The Vite configuration and its plugins SHALL NOT import a module under `src/games/` or `src/engine/` when the configuration loads. A plugin that needs the games SHALL load them when it renders, through a loader the dev server or the build provides, so that an edit to a game or the engine hot-reloads without restarting the dev server.

#### Scenario: An engine edit is a hot reload

- **WHEN** a file under `src/engine/` changes while the dev server runs
- **THEN** the server does not restart

#### Scenario: A help page in dev shows the current game code

- **WHEN** a game's controls change while the dev server runs and its help page is reloaded
- **THEN** the page shows the new controls

### Requirement: A description is YAML, validated against its schema

A description SHALL be a `*.description.yaml` file, read under YAML 1.2's core
schema and validated against `src/describe/description.schema.json` by the one
loader that `npm run describe`, the help build, the tests and the research
tools share. A description that fails SHALL fail the load, naming the file and
the field. Nothing the app bundles SHALL import the loader or its parsers.

#### Scenario: A formula is read as a map

- **WHEN** a technique's `conclude` is written unquoted on its own line as
  `forall c in cells: known(c)`, which YAML reads as a map
- **THEN** the load fails, naming the file and `/techniques/<n>/conclude`
  as not a string

#### Scenario: A word YAML 1.1 reads as a boolean

- **WHEN** a prose or formula field is the word `no`
- **THEN** it loads as the string `no`

### Requirement: A game's deep tier runs where the game is worked on, never in CI

A game's own cases SHALL hold each of its rules on at least one board in CI. What only adds confidence about that one game, such as more and larger boards, SHALL be its deep tier, asked for by the game's id. The deep tier SHALL run in a local hook whose scope names the game, in a run by hand and in the slow tier, and SHALL NOT run in CI. CI's time SHALL go to the engine's tests and to the cross-game guards' cases of every game.

#### Scenario: A commit stages a game

- **WHEN** a commit stages a change to one game
- **THEN** its hook runs that game's cases with their deep tier, and CI later runs them without it
- **BECAUSE** with dozens of games to come, a game's depth is the work of the session that works on that game, and CI's time is the engine's

#### Scenario: A push carries a change to shared code

- **WHEN** a push that was asked to run tests carries a change to the engine that a game's code reaches
- **THEN** the push runs that game's cases with their deep tier, up to the push's ceiling
- **BECAUSE** an engine change can break a game's deep property, and the push is the last run that will look for it

### Requirement: Only the compiled descriptions are generated into the source tree

Nothing the build reads SHALL be generated except what `npm run describe`
writes: the modules compiled from descriptions and the types generated from
the description's schema. The game catalog, the per-puzzle icons and the help
pages are committed. What `npm run describe` writes SHALL go into
`src/generated/`, which git ignores, and SHALL NOT be committed.

#### Scenario: No other artifact is generated into the source tree

- **WHEN** the repository is inspected after a build
- **THEN** `src/assets/` holds only committed files
- **AND** `src/generated/` is the only directory under `src/` that `.gitignore`
  names

### Requirement: Every command generates the compiled descriptions it reads

Every command that reads a compiled module SHALL generate the modules first,
so that none reports a missing or stale module, and a dev server SHALL
generate them again when a description changes.

#### Scenario: A fresh clone needs no step before a command

- **WHEN** a fresh clone runs `npm ci` and then `npm run typecheck`
- **THEN** the typecheck passes, with no command run between the two

#### Scenario: A description edited in a running dev server

- **WHEN** a description's technique is edited while the dev server runs
- **THEN** its module is compiled again and the game runs the edited
  technique, with no restart

### Requirement: A compiler change shows in a diff

The modules of a few descriptions SHALL be committed as samples that a test
compiles again, so that a change to the compiler shows its effect in the diff
of the commit that carries it.

#### Scenario: A compiler change fails the samples until they are written again

- **WHEN** the compiler is changed so that it emits different code
- **THEN** the samples' test fails until the samples are written again, and
  the commit that carries the change shows their diff

### Requirement: npm run describe holds a description's wordings to the render's rules

`npm run describe` SHALL check every form of every wording a description
states against the rules the render applies, read from the same lists: place
words and role words outside a reference, retired phrases, and references that
name no mark. It SHALL report every finding in one run, naming the file and
the wording, and SHALL fail on any.

#### Scenario: A place word in one form of an if

- **WHEN** a wording says "there" outside a reference in one form of an `if`
- **THEN** `npm run describe` fails, naming the wording and the word, though
  no board has spoken that form

### Requirement: The gate's fast checks run past a refusal on request

The repository SHALL provide `npm run fast-checks`, which runs the steps of
the gate's fast prefix, through the gate's own list, over what the working
tree changed, staged or not, and ends by naming every refusal with the command
that reproduces it. It SHALL first apply `npm run fix` and name each file that
wrote. The gate itself SHALL write nothing.

#### Scenario: A commit owes four cheap checks

- **WHEN** the working tree holds a British spelling, an unused export, an
  absence spelled `undefined` and a requirement over the validator's limit
- **THEN** one run names all four, each with its command, and exits nonzero

#### Scenario: An archive appends a requirement out of order

- **WHEN** the command runs after an archive that appended a game spec's
  requirement after a later subject
- **THEN** the spec is put in order, the file is named, and the subject check
  passes

#### Scenario: The gate meets the same refusals

- **WHEN** a commit carries those refusals
- **THEN** the gate names all four too, and writes nothing

### Requirement: A requirement over the validator's limit is named

The gate SHALL name each requirement of a main spec or an open change's delta
whose text is longer than `openspec validate --strict` accepts, by its file,
line and title, since the validator names it only by its index.

#### Scenario: An archive merges a long requirement

- **WHEN** an archive merges a requirement of 535 characters into a spec
- **THEN** the gate names that spec's file, the requirement's line and its
  title

### Requirement: npm run describe names a description it does not compile

`npm run describe` SHALL name each description with `steps` that it does not
compile, with the reason and the line to write (`techniques: []`), at
`--quiet` too, and without `--quiet` every other description it skips. A
game's `techniques: []` SHALL compile without `tiers`. A dev server
restarted by a schema edit SHALL take the new schema though a description
fails to compile, printing the failure.

#### Scenario: A game's techniques are cut

- **WHEN** a description with `steps` loses its `techniques` key
- **THEN** `npm run describe --quiet` names the file and says to write
  `techniques: []`

#### Scenario: A schema edit while a description fails

- **WHEN** the schema is edited while some description does not compile
- **THEN** the running dev server restarts, and its help pages read the new
  schema

### Requirement: The research tools' guards run in CI

The development tools under `research/` import `src/`, so a change there can
break them. Their quick guards, each file named `*.guard.test.ts`, SHALL run
in CI's gate workflow on every push, as a step of their own beside the gate,
and a source rule of the gate SHALL hold that step in the workflow. A commit
touching only `research/` keeps the documentation-only path, since the prefix's
typecheck compiles the tools before that shortcut.

#### Scenario: A compiler contract breaks a research tool

- **WHEN** a change to `src/describe/` makes the compiler refuse what a
  research tool builds
- **THEN** CI's research-guards step fails on the push that carries it

#### Scenario: The step is removed from the workflow

- **WHEN** the gate workflow no longer runs `npm run test:research-guards`
- **THEN** the gate's fast checks fail

### Requirement: A research run prints its progress as it goes

A research tool SHALL print each line of progress the moment it is reached,
through one helper that writes to the process's own stream, since vitest
holds `console` output until a file ends. Biome SHALL refuse `console` under
`research/`.

#### Scenario: A report runs for minutes

- **WHEN** a research report runs under vitest with its output piped
- **THEN** its lines appear as each is reached, not when the file ends

### Requirement: The commit hook tests what the commit carries

The commit hook SHALL refuse, before any check runs, a commit with a staged path whose working-tree copy differs from the staged one, or whose staged deletion is still on disk, or a test snapshot changed or untracked in the working tree and not staged, and SHALL name each such path. It SHALL NOT stash or otherwise rewrite the working tree. Any other unstaged change to a path the commit does not stage SHALL be named and SHALL NOT be refused.

#### Scenario: A file is fixed after it was staged

- **WHEN** a staged test file is edited again in the working tree and not restaged
- **THEN** the hook refuses the commit and names the file
- **BECAUSE** every check reads the working tree, so it would pass on a file the commit does not hold

#### Scenario: A rebaselined snapshot is left unstaged

- **WHEN** a snapshot was rewritten in the working tree and the commit does not stage it
- **THEN** the hook refuses the commit and names the snapshot
- **BECAUSE** the tests would pass against a baseline the commit does not carry, and CI then fails

#### Scenario: Another file has unstaged edits

- **WHEN** the commit stages one file and another tracked file has unstaged edits
- **THEN** the hook runs, and names the other file as read but not carried
- **BECAUSE** it may be another session's work, and refusing would block every commit beside it

### Requirement: CI runs the suite in shards

CI's gate SHALL run the test suite as shards, each a job on a runner of its own, and the fast checks, the build and the research tools' guards once. The shards together SHALL run every test file, and every share of a spread file, exactly once. The run SHALL conclude with one verdict, failing when any part fails. Each part SHALL be steps of the one gate script, and the shard count SHALL be written in one place.

#### Scenario: CI and a manual run run one gate

- **WHEN** CI runs the gate in parts and a developer runs `npm run gate` whole
- **THEN** both run the steps of `scripts/gate.sh`, the parts naming which of them a job runs
- **BECAUSE** two definitions of the gate would drift apart

#### Scenario: The catalog grows

- **WHEN** games are added until the shards' mean cost nears a shard's budget
- **THEN** the gate says so, and one more shard in the matrix restores the run's wall time
- **BECAUSE** the suite's cost grows with every game, and a run whose wall time is the whole suite's on one runner outgrows any limit set on it

#### Scenario: A spread file is sharded

- **WHEN** the suite runs in shards
- **THEN** each shard walks shares of its own of each spread file, and the shards together walk every share once
- **BECAUSE** a placement by file alone would put every share of a spread file in one shard, which would walk the sweep whole

### Requirement: A test is not deferred while it is the only cover of a configuration

Deferral to the opt-in tier, `npm run test:slow`, SHALL be reserved for cases
where the cost is board size and not configuration. A test SHALL NOT be deferred when it is the only
one covering some configuration: deferring the only board for a grid type
silently removes that grid type from every commit. The remaining coverage
SHALL be stated where the deferral is made.

#### Scenario: A sweep's largest board is deferred

- **WHEN** the largest board a game's sweep walks is moved to the opt-in tier
- **THEN** every mode, difficulty and grid type it carried is still asserted on
  every commit by the smaller boards, and that is stated at the call site
- **BECAUSE** a refactor that changes a solver's verdict must still move a board
  the gate checks

### Requirement: Two trees' cost is compared in instructions retired

The repository SHALL provide an on-demand command, `npm run compare-cost`, that walks and deals the same boards in a baseline tree and the working tree and reports, per game, the instructions each run retired net of its process's start-up, and their difference. Each run SHALL be of the tree bundled as the app bundles it. A comparison SHALL NOT be reported in wall time or CPU time, which move with the machine's load. The command SHALL NOT be part of the gate.

#### Scenario: A comparison on a loaded machine

- **WHEN** the command compares a tree with itself while other processes load the machine
- **THEN** each game's difference is within the spread the command reports for repeated runs of one tree, and does not grow with the load

#### Scenario: A machine without the counter

- **WHEN** the command runs where instructions retired cannot be read
- **THEN** it fails, saying so, and reports no figure in place of the count

#### Scenario: A born game against the hand-written one it replaced

- **WHEN** a born game is compared against the commit before it was born
- **THEN** neither tree's count holds a module runner's getter on a call between the compiled techniques and their runtime

### Requirement: A comparison reports the engine's own counts beside the instructions

Each game's line of a cost comparison SHALL also report, for each tree, the hint walk's steps and the technique firings it tried, so that a change in instructions can be read against a change in the work done.

#### Scenario: A walk that takes more steps

- **WHEN** the working tree's hint walk on the same boards takes more steps than the baseline's
- **THEN** the comparison shows both step counts on that game's line, whatever the instructions did

### Requirement: A comparison reads the boards from one list

A cost comparison SHALL load the same game IDs in both trees, dealt once at the baseline, and SHALL report a board either tree refuses to load by its ID, never dropping it silently.

#### Scenario: A board one tree refuses

- **WHEN** a board's ID loads at the baseline and the working tree refuses it
- **THEN** the comparison names that board as refused and counts it in neither tree's figures

### Requirement: The fast prefix names every refusal before it stops

The gate SHALL run every step of its fast prefix and report each refusal before it stops, and SHALL NOT start its heavy checks when any step of the prefix refused. Its refusal SHALL name `npm run fix`, which writes the fixes that have one right answer into the files the working tree changed and names each file it wrote.

#### Scenario: Two cheap refusals in one commit

- **WHEN** a staged change both fails formatting and leaves an unused export
- **THEN** one gate run names both refusals, and runs neither vitest nor the build

#### Scenario: A refusal a tool can mend

- **WHEN** the gate refuses a file biome would reformat
- **THEN** `npm run fix` reformats it and names it, and the next gate run passes that step

### Requirement: Some test files run in a hook whatever they cost

A selected file SHALL run whatever it costs, and SHALL NOT count against the hook's ceiling,
when no run has recorded it or the commit stages it. So SHALL a test that imports the list of
`Game`'s optional members, in a commit that changes more than comments where `Game` is
declared. These files SHALL be derived from the commit and from what each test imports, never
listed.

#### Scenario: A commit adds a member to `Game`

- **WHEN** a commit adds an optional member to `Game` that no help page accounts for, and the
  files it selects cost more than the ceiling
- **THEN** the commit hook fails on that member

### Requirement: The compiler refuses an ill-formed callout

`npm run describe` SHALL compile each callout to a finder that gives what it marks at its first binding that holds, and SHALL refuse one whose formulas name anything the description does not have, whose mark is not a set of elements, whose words name a mark it does not state, or which states a mark no words name. A callout's words SHALL be literal words and references of one form, each of which reads without its mark.

#### Scenario: Words that need the board beside them

- **WHEN** a callout says "{outline number: this number} counts its mines"
- **THEN** `npm run describe` fails, since the help page says the words with no mark beside them

#### Scenario: A mark nothing names

- **WHEN** a callout marks stripes that no reference of its words names
- **THEN** `npm run describe` fails, naming the callout and the mark

### Requirement: A callout may be a variation's alone

A callout that names a variation in `on`, or a ruleset that a size gives by its
choice's name, SHALL be found only on boards with it. The compiler SHALL refuse an
`on` that is neither.

#### Scenario: A cage on a board without cages

- **WHEN** Solo's example is a board without Killer
- **THEN** the callout for a cage, stated `on: Killer`, is not among its callouts

#### Scenario: A ruleset's part

- **WHEN** a Knots board of the ruleset Take out is solved
- **THEN** the callout for sockets, stated `on: Plugs`, is not among its callouts

#### Scenario: A variation the game does not have

- **WHEN** a callout's `on` names no variation or ruleset of its description
- **THEN** `npm run describe` fails, naming the callout and what it is on

### Requirement: A change's own functions are held under the ceiling

A function a commit or push writes SHALL score at most 25 in cognitive complexity, and a function it edits SHALL score no more than it did at the base. A function is known across the two versions by its name, or by its header line where that declares none, so one moved between files keeps its score and a renamed one is new. A gate step holds this over the change's files; CI's whole-tree run holds the ceiling alone.

#### Scenario: a commit writes a function above 25

- **WHEN** a commit adds a function scoring 26 or more, under the ceiling
- **THEN** the gate fails, and the function is split along a part it names

#### Scenario: a commit edits a function above 25

- **WHEN** a commit edits a function that already scores above 25
- **THEN** the gate passes while its score does not rise, and fails when it
  does

### Requirement: Function length and parameter count are held by the same ratchet

Biome's `noExcessiveLinesPerFunction` and `useMaxParams` SHALL run in the gate with caps that, like the complexity ceiling, equal the tree's highest unsuppressed value and are lowered in the commit that lowers it. Their targets are 80 lines and 6 parameters. Test files are outside the length rule: a `describe` callback is a list of cases, and its length says nothing about a function's shape.

#### Scenario: a function gains a seventh parameter after the target is reached

- **WHEN** the parameter cap is at its target and a function is given a
  seventh parameter
- **THEN** the gate fails, and the parameters are gathered into an options
  object or the function is split

### Requirement: A change's own functions are held to 40 lines

A function a change writes SHALL be at most 40 lines, and one it edits SHALL be no longer than it was, checked over the change's files as its functions' complexity is. Test files are outside this rule, as they are outside the length cap.

#### Scenario: a commit writes a function of 60 lines

- **WHEN** a commit adds a non-test function of 60 lines, under the tree's length cap
- **THEN** the gate fails, naming the function, and the function is split

### Requirement: A description's errors name their file, line and column, all of them in one run

`npm run describe` and the dev server SHALL report each schema, formula and compile error of a description at its `file:line:col` in the description as written, following a node the loader moved back to where it was written. An error that nothing places in the file SHALL name the file and no line. One run SHALL report the errors of every description and of every technique in it, and SHALL write no module for a description with an error.

#### Scenario: An error in a technique placed as a kind of rule

- **WHEN** a technique written as a placement of a kind of rule fails to compile
- **THEN** the error names the line of the placement, not of the kind

#### Scenario: Two descriptions are broken

- **WHEN** two descriptions each have an error
- **THEN** one run reports both, and fails

### Requirement: A compiled module names the description line of each block

A module compiled from a description SHALL carry, before each technique, each statement of the rules and each move and claim, a line comment naming the description's file and line and the formula as written, and the same for each definition it reads, so that no text of a description ends a comment.

#### Scenario: A stack trace in a compiled technique

- **WHEN** a compiled technique throws during a hint
- **THEN** the comment above the frame's block names the description line it came from

#### Scenario: A description's text would end a comment

- **WHEN** a formula or a sentence holds `*/`
- **THEN** the compiled module still type-checks

### Requirement: A rule about the shape of our own source is a lint rule

A rule about our own source's syntax that a pattern over one file can state
SHALL be a Biome plugin rule, so the editor reports it. A rule about syntax
across files SHALL be an entry in one node runner in the gate's fast prefix,
which reports what each rule read and is floored. A test SHALL NOT read
source as text to assert its syntax alone: it does so only beside something it
runs, such as a population taken from the registry or a compiled module.

#### Scenario: A test file mocks a module

- **WHEN** a test file calls `vi.mock`
- **THEN** the editor's Biome diagnostics name the call, and `biome ci .` fails
  the gate

#### Scenario: A guard needs a set across files

- **WHEN** a rule holds one spelling across every game's source
- **THEN** it is an entry in the runner's table, not a vitest file

### Requirement: npm run describe names what an edit leaves undone

`npm run describe` SHALL name each technique and dead-end claim with no
soundness verdict for what it reads now, with the command that checks them,
and each verdict in `soundness.json` that no technique or claim reads any
more, and SHALL warn of a binder over the whole board that keeps only
elements near another, naming the local binder. `compile.test.ts` SHALL fail
on a verdict no technique or claim reads.

#### Scenario: A definition is added

- **WHEN** a `define` is added to a description, changing every technique's
  fingerprint
- **THEN** `npm run describe` lists those techniques and the
  `CHECK_GAMES=<game>` command that checks them

#### Scenario: A technique is renamed or dropped

- **WHEN** a description renames or drops a technique that has a verdict
- **THEN** `npm run describe` names the verdict left behind
- **AND** `compile.test.ts` fails until it is deleted

### Requirement: The selector's walk reads every module's globs, and the games through their index

The walk SHALL follow imports and SHALL read the `import.meta.glob` calls of
every module it visits, not only of the test file. A guard that reads source
through a helper reads what the helper's glob matches, and a scan of the test
file alone cannot see it. A glob that imports modules SHALL be followed into
every file its base can match, as an import of each, where each is a script
or JSON; otherwise it SHALL reach everything.

#### Scenario: A guard reads source through a helper

- **WHEN** an engine module is staged, and a guard reads engine source only
  through a helper module's glob
- **THEN** the guard is selected
- **BECAUSE** the helper's glob is read by every file that imports the helper,
  and a selector that read only the test file's own globs would skip it

#### Scenario: A test loads the games through their index

- **WHEN** a game's module is staged, and a test imports
  `src/generated/games.ts`, which loads every game
- **THEN** the test is selected
- **AND** a test that imports only the app's catalog, whose entries import
  no game's module, is not selected for it

### Requirement: A walk cut at the games reads their index as the games

The collection's generated indexes (the module that loads every game, and the
catalog) SHALL be read as reading the games: a walk cut at the games reaches
them, and not the compiler that writes them.

#### Scenario: The compiler changes

- **WHEN** a push changes a module of the compiler
- **THEN** a guard that reaches the games only through their index runs
  narrowed to the games the compiler builds, not whole

### Requirement: Each precached file carries its digest and a name that says which file it is

The build SHALL write each precached file's digest to `precache-size.json`,
never into the precache manifest, and no two precached files SHALL share a
name less its hash; the build SHALL fail otherwise. An update finds a file's
cached predecessor by that name, and keeps a rebuilt file only when it
matches the digest. A downloaded file is not checked against it, since a host
may alter a page in passing.

#### Scenario: Two chunks share a name

- **WHEN** the build emits two precached files whose names differ only in
  their hashes
- **THEN** the build fails, naming both files

#### Scenario: The host alters a page

- **WHEN** the host serves a page with other bytes than the build wrote, as
  Cloudflare does when it rewrites an `http://` link to `https://`
- **THEN** an offline download stores the page as served and completes

### Requirement: A push that changes the offline updater runs the offline smoke

The pre-push hook SHALL run `npm run offline-smoke` when the push changes a
file that the updater's roots, declared in the smoke, reach by import, and
SHALL fail when it fails. It SHALL refuse to run it over uncommitted changes,
and on any doubt about the reach it SHALL run it. CI does not run it.

#### Scenario: A push changes the service worker

- **WHEN** a push carries a commit that changed `src/sw.ts`
- **THEN** the hook runs the offline smoke, and the push fails if it does

#### Scenario: A push changes only a game

- **WHEN** every path a push changes lies in one game's directory
- **THEN** the hook does not run the offline smoke

### Requirement: The hint sweeps run over the games a change reaches

`npm run test:hint-sweeps` SHALL walk the hints of the games whose code
reaches a path changed since the last push, committed or not, and SHALL name
them. Where a sweep reads a changed path that no game does, it SHALL walk
every game. It SHALL take games by name, and every game on asking.

#### Scenario: A planner changes

- **WHEN** the only changed path is a planner of the position board
- **THEN** the sweeps walk the games built on that board and no fill game

#### Scenario: The midend changes

- **WHEN** a changed path is the midend, which no game reads
- **THEN** the sweeps walk every game

### Requirement: A commit can be gated beside the work

The repository SHALL provide a command that commits what is staged from a worktree of its own, through the ordinary commit hook, and moves the main tree's branch onto the commit once the gate has passed it. It SHALL rewrite no file and no index entry of the main tree in doing so. It SHALL move the branch only from the commit the run began on, and only to a commit whose tree the gate recorded as passed. It SHALL drop and narrow no check.

#### Scenario: Files are edited while the gate runs

- **WHEN** a file the commit carries is edited again, and another is staged, before the gate has passed
- **THEN** the commit lands without either, the first stays an unstaged edit and the second stays staged

#### Scenario: The branch moved

- **WHEN** another commit reached the branch while the gate ran
- **THEN** the branch is left where it is and the command says so

#### Scenario: The hook ran no gate

- **WHEN** the commit was made and the hook recorded no passed tree, or another one
- **THEN** the commit is not landed

#### Scenario: The run is interrupted

- **WHEN** the command is told to stop while the gate runs
- **THEN** the gate it started stops too, and the main tree is as it was

### Requirement: A fix made beside the work is carried back

Where the gate refuses such a commit, the command SHALL stage in the main tree a fix made in the worktree, without the later edits to the same files, and SHALL bring it into the working copies under those edits. Where the two meet, it SHALL name the file and leave the merge to be finished there. It SHALL NOT start another run over a fix that was not carried back.

#### Scenario: The fixed file has later edits

- **WHEN** a file was edited in the main tree after it was sent, and the fix changes other lines of it
- **THEN** the fix alone is staged, and the working copy holds the fix and the later edits

### Requirement: Runs beside the work take turns

One run SHALL use the worktree at a time, and one more MAY wait for it. Where the commit a run waited for did not land, a waiting commit SHALL NOT land, since what was staged for it holds the first one's changes, and a waiting push SHALL NOT push, since it was asked to carry that commit.

#### Scenario: The first commit is refused

- **WHEN** a second commit or a push waits and the gate refuses the first
- **THEN** the waiting run stops and says why
