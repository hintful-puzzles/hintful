/**
 * A game played in the browser, end to end: `npm run play-smoke -- <game>
 * [--type <params>] [--id <game id>] [--look <steps>] [--phone] [--out <dir>]`.
 *
 * What a flip runs before it is done (`docs/testing.md` § "A game played in
 * the browser"), and what each flip scripted again by hand: it starts this
 * tree's dev server on a free port, opens the game in Chrome through
 * `playwright-cli`, and
 *
 *   1. waits for the deal: the board's canvas, and no deal message;
 *   2. presses the board, and then `1` where the press alone made no move,
 *      and says where a move was made (Undo came on); then the same with the
 *      right button, a note in the games that take one that way; and undoes
 *      back to the deal each time;
 *   3. zooms the board and presses arrow keys, checking after each one the
 *      game takes that where the keys act is found, small and in sight; and
 *      undoes back to the deal;
 *   4. walks the hint to the end, pressing the Hint control through its
 *      beats, reading each step's sentence after "Explain the hint";
 *   5. screenshots the dealt board, the zoomed board, the finish (its
 *      dialog), the solved board, and the solved board in the dark scheme,
 *      into `--out` (a directory of the system's temporary one by default,
 *      never this tree);
 *   6. reports the console's errors, the page's exceptions and the failed
 *      requests, and exits 1 where the walk did not solve the board or any of
 *      those is not empty.
 *
 * `--id` opens a board by its game ID, as a shared link does. `--look n`
 * walks nothing: it applies n steps of the hint, screenshots the board and the
 * next step's words, and films that step being applied, its frames side by side
 * in `film.png`. It is for looking at one position, and at how a move is shown.
 * `--phone` shows the page as a phone in the dark scheme does.
 *
 * It is a smoke, not a judgment: the screenshots are for looking at, and
 * the sentences for reading. It kills only the server it started.
 *
 * The traps it handles, each of which cost a flip a round trip:
 *
 * - The Hint control cycles "Hint", "Explain the hint", "Apply the hint",
 *   and says "Thinking…" while a press is answered; it is disabled, not
 *   gone, once the board is solved (`puzzle/main/command-list.ts`).
 * - The hint's sentence and the board's canvas are inside shadow roots, which
 *   `innerText` of the body does not see: they are found by walking them.
 * - A press is held 80 ms: the board takes a press asynchronously, and two
 *   instant clicks in one round trip merge.
 * - A game's first open, in a fresh profile as every run's is, lays a card
 *   of its rules over the board and the controls until its Play is pressed.
 * - The dark scheme is the setting `colorScheme` (`store/settings.ts`),
 *   whose `localStorage` copy is read only before the store loads; a fresh
 *   profile's is "system", which the emulated media sets. Set in the store
 *   instead, it takes a reload, which deals the board again.
 * - The dev server serves no `precache-size.json`, which only a build
 *   writes; its 404 is not reported.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

function usage(why: string): never {
  console.error(`play-smoke: ${why}`);
  console.error(
    "usage: npm run play-smoke -- <game> [--type <params>] [--id <game id>] [--look <steps>] [--phone] [--out <dir>]",
  );
  process.exit(2);
}

const argv = process.argv.slice(2);
let game: string | null = null;
let type: string | null = null;
let id: string | null = null;
let steps: number | null = null;
let phone = false;
let out: string | null = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--type") type = argv[++i] ?? usage("--type needs params");
  else if (argv[i] === "--id") id = argv[++i] ?? usage("--id needs a game ID");
  else if (argv[i] === "--phone") phone = true;
  else if (argv[i] === "--look") {
    steps = Number(argv[++i]);
    if (!Number.isInteger(steps) || steps < 0) usage("--look needs a count of steps");
  } else if (argv[i] === "--out")
    out = path.resolve(argv[++i] ?? usage("--out needs a directory"));
  else if (argv[i].startsWith("-")) usage(`no option ${argv[i]}`);
  else game = argv[i];
}
if (game === null) usage("name the game");
if (id !== null && type !== null) usage("--id says the type itself");
const shots = out ?? mkdtempSync(path.join(tmpdir(), `play-smoke-${game}-`));
mkdirSync(shots, { recursive: true });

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

/** The settings a page walk takes. */
interface WalkOptions {
  url: string;
  shots: string;
  /** Presses of the Hint control before the walk gives up. */
  presses: number;
  /** The hint's steps to apply before looking, or `null` to walk the game. */
  look: number | null;
  phone: boolean;
}

