## MODIFIED Requirements

### Requirement: The header and the page titles speak for the product

The header and the page titles SHALL describe the product and SHALL name no
other project. The front page's header and title SHALL show the product name
with the tagline from `src/project-identity.ts`. The lineage SHALL be credited
in the About dialog's credits: a header that names a predecessor presents the app as that
predecessor's.

#### Scenario: The header speaks for the product

- **WHEN** a player reads the front page's header or its title
- **THEN** it shows the product name and the tagline
- **AND** it names no other project or person

#### Scenario: A puzzle's page title

- **WHEN** a player reads the title of a puzzle's page
- **THEN** it shows the puzzle and the product name
- **AND** it names no other project or person

### Requirement: The app presents its own authorship and its lineage in order

The player-facing surfaces SHALL present this project as **maintained by** Yoni
Lavi, and never "by": the puzzles are other people's designs. They SHALL say
that the code is written by AI agents under the maintainer's direction. The
About dialog's credits SHALL name the lineage in order: Simon Tatham's Portable
Puzzle Collection, Lennard Sprong's `puzzles-unreleased` additions, Mike
Edmunds' `puzzles-web` PWA shell.

#### Scenario: The About dialog names the author and the lineage

- **WHEN** a player opens the About dialog
- **THEN** the project is presented as maintained by Yoni Lavi
- **AND** its code is said to be written by AI agents
- **AND** Simon Tatham, Lennard Sprong and Mike Edmunds are each credited, in
  that order

## REMOVED Requirements

### Requirement: The description says this version is a native TypeScript implementation

**Reason**: It described the app by the collection it was ported from.

**Migration**: "The description speaks of this app".

## ADDED Requirements

### Requirement: The description speaks of this app

The About dialog's opening and the help's front page SHALL describe the app by
what it does, SHALL NOT describe it as a version of another project, and SHALL
point to the credits for whose work it is built on.

#### Scenario: A player reads what the app is

- **WHEN** a player opens the About dialog
- **THEN** its opening names no other puzzle project, and no person but the
  maintainer
- **AND** it says the makers of the earlier collections are thanked in the credits
