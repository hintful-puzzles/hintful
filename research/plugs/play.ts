/**
 * The Plugs prototype, playable: Knots' own drawing and motion (`redrawRopes`),
 * painted through a drawing that puts a socket under each hole that is one, and
 * each rope's symbol on its plugs and its sockets.
 */

import { resolvePalette } from "../../src/engine/color/color-mkhighlight.ts";
import { FREE, FREE_TEXT } from "../../src/engine/color/colors.ts";
import { FIRST_GAME_SLOT } from "../../src/engine/color/roles.ts";
import type { GameDrawing } from "../../src/engine/contract/game.ts";
import type { Color, Point } from "../../src/engine/contract/types.ts";
import type {
  HookedBoard,
  Rope,
} from "../../src/engine/position/hooked-ropes/board.ts";
import {
  newRopesDrawState,
  pixelOn,
  ROPE_TIME,
  redrawRopes,
  ropesColors,
} from "../../src/engine/position/hooked-ropes/draw.ts";
import { PEG_RADIUS } from "../../src/engine/position/hooked-ropes/drawn.ts";
import {
  CRAMPED_WORDS,
  hookedLayers,
  WOUND_WORDS,
} from "../../src/engine/position/hooked-ropes/layers.ts";
import { type EndMove, moveEnd } from "../../src/engine/position/hooked-ropes/moves.ts";
import { hookedOn } from "../../src/engine/position/hooked-ropes/pull.ts";
import { border } from "../../src/engine/position/render.ts";
import { randomNew } from "../../src/engine/random/index.ts";
import { NO_FLASH } from "../../src/engine/render/win-wave.ts";
import { Drawing } from "../../src/puzzle/worker/drawing.ts";
import { away, type Dealt, deal, done, finishing } from "./plugs.ts";

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>("board");
const says = el("says");
const sizes = el<HTMLSelectElement>("size");
const gray = el<HTMLInputElement>("gray");

const css = ([r, g, b]: Color, a = 1) =>
  `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(" ")} / ${a})`;
const grayOf = ([r, g, b]: Color): Color => {
  const v = 0.3 * r + 0.59 * g + 0.11 * b;
  return [v, v, v];
};

/** Knots' slots: the hole, a rope's edge, and the first rope. */
const COL_HOLE = FIRST_GAME_SLOT + 1;
const COL_EDGE = FIRST_GAME_SLOT + 2;
const COL_ROPE = FIRST_GAME_SLOT + 4;

// --- the board in play ---------------------------------------------------------

let dealt: Dealt;
let past: HookedBoard[] = [];
let board: HookedBoard;
let hint: EndMove | null = null;
let lifted: {
  from: number;
  dragged: boolean;
  pointer: Point | null;
  again: boolean;
} | null = null;
let cursor = { x: 0, y: 0, visible: false };
let ts = 60;

const drawing = new Drawing(canvas as unknown as OffscreenCanvas);
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
let ds = newRopesDrawState({ w: 1, h: 1 }, ts);

const colorOf = (rope: number, set = FREE): Color =>
  gray.checked ? grayOf(set[rope]) : set[rope];

/** A filled polygon. */
function poly(...pts: number[][]): void {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

/** Rope `rope`'s symbol round `p`, `r` in half width. */
function symbol(rope: number, { x, y }: Point, r: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 0.5;
  const bar = () => ctx.fillRect(-1, -0.28, 2, 0.56);
  const shapes = [
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 0.6, 0, 7);
      ctx.fill();
    },
    () => poly([0, -0.95], [0.95, 0.7], [-0.95, 0.7]),
    () => ctx.fillRect(-0.75, -0.75, 1.5, 1.5),
    () => {
      bar();
      ctx.rotate(Math.PI / 2);
      bar();
    },
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 0.7, 0, 7);
      ctx.stroke();
    },
    bar,
    () => {
      ctx.rotate(Math.PI / 4);
      bar();
      ctx.rotate(Math.PI / 2);
      bar();
    },
    () =>
      poly(
        ...Array.from({ length: 10 }, (_, k) => {
          const [d, a] = [k % 2 ? 0.45 : 1.1, (Math.PI * k) / 5 - Math.PI / 2];
          return [d * Math.cos(a), d * Math.sin(a)];
        }),
      ),
  ];
  shapes[rope]();
  ctx.restore();
}