/** What a page walk returns. */
interface WalkReport {
  dealt: boolean;
  input: string[];
  /** Arrow keys the game took while zoomed, each of which was looked at. */
  followed: number;
  steps: number;
  sentences: string[];
  solved: boolean;
  stalled: string | null;
  errors: string[];
  failed: string[];
  shots: string[];
}

/** The minimum of Playwright's API the walk uses, as `playwright-cli` hands
 * it a page. */
interface Locator {
  first(): Locator;
  count(): Promise<number>;
  isDisabled(): Promise<boolean>;
  innerText(): Promise<string>;
  click(): Promise<void>;
}
interface Page {
  goto(url: string): Promise<unknown>;
  setViewportSize(o: { width: number; height: number }): Promise<void>;
  setContent(html: string): Promise<void>;
  close(): Promise<void>;
  context(): {
    newPage(): Promise<Page>;
    newCDPSession(page: Page): Promise<Devtools>;
  };
  emulateMedia(o: { colorScheme: "dark" | "light" }): Promise<void>;
  waitForTimeout(ms: number): Promise<void>;
  screenshot(o: { path: string; fullPage?: boolean }): Promise<unknown>;
  evaluate<T>(fn: () => T | Promise<T>): Promise<T>;
  getByRole(role: string, o: { name: RegExp | string; exact?: boolean }): Locator;
  locator(selector: string): Locator;
  on(event: string, fn: (x: never) => void): void;
  mouse: {
    move(x: number, y: number): Promise<void>;
    down(o?: { button: "left" | "right" }): Promise<void>;
    up(o?: { button: "left" | "right" }): Promise<void>;
  };
  keyboard: { press(key: string): Promise<void> };
}

/** What films the page: Chrome's own protocol. */
interface Devtools {
  on(event: string, fn: (frame: { data: string; sessionId: number }) => void): void;
  send(method: string, params?: object): Promise<unknown>;
}

/**
 * The walk, run in `playwright-cli`'s process by `run-code`. It is sent as
 * source, so it and its parts, {@link WALK_PARTS}, name nothing outside
 * themselves but each other.
 */
async function walk(page: Page, o: WalkOptions): Promise<WalkReport> {
  const r: WalkReport = {
    dealt: false,
    input: [],
    followed: 0,
    steps: 0,
    sentences: [],
    solved: false,
    stalled: null,
    errors: [],
    failed: [],
    shots: [],
  };
  listen(page, r);
  const w: Walk = {
    page,
    o,
    r,
    undo: page.getByRole("button", { name: "Undo", exact: true }).first(),
  };
  if (o.phone) {
    await page.setViewportSize({ width: 412, height: 860 });
    await page.emulateMedia({ colorScheme: "dark" });
  }
  if (!(await deal(w))) return r;
  if (o.look !== null) {
    await lookAt(w, o.look);
    return r;
  }
  const board = (await look(page)).canvas;
  if (board === null) return r;
  await tryInput(w, board);
  await followZoom(w, board);
  await walkHint(w);
  await darkScheme(w);
  return r;
}

/** A walk's page, its settings and report, and the Undo control it presses. */
interface Walk {
  page: Page;
  o: WalkOptions;
  r: WalkReport;
  undo: Locator;
}

/** Report the console's errors, the page's exceptions and the failed
 * requests into `r`. */
function listen(page: Page, r: WalkReport): void {
  page.on("console", (m: { type(): string; text(): string }) => {
    // A failed load is a response, reported below with its address.
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource"))
      r.errors.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e: Error) => r.errors.push(`exception: ${e.message}`));
  page.on("response", (res: { status(): number; url(): string }) => {
    if (res.status() >= 400 && !res.url().endsWith("/precache-size.json"))
      r.failed.push(`${res.status()} ${res.url()}`);
  });
  page.on("requestfailed", (req: { url(): string }) =>
    r.failed.push(`failed ${req.url()}`),
  );
}

