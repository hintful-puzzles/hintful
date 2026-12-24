## MODIFIED Requirements

### Requirement: A board of hooked ropes moves without a jump

A move, an undo and a dragged end let go of where it has no move SHALL each be
shown as a glide from what the screen shows, which rope lies over shown at every
crossing on the way. A move SHALL carry its end, or take its rope out, with
every other rope as it lay, and only then bring all to rest; an undo the other
way round. A dragged end SHALL lie over everything with its stretch alone, the
rest of its rope as it lay. Nothing SHALL mark a rope that is free.

#### Scenario: An end let go of between holes

- **WHEN** a dragged end is let go of where no hole takes it
- **THEN** it glides back to its own hole from there

#### Scenario: A rope let go

- **WHEN** a hint's move carries an end off a rope it holds bent
- **THEN** that rope stays bent until the end is at its hole, and then
  straightens