/** The socket of rope `rope` round `p`: a plate, with its symbol in the hole
 * and again in the plate's corner, where a plug in the hole leaves it to be
 * seen. */
function socket(rope: number, p: Point): void {
  const r = ts * 0.4;
  const color = colorOf(rope);
  ctx.beginPath();
  ctx.roundRect(p.x - r, p.y - r, 2 * r, 2 * r, ts * 0.1);
  ctx.fillStyle = css(color, 0.3);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, ts * 0.035);
  ctx.strokeStyle = gray.checked ? "#4a4c50" : css(color);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, ts * 0.2, 0, 7);
  ctx.fillStyle = "#26282c";
  ctx.fill();
  symbol(rope, p, ts * 0.11, gray.checked ? "#fff" : css(color));
  const c = r - ts * 0.115;
  symbol(rope, { x: p.x - c, y: p.y - c }, ts * 0.075, "#26282c");
}

/** The drawing Knots' board is painted through, with sockets and symbols. */
const painted = new Proxy(drawing, {
  get(target, key) {
    if (key !== "drawCircle") {
      const v = Reflect.get(target, key);
      return typeof v === "function" ? v.bind(target) : v;
    }
    return (at: Point, r: number, fill: number, edge: number) => {
      if (fill === COL_HOLE) {
        const [x, y] = [at.x, at.y].map((v) => Math.floor((v - border(ts)) / ts));
        const home = dealt.homes[y * dealt.w + x];
        if (home >= 0) {
          socket(home, at);
          return;
        }
      }
      target.drawCircle(at, r, fill, edge);
      if (fill >= COL_ROPE && edge === COL_EDGE)
        symbol(fill - COL_ROPE, at, r * 0.55, css(colorOf(fill - COL_ROPE, FREE_TEXT)));
    };
  },
}) as unknown as GameDrawing;

const stateOf = (b: HookedBoard) => {
  const { peg, tangle } = hookedLayers(b);
  return { board: { w: dealt.w, h: dealt.h }, position: { peg, tangle } };
};

/** The way on screen: from which board, which way, since when. */
let motion: { prev: ReturnType<typeof stateOf>; dir: number; since: number } | null =
  null;
let queued = false;

function frame(now: number): void {
  queued = false;
  const time = motion === null ? 0 : (now - motion.since) / 1000;
  if (motion !== null && time >= ROPE_TIME) motion = null;
  const ui = { lifted, cursor, traced: null };
  // The frame Knots' drawing reads, short of what this page has none of.
  redrawRopes({ ropes: { pegs: "peg", tangle: "tangle" } }, painted, ds, {
    state: stateOf(board),
    prev: motion?.prev ?? null,
    dir: motion?.dir ?? 1,
    animTime: Math.max(0, time),
    ui,
    flash: NO_FLASH,
  } as never);
  if (hint !== null && motion === null) {
    const from = (board.ropes[hint.rope] as Rope).ends[hint.end];
    for (const s of [from, hint.to]) {
      const p = pixelOn(ts)(board.sockets[s]);
      for (const [w, color] of [
        [6, "#fff"],
        [3, "#111"],
      ] as const) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, ts * (PEG_RADIUS + 0.12), 0, 7);
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }
  }
  if (motion !== null) draw();
}

