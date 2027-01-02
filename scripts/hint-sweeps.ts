/**
 * The cross-game hint sweeps, over the games the work since the last push
 * could have changed: `npm run test:hint-sweeps`.
 *
 *     npm run test:hint-sweeps               the games a changed path reaches
 *     npm run test:hint-sweeps -- --all      every game
 *     npm run test:hint-sweeps -- keen solo  these games
 *
 * The change is the working tree against the branch's upstream: what the next
 * push carries, committed or not. `gamesToSweep` (`checks/select-tests.ts`)
 * says which games that is. The run is scoped as a hook's is
 * (`src/engine/testing/game-scope.ts`), and says what it left to CI, which
 * walks every game on every push.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { gameIds, ROOT } from "./checks/reach.ts";
import { gamesToSweep } from "./checks/select-tests.ts";

const SWEEPS = [
  "src/guards/hint-text-convention.test.ts",
  "src/guards/hint-quality.test.ts",
  "src/guards/hint-walk-fingerprint.test.ts",
  "src/engine/solve/hint-frontier.test.ts",
  "src/guards/ladder-continuity.test.ts",
  "src/guards/hint-resume.test.ts",
  "src/guards/hint-after-play.test.ts",
  "src/guards/born-game-cases.test.ts",
  "src/guards/move-judge-games.test.ts",
];

function refuse(message: string): never {
  console.error(`hint-sweeps: ${message}`);
  process.exit(2);
}

for (const file of SWEEPS)
  if (!existsSync(path.join(ROOT, file))) refuse(`${file} is gone: moved or renamed?`);

const asked = process.argv.slice(2);
const all = gameIds();
const unknown = asked.filter((a) => a !== "--all" && !all.includes(a));
if (unknown.length > 0) refuse(`no game ${unknown.join(", ")}`);

/** The commit the next push is judged against. */
function upstream(): string {
  try {
    return execFileSync("git", ["merge-base", "HEAD", "@{upstream}"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return refuse("this branch has no upstream to compare with: name games, or --all");
  }
}

const games = asked.includes("--all")
  ? null
  : asked.length > 0
    ? asked
    : gamesToSweep(upstream(), SWEEPS);

if (games?.length === 0) {
  console.log(
    "No game's code reaches what changed since the last push: nothing to walk.",
  );
  process.exit(0);
}
console.log(
  games === null
    ? `Walking every game's hints (${all.length}).`
    : `Walking the hints of ${games.length} of ${all.length} games: ${games.join(", ")}.\n` +
        "CI walks the rest; `npm run test:hint-sweeps -- --all` does here.",
);
const run = spawnSync("npx", ["vitest", "run", ...SWEEPS], {
  cwd: ROOT,
  stdio: "inherit",
  env:
    games === null
      ? process.env
      : { ...process.env, GATE_PRECOMMIT: "1", GATE_GAME_SCOPE: games.join(",") },
});
process.exit(run.status ?? 1);