/** What the shadow roots hold: the board's canvas and the hint's sentence. */
interface Seen {
  canvas: Box | null;
  hint: string;
  dealing: boolean;
}
type Box = { x: number; y: number; w: number; h: number };

function look(page: Page): Promise<Seen> {
  return page.evaluate((): Seen => {
    let canvas: Seen["canvas"] = null as Seen["canvas"];
    let hint = "";
    let dealing = false;
    const visit = (root: Document | ShadowRoot) => {
      for (const el of root.querySelectorAll("*")) {
        if (el.tagName === "CANVAS" && canvas === null) {
          const b = el.getBoundingClientRect();
          if (b.width > 50) canvas = { x: b.x, y: b.y, w: b.width, h: b.height };
        }
        const cls = el.classList;
        if (cls.contains("hint") && !cls.contains("hint-sizer"))
          hint = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        if (cls.contains("deal")) dealing = true;
        if (el.shadowRoot) visit(el.shadowRoot);
      }
    };
    visit(document);
    return { canvas, hint, dealing };
  });
}

async function shot({ page, o, r }: Walk, name: string): Promise<void> {
  const file = `${o.shots}/${name}.png`;
  await page.screenshot({ path: file });
  r.shots.push(file);
}

async function press(
  page: Page,
  x: number,
  y: number,
  button: "left" | "right",
): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.waitForTimeout(80);
  await page.mouse.up({ button });
  await page.waitForTimeout(150);
}

/** One Undo. A move that loses the board (a mine, a snag) opens the end
 * notification over the toolbar: it is closed first, as a player would close
 * it. */
async function undoOnce({ page, undo }: Walk): Promise<void> {
  const open = page.locator("puzzle-end-notification dialog[open]");
  if ((await open.count()) > 0) {
    await page.keyboard.press("Escape");
    for (let t = 0; t < 30 && (await open.count()) > 0; t++)
      await page.waitForTimeout(100);
  }
  await undo.click();
}

/** Undo back to the deal, and close whatever the last press left open. */
async function undoToDeal(w: Walk): Promise<void> {
  for (let k = 0; k < 20 && !(await w.undo.isDisabled()); k++) {
    await undoOnce(w);
    await w.page.waitForTimeout(100);
  }
  await w.page.keyboard.press("Escape");
}

/** 1. The deal, and the rules' card a first open lays over it. */
async function deal(w: Walk): Promise<boolean> {
  const { page, o, r } = w;
  await page.goto(o.url);
  for (let t = 0; t < 300; t++) {
    const seen = await look(page);
    if (seen.canvas !== null && !seen.dealing) {
      r.dealt = true;
      break;
    }
    await page.waitForTimeout(100);
  }
  if (!r.dealt) return false;
  // A game's first open shows its rules over the board, until Play. Every
  // run's open is a first, and on a busy machine the card comes seconds
  // after the deal: a press made before it shows lands on the card.
  const play = page.getByRole("button", { name: "Play", exact: true }).first();
  for (let t = 0; t < 100 && (await play.count()) === 0; t++)
    await page.waitForTimeout(100);
  if ((await play.count()) > 0) {
    await play.click();
    for (let t = 0; t < 50 && (await play.count()) > 0; t++)
      await page.waitForTimeout(100);
  }
  await page.waitForTimeout(300);
  await shot(w, "dealt");
  return true;
}

