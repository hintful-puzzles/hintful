## ADDED Requirements

### Requirement: The help of a group states every game's rule on every page

Where games are listed as rulesets of another, each SHALL keep its help page, with
its own rules, controls and hints, and each page SHALL carry a generated list of
the group's rulesets: each by its name and its rule, the others' names linking to
their pages.

#### Scenario: A player reads one ruleset's page

- **WHEN** the help of Mikado's Ropes is opened
- **THEN** its Game modes list Sticks, linked to its page, and Ropes, each with its
  rule
- **AND** the card shown on a first open holds the rules of Ropes alone

## MODIFIED Requirements

### Requirement: A game's help page has one skeleton, which its renderer writes

A game's page SHALL be rendered from its description's help fields in one
order: its name as its title; `rules`, unheaded; a group's `## Game modes`; `controls` under
`## Controls`; `callouts` under `## On a solved board`; each of `sections`
under its own heading; `origins`; `hints` under `## Hints`; and
`## <Name> parameters` last. Every `#` and `##` heading SHALL be the
renderer's, and a prose field that writes one SHALL fail the load, naming the
file and the field.

#### Scenario: A prose field writes a section heading

- **WHEN** a description's `controls` holds a line `## Keyboard`
- **THEN** rendering the page fails, naming the description and `controls`
- **AND** a `### Keyboard` line is the section's own and renders

#### Scenario: A description-only commit runs the guard

- **WHEN** a commit stages only a game's description
- **THEN** the pre-commit hook selects the help-coverage guard, because the
  test selector reaches a description through the help pages' glob

### Requirement: The All-the-puzzles table is generated from the catalog

The table on `help/puzzles.md` SHALL be built from the catalog at build time:
one row per game with a card of its own, sorted by name, with its link, its help link, and
the puzzles it and the games listed as its rulesets are similar to, from the
catalog's `similar` field.

#### Scenario: A new game is on the page by being cataloged

- **WHEN** a game is added to the catalog
- **THEN** the All-the-puzzles page lists it, with no edit to `help/puzzles.md`
