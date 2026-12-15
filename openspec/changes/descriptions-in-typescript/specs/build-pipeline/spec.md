## REMOVED Requirements

### Requirement: A description is YAML, validated against its schema

**Reason**: A description is a TypeScript module now, and its shape is the
language module's types. Its scenarios (a formula YAML reads as a map, a word
YAML 1.1 reads as a boolean) cannot arise.
**Migration**: "A description is a TypeScript module that builds one tree".

### Requirement: npm run describe names a description it does not compile

**Reason**: It named the schema, which is gone, and its scenario of a schema
edit cannot arise.
**Migration**: "npm run describe names each description it skips, through a
language edit too".

## MODIFIED Requirements

### Requirement: Only the compiled descriptions are generated into the source tree

Nothing the build reads SHALL be generated except what `npm run describe`
writes: the modules compiled from descriptions. The game catalog, the
per-puzzle icons and the help pages are committed. What `npm run describe`
writes SHALL go into `src/generated/`, which git ignores, and SHALL NOT be
committed.

#### Scenario: No other artifact is generated into the source tree

- **WHEN** the repository is inspected after a build
- **THEN** `src/assets/` holds only committed files
- **AND** `src/generated/` is the only directory under `src/` that `.gitignore`
  names

## ADDED Requirements

### Requirement: A description is a TypeScript module that builds one tree

A description SHALL be a `*.description.ts` module whose statements are only imports from the language module, constants bound to the language's expressions or to expression-bodied lambdas, and one default export built with `game()`. A check SHALL fail any other statement, and any JavaScript operator, conditional or statement applied to a value of a language type. Nothing the app bundles SHALL import a description or the compiler.

#### Scenario: A comparison written with a JavaScript operator

- **WHEN** a description filters cells with `(i) => i !== o`, which would
  evaluate to `true` once, at build time
- **THEN** the check fails, naming the file and line

#### Scenario: A helper with a statement body

- **WHEN** a description binds a lambda whose body is a block with an `if`
- **THEN** the check fails, naming the file and line

### Requirement: npm run describe names each description it skips, through a language edit too

`npm run describe` SHALL name each description with `steps` that it does not
compile, with the reason and what to write (`techniques: []`), at `--quiet`
too, and without `--quiet` every other description it skips. A game's
`techniques: []` SHALL compile without `tiers`. A dev server restarted by an
edit to the language module SHALL take the new language though a description
fails to compile, printing the failure.

#### Scenario: A game's techniques are cut

- **WHEN** a description with `steps` loses its `techniques` key
- **THEN** `npm run describe --quiet` names the file and says to write
  `techniques: []`

#### Scenario: A language edit while a description fails

- **WHEN** the language module is edited while some description does not
  compile
- **THEN** the running dev server restarts, and its help pages read the new
  language

### Requirement: A description's errors name their file, line and column, all of them in one run

`npm run describe` and the dev server SHALL report each compile error of a description at the `file:line:col` of the builder call it is about, and an error in a technique a kind of rule expands at the line of the kind's placement. One run SHALL report the errors of every description and of every technique in it, and SHALL write no module for a description with an error.

#### Scenario: Two descriptions are broken

- **WHEN** two descriptions each have an error
- **THEN** one run reports both, and fails

### Requirement: A compiled module names the description line of each block

A module compiled from a description SHALL carry, before each technique, each statement of the rules and each definition, a comment naming the description's file and line and printing the formula in the notation.

#### Scenario: A stack trace in a compiled technique

- **WHEN** a compiled technique throws during a hint
- **THEN** the comment above the frame's block names the description line it
  came from

### Requirement: A description's tree is plain data

The tree a description builds SHALL hold no function and no class instance, SHALL carry the version of the language it is written in, and SHALL compile to the same module after a round trip through JSON, so that a tree can be stored and read as data.

#### Scenario: A builder keeps a closure in the tree

- **WHEN** a builder stores the lambda it was given instead of the tree the
  lambda returns
- **THEN** the round trip loses it, and the check names the description

### Requirement: The compiler runs anywhere and escapes what it copies

The compiler and the notation's printer SHALL import nothing that runs only under Node. Generated code SHALL carry text taken from a tree only through one escaping function, for comments and for strings alike.

#### Scenario: A name that would end a comment

- **WHEN** a description's name or sentence holds `*/`, a backtick or `${`
- **THEN** the compiled module still type-checks and prints the text as
  written
