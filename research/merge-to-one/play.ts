/** The merge-to-one prototype, playable: `build.ts` puts it in `page.html`. */
import { BOARDS } from "./boards.ts";
import {
  anyMerge,
  type Board,
  beside,
  canFinish,
  left,
  type Merge,
  merge,
  nextStep,
  type Reason,
} from "./rules.ts";

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const board = el("board");
const says = el("says");
const warn = el<HTMLInputElement>("warn");
board.tabIndex = 0;

/** By how many doublings from 1: the tile, and the number on it. */
const COLORS = [
  ["#fff4dc", "#2a1840"],
  ["#ffdf9e", "#2a1840"],
  ["#ffb866", "#2a1840"],
  ["#ff8f6b", "#2a1840"],
  ["#f7a1c4", "#2a1840"],
  ["#c9a0f0", "#2a1840"],
  ["#8fb4ff", "#2a1840"],
  ["#6fd6e0", "#2a1840"],
  ["#7fdca4", "#2a1840"],
  ["#1f7a5c", "#ffffff"],
  ["#2456b8", "#ffffff"],
  ["#8a2f9e", "#ffffff"],
];

interface Kept {
  at: number;
  moves: Merge[];
  done: number[];
  warn: boolean;
}

const KEY = "merge-to-one-prototype";
const kept: Kept = { at: 0, moves: [], done: [], warn: false };
try {
  Object.assign(kept, JSON.parse(localStorage.getItem(KEY) ?? "{}"));
} catch {
  // The page may be refused storage, and then starts afresh.
}
function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // As above.
  }
}

const parsed = (k: number): Board => {
  const cells = BOARDS[k].split(" ").map(Number);
  return { n: Math.sqrt(cells.length), cells };
};

/** Every board since the start, the one in play last. */
let past: Board[] = [];
const now = () => past[past.length - 1];
let tiles = new Map<number, HTMLElement>();
let held: number | null = null;
let hint: Reason | null = null;
let cursor: number | null = null;

// --- drawing -------------------------------------------------------------------

function put(e: HTMLElement, i: number): HTMLElement {
  const { n } = now();
  e.style.setProperty("--x", String(i % n));
  e.style.setProperty("--y", String(Math.floor(i / n)));
  return e;
}

function face(e: HTMLElement, v: number): void {
  const [c, t] = COLORS[Math.log2(v)];
  e.style.setProperty("--c", c);
  e.style.setProperty("--t", t);
  e.style.setProperty("--f", String([0.5, 0.5, 0.42, 0.34, 0.27][String(v).length]));
  (e.firstElementChild as HTMLElement).textContent = String(v);
}

function tile(i: number, v: number): HTMLElement {
  const e = document.createElement("div");
  e.className = "tile";
  e.append(document.createElement("b"));
  face(e, v);
  board.append(put(e, i));
  return e;
}

/** Draws the board afresh. */
function redraw(): void {
  const { n, cells } = now();
  board.style.setProperty("--n", String(n));
  board.replaceChildren(...cells.map((_, i) => put(document.createElement("i"), i)));
  tiles = new Map(cells.flatMap((v, i) => (v > 0 ? [[i, tile(i, v)]] : [])));
  marks();
}

function marks(): void {
  for (const e of board.querySelectorAll(".ring")) e.remove();
  const ring = (i: number, kind: string) => {
    const e = document.createElement("div");
    e.className = `ring ${kind}`;
    board.append(put(e, i));
  };
  if (hint !== null) {
    ring(hint.move.from, "from");
    ring(hint.move.to, "to");
    for (const i of hint.fault?.at ?? []) if (now().cells[i] > 0) ring(i, "bad");
  }
  if (cursor !== null) ring(cursor, "cursor");
  for (const [i, e] of tiles) e.classList.toggle("held", i === held);
}

// --- what is said ----------------------------------------------------------------

const back = (): number => {
  let k = 0;
  while (!canFinish(past[past.length - 1 - k])) k++;
  return k;
};
const lost = (): string => {
  const k = back();
  return `This board can no longer be finished. Undo ${k === 1 ? "the last merge" : `the last ${k} merges`} to be back on the way.`;
};

function status(words?: string): void {
  const b = now();
  const done = left(b) === 1;
  if (words !== undefined) says.textContent = words;
  else if (done) says.textContent = "Done: one number is left.";
  else if (!anyMerge(b))
    says.textContent = `No two equal numbers are beside each other, and ${left(b)} are left. Undo or restart.`;
  else if (warn.checked && !canFinish(b)) says.textContent = lost();
  else says.textContent = `${left(b)} numbers left.`;
  el<HTMLButtonElement>("undo").disabled = past.length === 1;
  el<HTMLButtonElement>("restart").disabled = past.length === 1;
  el<HTMLButtonElement>("hint").disabled = done;
}

