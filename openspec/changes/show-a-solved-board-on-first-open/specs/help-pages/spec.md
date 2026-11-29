## MODIFIED Requirements

### Requirement: A game's help page has one skeleton, which its renderer writes

A game's page SHALL be rendered from its description's help fields in one
order: the catalog's name as its title; `rules`, unheaded; `controls` under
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

## ADDED Requirements

### Requirement: The help page and the example say a callout in the same words

A callout SHALL be stated once, in its game's description, as where its part is, what it marks and its words. The help page SHALL say the same sentence as the example view, its references as plain text. On a finished example of every board of the gate's slice, each callout a description states SHALL be found, but one stated for a variation's boards alone, which SHALL be found on at least one board of the slice, and each reference of its words SHALL change the frame the game draws.

#### Scenario: A callout the game does not draw

- **WHEN** a callout marks elements in a role its game's renderer does not paint
- **THEN** the play-out guard fails, naming the board, the sentence and the reference

#### Scenario: A callout for a variation that no board shows

- **WHEN** a callout stated for Killer boards binds on none of the slice's boards
- **THEN** the play-out guard fails, naming the sentence

#### Scenario: A game that does not hand its callouts to the engine

- **WHEN** a description states a callout and its game declares no `callouts`
- **THEN** the play-out guard fails, since it reads what is owed from the description
