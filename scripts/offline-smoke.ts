/**
 * The offline download under a host like the live one, end to end:
 * `npm run offline-smoke`.
 *
 * What a change to the offline download runs before it is done
 * (`docs/testing.md` § "Watching an offline update"). It builds this tree
 * three times, under three version labels, serves the builds from one origin
 * of its own, and in Chrome through `playwright-cli`
 *
 *   1. installs the first build for offline use;
 *   2. updates to the second, which must install;
 *   3. switches to it, and reads its version in Preferences;
 *   4. updates to the third with one of its files stalled, which must fail
 *      after the stall limit twice over, and reads the download log, which
 *      must name the stall and the failure;
 *   5. opens a game offline, on the version still installed.
 *
 * The server behaves as the host does where a download can trip on it: a
 * page's `.html` address redirects to its clean one, `/assets/` is cached as
 * immutable, and every page is served with other bytes than the build wrote,
 * as Cloudflare's rewriting of `http://` links to `https://` does on
 * `hintful.click`. A download that needs the build's bytes exactly fails
 * step 1 or 2. It exits 1 on any failed step, and kills only the browser it
 * opened. The builds overwrite `dist`.
 *
 * The push hook runs it when the push changes a file {@link UPDATER_ROOTS}
 * reach (`scripts/checks/updater-changed.ts`).
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

/**
 * Where the updater starts: the service worker, the page's side of it, how
 * both are built, and this smoke. A file any of these imports, however far
 * down, is the updater's too.
 */
export const UPDATER_ROOTS = [
  "src/sw.ts",
  "src/services/pwa.ts",
  "vite-plugins/offline.ts",
  // The chunk names a rebuild finds a file's predecessor by.
  "vite-plugins/worker-output.ts",
  "scripts/offline-smoke.ts",
];
const BUILDS = ["aaaaaaa", "bbbbbbb", "ccccccc"].map(
  (hash) => `${new Date().toISOString().slice(0, 10).replaceAll("-", "")}.${hash}`,
);
/** The file of a build that its version label is written in, so that an update
 * to it fetches that file. Found by the label: which chunk holds it is the
 * bundler's to say, and a name that is in no build would stall nothing. */
function labeledFile(version: string): string {
  const assets = path.join(work, version, "assets");
  const found = fs
    .readdirSync(assets)
    .filter((f) => f.endsWith(".js"))
    .filter((f) => fs.readFileSync(path.join(assets, f), "utf8").includes(version));
  if (found.length !== 1)
    throw new Error(`${version} is in ${found.length} files, not 1: ${found}`);
  return found[0];
}
/** The worker's limit on a file receiving nothing, in `src/sw.ts`. */
const STALL_LIMIT = 30_000;

const work = import.meta.main
  ? fs.mkdtempSync(path.join(tmpdir(), "offline-smoke-"))
  : "";

function build(version: string): void {
  console.error(`offline-smoke: building ${version}`);
  const r = spawnSync(
    process.execPath,
    [path.join(ROOT, "node_modules/vite/bin/vite.js"), "build", "--logLevel", "error"],
    { cwd: ROOT, env: { ...process.env, VITE_APP_VERSION: version }, encoding: "utf8" },
  );
  if (r.status !== 0)
    throw new Error(`the build of ${version} failed:\n${r.stdout}${r.stderr}`);
  fs.cpSync(path.join(ROOT, "dist"), path.join(work, version), { recursive: true });
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

/** The origin, serving one build at a time. */
const host = { build: BUILDS[0], stall: null as string | null, altered: 0, stalled: 0 };

function respond(req: http.IncomingMessage, res: http.ServerResponse): void {
  const url = new URL(req.url ?? "/", "http://host");
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith(".html") && !p.endsWith("/index.html")) {
    res.writeHead(308, { location: p.slice(0, -5) + url.search });
    res.end();
    return;
  }
  if (p.endsWith("/")) p += "index.html";
  let file = path.join(work, host.build, p);
  if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file = `${file}.html`;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  let body = fs.readFileSync(file);
  if (file.endsWith(".html")) {
    body = Buffer.concat([body, Buffer.from("<!-- altered in transit -->")]);
    host.altered++;
  }
  const type = TYPES[path.extname(file)] ?? "application/octet-stream";
  if (host.stall !== null && p.includes(host.stall)) {
    // Headers and a little of the body, then nothing, never ending.
    res.writeHead(200, { "content-type": type });
    res.write(body.subarray(0, 100));
    host.stalled++;
    return;
  }
  res.writeHead(200, {
    "content-type": type,
    "cache-control": p.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  });
  res.end(body);
}

