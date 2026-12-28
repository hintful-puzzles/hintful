# Proposal

## Why

The owner wants a puzzle that carries the idea behind modern SAT solvers: a
wrong guess is worth something, because the reason it fails is a new fact that
stays true. No game here has that shape. Guess and Black Box also reward a
well chosen guess, but there the answer is hidden and a guess buys
information; here everything is on the board, and a guess buys a deduction.

## What Changes

A new game, working name **Suppose**.

- **The board** is a few letters, each black or white, and a set of cards.
  Each card shows two or three stones, and at least one of them is right.
- **Fill in**: a card with one stone left that can be right settles it.
- **Suppose** a letter's color. What follows from it is provisional, and shown
  so.
- **Trace back**: when no stone on a card can be right, the card breaks. The
  player combines it with the card that filled in one of its stones, which
  cancels that letter, and repeats until one stone of the latest guess is
  left. That is a new card, and it stays when the guess is undone.
- **Combine** two cards by hand, with no guess standing, where they disagree
  about exactly one letter.
- **The board is won when every letter is proved**, with no guess standing.
- **Guesses are limited**, so that looking ahead pays.
- **The hint** explains each forced step, and suggests a guess by counting
  what it settles, never as if it were forced.

No existing game, save or link changes.

## Capabilities

### New Capabilities

- `suppose`: the game's rules, deal, input, marks and hint.

### Modified Capabilities

- `described-fill-game`: a board whose clues the player adds to by deduction,
  and whose values may rest on a guess (design.md § "Open").

## Impact

`src/games/suppose/`, new engine capabilities under `src/engine/` and their
keys in `src/describe/`, a fixture, the help page and icons.
