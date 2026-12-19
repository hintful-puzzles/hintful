## REMOVED Requirements

### Requirement: Every Controls section opens with the touch line

**Reason**: No game holds a long press any more, so its scenario is gone.
**Migration**: See "Every game page's Controls open with the touch line".

## ADDED Requirements

### Requirement: Every game page's Controls open with the touch line

The renderer SHALL write a placeholder as the first paragraph of every game
page's Controls section, and the help build SHALL replace it with one
sentence generated from the game: that a tap is a click; for a game that does
not ignore the secondary button, how to right-click by touch, linking the
site-level page on it; and for a game with an on-screen keypad, that its
buttons do what typing does. A page SHALL NOT write the placeholder itself.

#### Scenario: A keypad game's page on a phone

- **WHEN** a player reads Solo's page
- **THEN** its Controls open by saying that a tap is a click, a long press a
  right-click, and the buttons under the board type for them

#### Scenario: A game that ignores the right button

- **WHEN** a player reads Fifteen's page
- **THEN** its Controls open by saying that a tap is a click, and nothing of a
  right-click