/** 2. Input, then back to the deal. */
async function tryInput(w: Walk, board: Box): Promise<void> {
  const { page, r, undo } = w;
  // The middle of a board of an even count of squares is a line between
  // two, so the press moves off it until one makes a move.
  const at = [
    [0.5, 0.5],
    [0.59, 0.59],
    [0.41, 0.41],
    [0.3, 0.7],
  ] as const;
  for (const [button, what] of [
    ["left", "a press"],
    ["right", "a right press"],
  ] as const) {
    let made = "no move at any of four points";
    for (const [fx, fy] of at) {
      await press(page, board.x + fx * board.w, board.y + fy * board.h, button);
      const pressed = !(await undo.isDisabled());
      if (!pressed) {
        await page.keyboard.press("1");
        await page.waitForTimeout(150);
      }
      const moved = !(await undo.isDisabled());
      await undoToDeal(w);
      if (pressed || moved) {
        made = `${pressed ? "the press made a move" : "the press, then 1, made a move"} at (${fx}, ${fy}) of the board`;
        break;
      }
    }
    r.input.push(`${what}: ${made}`);
  }
}

/** The interactive view's zoom, as the page reports it. */
interface Zoomed {
  taken: number;
  box: Box | null;
  view: {
    board: { w: number; h: number };
    canvas: { w: number; h: number };
    origin: { x: number; y: number };
  };
}

/** Zoom the view by `factor` (above 1), fit it (0) or leave it (1), and read
 * where the keys act. */
function zoomed(page: Page, factor: number): Promise<Zoomed | null> {
  return page.evaluate<Zoomed | null>(
    new Function(`return (async () => {
          const find = (root) => {
            for (const el of root.querySelectorAll("*")) {
              if (el.localName === "puzzle-view-interactive") return el;
              const inner = el.shadowRoot && find(el.shadowRoot);
              if (inner) return inner;
            }
            return null;
          };
          const v = find(document);
          if (!v?.boardView) return null;
          if (${factor} > 1) { v.focus(); await v.zoomView(${factor}); }
          if (${factor} === 0) await v.fitView();
          return {
            taken: v.puzzle.keysTaken,
            box: await v.puzzle.keysBox(),
            view: v.boardView,
          };
        })()`) as () => Promise<Zoomed | null>,
  );
}

/** 3. The zoomed board, followed by the arrow keys, then back to the deal. */
async function followZoom(w: Walk, board: Box): Promise<void> {
  const { page, r } = w;
  let before = await zoomed(page, 5);
  if (before === null) r.errors.push("zoom: no board view was found");
  else if (before.view.board.w * before.view.board.h <= board.w * board.h * 4)
    r.errors.push("zoom: the board did not grow");
  for (const key of [
    "ArrowRight",
    "ArrowDown",
    "ArrowRight",
    "ArrowDown",
    "ArrowLeft",
  ]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(500);
    const now = await zoomed(page, 1);
    if (now === null || before === null || now.taken === before.taken) continue;
    before = now;
    r.followed++;
    lookAtKeys(r, now, key);
  }
  await shot(w, "zoomed");
  await zoomed(page, 0);
  await undoToDeal(w);
}

/** Where the keys act after `key`: found, small and in sight. */
function lookAtKeys(r: WalkReport, { box, view }: Zoomed, key: string): void {
  if (box === null) {
    r.errors.push(`zoom: nowhere to show after ${key}`);
    return;
  }
  // Two frames of the miniature differ only where the cursor is hidden: a
  // pixel left over from the last one makes this most of the board, which
  // only a real canvas shows.
  if (box.w * box.h > (view.board.w * view.board.h) / 4)
    r.errors.push(`zoom: after ${key} the keys act on over a quarter of the board`);
  const x = box.x + box.w / 2 - view.origin.x;
  const y = box.y + box.h / 2 - view.origin.y;
  if (x < 0 || y < 0 || x > view.canvas.w || y > view.canvas.h)
    r.errors.push(`zoom: after ${key} where the keys act is out of sight`);
}

/** 4. The hint walk. */
async function walkHint(w: Walk): Promise<void> {
  const { page, o, r } = w;
  const hint = page
    .getByRole("button", {
      name: /^(Hint|Explain the hint|Apply the hint|Thinking…)$/,
    })
    .first();
  let same = 0;
  let last = "";
  for (let p = 0; p < o.presses; p++) {
    if ((await hint.count()) === 0) {
      r.stalled = "no Hint control";
      break;
    }
    if (await hint.isDisabled()) {
      r.solved = true;
      break;
    }
    const label = (await hint.innerText()).trim();
    if (label === "Thinking…") {
      await page.waitForTimeout(100);
      continue;
    }
    await pressHint(w, hint, label);
    // A refusal leaves the control where it was: the walk cannot go on.
    const now = `${(await hint.innerText()).trim()}|${(await look(page)).hint}`;
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= 3) {
      r.stalled = (await look(page)).hint || `the control stays at "${label}"`;
      break;
    }
  }
  // The solve's flash sweeps the board for a while, and then the finish's
  // dialog covers it: each has its shot.
  await page.waitForTimeout(3000);
  await shot(w, "finished");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await shot(w, "solved");
}