/** The minimum of Playwright's API the steps use. */
interface Locator {
  click(o?: { force: boolean }): Promise<void>;
  isChecked(): Promise<boolean>;
}
interface Page {
  goto(url: string): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<T, A>(fn: (arg: A) => T | Promise<T>, arg: A): Promise<T>;
  getByRole(role: string, o: { name: RegExp | string }): Locator;
  context(): { setOffline(offline: boolean): Promise<void> };
  locator(selector: string): {
    evaluate<T>(fn: (el: Element) => T): Promise<T>;
  };
}

// Each step runs in `playwright-cli`'s process, sent as its source, so it
// names nothing outside itself.

/** Opens Preferences > Advanced and returns its text, with the download log
 * shown when `log` is set. Without `origin` it reads the dialog already open:
 * opening it checks for an update again, and a failed one is reported only
 * until then. */
async function preferences(page: Page, o: { origin: string | null; log: boolean }) {
  if (o.origin !== null) {
    await page.goto(o.origin);
    await page.waitForTimeout(1000);
    await page.getByRole("button", { name: "Preferences" }).click();
    await page.getByRole("button", { name: "Advanced" }).click();
    await page.waitForTimeout(500);
  }
  if (o.log) {
    await page.getByRole("button", { name: "show download log" }).click();
    await page.waitForTimeout(1500);
  }
  // The dialog is inside the app's shadow root, which a locator pierces.
  return page.locator("settings-dialog").evaluate((dialog) => {
    const root = dialog.shadowRoot;
    return {
      status:
        root?.querySelector(".offline-status")?.textContent?.replace(/\s+/g, " ") ?? "",
      text: root?.textContent?.replace(/\s+/g, " ") ?? "",
      log: root?.querySelector(".download-log-text")?.textContent ?? "",
    };
  });
}

/** Turns offline use on, with auto-update off so no update reloads the page,
 * and waits for the download to end. */
async function install(page: Page, o: { origin: string }) {
  await page.goto(o.origin);
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "Advanced" }).click();
  await page.waitForTimeout(500);
  const auto = page.getByRole("checkbox", { name: /Auto-update/ });
  if (await auto.isChecked()) await auto.click({ force: true });
  await page
    .getByRole("checkbox", { name: "Allow offline use" })
    .click({ force: true });
  for (let t = 0; t < 240; t++) {
    const state = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      if (r?.active && !r.installing && !r.waiting) return "installed";
      return r?.installing || r?.waiting ? "" : "no worker";
    }, null);
    if (state === "installed") return state;
    // A failed install leaves no worker once the first has registered.
    if (state === "no worker" && t > 10) return "the install failed";
    await page.waitForTimeout(500);
  }
  return "not installed in 2 minutes";
}

/** Asks for an update and returns how the new worker ended, with when. */
async function update(page: Page, o: { wait: number }) {
  return page.evaluate(async ({ wait }) => {
    const r = await navigator.serviceWorker.getRegistration();
    if (!r) return { state: "no registration", ms: 0 };
    const t0 = performance.now();
    const ended = new Promise<string>((resolve) => {
      r.addEventListener("updatefound", () => {
        const w = r.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed" || w.state === "redundant") resolve(w.state);
        });
      });
    });
    await r.update();
    const state = await Promise.race([
      ended,
      new Promise<string>((resolve) =>
        setTimeout(() => resolve("still installing"), wait),
      ),
    ]);
    return { state, ms: Math.round(performance.now() - t0) };
  }, o);
}

/** Moves the page onto the waiting worker. */
async function activate(page: Page, o: { origin: string }) {
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    r?.waiting?.postMessage({ type: "SKIP_WAITING" });
  }, null);
  await page.waitForTimeout(3000);
  await page.goto(o.origin);
  return true;
}

/** Opens a game with the network off and says whether its board drew. */
async function playOffline(page: Page, o: { origin: string }) {
  await page.context().setOffline(true);
  try {
    const loaded = await page.goto(`${o.origin}/abcd`).then(
      () => true,
      () => false,
    );
    if (!loaded) return false;
    await page.waitForTimeout(3000);
    return page.evaluate(() => {
      const find = (root: Document | ShadowRoot): boolean =>
        root.querySelector("canvas") !== null ||
        [...root.querySelectorAll("*")].some(
          (el) => el.shadowRoot !== null && find(el.shadowRoot),
        );
      return find(document);
    }, null);
  } finally {
    await page.context().setOffline(false);
  }
}

