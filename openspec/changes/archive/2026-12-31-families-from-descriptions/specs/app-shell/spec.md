## MODIFIED Requirements

### Requirement: Every puzzle belongs to exactly one family, and the home screen narrows by it

The compiler SHALL give each card exactly one family from the catalog's list,
read off its description's `freedom` and `produces`; a description SHALL NOT
name one, and one whose answer has no family SHALL NOT compile. The home screen
SHALL offer, beside the list, one chip per family that narrows it to its puzzles. Work
that takes a family as its population SHALL read it through `puzzlesInFamily`
and SHALL NOT type a list.

#### Scenario: A family chip narrows the list, and pressing it again releases it

- **WHEN** a player presses the "Marking squares" chip beside the list
- **THEN** the list shows exactly the puzzles of that family, still subject to
  the search box and the All / Favorites / In progress filter
- **AND** pressing the same chip again shows every family

#### Scenario: A family's name finds its puzzles

- **WHEN** a player types a family's label, or another word the family lists for
  its puzzles, such as "shading", into the home screen's search box or the
  quick-switch
- **THEN** every puzzle in that family matches, whether or not the words appear
  in the puzzle's objective

#### Scenario: The taxonomy stays well-formed

- **WHEN** the catalog is checked
- **THEN** every puzzle is in exactly one family, no family has fewer than two
  puzzles, and no two families share a label

#### Scenario: A family the code can vouch for agrees with the code

- **WHEN** a game imports the shared Latin hint vocabulary
- **THEN** its family is Latin squares
- **AND** every game whose family is Latin squares uses the shared Latin engine

### Requirement: The family chips give way to a search

While the home screen's search box holds text, the list SHALL have no
family chip other than the pressed one, and SHALL have every family chip again
once the box is empty. A family's label is in what the search matches, so
nothing is out of reach while the chips are away. The pressed chip stays
because it is still narrowing the list, and a narrowing with no control on
screen cannot be undone.

#### Scenario: Typing lifts the list to the box

- **WHEN** a player with no family chip pressed types "solo" into the home
  screen's search box
- **THEN** no family chip is shown, and the list follows the search box and
  the All / Favorites / In progress filter directly

#### Scenario: The pressed chip stays beside a search, and can be released

- **WHEN** a player presses the "Marking squares" chip and then types into the search
  box
- **THEN** the "Marking squares" chip is the only family chip shown, still pressed,
  and the list is narrowed by both
- **AND** pressing it releases the family, removes the chip, and leaves the
  focus in the search box

#### Scenario: Clearing the box brings the chips back

- **WHEN** the player empties the search box
- **THEN** every family chip is shown again

## ADDED Requirements

### Requirement: The home screen shows the catalog as a map or as a list

The home screen SHALL offer the catalog as a map and as a list, both under the
same filters, and SHALL keep the view a player chooses. The map SHALL
have no family chips, since its countries show the families. Until
they choose, it SHALL show the map.
On the map each puzzle SHALL be a link in its family's country, and one the
controls leave out SHALL be dimmed in its place.

#### Scenario: Favorites on the map

- **WHEN** a player whose one favorite is Sudoku presses Favorites with the map shown
- **THEN** Sudoku keeps its color and every other puzzle is dimmed, none moved

#### Scenario: A chip was pressed on the list

- **WHEN** a player presses "Regions" beside the list and changes to the map
- **THEN** the map shows every family's puzzles, and the list is still narrowed
  when they change back

### Requirement: A search from the map is answered with a list

While the search box holds text, the home screen SHALL show what it finds as a
list, whichever view the player keeps, and SHALL show the kept view again once
the box is empty. Choosing the map during a search SHALL empty the box.

#### Scenario: A player searches from the map

- **WHEN** a player types "sudoku" with the map shown, and then empties the box
- **THEN** Sudoku is listed, and then the map is shown again

### Requirement: A window too narrow for the map opens it on the families alone

Where the map would be too small to read, it SHALL open as the countries and
their names. Pressing one SHALL show the map with that country as wide as the
window, its neighbors reached by scrolling the map sideways. Back, and a control
that stays in reach, SHALL show the countries again.

#### Scenario: A family is opened on a phone

- **WHEN** a player presses "Regions" and then the browser's Back
- **THEN** its puzzles are shown as wide as the window, and then the countries

#### Scenario: Back from a puzzle

- **WHEN** a player opens a puzzle from a country and goes back
- **THEN** the map shows that country

#### Scenario: Favorites over the countries

- **WHEN** the Favorites filter leaves some of a family's puzzles and none of another's
- **THEN** the first country says how many, and the second is dimmed

### Requirement: The map shows what puzzles share

The map SHALL show, among a family's puzzles, the capabilities that more than
one card has and that have a player's word. Pressing one SHALL name the puzzles
that have it, in any country, and dim the rest; pressing it again SHALL let go.

#### Scenario: Something shared across countries

- **WHEN** a player presses a pale cell whose puzzles are in two countries
- **THEN** the puzzles of both keep their color, and the line above the map
  names them

### Requirement: The map is made from the descriptions

`npm run describe` SHALL lay out the map from the games' descriptions, with no
list of games written by hand, and SHALL name each capability more than one card
has that is neither given a player's word nor listed as left out.

#### Scenario: A new game gives a capability its second card

- **WHEN** a description is added that uses a capability one card had
- **THEN** the game is on the map, and `npm run describe` names the capability
  until it is given a word or left out