/** `steps` of the hint applied, the board and the next step's words shot, and
 * that step filmed as it is applied. */
async function lookAt(w: Walk, steps: number): Promise<void> {
  const { page, o, r } = w;
  const hint = page
    .getByRole("button", {
      name: /^(Hint|Explain the hint|Apply the hint|Thinking…)$/,
    })
    .first();
  // Up to the words of the step after them, which "Apply the hint" follows.
  for (let p = 0; p < o.presses && !(await hint.isDisabled()); p++) {
    const label = (await hint.innerText()).trim();
    if (label === "Apply the hint" && r.steps === steps) break;
    if (label === "Thinking…") await page.waitForTimeout(100);
    else await pressHint(w, hint, label);
    // A step applied is on its way for a while.
    if (label === "Apply the hint") await page.waitForTimeout(1500);
  }
  // The marks take the colors of the words that name them a moment after they
  // are drawn, and before that an arrow shows in another role's color.
  await page.waitForTimeout(700);
  await shot(w, "looked");
  if (await hint.isDisabled()) {
    r.solved = true;
    return;
  }
  await filmOf(w, () => hint.click());
}

/** What the board shows for two seconds after `act`, a strip of frames. */
async function filmOf({ page, o, r }: Walk, act: () => Promise<void>): Promise<void> {
  const film = await page.context().newCDPSession(page);
  const frames: string[] = [];
  film.on("Page.screencastFrame", ({ data, sessionId }) => {
    frames.push(data);
    void film.send("Page.screencastFrameAck", { sessionId });
  });
  await film.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await act();
  await page.waitForTimeout(2000);
  await film.send("Page.stopScreencast");
  const every = Math.max(1, Math.ceil(frames.length / 12));
  const strip = await page.context().newPage();
  await strip.setViewportSize({ width: 1600, height: 900 });
  await strip.setContent(
    frames
      .filter((_, i) => i % every === 0)
      .map((data) => `<img width="390" src="data:image/png;base64,${data}">`)
      .join(""),
  );
  await strip.waitForTimeout(500);
  const file = `${o.shots}/film.png`;
  await strip.screenshot({ path: file, fullPage: true });
  r.shots.push(file);
  await strip.close();
}

/** Press the Hint control showing `label`, wait for its answer, and note a
 * sentence explained or a step applied. */
async function pressHint(
  { page, r }: Walk,
  hint: Locator,
  label: string,
): Promise<void> {
  const before = (await look(page)).hint;
  await hint.click();
  for (let t = 0; t < 100; t++) {
    await page.waitForTimeout(50);
    if (
      (await hint.isDisabled()) ||
      (await hint.innerText()).trim() !== label ||
      (await look(page)).hint !== before
    )
      break;
  }
  if (label === "Explain the hint") r.sentences.push((await look(page)).hint);
  if (label === "Apply the hint") r.steps++;
}

/** 5. The dark scheme, as the system asks for it: a reload would deal the
 * board again, its moves not yet saved. */
async function darkScheme(w: Walk): Promise<void> {
  await w.page.emulateMedia({ colorScheme: "dark" });
  await w.page.waitForTimeout(500);
  const dark = await w.page.evaluate(() =>
    document.documentElement.className.includes("wa-dark"),
  );
  if (!dark) w.r.errors.push("the dark scheme did not take: no wa-dark on the page");
  await shot(w, "solved-dark");
}

