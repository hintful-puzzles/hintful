# Building from a description

Development tools, never part of the app: measurements of the described
games, run on two builds and compared. The interpreter that was the pilot
(`openspec/changes/archive/2026-10-29-build-a-game-from-its-description/`)
is gone; the app runs a description compiled
([`docs/descriptions.md`](../../docs/descriptions.md)).

The runs here are by hand and not by the gate, which compiles them
(`tsconfig.node.json`) and runs none of their tests:

```sh
npx vitest run -c research/describe/vitest.config.ts [file filter]
```

| Run | What it does |
| --- | --- |
| `speed-latin` | the generator's time per deal on every described game's presets (`SPEED_GAMES` narrows it), each run twice and the second kept: run it on two builds and compare the lines |
| `trace-latin` | every Latin game's deals and hint walks, step by step, to `TRACE_OUT`: run it on two builds of the compiled modules and diff the files |

A build to compare against is a worktree of it in the session's scratchpad,
its `node_modules` a link to this one's.
