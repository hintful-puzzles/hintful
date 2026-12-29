## Next

5.1, half done: the size is measured and is no obstacle (`design.md`, "The history as
changes to the board"). Left before deciding: Mines' first press, the three single steps
whose animation came out otherwise, and a look at an undone slide and turn drawn from an
entry that holds the five facts. Then weigh it against what section 2 already gives.
To measure again, walk a loaded midend's `history` with `game.played.write(prev, next)`.

## 1. The small ones

- [x] 1.1 A link writes `:`, `,` and `/` plainly, and never ends in punctuation
- [x] 1.2 Ask the browser to keep the storage at the player's own save
- [x] 1.3 An exported file holds the checkpoints, in a format that holds many games
- [x] 1.4 The Share dialog drops the bare Game ID
- [x] 1.5 A saved game opens with its checkpoints, which it lost as its board arrived

## 2. A save that always opens

- [x] 2.1 One codec for the position of each kind of board (`engine/fill`,
      `engine/position`), covering every mark a player makes and nothing derived
- [x] 2.2 The save holds the position at its cursor; where the log does not replay, open
      that position with no undo, and say so
- [x] 2.3 A guard: break a committed save's log in every game, and the position is the one
      the fixture recorded

## 3. A link to where you are

- [x] 3.1 Measure the length of a position in a link, on boards full of notes too
- [x] 3.2 Offer it beside the link to the board, and open one
- [x] 3.3 A QR code of the link; check it is read by a phone's camera

## 4. One file for everything

- [x] 4.1 Export all games of every kind and the preferences to one file, and import it,
      saying what it will replace
- [x] 4.2 Importing one game of another puzzle opens that puzzle (it is refused today)

## 5. The history as changes to the board

- [ ] 5.1 Prototype on a fill game and a planning game: what an undo's animation needs from
      the move, and the size of the log. Decide here, with the numbers.
- [ ] 5.2 If it holds, move every game, converting an old save by replaying it once
