## MODIFIED Requirements

### Requirement: Layered top-level LICENSE.md

The top-level `LICENSE.md` file SHALL credit, in chronological order, the layers
of contribution to this codebase: Simon Tatham and the upstream Portable Puzzle
Collection contributors; Lennard Sprong (x-sheep), for the `puzzles-unreleased`
puzzles that games here are ported from; Mike Edmunds, for the puzzles-web PWA
shell this project forks from; and Yoni Lavi, for
this project's engine, games and hints, with the open-ended year range `2025-`.

#### Scenario: Every lineage layer credited

- **WHEN** a reader opens the top-level `LICENSE.md`
- **THEN** the file contains a copyright line for Simon Tatham + upstream
  contributors
- **AND** a copyright line for Lennard Sprong covering the `puzzles-unreleased`
  games
- **AND** a copyright line for Mike Edmunds
- **AND** a copyright line for Yoni Lavi
