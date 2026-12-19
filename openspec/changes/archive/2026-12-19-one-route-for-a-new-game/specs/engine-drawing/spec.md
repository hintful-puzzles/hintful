## MODIFIED Requirements

### Requirement: A per-cell overlay reaches the render cache through the shared sidecar

A per-cell overlay a game hands its cell painter beside the tile value, the
hint overlay and the mistake overlay alike, SHALL reach the render cache
through the shared overlay sidecar (`engine/render/overlay-sidecar.ts`) and not
through a per-game re-derivation of the repack, stale and commit steps. An
overlay folded into the tile value is in the cache key already and needs no
sidecar.

#### Scenario: A mistake overlay reaches the cache the same way the hint overlay does

- **WHEN** a game paints a per-cell mistake overlay (the `findMistakes`
  highlight) handed to the painter beside tiles whose values are otherwise
  unchanged
- **THEN** the overlay is carried by the shared overlay sidecar (packed per
  frame, stale-compared in the cache-miss test, committed after draw), so a
  Check & Save on an already-drawn board repaints the flagged cells

#### Scenario: A mistake flag folded into the tile value

- **WHEN** a game sets a bit of the tile value for a flagged cell
- **THEN** the cell's key changes with the flag and the cell repaints, and the
  game keeps no sidecar for that overlay
