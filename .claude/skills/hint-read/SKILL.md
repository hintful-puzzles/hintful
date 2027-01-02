---
name: hint-read
description: Have a game's hint sentences read cold, by a reader who sees only the board, its marks, the sentence and the help page, and say again the ones a player could not follow. Use before a new game or a reworded hint ships, or when the owner asks whether a game's hints can be understood.
---

# Reading a hint cold

Every guard on a hint checks that it is true, short and bound to its marks.
None can tell whether a player can follow it. This does, for every wording a
game states, where a pin holds one sentence a rung.

1. **Run `npm run hint-read -- <game>`.** It finds a board that speaks each
   wording, the one of those it met with the most marks, and one where the player had made
   right moves of their own, penciled marks among them, and prints two paths. `reader/` is all the reader may see; `key.md`
   says which wording each number is, and lists the ones no board was found
   for. Give a long list of those more time (`--minutes 10`) before believing it.
2. **Send one fresh agent a game** (never a fork, which has read the
   technique), with this and no more:

   > Read `<repo>/.claude/skills/hint-read/reader.md` and do what it says. Your
   > directory is `<the reader/ path>`. Read nothing outside those two places.

   Name no wording you suspect: a reader told where to look finds it.
3. **Judge the answers against `key.md` and the description**, looking at the
   board of each before deciding:
   - WRONG differs from the technique, or the verdict is "lost": the sentence
     says something else than it means. Say it again.
   - UNTRUE names a ringed square: the sentence claims of each what holds of
     them together, or of some. Say it again.
   - BREAKS is "none" and ADDED names the step between the reason and the move:
     the sentence leaves that step out. Say it again.
   - MARKS names something not found, or found in two places: the words or the
     marks are at fault. Two things a sentence tells apart need marks of two
     roles, or one of them no word.
   - TOLD is "nothing": check on the board that the marks there do say the move.
     Then the hint is useless and no wording mends it. The technique or the
     engine reads past a mark (`docs/hints.md` § "Every step brings the player
     closer"); `hint-reads-marks.test.ts` is the guard for a kind never read.
   - ADDED is a sum, or a look round the few squares the marks show: leave it.
     A sentence cannot carry every case, and "one step" is no fault by itself.
   - The reader misread the board, and the sentence is right: leave it, unless
     a player would misread it the same way.
4. **Say it again** by `docs/hints.md` § "The premise must single out the
   conclusion": what breaks if the move is not made, and where. Add no step
   that only restates a rule, and keep to 150 characters. Where the same fault
   is in several games, look for the engine's part in it first.
5. **Have the new sentences read too**, by a new agent, after running step 1
   again. Two rounds are the usual end; a wording that fails twice is a
   question about the technique or the marks, not the words.
6. **Move the pins**: `src/guards/born-game-cases.test.ts` and
   `src/guards/hint-walk-fingerprint.test.ts` with `--update=true` for the games
   changed, then `npm run test:hint-sweeps`, since the commit hook runs neither.

For a wording no board speaks, read its clauses in `key.md` yourself.

To check the reader itself, after changing its brief: put a sentence known to
fail in a copy of `reader/steps.md` ("This region's piece can't touch its own
shape at the outlined squares, so it can't take in this square.", on Fourfold's
board of `noWay.0`), and give another reader the same boards without it. The
planted one's BREAKS comes back "none", and its twin's is quoted.
