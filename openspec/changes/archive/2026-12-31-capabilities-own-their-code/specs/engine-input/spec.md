## MODIFIED Requirements

### Requirement: A game offers a keypad exactly when touch play needs one to type

A game whose notes are typed, which has both notes and a mode to write them in
(`Game.atHand`), SHALL offer a non-empty `requestKeys`: on touch the keypad is
the only way to type. A game whose targets take values (`TargetVerbs.values`)
SHALL offer one too. Any other game that offers a keypad SHALL be named, with
the reason, in the input-parity guard's ledger. The guard SHALL check this per
game, as a biconditional, and SHALL NOT rely on a floor under the number of
keypad games.

#### Scenario: A keypad without a pencil array must be ledgered

- **WHEN** a game with no `pencil` array offers a keypad and is not on the
  ledger
- **THEN** that game's input-parity case fails and asks for a ledger entry
  with the reason

#### Scenario: A note-taking game that loses its keypad fails its own case

- **WHEN** a game whose notes are typed stops implementing `requestKeys`
- **THEN** that game's input-parity case fails, naming the notes as the reason
  it needs a keypad
