## Context

`shaping/state.ts` keeps the letters in a slot of their own, one more than the
shape's number on each square, and judges each against the answer. The given
letters are the clue `letter`, which the techniques read.

## Decisions

- **Read as a given letter, for the hint alone.** The hint's walk starts from the
  board with each penciled letter written as the clue. Every technique then takes
  it as known, with no clause in the description. The rules, the deal and the
  status bar go on reading the given ones. The other way, dropping a step whose
  edge lies between two letters, would leave the hint deaf to everything else the
  letters say.
- **A wrong letter must not become a premise.** What a hint does today on a board
  with another kind of wrong mark is to be found out first, and this is to do the
  same.
- **The guard asks the engine which marks a player can make** (`BoardState.marks`
  and the notes), and lists no game.

## Open, for whoever takes this on

- What the sentences say of a penciled letter: "the outlined Z" holds of one, but
  each wording of the description that names a letter is to be read for it.
- Whether "makes only what the marks say" can be told for every kind: for a
  letter, an edge between two squares of one letter. Where it cannot, `hint-read`
  is what finds it, and the guard says which kinds it leaves out.
- `hint-read` needs boards with some right marks, not all: a board fully penciled
  leaves the hint nothing to say.
