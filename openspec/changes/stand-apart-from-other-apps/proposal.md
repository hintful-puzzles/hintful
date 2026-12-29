## Why

The Share dialog tells a player to enter a game ID "into any compatible portable
puzzle collection app to play this same game". It says so under Lamps, a game no other
app has.

The owner (2026-12-29): "please remove any mention of other compatible apps - at this
point about half of our games are our own, and even for games we implemented from other
collections, we probably broke compatibility by now, and in any case I'm not interested
in us maintaining compatibility with other apps."

So two things go: what the app says about other apps, and the promise behind it.

## What Changes

- **The app and its help stop speaking of other apps** a game, a game ID or a saved
  file could be taken to or brought from, and stop linking a game to Simon Tatham's
  site.
- **Compatibility with upstream's game IDs and saves stops being a rule.** A change
  that would refuse a desc only upstream wrote is no longer a compatibility break, and
  nothing is kept or tested for that reason alone.

**What stays:**

- **What a player holds from this app keeps opening**: saves, game IDs and links
  (`docs/work-management.md` § "What the owner accepts"). The owner's words are about
  other apps.
- **The credits**, the license notices, and the help's account of where a puzzle came
  from and how it differs. They say whose work this stands on, not what it works with.
- **Comments naming the upstream source of an algorithm**: provenance, not a promise.

## Impact

- `src/dialogs/`, `help/`, `src/guards/`, `AGENTS.md`, `docs/`, and the specs that hold
  either promise. `design.md` lists the places found.
- A player sees three sentences change and the links to Simon Tatham's site go.
