## MODIFIED Requirements

### Requirement: A narration identifies every element it refers to

Where a deductive game's displayed step marks more than one element, its narration
SHALL NOT refer to the acted-on element by a bare deictic alone ("this cell",
"this square", "here"). It SHALL tie the acted-on element to the others by a
relation, by a value or other concrete identifier the player can read off the
board, or by a role word tied to the mark's shape where the game's other marks
use distinct ones.

#### Scenario: A step showing two marks says which one it is acting on

- **WHEN** a displayed hint step marks both the cell it acts on and a second
  element it reasons from
- **THEN** its narration ties the two together, by a relation the code
  guarantees, by a concrete value, or by distinct role words, and does not
  refer to the acted-on cell as "this cell" alone
