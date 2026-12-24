## MODIFIED Requirements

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
