---
name: capability-count
description: Count which engine capabilities only one game uses, and weigh a new game by the ones it would give a second user. Use when the owner asks which capabilities are single-user, what to build next, or whether a proposed game shares enough with the engine.
---

# Capability count

The next games are chosen to give a second user to what one game uses today
(`docs/doctrine.md` § "Where the engine is heading: a game is its description").

1. **Run `npm run -s fan-in`.** It takes a second. "Capabilities" is the list a
   game is chosen by. "Other description keys" is finer, and is where a planning
   game's planner and moves show. Do not run `fan-in:modules` for this: it plays
   every game for over an hour, and says how much code hangs on a game, not what
   another could adopt.
2. **Look a name up before counting on it.** What a key does is its
   `description` in `src/describe/description.schema.json`. A key may share a word
   with what the new game needs and do something else.
3. **For each proposed game, say three things**: the single-user capabilities it
   would really use, by name; what the engine lacks for it; and what it offers a
   player that no game here does. A painter alone is a weak reason. Check it is not
   here already, under an alias or as a ruleset of another game.
4. **Say plainly when a game shares nothing.** It may still be worth building for
   how it plays, which is the owner's call.
5. **File what the owner picks** as a change of its own whose first task is a
   prototype of its deal (`openspec/changes/next-games/`, `docs/work-management.md`).
   Write the counts nowhere else: they go stale, and the command is a second away.