function draw(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

function sizeBoard(): void {
  const room = el("stage");
  const wide = room.clientWidth;
  const tall = Math.max(300, window.innerHeight * 0.68);
  ts = Math.max(
    34,
    Math.min(96, Math.floor(Math.min(wide / (dealt.w + 1), tall / (dealt.h + 1)))),
  );
  const b = 2 * border(ts);
  const [w, h] = [dealt.w * ts + b, dealt.h * ts + b];
  drawing.setPalette(
    resolvePalette({ colors: ropesColors }, [0.97, 0.97, 0.96]).map((c) =>
      css(gray.checked ? grayOf(c) : c),
    ),
  );
  drawing.resize(w, h, window.devicePixelRatio);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ds = newRopesDrawState({ w, h }, ts);
  motion = null;
  draw();
}

// --- play ------------------------------------------------------------------------

function status(words?: string): void {
  const out = away(board, dealt.homes);
  if (words !== undefined) says.textContent = words;
  else if (done(board, dealt.homes))
    says.textContent = "Done. Every plug is in its socket and nothing is tangled.";
  else if (out === 0)
    says.textContent = "Every plug is home, but ropes still cross: untangle them.";
  else
    says.textContent =
      out === 1
        ? "1 plug is not in its socket."
        : `${out} plugs are not in their sockets.`;
  el<HTMLButtonElement>("undo").disabled = past.length === 0;
  el<HTMLButtonElement>("restart").disabled = past.length === 0;
}

function go(to: HookedBoard, dir: number): void {
  motion = { prev: stateOf(board), dir, since: performance.now() };
  board = to;
  hint = null;
  lifted = null;
  status();
  draw();
}

const plugAt = (s: number) => {
  for (const [rope, r] of board.ropes.entries()) {
    const end = (r as Rope).ends.indexOf(s);
    if (end >= 0) return { rope, end: end as 0 | 1 };
  }
  return null;
};

/** Carries the plug in `from` to `to`, or says why not. */
function carry(from: number, to: number): boolean {
  const plug = plugAt(from);
  if (plug === null) return false;
  const after = moveEnd(board, { ...plug, to });
  if (typeof after === "string") {
    const why = { wound: WOUND_WORDS, cramped: CRAMPED_WORDS, occupied: "", off: "" };
    status(why[after] || undefined);
    return false;
  }
  past.push(board);
  go(after, 1);
  return true;
}

/** Puts a dragged plug back where it was. */
function putBack(): void {
  lifted = null;
  motion = { prev: stateOf(board), dir: 1, since: performance.now() };
  draw();
}

const at = (e: PointerEvent): Point => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

/** The holes by how near their middles are to `p`, with how far in holes. */
const near = (p: Point) =>
  board.sockets
    .map((s, i) => {
      const q = pixelOn(ts)(s);
      return { i, d: Math.hypot(p.x - q.x, p.y - q.y) / ts };
    })
    .sort((a, b) => a.d - b.d);

canvas.addEventListener("pointerdown", (e) => {
  if (done(board, dealt.homes)) return;
  cursor = { ...cursor, visible: false };
  const { i, d } = near(at(e))[0];
  if (d > 0.71) return;
  if (plugAt(i) !== null) {
    lifted = { from: i, dragged: false, pointer: null, again: lifted?.from === i };
    canvas.setPointerCapture(e.pointerId);
  } else if (lifted !== null) {
    const { from } = lifted;
    if (!carry(from, i)) lifted = null;
  }
  draw();
});

canvas.addEventListener("pointermove", (e) => {
  if (lifted === null || !canvas.hasPointerCapture(e.pointerId)) return;
  const p = at(e);
  const home = pixelOn(ts)(board.sockets[lifted.from]);
  const dragged = lifted.dragged || Math.hypot(p.x - home.x, p.y - home.y) > ts * 0.3;
  lifted = { ...lifted, dragged, pointer: p };
  draw();
});

canvas.addEventListener("pointerup", (e) => {
  if (lifted === null || !canvas.hasPointerCapture(e.pointerId)) return;
  canvas.releasePointerCapture(e.pointerId);
  const { from, dragged, again } = lifted;
  if (!dragged) {
    if (again) lifted = null;
    draw();
    return;
  }
  const holes = near(at(e)).filter(({ d }) => d < 1.1);
  // Let go on the middle of a hole that is taken, or its own: back it goes.
  const [first] = holes;
  if (first === undefined || first.i === from || (first.d < 0.3 && plugAt(first.i)))
    return putBack();
  if (first.d < 0.3) {
    if (!carry(from, first.i)) putBack();
    return;
  }
  for (const { i } of holes)
    if (i !== from && plugAt(i) === null && carry(from, i)) return;
  putBack();
});
canvas.addEventListener("pointercancel", putBack);

canvas.addEventListener("keydown", (e) => {
  const step = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[e.key];
  if (step !== undefined) {
    const [x, y] = cursor.visible
      ? [cursor.x + step[0], cursor.y + step[1]]
      : [cursor.x, cursor.y];
    cursor = {
      x: Math.min(dealt.w - 1, Math.max(0, x)),
      y: Math.min(dealt.h - 1, Math.max(0, y)),
      visible: true,
    };
  } else if (e.key === "Enter" || e.key === " ") {
    const s = cursor.y * dealt.w + cursor.x;
    if (lifted?.from === s) lifted = null;
    else if (plugAt(s) !== null)
      lifted = { from: s, dragged: false, pointer: null, again: false };
    else if (lifted !== null) carry(lifted.from, s);
  } else if (e.key === "Escape") lifted = null;
  else return;
  e.preventDefault();
  draw();
});

/** What `move` does, said of the board. */
function wordsOf(move: EndMove): string {
  const { homes } = dealt;
  const from = (board.ropes[move.rope] as Rope).ends[move.end];
  const after = moveEnd(board, move);
  if (typeof after === "string") throw new Error(`a hint refused: ${after}`);
  const [had, has] = [hookedOn(board)[move.rope], hookedOn(after)[move.rope]];
  const n = [...had].filter((b) => !has.has(b)).length;
  const why: string[] = [];
  const home = homes[move.to] === move.rope;
  if (n > 0) why.push(`unhooks its rope from ${n === 1 ? "another" : `${n} others`}`);
  if (homes[from] >= 0 && homes[from] !== move.rope)
    why.push("clears a socket that belongs to another rope");
  const does = why.length > 0 ? `That ${why.join(" and ")}.` : "";
  if (home)
    return `Move the ringed plug to the ringed socket, which is its own. ${does}`.trim();
  const where =
    homes[move.to] >= 0
      ? "the ringed socket for now, though it is not its own"
      : "the ringed hole";
  return `Move the ringed plug to ${where}. ${does || "That makes room for the next moves."}`;
}

el("hint").addEventListener("click", () => {
  if (done(board, dealt.homes)) return;
  lifted = null;
  if (hint !== null) {
    const { rope, end, to } = hint;
    carry((board.ropes[rope] as Rope).ends[end], to);
    return;
  }
  const line = finishing(board, dealt.homes, 400);
  if (line === null)
    return status("The hint finds no way on from here. Undo a move or two.");
  [hint] = line;
  status(`${wordsOf(hint)} Press Hint again to make the move.`);
  draw();
});
el("undo").addEventListener("click", () => {
  const to = past.pop();
  if (to !== undefined) go(to, -1);
});
el("restart").addEventListener("click", () => {
  const [to] = past;
  past = [];
  if (to !== undefined) go(to, 1);
});

function fresh(seed = Math.floor(Math.random() * 1e6)): void {
  says.textContent = "Dealing a board.";
  const [w, h, n] = sizes.value.split(",").map(Number);
  // A turn of the page, so that the words show.
  setTimeout(() => {
    dealt = deal(w, h, n, randomNew(`plugs-${w}x${h}r${n}-${seed}`));
    board = dealt.board;
    past = [];
    [hint, lifted] = [null, null];
    cursor = { x: 0, y: 0, visible: false };
    el("seed").textContent = `${w}×${h}, ${n} ropes, board ${seed}`;
    canvas.dataset["line"] = JSON.stringify(dealt.line.length);
    sizeBoard();
    status();
  }, 20);
}
el("new").addEventListener("click", () => fresh());
sizes.addEventListener("change", () => fresh());
gray.addEventListener("change", sizeBoard);
new ResizeObserver(() => {
  if (dealt !== undefined && motion === null) sizeBoard();
}).observe(el("stage"));
fresh(1);
