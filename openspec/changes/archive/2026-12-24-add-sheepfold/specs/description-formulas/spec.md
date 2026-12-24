## ADDED Requirements

### Requirement: Functions of a tiling's faces

On a tiling, `way_out(f)` SHALL be the edges crossed on one fixed shortest way
from the face `f` to the outside, so that where every dot has an even number of
the edges `E`, `f` lies inside them exactly where `way_out(f)` holds an odd
number of them. `joined_faces(f, E)` SHALL be `f` and the faces reached from it
across the edges `E`.

#### Scenario: A face at the rim

- **WHEN** `way_out(f)` is read of a face with an edge on the tiling's rim
- **THEN** it holds one edge, on the rim

#### Scenario: A way through no edge

- **WHEN** `joined_faces(f, {})` is read
- **THEN** it holds `f` alone
