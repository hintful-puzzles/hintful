/**
 * This tree's app in Chrome, for a script: its dev server on a free port and a
 * `playwright-cli` browser of its own, both closed when the script exits, and
 * nothing it did not start.
 */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const address = s.address();
      s.close(() =>
        typeof address === "object" && address !== null
          ? resolve(address.port)
          : reject(new Error("no port")),
      );
    });
  });

/** The dev server, once it answers. It is killed when the script exits. */
async function devServer(name: string): Promise<string> {
  const port = await freePort();
  const server = spawn(
    process.execPath,
    [
      path.join(ROOT, "node_modules/vite/bin/vite.js"),
      "--port",
      String(port),
      "--strictPort",
      "--host",
      "127.0.0.1",
    ],
    { cwd: ROOT, stdio: "ignore" },
  );
  process.on("exit", () => server.kill());
  const origin = `http://127.0.0.1:${port}`;
  console.error(`${name}: the dev server at ${origin}`);
  let up = false;
  for (let t = 0; t < 120 && !up; t++) {
    up = await fetch(origin).then(
      (res) => res.ok,
      () => false,
    );
    if (!up) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!up) throw new Error(`the dev server at ${origin} did not answer in a minute`);

  return origin;
}

export interface AppInChrome {
  /** The dev server's origin. */
  readonly origin: string;
  /** Run `code`, the source of an async function of Playwright's page that
   * answers a string of JSON, and read the answer. */
  run(code: string): unknown;
}

/** Start both for the script `name`, whose browser writes into `cwd`. The
 * server holds the process open, so the script ends with `process.exit`. */
export async function appInChrome(name: string, cwd: string): Promise<AppInChrome> {
  const cli = (args: readonly string[]): string => {
    const r = spawnSync("playwright-cli", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });
    if (r.error !== undefined) throw new Error(`playwright-cli: ${r.error.message}`);
    if (r.status !== 0)
      throw new Error(`playwright-cli ${args[1]}: ${r.stdout}${r.stderr}`);
    return r.stdout;
  };

  const session = `${name}-${process.pid}`;
  let opened = false;
  process.on("exit", () => {
    if (opened) spawnSync("playwright-cli", [`-s=${session}`, "close"], { cwd });
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.on(signal, () => process.exit(1));

  const origin = await devServer(name);
  cli([`-s=${session}`, "open", "about:blank"]);
  opened = true;
  return {
    origin,
    run(code) {
      const printed = cli([`-s=${session}`, "run-code", code]);
      const result = /### Result\n(.*)\n/.exec(printed)?.[1];
      if (result === undefined) throw new Error(`no result from the page:\n${printed}`);
      return JSON.parse(JSON.parse(result) as string);
    },
  };
}