function wordsOf({ move, single, fault, ahead, eitherSquare }: Reason): string {
  const b = now();
  const v = b.cells[move.from];
  if (left(b) === 2) return "Merge the last two, on either square.";
  const pair =
    single !== null
      ? `Nothing smaller than ${v} is left, so no new ${v} can appear. One of the ringed ${v}s has no other ${v} beside it, so these two must merge.`
      : `Nothing smaller than ${v} is left, so every ${v} must merge with another. The ringed two go together: each other way to pair them gets stuck.`;
  if (eitherSquare) return `${pair} Either square will do.`;
  const wrong = "Were it to land on the dashed ring";
  if (fault?.kind === "cut")
    return `${pair} Their sum must land on the solid ring. ${wrong}, the solid one would be empty, and the numbers marked × cut off from the rest.`;
  if (fault?.kind === "alone") {
    const after = merge(b, { from: move.to, to: move.from });
    const low = after.cells[fault.at[0]];
    const where = fault.at.includes(move.from)
      ? `that ${low} would have no other ${low} beside it, and nothing smaller is left to make one`
      : `the ${low} marked × would have no other ${low} beside it, and nothing smaller is left to make one`;
    return `${pair} Their sum must land on the solid ring. ${wrong}, ${where}.`;
  }
  return `${pair} Their sum must land on the solid ring. ${wrong}, every way on gets stuck, though not at once (${ahead === 1 ? "1 merge" : `${ahead} merges`} to try).`;
}

// --- play ------------------------------------------------------------------------

function make(m: Merge): void {
  const next = merge(now(), m);
  const [moving, target] = [tiles.get(m.from), tiles.get(m.to)];
  if (moving === undefined || target === undefined) throw new Error("no such number");
  past.push(next);
  kept.moves.push(m);
  [held, hint] = [null, null];
  tiles.delete(m.from);
  moving.classList.remove("held", "drag");
  moving.classList.add("going");
  put(moving, m.to);
  setTimeout(() => {
    moving.remove();
    face(target, next.cells[m.to]);
    target.classList.remove("pop");
    void target.offsetWidth;
    target.classList.add("pop");
  }, 130);
  if (left(next) === 1 && !kept.done.includes(kept.at)) kept.done.push(kept.at);
  keep();
  list();
  marks();
  status();
}

/** Merges `from` into `to` where the rules allow it, or says why they do not. */
function attempt(from: number, to: number): void {
  const { n, cells } = now();
  held = null;
  if (cells[to] === 0) status("A number cannot move to an empty square.");
  else if (!beside(n, from).includes(to))
    status("Only numbers side by side merge, not across a corner or a gap.");
  else if (cells[from] !== cells[to])
    status(`${cells[from]} and ${cells[to]} are not equal, so they do not merge.`);
  else make({ from, to });
  marks();
}

function press(i: number): void {
  if (held === i) held = null;
  else if (held !== null && now().cells[i] > 0 && beside(now().n, held).includes(i))
    attempt(held, i);
  else held = now().cells[i] > 0 ? i : null;
  marks();
}

const spot = (e: PointerEvent) => {
  const r = board.getBoundingClientRect();
  const { n } = now();
  const at = (v: number) => ((v / r.width - 0.03) / 0.94) * n;
  return { x: at(e.clientX - r.left), y: at(e.clientY - r.top) };
};

let drag: { from: number; x: number; y: number; dx: number; dy: number } | null = null;

board.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0 || left(now()) === 1) return;
  const { n, cells } = now();
  const { x, y } = spot(e);
  const clamp = (v: number) => Math.min(n - 1, Math.max(0, Math.floor(v)));
  const i = clamp(y) * n + clamp(x);
  cursor = null;
  if (cells[i] === 0) {
    held = null;
    marks();
    return;
  }
  drag = { from: i, x, y, dx: 0, dy: 0 };
  board.setPointerCapture(e.pointerId);
  marks();
});

