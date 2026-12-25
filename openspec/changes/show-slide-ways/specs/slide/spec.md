## ADDED Requirements

### Requirement: Look: A block that slides one way shows it

Under Lengthwise each block that can slide SHALL carry a double arrow along
the way it slides, the key block included, at rest and in the hand, whether or
not it has room to move. In any direction no block SHALL carry one. The arrow
SHALL be a shade of its block, so the blocks but the key one stay neutral, and
SHALL leave a hint's marks readable.

#### Scenario: A bent block

- **WHEN** a Lengthwise board holds a block three squares wide and two tall
- **THEN** a double arrow lies along its three squares in a row

#### Scenario: A block in any direction

- **WHEN** a board of the "Any direction" ruleset is drawn
- **THEN** no block carries an arrow

## MODIFIED Requirements

### Requirement: Params: A Slide board too large to search is refused, dealt or loaded

Slide SHALL refuse a board of more than 48 squares in any direction, or 90
under Lengthwise, whether it is to be dealt or arrives with its description:
its search is an exhaustive breadth-first one
whose memory grows explosively with board area and, past the bound, exhausts
the heap rather than merely running slowly. The measurements that set the
bound SHALL be recorded with it.

#### Scenario: A board too large to generate is rejected with a reason

- **WHEN** parameters whose cell count exceeds the documented bound are validated
- **THEN** they are rejected with a message the custom-parameters dialog can show,
  rather than being accepted and then exhausting memory during generation

#### Scenario: A 7 by 7 board is refused with its description in hand

- **WHEN** a game ID opens with `7x7m25`, which is `6x7m25` one column wider,
  and carries a description
- **THEN** it is refused with "Any direction: the number of squares must be
  at most 48."
