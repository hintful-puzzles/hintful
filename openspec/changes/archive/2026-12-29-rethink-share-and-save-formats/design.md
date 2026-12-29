## What was measured (2026-12-29)

- **Links are already short.** Over the 711 IDs of `src/guards/__fixtures__/old-ids.json`
  the median is 43 characters, a tenth pass 114 and the longest is 633. Deflate with
  base64url shortens only 178 of them.
- **Escaping is what makes them long.** `URLSearchParams` writes `:`, `,`, `/` and `*` as
  three characters each: a tenth pass 161 rather than 114, and a Same Game ID goes from
  135 to 263. A query may hold all four as they are.
- **A save is mostly its moves**: 78% of the bytes of the 81 committed saves, in 56
  shapes of move. Each shape is a promise to keep replaying it. A median save is 739
  bytes, 307 compressed.
- **Every game is now one of two kinds of board** (`engine/fill`, `engine/position`), so a
  position could be written by two codecs rather than one a game.

## Prior art

- SudokuPad's long links broke in browsers and messengers, and a link shortener's
  closing took puzzles with it; it now keeps puzzles on a server
  (<https://shoptalkshow.com/619/>). Without a server, a link has to stay short and hold
  everything.
- Penpa+ added a version to its links late and reads a missing one as the oldest
  (<https://github.com/swaroopg92/penpa-edit>).
- Safari deletes a site's storage after seven days of use without a visit to it, apart
  from installed apps
  (<https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/>).
- tldraw keeps a snapshot with a schema version and migrates it on load
  (<https://tldraw.dev/sdk-features/persistence>).

## The ideas

1. **Links without the escapes.** Write `:`, `,`, `/` and `*` plainly. Old links read as
   they do now. A messenger may drop a comma that ends a link, and six games' IDs can end
   in punctuation, so a last such character stays escaped.
2. **Ask the browser to keep the storage** (`navigator.storage.persist()`), when a player
   first saves. Not a format, but the likeliest way to lose a game.
3. **A save holds the position as well as the moves.** Where the moves no longer replay,
   the board opens as it was left, without its undo. This ends the case where a saved
   game is refused, and is what 4 and 5 are built on.
4. **A link to where you are**: the board and your marks on it, offered beside the link
   to the board. With a QR code of it in the Share dialog, a game goes from computer to
   phone with no account and no file. Its length on a board full of notes is not
   measured, and may need compressing.
5. **One file for everything**: saved games, games in progress, checkpoints and
   preferences, exported and imported from the preferences, for a new device or a
   backup. Importing one game would also open the right puzzle by itself, where today
   it is refused in any other.
6. **The history as changes to the board, not as moves.** Opening a save would run no game
   rules, so no change to a game could ever break one, and the 56 shapes would become a
   handful. The largest and least certain: undo animates some moves from what the move
   says. Prototype on one game of each kind before deciding.

**Considered and not recommended:** moving the board after `#`, which hides it from the
server's logs but buys a player nothing; a binary or compressed ID, longer for most
boards and unreadable in a bug report; a server for short links. A version number in
the link can wait: a link without one is version 1.

## Would breaking compatibility buy anything?

Little. Reading old links costs a few letters in seven games, and old saves two small
upgrades. If 6 is chosen, an old save can be converted by replaying it once on opening.

## Recommended order

1, 2 and the checkpoints in an exported file first: small, and nothing to decide. Then 3,
then 4, then 5. Prototype 6 while doing 3, since it may be the same work.

## Decided (owner, 2026-12-29)

- All six are taken on, in the order above.
- Where a save's moves no longer replay, the board opens as it was left, without its undo.
- The Share dialog drops the bare Game ID. *Open a shared game* still takes one.

## Decided in the work

- **`*` stays escaped in a link**, though a query may hold it: some messengers read it as
  bold. `:`, `,` and `/` are written plainly.
- **The browser is asked to keep the storage when the player saves a game themselves**, and
  not at an autosave: Firefox puts the question to the player.
- **An exported game is already the file of idea 5**, holding one game
  (`src/store/game-file.ts`), so there is no format in between. A file from before it,
  one bare save, is still read.

- **A position is what differs from the board as dealt**, layer by layer, each a flat
  list of numbers under a name. A probed board holds where was probed, not the clues.
- **A log that plays and leads elsewhere is treated as one that does not play**: the
  board the player left is what they are owed.
- **A dead board (Mines) opens as it was before the press that killed it**, since it takes
  no move until it is undone and there is no undo. The death stays counted.
- **A board opened at a position is the start of its own log** (`from` in the save), so it
  can be played on, saved and started over. A link to a position (3.2) can open the same
  way, without the words about Undo.
- **The words**: "Your board is as you left it. The moves before this can't be undone."
- A save from before this holds no position, and is refused as it was.

## A link to where you are (measured and decided 2026-12-29)

The largest easy or Normal board of each game, with every note Mark-all makes, played by
the hint to the end or for 6 s; the longest link on the way, in characters:

| | median | 90th percentile | longest |
|---|---|---|---|
| Position, a list of places and values, deflated | 226 | 782 | 4,123 |
| Position, one character a place, deflated | 114 | 244 | 1,078 (Mines) |
| Board and position together, the second way | 210 | 602 | 3,199 (Skein, 3,160 of it the board) |

77 of 79 games: Pairdown dealt no board at the size asked for, which its menu does not
offer, and Knots' hint stopped before a mark.

- **The position is `at=`, beside the board's `id=`**: one character a place, deflated by
  the browser (`position-link.ts`). An older build ignores it and opens the board.
- **It carries no time, no help and no moves.** It is as much for showing someone as for
  going on, and the export file carries the rest.
- **Marks that do not read leave the board**, dealt, and a sentence saying so.
- **The same link again resumes the game begun from it.** Any other game of that board on
  the device is left alone: the player asked to be where the link says.
- **The code is of a link up to 600 characters.** Screenshots at a phone's width were
  read by Chrome's detector tilted and blurred at 600, less surely at 900, and only
  straight on at 1,200. No real phone has been held to it. Past 600 it is of the board.

## One file for everything (decided 2026-12-29)

- **The format is still version 1**: a file of everything has `settings`, and each of its
  games says how it was kept. A build from before it opens the first game.
- **An import adds to a device**: what has the same name is replaced and listed first, and
  the rest stays. A game that is the same in both is not listed.
- **Of a puzzle's games in progress, the latest goes in the file.** The others are reached
  only by opening again the link each began from.
- **The open puzzle's game in progress goes on its board and not in the store**, where the
  page would write the old board over it.
- **A game for another puzzle's page is left in the store** (`SaveType.Handed`) and opened
  over the game resumed there, so Undo reaches that one.
- **Preferences alone can still be exported**, since they could before.

## The history as changes to the board (measured 2026-12-29)

Every step of the 83 committed saves (1,018, Start over left out), written as what
`Game.played` says differs between the board before it and after, and read back in turn:

- **It is no longer than the moves**: 42,913 bytes against 67,003, the median save 1.03
  times its moves, a tenth over 1.38 and the longest 2.5 (Thrums, then Signpost, Flood
  and Sixteen, whose moves are a few letters). Fifteen falls to a tenth, its Solve being a long line.
- **82 of 83 saves read back**, but for what a state keeps of its last move alone: `via`
  (the positions Solve's line passed through), `slid`, `block`, `carried` and the turning
  mode's `spun`. An entry would hold those beside its changes, five facts of the engine's
  for the 56 shapes of move.
- **`animLength` came out otherwise in 4 games**: every turn in Net, for want of `spun`, and
  Solve's line in Cube, Skein and Untangle, for want of `via`. Equal
  length does not show an equal drawing: Netslide and Sixteen lose `slid`, and Twiddle
  `block`, with the length unchanged.
- **Mines works too**, its first press an entry of its own: the new desc, and what differs
  from the board that desc deals.
- **With those facts held, undo and redo draw the same.** All 1,027 steps of the 83 saves
  (Start over counted) came back equal, and 10,614 of 10,630 frames, 1,990 of them in
  motion. The other 16 are Lamps' merge, which draws from a sixth fact, the pair a note was
  made of, kept outside the state (`pairOf`). Leaving the facts out changed 229 frames.

**Decided against (2026-12-29), and confirmed by the owner.** It works, and size is no obstacle. But:

- What it buys a player is Undo after a rule change that breaks their log, which section 2
  has already made the only loss. `MOVE_UPGRADES` is empty: no change of a move's shape has
  needed an entry there yet.
- It removes no code. Saves held today are moves, so replaying and reading old moves stay.
- It adds a promise: the six facts, of which nothing in a state shows the sixth, would be
  held by every save, and each new animation that reads its last move would add another.

**Take it up again** when a rule change that is wanted breaks the log of a committed save
(`old-saves.test.ts` fails) and an entry in `MOVE_UPGRADES` cannot mend it.

## Traps

- Look at a loaded game in the running app. The engine's notices and its answers reach the
  page by different ports, in either order, and a stubbed worker does not show it.
