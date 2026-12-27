## ADDED Requirements

### Requirement: The engine words the verdict on a move's rivals

What judging a move's rivals settled SHALL be said in the engine's words
(`src/describe/rival-verdicts.ts`). A planning game's step SHALL give only what the player
calls the move and the moves that are as good, and which verdicts it says; each SHALL then
be a step and a rung of its own.

#### Scenario: The same verdict in two games

- **WHEN** every other move is proved lost in Pegs and in Same Game
- **THEN** the hints say "Every other jump leads to a dead end" and "Every other group leads
  to a dead end"

### Requirement: A verdict marks the moves that lose, unless those as good are fewer

A step that speaks of a move's rivals SHALL mark the ones that lose and offer its move as one
way to avoid them (`saidOf`, `src/engine/hint/rival-judging.ts`). It SHALL mark the moves as
good instead only where every rival was settled and those, the offered move among them, are
fewer. Where the one rival there is loses, the sentence SHALL name it as the only other move,
marked, and conclude with "so". It SHALL never say that some rival fails without marking which.

#### Scenario: Few of many jumps lose

- **WHEN** ten jumps can be made in Pegs, one is proved lost and a finish is found after each
  of the others
- **THEN** the step stripes that one, says it would lead to a dead end, and offers its own jump
  as one way to avoid it

#### Scenario: Most groups lose

- **WHEN** every other group in Same Game is settled, one keeps the board clearable and three
  lead to a dead end
- **THEN** the step says only this group and the outlined one avoid a dead end

#### Scenario: Some rivals were not settled

- **WHEN** some rivals are proved lost and others were not settled within the allowance
- **THEN** the step stripes the lost ones and says nothing of the others

### Requirement: No planning game words a verdict on a move itself

A planning game's sentence about a move of its own choosing SHALL say that it leads to a dead
end, or avoids one, by the engine's phrase. A step that words such a verdict itself SHALL be
refused as its description loads.

#### Scenario: A game writes the verdict

- **WHEN** a planning game's step has the look "only this jump can still finish"
- **THEN** its description is refused, and the message names the step

### Requirement: The help page says what a dead end is wherever a hint names one

Where a planning game's hint can say that a move leads to a dead end or avoids one, its help
page SHALL end its Hints with what a dead end is, what the hint and Check & save do in one,
in the engine's words, and no description SHALL have to say it.

#### Scenario: A game takes up the verdict

- **WHEN** a planning game's step comes to say the verdict on a move's rivals
- **THEN** its help page says what a dead end is, with nothing added to its help

### Requirement: Every help page says that a hint explains its step

The help page of every game with a hint SHALL open its Hints with one sentence of the
engine's, that the hint explains the next step rather than making it, and the game's own
words SHALL go on from it. A page that says so itself SHALL be refused.

#### Scenario: A new game's page

- **WHEN** a game's `help.hints` begins with what its hint reasons from
- **THEN** its page's Hints open with the engine's sentence and go on with the game's

#### Scenario: A page says it again

- **WHEN** `help.hints` says the hint shows the next move rather than making it
- **THEN** the page is refused, and the message names the game

### Requirement: No line of moves that loses is given past one more move

A planner SHALL have no fact by which it could give a description a losing line of more
than one move after the move it advises against, so that no step can draw one.

#### Scenario: A planner gives a longer line

- **WHEN** the planner `merges` gives two merges on from the wrong one
- **THEN** the tree does not typecheck