/** The walk and every function it calls, sent together as its source. */
const WALK_PARTS = [
  walk,
  listen,
  look,
  shot,
  press,
  undoOnce,
  undoToDeal,
  deal,
  tryInput,
  zoomed,
  followZoom,
  lookAtKeys,
  walkHint,
  lookAt,
  filmOf,
  pressHint,
  darkScheme,
];

function cli(args: readonly string[]): string {
  const r = spawnSync("playwright-cli", args, { cwd: shots, encoding: "utf8" });
  if (r.error !== undefined) usage(`playwright-cli: ${r.error.message}`);
  if (r.status !== 0)
    throw new Error(`playwright-cli ${args[1]}: ${r.stdout}${r.stderr}`);
  return r.stdout;
}

async function main(): Promise<void> {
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
  const session = `play-smoke-${process.pid}`;
  let opened = false;
  const stop = () => {
    if (opened) spawnSync("playwright-cli", [`-s=${session}`, "close"], { cwd: shots });
    server.kill();
  };
  process.on("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.on(signal, () => process.exit(1));

  const origin = `http://127.0.0.1:${port}`;
  console.error(`play-smoke: the dev server at ${origin}`);
  let up = false;
  for (let t = 0; t < 120 && !up; t++) {
    up = await fetch(origin).then(
      (res) => res.ok,
      () => false,
    );
    if (!up) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!up) throw new Error(`the dev server at ${origin} did not answer in a minute`);

  const query = Object.entries({ type, id }).flatMap(([k, v]) =>
    v === null ? [] : [`?${k}=${encodeURIComponent(v)}`],
  );
  const url = `${origin}/${game}${query.join("")}`;
  cli([`-s=${session}`, "open", "about:blank"]);
  opened = true;
  console.error(`play-smoke: walking ${url}`);
  const options: WalkOptions = { url, shots, presses: 3000, look: steps, phone };
  const printed = cli([
    `-s=${session}`,
    "run-code",
    `async page => { ${WALK_PARTS.join("\n")}\nreturn JSON.stringify(await walk(page, ${JSON.stringify(options)})); }`,
  ]);
  const result = /### Result\n(.*)\n/.exec(printed)?.[1];
  if (result === undefined) throw new Error(`no result from the walk:\n${printed}`);
  const r = JSON.parse(JSON.parse(result) as string) as WalkReport;

  // The server would hold the process open: the exit closes both.
  process.exit(steps === null ? reportWalk(r) : reportLook(r, steps));
}

/** What a look saw, printed; the exit's status. */
function reportLook(r: WalkReport, asked: number): number {
  const lines = [
    `${game}: ${r.dealt ? "dealt" : "NOT DEALT"}, ${r.steps} of ${asked} steps applied${r.solved ? ", solved" : ""}`,
    ...r.sentences.slice(-1).map((l) => `  "${l}"`),
    ...problems(r),
    `  screenshots: ${r.shots.join(", ")}`,
  ];
  console.log(lines.join("\n"));
  return r.dealt && r.errors.length + r.failed.length === 0 ? 0 : 1;
}

const problems = (r: WalkReport): string[] => [
  ...r.errors.map((e) => `  error: ${e}`),
  ...r.failed.map((f) => `  request: ${f}`),
];

/** What the walk saw, printed; the exit's status. */
function reportWalk(r: WalkReport): number {
  const lines = [
    `${game}${type === null ? "" : ` (${type})`}: ${r.dealt ? "dealt" : "NOT DEALT"}`,
    ...r.input.map((l) => `  input: ${l}`),
    `  zoomed: ${r.followed} of 5 arrow keys taken, each looked at`,
    `  hint: ${r.steps} steps applied, ${r.solved ? "solved" : "NOT SOLVED"}${r.stalled === null ? "" : `; stalled at: ${r.stalled}`}`,
    ...r.sentences.slice(0, 5).map((s) => `    "${s}"`),
    ...(r.sentences.length > 5 ? [`    … ${r.sentences.length - 5} more`] : []),
    ...problems(r),
    `  screenshots: ${r.shots.join(", ")}`,
  ];
  console.log(lines.join("\n"));
  return r.dealt && r.solved && r.errors.length + r.failed.length === 0 ? 0 : 1;
}

await main();
