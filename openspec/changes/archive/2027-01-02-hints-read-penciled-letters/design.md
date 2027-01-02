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
- **A wrong letter never becomes a premise.** The midend asks `mistakes.find`
  before any hint and refuses on what it finds, and a letter has its judge
  (`shaping/state.ts`), so nothing was to be added.
- **The pocket techniques read two unlike letters as apart.** No step draws the
  wall between them, so more letters had closed fewer pockets and the hint ran dry
  on 5 of 96 walks of 8x10 Jagged Normal boards (2027-01-02).
- **The guard asks the engine which marks a player can make**: the layers a save
  keeps of a board are the kinds, and no game is listed. It plays right moves, and
  a kind fails when taking its marks off never changes a plan. That is weaker than
  "no step makes only what the marks say", which nothing can tell for every kind,
  and it is what the owner's case was. The rest is `hint-read`'s to find.
- **Four kinds say nothing of the answer**, and the guard holds them with a reason
  each: Group's dividers and order, a kept guess and Signpost's numbers.
- **`hint-read` plays each board a third time**, with right moves of the player's
  own between the hint's steps (`testing/right-play.ts`), and draws each wording
  once more from there. Some right marks, not all: a board fully penciled leaves
  the hint nothing to say.
- **The reader is asked what the move told** (TOLD). Of a set of eleven boards
  with the owner's hint planted among ten real ones, a fresh reader answered
  "nothing" on that one alone; on the 43 real wordings, on none (2027-01-02).
- **`besideItsLike` leaves five squares whose own letter denies their shape to
  `notItsShape`.** Both readers found the sentence false there: it said squares
  with a T among them "would be in a P".
- **The wordings that name a letter hold of a penciled one**: each was read on a
  board of the player's own moves, and none says "given" or "printed".