// Short: the session's socket path, under the system's temporary directory,
// must fit macOS's 104 bytes.
const session = `os-${process.pid}`;

/** Runs a step in the browser. Asynchronous, since this process's own
 * server must answer the page meanwhile. */
async function step<O>(
  fn: (page: Page, o: O) => Promise<unknown>,
  o: O,
): Promise<unknown> {
  const child = spawn(
    "playwright-cli",
    [
      `-s=${session}`,
      "run-code",
      `async page => { ${fn.toString()}\nreturn JSON.stringify(await ${fn.name}(page, ${JSON.stringify(o)})); }`,
    ],
    { cwd: work },
  );
  let out = "";
  child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (out += chunk.toString()));
  const status = await new Promise<number | null>((resolve) =>
    child.on("close", resolve),
  );
  const result = /### Result\n(.*)\n/.exec(out)?.[1];
  if (status !== 0 || result === undefined) throw new Error(`${fn.name}: ${out}`);
  return JSON.parse(JSON.parse(result) as string);
}

/** Serves the builds and opens the browser; returns the origin. */
async function start(): Promise<string> {
  const server = http.createServer(respond);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (typeof address !== "object" || address === null) throw new Error("no port");
  let opened = false;
  process.on("exit", () => {
    if (opened) spawnSync("playwright-cli", [`-s=${session}`, "close"], { cwd: work });
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.on(signal, () => process.exit(1));
  spawnSync(
    "playwright-cli",
    [`-s=${session}`, "open", "--browser=chrome", "about:blank"],
    {
      cwd: work,
    },
  );
  opened = true;
  return `http://127.0.0.1:${address.port}`;
}

const failures: string[] = [];

function check(ok: boolean, line: string): void {
  console.log(`${ok ? "ok  " : "FAIL"} ${line}`);
  if (!ok) failures.push(line);
}

interface Ended {
  state: string;
  ms: number;
}

/** Steps 1 to 3: an install, and an update that must install. */
async function installAndUpdate(origin: string): Promise<void> {
  const installed = (await step(install, { origin })) as string;
  check(installed === "installed", `install ${BUILDS[0]}: ${installed}`);
  host.build = BUILDS[1];
  const second = (await step(update, { wait: 120_000 })) as Ended;
  check(
    second.state === "installed",
    `update to ${BUILDS[1]}: ${second.state} after ${second.ms} ms`,
  );
  await step(activate, { origin });
  const after = (await step(preferences, { origin, log: false })) as { text: string };
  check(
    after.text.includes(`Version ${BUILDS[1]}`),
    `runs ${BUILDS[1]} after the update`,
  );
}

/** Step 4: an update with a file stalled, which must fail and say so.
 * Returns the latest download's log. */
async function stalledUpdate(): Promise<string> {
  const stalled = labeledFile(BUILDS[2]);
  host.stall = stalled;
  host.build = BUILDS[2];
  const third = (await step(update, { wait: 3 * STALL_LIMIT + 30_000 })) as Ended;
  check(
    third.state === "redundant" && third.ms >= 2 * STALL_LIMIT,
    `update to ${BUILDS[2]} with ${stalled} stalled: ${third.state} after ${third.ms} ms`,
  );
  host.stall = null;
  host.build = BUILDS[1]; // no update waits on the next page load
  const failed = (await step(preferences, { origin: null, log: true })) as {
    status: string;
    log: string;
  };
  check(
    failed.status.includes("try again"),
    `Preferences says: ${failed.status.trim()}`,
  );
  const latest = failed.log.split("\n\n")[0] ?? "";
  check(
    latest.includes(`stalled: assets/${stalled}`) &&
      latest.includes("failed: the installed version is kept"),
    "the download log names the stall and the failure",
  );
  return latest;
}

async function main(): Promise<void> {
  for (const version of BUILDS) build(version);
  const origin = await start();
  await installAndUpdate(origin);
  const latest = await stalledUpdate();
  check(
    (await step(playOffline, { origin })) === true,
    `a game opens offline on ${BUILDS[1]}`,
  );
  console.log(
    `served ${host.altered} pages altered in transit, and ${host.stalled} stalled requests`,
  );
  if (failures.length > 0) console.log(`\nthe latest download log:\n${latest}`);
  process.exit(failures.length === 0 ? 0 : 1);
}

if (import.meta.main) await main();
