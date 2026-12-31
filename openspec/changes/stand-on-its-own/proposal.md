## Why

The owner asked (2026-12-31) for the readme and any other relevant
documentation to be rewritten around what the project now is, without the
connection to Simon Tatham's collection, which was a way to bootstrap it.

## What Changes

- README, AGENTS.md, the doctrine and the openspec context say what the project
  is for: exploring single-player, turn-based puzzles without luck, each game a
  description that one engine runs.
- The help's front page speaks of this app only, and its page of differences from
  the original goes. What only that page said moves to Features.
- The About dialog's opening describes this app. The credits keep every name.
- The About dialog and CREDITS.md say what the maintainer does (product
  management, technical direction, maintenance) and that AI agents write the
  code, as the owner asked on reading the first version.
- The `ts-migration` capability goes. What it says of accepting a game becomes
  `game-acceptance`, and what it says of a game ID goes to `engine-params`.

The credits, `LICENSE.md` and `licenses/` stay: the MIT license requires the
notices with the ported code. So do comments and guide passages that say which
source a piece of logic came from, and the unsupported-browser page's links to
other places to play.

## Capabilities

### New Capabilities

- `game-acceptance`: how work on a game is accepted.

### Modified Capabilities

- `project-identity`: the opening speaks for this app, the credits for the rest.
- `help-pages`: the features are the app's, not a fork's additions.
- `licensing`: what the project's own layer is.
- `engine-params`: a game ID names its board on every build.
- `ts-migration`: removed.

## Impact

Words a player reads in the help and the About dialog. `/help/differences` is
no longer served.
