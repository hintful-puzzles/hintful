## ADDED Requirements

### Requirement: The engine colors a division's regions with one walk

`src/engine/generate/region-fill.ts` SHALL give each region a fill number below the
count asked for, such that two regions sharing a side never take the same
one, or report that there is none. The walk SHALL ask its caller which of
the regions tied for fewest fills left goes next and in what order its fills
are tried, once each at every step, so that a caller's choices fall in a
fixed order.

#### Scenario: Two regions share a side

- **WHEN** a division is colored from four or more fills
- **THEN** no two regions that share a side have the same fill

#### Scenario: A renderer colors the same board the same way

- **WHEN** a board's regions are colored twice for drawing
- **THEN** each region takes the same fill both times, the walk having asked
  the same questions in the same order

#### Scenario: No coloring exists

- **WHEN** three regions each share a side with the other two and two fills
  are asked for
- **THEN** the walk reports that there is none

## REMOVED Requirements

### Requirement: The engine colors the regions of a division with one walk

**Reason**: One of its scenarios was the hand-written Map's generator, which
is gone: a born Map's answer is dealt by the fill engine's build. Replaced by
"The engine colors a division's regions with one walk".

**Migration**: None.
