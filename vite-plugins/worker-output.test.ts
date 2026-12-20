/**
 * The rebuild, on real builds: a page that starts a worker, which loads two
 * "games" sharing an engine module, built by Vite with the game worker's own
 * output options, then built again after a change and replayed as an update.
 */
import path from "node:path";
import { build, type Plugin } from "vite";
import { beforeAll, describe, expect, it } from "vitest";
import {
  identityOf,
  integrityOf,
  type Rebuilt,
  rebuildFromCache,
  rewriteNames,
  sharedIdentities,
} from "../src/services/precache-rebuild.ts";
import { WORKER_OUTPUT } from "./worker-output.ts";

const ENGINE = `
export function one(n) { return [n, n * 2, n * 3].map((x) => x + 1).join(","); }
export function two(n) { return [n, n * 5].map((x) => x - 1).join(";"); }
`;

const FIXTURE: Record<string, string> = {
  "main.ts": `new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });`,
  "worker.ts": `
const games = { a: () => import("./a.game.ts"), b: () => import("./b.game.ts") };
self.onmessage = async (e) => postMessage((await games[e.data]()).run(e.data.length));
`,
  "a.game.ts": `import { one, two } from "./engine/shared.ts";
export function run(n) { return one(n) + two(n) + "a"; }`,
  "b.game.ts": `import { one } from "./engine/shared.ts";
export function run(n) { return one(n) + "b"; }`,
  "engine/shared.ts": ENGINE,
};

/** A build's files by path, as the precache would hold them. */
type Build = Map<string, Uint8Array<ArrayBuffer>>;

/** Where the fixture's modules seem to be; nothing is read from or written there. */
const DIR = "/fixture/";

/** Serves the fixture's modules from memory. */
function fixture(files: Record<string, string>): Plugin {
  return {
    name: "fixture",
    enforce: "pre",
    resolveId(source, importer) {
      const id = path.posix.resolve(path.posix.dirname(importer ?? DIR), source);
      return id.startsWith(DIR) && id.slice(DIR.length) in files ? id : null;
    },
    load(id) {
      return id.startsWith(DIR) ? (files[id.slice(DIR.length)] ?? null) : null;
    },
  };
}

async function buildFixture(change: Record<string, string> = {}): Promise<Build> {
  const modules = { ...FIXTURE, ...change };
  const result = await build({
    configFile: false,
    root: DIR,
    logLevel: "silent",
    plugins: [fixture(modules)],
    build: {
      write: false,
      rolldownOptions: { input: `${DIR}main.ts` },
    },
    worker: {
      format: "es",
      plugins: () => [fixture(modules)],
      rolldownOptions: { output: WORKER_OUTPUT },
    },
  });
  if (Array.isArray(result) || !("output" in result)) throw new Error("no output");
  const files: Build = new Map();
  for (const file of result.output) {
    if (file.fileName.endsWith(".map")) continue;
    const text = file.type === "chunk" ? file.code : file.source;
    files.set(file.fileName, new Uint8Array(new TextEncoder().encode(String(text))));
  }
  return files;
}

/** Replays an update from `before` to `after`; `cache` is what the precache holds. */
async function update(
  before: Build,
  after: Build,
  cache: Build = before,
): Promise<{ pending: string[]; rebuilt: Map<string, Rebuilt> }> {
  const pending = [...after.keys()].filter((file) => !before.has(file));
  const rebuilt = await rebuildFromCache({
    pending: await Promise.all(
      pending.map(async (url) => ({
        url,
        integrity: await integrityOf(after.get(url) ?? new Uint8Array()),
      })),
    ),
    cached: [...cache.keys()],
    current: [...after.keys()],
    read: async (key) => cache.get(key) ?? null,
  });
  for (const [url, { bytes }] of rebuilt) expect(bytes).toEqual(after.get(url));
  return { pending, rebuilt };
}

function named(files: Iterable<string>, part: string): string {
  const found = [...files].filter((file) => file.includes(part));
  expect(found).toHaveLength(1);
  return found[0] ?? "";
}

