## ADDED Requirements

### Requirement: Rules: In Plugs every plug goes to a socket of its rope

Under the ruleset Plugs each rope SHALL have two sockets of its own among the
holes, and either of its ends SHALL fit either. An end MAY rest in any empty
hole, another rope's socket included. No rope SHALL be taken out. The board
SHALL be solved when every end is in a socket of its rope and no two ropes
cross.

#### Scenario: Every plug home and two ropes hooked

- **WHEN** every end is in a socket of its rope and two ropes still cross
- **THEN** the board is not solved

#### Scenario: A plug in another rope's socket

- **WHEN** an end is carried to an empty socket of another rope
- **THEN** the move is made, and the board is not solved while it stays there

### Requirement: Rules: A fixed end cannot be moved

With the modifier Fixed ends, one end of some of the ropes, or of all, SHALL be
fixed, and no move SHALL carry it. In Plugs a fixed end SHALL be in a socket of
its rope. Under the other ruleset a rope with a fixed end SHALL be taken out
where it is free, as any other.

#### Scenario: A fixed end dragged

- **WHEN** the player drags a fixed end to an empty hole
- **THEN** the board does not change

#### Scenario: A free rope with a fixed end

- **WHEN** a rope with a fixed end lies under none, and is tapped
- **THEN** it is taken out

### Requirement: Description: A board of neither setting is written as before

An ID with no ruleset and no fixed ends named SHALL be a board whose ropes are
all taken out, with every end free to move, and SHALL be written without either.

#### Scenario: An ID from before the rulesets

- **WHEN** `4x5r3:0-3:200.225;12-15:200.180;16-19/10` is loaded and written
- **THEN** it is the same ID, and its ropes are taken out when free

### Requirement: Generation: A dealt board is one its hint finishes

Under either ruleset, and with any ends fixed, a dealt board SHALL be one the
search finishes from the start by moves of the ends that are free to move.

#### Scenario: Every rope with a fixed end

- **WHEN** a board is dealt with an end of every rope fixed
- **THEN** a hint is given on it, and moves no fixed end

### Requirement: Look: Sockets and fixed ends are told apart without color

Each rope of Plugs SHALL have a symbol, on both its ends and at both its
sockets, that no other rope on the board has. A fixed end SHALL differ from one
that moves by its shape.

#### Scenario: A board seen without color

- **WHEN** a board of Plugs with fixed ends is shown in shades of gray
- **THEN** each end's sockets, and which ends are fixed, can still be told