board.addEventListener("pointermove", (e) => {
  if (drag === null || !board.hasPointerCapture(e.pointerId)) return;
  const { n } = now();
  const { from } = drag;
  const { x, y } = spot(e);
  let [dx, dy] = [x - drag.x, y - drag.y];
  if (Math.abs(dx) > Math.abs(dy)) dy = 0;
  else dx = 0;
  // A number goes one square at most, and not off the board.
  const [cx, cy] = [from % n, Math.floor(from / n)];
  dx = Math.min(1, n - 1 - cx, Math.max(-1, -cx, dx));
  dy = Math.min(1, n - 1 - cy, Math.max(-1, -cy, dy));
  Object.assign(drag, { dx, dy });
  const e2 = tiles.get(from) as HTMLElement;
  if (Math.hypot(dx, dy) > 0.12 && held !== from) {
    held = from;
    marks();
  }
  e2.classList.add("drag");
  e2.style.setProperty("--x", String(cx + dx));
  e2.style.setProperty("--y", String(cy + dy));
});

function drop(e: PointerEvent, canceled: boolean): void {
  if (drag === null || !board.hasPointerCapture(e.pointerId)) return;
  const { from, dx, dy } = drag;
  drag = null;
  const moved = tiles.get(from) as HTMLElement;
  moved.classList.remove("drag");
  put(moved, from);
  const far = Math.hypot(dx, dy);
  if (!canceled && far <= 0.12) press(from);
  else {
    held = null;
    if (!canceled && far > 0.45)
      attempt(from, from + Math.sign(dx) + Math.sign(dy) * now().n);
    marks();
  }
}
board.addEventListener("pointerup", (e) => drop(e, false));
board.addEventListener("pointercancel", (e) => drop(e, true));

/** An arrow key: the cursor's step, with the number picked up under it. */
function stepBy(step: number): void {
  if (cursor === null) {
    cursor = 0;
    return;
  }
  const to = cursor + step;
  if (!beside(now().n, cursor).includes(to)) return;
  if (held === cursor) {
    const before = past.length;
    attempt(cursor, to);
    if (past.length === before) return;
  }
  cursor = to;
}

board.addEventListener("keydown", (e) => {
  if (drag !== null) return;
  const { n } = now();
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
  if (step !== undefined) {
    stepBy(step);
  } else if (e.key === "Enter" || e.key === " ") {
    if (cursor === null) cursor = 0;
    else held = held === cursor || now().cells[cursor] === 0 ? null : cursor;
  } else if (e.key === "Escape") held = null;
  else return;
  e.preventDefault();
  marks();
});

el("hint").addEventListener("click", () => {
  held = null;
  if (hint !== null) {
    make(hint.move);
    return;
  }
  hint = nextStep(now());
  status(
    hint === null ? lost() : `${wordsOf(hint)} Press Hint again to make the merge.`,
  );
  marks();
});

function rewind(to: number): void {
  past.length = to;
  kept.moves.length = to - 1;
  [held, hint] = [null, null];
  keep();
  redraw();
  status();
}
el("undo").addEventListener("click", () => rewind(past.length - 1));
el("restart").addEventListener("click", () => rewind(1));

/** Opens board `k` with `moves` made on it. */
function open(k: number, moves: Merge[]): void {
  Object.assign(kept, { at: k, moves });
  past = [parsed(k)];
  for (const m of moves) past.push(merge(now(), m));
  [held, hint, cursor] = [null, null, null];
  keep();
  list();
  redraw();
  status();
}
el("next").addEventListener("click", () => open((kept.at + 1) % BOARDS.length, []));

warn.checked = kept.warn;
warn.addEventListener("change", () => {
  kept.warn = warn.checked;
  keep();
  if (hint === null) status();
});

function list(): void {
  const rows = new Map<number, HTMLElement>();
  for (const k of BOARDS.keys()) {
    const { n } = parsed(k);
    let row = rows.get(n);
    if (row === undefined) {
      row = document.createElement("div");
      row.className = "row";
      const size = document.createElement("span");
      size.textContent = `${n}×${n}`;
      row.append(size);
      rows.set(n, row);
    }
    const b = document.createElement("button");
    b.type = "button";
    b.dataset["board"] = String(k);
    b.textContent = String(k + 1);
    b.setAttribute("aria-current", String(k === kept.at));
    const done = kept.done.includes(k);
    b.classList.toggle("done", done);
    b.setAttribute("aria-label", `Board ${k + 1}${done ? ", finished" : ""}`);
    row.append(b);
  }
  el("boards").replaceChildren(...rows.values());
}
el("boards").addEventListener("click", (e) => {
  const k = (e.target as HTMLElement).closest("button")?.dataset["board"];
  if (k !== undefined) open(Number(k), []);
});

open(kept.at, kept.moves);