let base: Build;

beforeAll(async () => {
  base = await buildFixture();
});

describe("the worker build", () => {
  it("names each file apart from its hash, the shared chunk after its module", () => {
    expect(sharedIdentities([...base.keys()])).toEqual([]);
    named(base.keys(), "engine.shared-");
  });
});

describe("rebuildFromCache", () => {
  it("rebuilds every file whose only change is a name it cites, and no other", async () => {
    const after = await buildFixture({
      "engine/shared.ts": ENGINE.replace("x + 1", "x + 7"),
    });
    const { pending, rebuilt } = await update(base, after);
    const shared = named(pending, "engine.shared-");
    // The chain of renames: the games cite the shared chunk, the worker the
    // games, and the page the worker.
    for (const part of ["a.game-", "b.game-", "worker-", "main-"]) {
      expect(rebuilt.has(named(pending, part))).toBe(true);
    }
    expect([...rebuilt.keys()].sort()).toEqual(
      pending.filter((f) => f !== shared).sort(),
    );
  });

  // Minified, the shared chunk's exports are named in an order that puts
  // `alpha` before `two`, and `a`'s import of `two` would change its name.
  it("rebuilds a game that imports none of an export added before its own", async () => {
    const after = await buildFixture({
      "engine/shared.ts": `export function alpha(n) { return String(n * n); }\n${ENGINE}`,
      "b.game.ts": FIXTURE["b.game.ts"]
        ?.replace("{ one }", "{ alpha, one }")
        .replace('+ "b"', '+ alpha(n) + "b"') as string,
    });
    const { pending, rebuilt } = await update(base, after);
    expect(rebuilt.has(named(pending, "a.game-"))).toBe(true);
    expect(rebuilt.has(named(pending, "b.game-"))).toBe(false);
  });

  it("downloads a file whose cached copy is not what was stored", async () => {
    const after = await buildFixture({
      "engine/shared.ts": ENGINE.replace("x - 1", "x - 4"),
    });
    const game = named(base.keys(), "a.game-");
    const corrupted = new Map(base);
    const bytes = new Uint8Array(base.get(game) ?? []);
    bytes[bytes.length - 1] ^= 1;
    corrupted.set(game, bytes);
    const { pending, rebuilt } = await update(base, after, corrupted);
    expect(rebuilt.has(named(pending, "a.game-"))).toBe(false);
    expect(rebuilt.has(named(pending, "b.game-"))).toBe(true);
  });
});

describe("a file's identity", () => {
  it("is its path less the hash, or its path when its name has none", () => {
    expect(identityOf("https://x/assets/abcd-128d8-CJ0u-twh.png")).toBe(
      "https://x/assets/abcd-128d8.png",
    );
    expect(identityOf("https://x/help/index.html?__WB_REVISION__=12")).toBe(
      "https://x/help/index.html",
    );
    expect(identityOf("pwa-192x192.png")).toBe("pwa-192x192.png");
  });

  it("is refused when two files share it", () => {
    expect(
      sharedIdentities([
        "assets/game-di3bXknq.js",
        "assets/game-uuA_uIlj.js",
        "a.html",
      ]),
    ).toEqual([["assets/game-di3bXknq.js", "assets/game-uuA_uIlj.js"]]);
  });
});

describe("rewriteNames", () => {
  it("renames a cited name wherever it stands, and only a whole name", () => {
    const renames = new Map([["a.game-AAAAAAAA.js", "a.game-BBBBBBBB.js"]]);
    expect(
      rewriteNames(
        'import"./a.game-AAAAAAAA.js";//# sourceMappingURL=a.game-AAAAAAAA.js.map\n' +
          '"/assets/a.game-AAAAAAAA.js" xa.game-AAAAAAAA.js',
        renames,
      ),
    ).toBe(
      'import"./a.game-BBBBBBBB.js";//# sourceMappingURL=a.game-BBBBBBBB.js.map\n' +
        '"/assets/a.game-BBBBBBBB.js" xa.game-AAAAAAAA.js',
    );
  });
});
