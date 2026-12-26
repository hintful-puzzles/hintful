## ADDED Requirements

### Requirement: A key may be a piece the player lays

A key label MAY give a picture (`cells`), its squares drawn in the key's palette color
with the label beside them. The game's key status
SHALL say which such key is in hand and how each piece now lies. A keypad with a picture
SHALL lay its keys out in rows that share the panel's width, two under the board.

#### Scenario: A piece turned

- **WHEN** the game's key status gives a key another picture and says it is in hand
- **THEN** the key shows that picture and is marked as in hand

### Requirement: A piece is dragged from its key onto the board

A key label MAY give a button the key is dragged as (`drag`). Such a key SHALL be pressed
as its pointer lets go. Once the pointer has gone past a
threshold it SHALL instead be dragged: the key is pressed if it is not in hand, the
game is given a press of that button from where the pointer is, then its drags and its
release, and the key that was in hand before is pressed again.

#### Scenario: A drag from a key not in hand

- **WHEN** a key is dragged onto the board while another is in hand
- **THEN** the game is sent the key, the button's press, drags and release, and the other
  key

#### Scenario: A tap

- **WHEN** a key is pressed and let go where it was pressed
- **THEN** the game is sent that key once, and no button

### Requirement: A dragged piece is in sight all the way

A canceled pointer SHALL cancel the drag's press. A finger's piece SHALL be given to the game from clear above the finger,
and its picture SHALL go with the pointer until it is over the board.

#### Scenario: A finger on its way

- **WHEN** a finger drags a key and its piece is not over the board yet
- **THEN** the key's picture is drawn above the finger
