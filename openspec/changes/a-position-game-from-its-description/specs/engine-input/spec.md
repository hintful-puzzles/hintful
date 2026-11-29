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

## MODIFIED Requirements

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
