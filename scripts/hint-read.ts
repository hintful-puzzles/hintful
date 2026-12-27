/**
 * What a cold reader of a game's hints is given:
 * `npm run hint-read -- <game> [--out <dir>] [--minutes <n>]`.
 *
 * A hint's sentence can be true, short and past every guard, and still leave
 * the player to work out why the move follows. Only reading it tells, and the
 * reader has to see what a player sees (the `hint-read` skill says how the
 * reading is done). This finds a board that speaks each wording the game
 * states (`scripts/checks/hint-read.test.ts`) and writes:
 *
 * - `reader/`: everything the reader may see. `steps.md`, each sentence by
 *   number, with those of the journey before it; `<n>.png`, the board with
 *   the step's marks; `help.txt`, the game's help page as the site renders it.
 * - `key.md`: which wording each number is, its clauses, and the game ID and
 *   moves of its board; the wordings no board was found to speak; and any
 *   sentence met whose words and marks do not agree (`hint-reference.ts`). It is
 *   for whoever judges the answers, and the reader is not given it.
 *
 * It prints a line a board while it scans, and scans for four minutes at most
 * unless `--minutes` says otherwise, fewer once it stops meeting new wordings. `--out` is a directory of the system's
 * temporary one by default.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "vite";
import type { ReadReport } from "./hint-read-report.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

function usage(why: string): never {
  console.error(`hint-read: ${why}`);
  console.error("usage: npm run hint-read -- <game> [--out <dir>] [--minutes <n>]");
  process.exit(2);
}

const argv = process.argv.slice(2);
let game: string | null = null;
let out: string | null = null;
let minutes = 4;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--out")
    out = path.resolve(
      process.env["INIT_CWD"] ?? process.cwd(),
      argv[++i] ?? usage("--out needs a directory"),
    );
  else if (argv[i] === "--minutes") {
    minutes = Number(argv[++i]);
    if (!(minutes > 0)) usage("--minutes needs a number");
  } else if (argv[i].startsWith("-")) usage(`no option ${argv[i]}`);
  else game = argv[i];
}
if (game === null) usage("name the game");
const dir = out ?? mkdtempSync(path.join(tmpdir(), `hint-read-${game}-`));
const reader = path.join(dir, "reader");
mkdirSync(reader, { recursive: true });

function scan(id: string): Promise<void> {
  const child = spawn(
    process.execPath,
    [
      path.join(ROOT, "node_modules/vitest/vitest.mjs"),
      "run",
      "-c",
      "scripts/checks/diff.vitest.config.mts",
      "hint-read",
    ],
    {
      cwd: ROOT,
      stdio: ["ignore", "ignore", "inherit"],
      env: {
        ...process.env,
        HINT_READ_GAME: id,
        HINT_READ_OUT: dir,
        HINT_READ_MS: String(minutes * 60_000),
      },
    },
  );
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`the scan failed (exit ${code})`)),
    );
  });
}

/** The game's help page as words, a block to a line. */
async function helpText(id: string): Promise<string> {
  const server = await createServer({
    root: ROOT,
    logLevel: "error",
    server: { port: 0, host: "127.0.0.1", watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (typeof address !== "object" || address === null) throw new Error("no port");
    const page = await fetch(`http://127.0.0.1:${address.port}/help/${id}.html`);
    if (!page.ok) throw new Error(`the help page of ${id}: ${page.status}`);
    return wordsOf(await page.text());
  } finally {
    await server.close();
  }
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  nbsp: " ",
  "#39": "'",
};

function wordsOf(html: string): string {
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? html;
  const text = main
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "")
    .replace(/\s+/g, " ")
    .replace(/<(h\d|p|li|tr|div|ul|ol|table|section)\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&([a-z]+|#39);/g, (all, name: string) => ENTITIES[name] ?? all);
  return `${text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .join("\n")}\n`;
}

await scan(game);
const report = JSON.parse(
  readFileSync(path.join(dir, "report.json"), "utf8"),
) as ReadReport;
const read = report.wordings.filter((w) => w.said !== null);
const defects = Object.entries(report.defects);
const unread = report.wordings.filter((w) => w.said === null);

writeFileSync(
  path.join(reader, "steps.md"),
  read
    .map((w, i) =>
      [
        `## ${i + 1}`,
        `Board: ${i + 1}.png`,
        ...w.before.map((s, k) => `Shown before it, step ${k + 1}: ${s}`),
        `Hint: ${w.said}`,
      ].join("\n\n"),
    )
    .join("\n\n")
    .concat("\n"),
);
writeFileSync(path.join(reader, "help.txt"), await helpText(game));
writeFileSync(
  path.join(dir, "key.md"),
  [
    `# ${game}: ${read.length} wordings with a board, ${unread.length} without`,
    `${report.boards} boards dealt, ${report.positions} positions walked.`,
    ...read.map((w, i) =>
      [
        `## ${i + 1}: ${w.name} (rung ${w.rung})`,
        `${w.said}`,
        w.stated.replace(/^/gm, "    "),
        `Step ${w.at?.step} at \`${w.at?.id}\` after \`${JSON.stringify(w.at?.moves)}\``,
      ].join("\n\n"),
    ),
    ...(defects.length === 0
      ? []
      : [
          "## Faults in the references",
          defects.map(([d, id]) => `- ${d} (\`${id}\`)`).join("\n"),
        ]),
    "## No board found",
    ...unread.map((w) =>
      [
        `### ${w.name}`,
        w.stated.replace(/^/gm, "    "),
        ...w.failed.map((f) => `- not drawn: ${f}`),
      ].join("\n\n"),
    ),
  ]
    .join("\n\n")
    .concat("\n"),
);
console.log(
  `${game}: ${read.length} wordings to read in ${reader}; ${unread.length} no board was found for${unread.length === 0 ? "" : ` (${unread.map((w) => w.name).join(", ")})`}; ${defects.length} faults in its references; the key is ${path.join(dir, "key.md")}`,
);
