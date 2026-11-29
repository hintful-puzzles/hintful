## ADDED Requirements

### Requirement: A declaring game's arrows may make its move

A `targetVerbs` declaration SHALL admit arrow keys that act: for each arrow, a
target the state gives, or none, with the words the help uses. An arrow SHALL
then make the left button's verb at its target, the select keys SHALL do
nothing, and the game's `Ui` SHALL hold no cursor. The generated Controls
paragraph SHALL say what the arrows do in place of moving a cursor. Only a
game whose one verb is the left button's SHALL declare them.

#### Scenario: An arrow makes the click's move

- **WHEN** an arrow is pressed in a game whose arrows act, and the state gives
  it a target
- **THEN** the move is the one a left-click on that target makes

#### Scenario: An arrow with no target

- **WHEN** the state gives the pressed arrow no target, as where it would be
  off the board
- **THEN** no move is made and nothing is repainted

### Requirement: An arrow that acts is held to a press at its target

A cross-game guard SHALL hold every game whose arrows act to its declaration.
On each board of a walk by the arrows, each arrow SHALL leave the board a
left-click at its target leaves, or the board as it was where it has none, and
no select key SHALL change the board. Every arrow SHALL act on some board of
the walk.

#### Scenario: An arrow acting on another arrow's target fails

- **WHEN** an arrow in a game whose arrows act makes the move of a press at
  the target another arrow has
- **THEN** the guard fails for that game

## MODIFIED Requirements

### Requirement: A declared verb is held to what its buttons and keys do

A cross-game guard SHALL hold a `targetVerbs` declaration to the behavior: for
every declaring game whose arrows move a cursor, at every position they reach
where a shown cursor rests on a target, a select key SHALL leave the board its
button leaves when pressed at that target's `pointAt`, since the generated
paragraph says a key acts on the square under the cursor. A position resting
on no target belongs to an arm and is walked through without being pressed at.

#### Scenario: Enter does what the click does

- **WHEN** a declaring game whose arrows move a cursor is probed from its
  opening position
- **THEN** at every reachable cursor position resting on a target, Enter
  leaves the board a left-click at that target's `pointAt` leaves, and Space
  that of the right-click, or of the left-click when there is no right verb

#### Scenario: A key acting beside the cursor fails

- **WHEN** a declaring game's key applies its verb to a target next to the
  one under the cursor
- **THEN** the guard fails, though a press on that neighbor leaves the same
  board

#### Scenario: A key-only verb reaches the board

- **WHEN** a declaring game has a verb reached only by keys
- **THEN** each of its keys changes some board from a primed position, and at
  every position leaves a board its pointer route, pressed at the same target,
  passes through, or the guard fails

### Requirement: The engine owns a declaring game's press and select keys

For every `targetVerbs` game the engine SHALL own that: a press of a button
with a verb parks any cursor, hidden, on its target, and where the model
applies nothing repaints only if it hid a shown one. Unless its arrows act,
Enter applies the left-click verb, Space the right-click verb or, for want of
one, the left-click, and a verb's own keys that verb, key-only verbs included;
each on a hidden cursor only shows it. Space SHALL NOT be bound to another
verb, which is given its own key.

#### Scenario: The first select only shows the cursor

- **WHEN** Enter is pressed in a declaring game whose cursor is hidden
- **THEN** the cursor shows and no verb is applied, and the next Enter applies
  the left-click verb at the cursor

#### Scenario: A verb's own key on a hidden cursor

- **WHEN** `1`, the key of a key-only verb of Clusters, is pressed while the
  cursor is hidden on an empty square
- **THEN** the cursor shows and the square stays empty, and the next `1`
  colors it

#### Scenario: A key where the shown cursor rests on no target

- **WHEN** Enter or a verb's own key is pressed while the cursor shows on a
  place the game's geometry gives no target for, as a corner of a border-grid
  board is
- **THEN** no verb is applied and nothing is repainted
