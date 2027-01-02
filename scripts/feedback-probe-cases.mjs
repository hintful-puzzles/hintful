// biome-ignore-all lint/suspicious/noTemplateCurlyInString: every string here is
// a verbatim excerpt of another file's source, used as a search anchor. A `${…}`
// inside one is the template literal *being matched*, and interpolating it would
// stop the anchor matching — which is the one failure this harness must not have.

/**
 * The probe corpus for `scripts/feedback-probe.mjs` — one hand-chosen real
 * defect per case, run against **only** the module's own test file.
 *
 * ## How a case is chosen
 *
 * Each `find` is a line whose meaning a reader of the module can state in a
 * sentence, and each `why` is that sentence written as *the defect*: not
 * "conditional flipped" but "a placed digit is no longer ruled out of its
 * column". A case that survives the module's own tests names a claim the module
 * makes and its tests do not check.
 *
 * Three rules the corpus follows, each of which took a mistake to learn:
 *
 * 1. **Anchors are unique *within the declaration the case names*, or the run
 *    aborts.** Each case carries `within` — the function, `Class.method`, class
 *    or module-level constant it perturbs (`feedback-probe-locate.mjs` finds
 *    the span without a parser) — and `find` must match exactly once inside
 *    it. An edit that silently does not apply reports SURVIVED, which reads
 *    exactly like a finding. Scoping the search to the declaration is what
 *    keeps an unrelated edit elsewhere in the module from breaking a case that
 *    never touched it; the `why` was always a claim about one function.
 * 2. **No RNG draw-order cases.** Reordering a shuffle or a comparator changes
 *    *which board a seed deals*, which no one is promised (`docs/doctrine.md`
 *    § "Where the first games came from"), so it is no defect and a case for it would manufacture a
 *    finding.
 * 3. **The corpus includes a control group.** `wires.ts`, `divvy.ts` and
 *    `symmetric-blacks.ts` got purpose-written local tests in
 *    `audit-test-suite-strength`, so they should score near the top. If they do
 *    not, the instrument is wrong before any conclusion drawn from it is.
 *
 * A case may be marked `equivalent: true` with its `why` carrying the argument
 * for *why the defect is not one*. Those are excluded from the rate rather than
 * counted against it — the alternative is a test written to kill a mutation
 * that cannot fail, which is worse than no test — and the harness flags one
 * that starts being **caught**, because that means the argument has expired
 * under a code change and wants re-reading.
 *
 * Adding a case is cheap and welcome; adding one *because a module scores badly*
 * is the score-chasing this repository forbids. The number is a diagnostic.
 */

export const MODULES = [
  {
    module: "src/engine/fill/lamps/lamps.ts",
    cases: [
      {
        within: "joined",
        why: "a note keeps the wires of one lamp alone, so it says more than the two do",
        find: "[...new Set([...a, ...b])]",
        replace: "[...new Set([...b])]",
      },
      {
        within: "joined",
        why: "two lamps that disagree twice are joined, and the note need not hold",
        find: "clash.length !== 1",
        replace: "clash.length === 0",
      },
      {
        within: "shownLamps",
        why: "a lamp is hidden by a longer one, which can light without it",
        find: "within(lamps[j], lamp)",
        replace: "within(lamp, lamps[j])",
      },
    ],
  },
  {
    module: "src/engine/position/tiling.ts",
    cases: [
      {
        within: "triangleTiles",
        why: "a patch's triangles are read into the tetrahedron's four classes one along",
        find: "if (firstix < 0) firstix = (ix - lead) & 3;",
        replace: "if (firstix < 0) firstix = (ix - lead + 1) & 3;",
      },
      {
        within: "tilingArea",
        why: "a patch of triangles counts its sides' cross term once, not four times",
        find: "return d1 * d1 + d2 * d2 + 4 * d1 * d2;",
        replace: "return d1 * d1 + d2 * d2 + d1 * d2;",
      },
      {
        within: "tilingRefusal",
        why: "a grid of squares one wide is a board",
        find: "d1 <= 1 || d2 <= 1",
        replace: "d1 <= 0 || d2 <= 0",
      },
      {
        within: "wayToward",
        why: "a press is aimed across the side past the one whose sector it is in",
        find: "turn * cross(dx, dy, bx, by) >= 0",
        replace: "turn * cross(dx, dy, bx, by) <= 0",
      },
      {
        within: "wayOfStep",
        why: "a triangle's diagonal key crosses no side",
        find: "return way === null ? null : wayOfMask(tile, tile.directions[way]);",
        replace:
          "return way === null || way > Direction.Down ? null : wayOfMask(tile, tile.directions[way]);",
      },
      {
        within: "beyondSide",
        why: "a hint's click lands on the side's midpoint, not past it",
        find: "return { x: 2 * (a.x + t * ex) - tile.x, y: 2 * (a.y + t * ey) - tile.y };",
        replace: "return { x: a.x + t * ex, y: a.y + t * ey };",
      },
      {
        within: "tilingLayout",
        why: "the tiling lies with no border round it",
        find: "ox: Math.trunc(-(bb.l - border) * ts),",
        replace: "ox: Math.trunc(-bb.l * ts),",
      },
    ],
  },
  {
    module: "src/engine/position/side-aim-input.ts",
    cases: [
      {
        within: "sideAimInput",
        why: "a press is read from the tiling's corner, not the solid's tile",
        find: "way = wayToward(tile, p.x - center.x, p.y - center.y);",
        replace: "way = wayToward(tile, p.x, p.y);",
      },
      {
        within: "sideAimInput",
        why: "a key that names no side rolls the first legal way",
        find: "if (way === null) return null;",
        replace: "if (way === null) return moves[0] ?? null;",
      },
    ],
  },
  {
    module: "src/engine/position/block-input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "blockInput",
        why: "a press past the last block's center takes a block that does not fit",
        find: "Math.min(Math.max(fromCoord(v, ts, inset(ts, s)), 0), n - 1)",
        replace: "Math.max(fromCoord(v, ts, inset(ts, s)), 0)",
      },
      {
        within: "blockInput",
        why: "a press takes the block whose first cell it is on, however far its center",
        find: "border(ts) + ((sideOf(s) - 1) * ts) / 2",
        replace: "border(ts)",
      },
      {
        within: "blockInput",
        why: "a press in the border takes the block nearest it",
        find: "if (p.x < b || p.y < b || p.x >= b + w * ts || p.y >= b + h * ts) return null;",
        replace: "",
      },
      {
        within: "blockInput",
        why: "a control makes a move the rules refuse",
        find: "rulesOf(s).legal(s.position, m) ? m : null",
        replace: "m",
      },
      {
        within: "blockInput",
        why: "the right button moves a block the way the left does",
        find: "made(s, back.move, at) },",
        replace: "made(s, move, at) },",
      },
      {
        within: "fixedBlock",
        why: "the letters of the top right and bottom left corners are each other's",
        find: "{ x: last.x * (corner % 2), y: last.y * Math.floor(corner / 2) }",
        replace: "{ x: last.x * Math.floor(corner / 2), y: last.y * (corner % 2) }",
      },
      {
        within: "fixedBlock",
        why: "a capital moves its block the way its letter does",
        find: "turnsBack: letter !== CORNERS[corner]",
        replace: "turnsBack: false",
      },
      {
        within: "fixedBlock",
        why: "a digit of the keypad takes a block that is not exactly where it stands",
        find: "const x = (last.x * ((digit - 1) % 3)) / 2;",
        replace: "const x = Math.floor((last.x * ((digit - 1) % 3)) / 2);",
      },
      {
        within: "fixedBlock",
        why: "a digit typed off the keypad moves a block",
        find: "(rawButton & MOD_NUM_KEYPAD) !== 0",
        replace: "digitOf(rawButton) !== null",
      },
      {
        within: "hover",
        why: "a mouse that moves within one block's reach paints the board again",
        find: "if (next?.x === was?.x && next?.y === was?.y) return null;",
        replace: "",
      },
      {
        within: "hover",
        why: "the block a mouse was over stays outlined once it has left",
        find: "p === null ? null : blockAt(s, ds, p)",
        replace: "p === null ? HOVER.of(ui).hovered : blockAt(s, ds, p)",
      },
    ],
  },

  {
    module: "src/engine/position/slide-input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "press",
        why: "the right button slides a line the way its arrow points",
        find: "m !== null && back",
        replace: "m !== null && false",
      },
      {
        within: "step",
        why: "the cursor rests where there is no arrow",
        find: "if (arrowAt(s, next) !== null) return next;",
        replace: "return next;",
      },
      {
        within: "dropped",
        why: "a drag of most of a line goes the long way round",
        find: "2 * ahead > length ? ahead - length : ahead",
        replace: "ahead",
      },
      {
        within: "changedState",
        why: "the undo after a drag has no animation",
        find: "ui.settled = SLIDE.of(ui).dragged?.of.released === true;",
        replace:
          "ui.settled = ui.settled || SLIDE.of(ui).dragged?.of.released === true;",
      },
      {
        within: "pointerMove",
        why: "a drag changes its line part of the way",
        find: "dragged.of.line ??",
        replace: "null ??",
      },
      {
        within: "pointerMove",
        why: "a square is dragged on a board whose squares slide nothing",
        find: "squares && onGrid(at, board)",
        replace: "onGrid(at, board)",
      },
      {
        within: "arrowMove",
        why: "the cursor goes on without its piece where the line stays",
        find: "made !== null && (carries",
        replace: "(carries",
      },
      {
        within: "arrowMove",
        why: "Shift takes the cursor with the piece where it is locked to it",
        find: '(!stays && lock === "tile")',
        replace: 'lock === "tile"',
      },
      {
        within: "arrowMove",
        why: "a hidden cursor's line slides before the player sees it",
        find: "if (showCursor(cursor)) return UI_UPDATE;\n  if (!onGrid(cursor, board)) return null;",
        replace: "showCursor(cursor);\n  if (!onGrid(cursor, board)) return null;",
      },
    ],
  },
  {
    module: "src/engine/position/block-draw.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "senseOf",
        why: "every block turns clockwise, whichever move turned it",
        find: "src[0] === n - 1 ? 1 : src[0] === (n - 1) * w ? -1 : 0",
        replace: "src[0] === n - 1 ? -1 : src[0] === (n - 1) * w ? -1 : 0",
      },
      {
        within: "rotationOf",
        why: "Undo turns the block on the way the move went",
        find: "senseOf(blocks, draw, earlier, move) * (dir < 0 ? -1 : 1)",
        replace: "senseOf(blocks, draw, earlier, move)",
      },
      {
        within: "rotationOf",
        why: "a line of moves shows its last move turning tiles it did not",
        find: "if (!sameLayers(blocks.rulesOf(earlier).play(earlier.position, m), later.position))\n    return null;",
        replace: "",
      },
      {
        within: "rotationOf",
        why: "a turn runs past its end, overshooting the cells",
        find: "1 - Math.min(1, animTime / turnTime(n))",
        replace: "1 - animTime / turnTime(n)",
      },
      {
        within: "turnTime",
        why: "a larger block turns as fast as the smallest",
        find: "SLIDE_TIME * Math.sqrt(n - 1)",
        replace: "SLIDE_TIME",
      },
      {
        within: "redrawBlocks",
        why: "a tile of the turning block is painted only once in its turn",
        find: "if (!changed && !turning) continue;",
        replace: "if (!changed) continue;",
      },
      {
        within: "outlinedSides",
        why: "the mouse's block is not outlined",
        find: "...(hovered === null ? [] : [hovered]),",
        replace: "",
      },
      {
        within: "redrawBlocks",
        why: "a tile's outline changes and it is not painted again",
        find: "tone | (marked << 2) | (sides << 5),",
        replace: "tone | (marked << 2),",
      },
      {
        within: "redrawBlocks",
        why: "the hint's arrow turns the way of the gesture's first move, whichever it is",
        find: "senseOf(blocks, draw, state, move) < 0",
        replace: "senseOf(blocks, draw, state, blocks.gesture.move) < 0",
      },
      {
        within: "drawTile",
        why: "the triangle that shows how a tile faces turns the other way",
        find: "const down = { x: Math.sin(a), y: Math.cos(a) };",
        replace: "const down = { x: -Math.sin(a), y: Math.cos(a) };",
      },
    ],
  },
  {
    module: "src/engine/position/tiles.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "tilesChanged",
        why: "a ringed square's ring is left behind when its step goes",
        find: " | (squares.has(c) ? 32 : 0)",
        replace: "",
      },
      {
        within: "redrawTiles",
        why: "a move still on its way shows under a drag",
        find: "prev === null || motion !== null ? values",
        replace: "prev === null ? values",
      },
      {
        within: "tilesChanged",
        why: "the cursor stays on a square it has left",
        find: "tone | (marked << 2) | (under ? 16 : 0)",
        replace: "tone | (marked << 2)",
      },
    ],
  },
  {
    module: "src/engine/position/line-draw.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "drawArrows",
        why: "the hint's arrow is filled though the step rings no tile",
        find: "ringsTile ? asLineSlide(hint?.move) : null",
        replace: "asLineSlide(hint?.move)",
      },
      {
        within: "motionOf",
        why: "a line no move slides follows the pointer",
        find: "line !== null && sliding.slides(state, line)",
        replace: "line !== null",
      },
      {
        within: "drawMovingLine",
        why: "a tile over a line's end is missing from its other end",
        find: "along > span - ts ? [along, along - span] : [along]",
        replace: "[along]",
      },
      {
        within: "drawArrows",
        why: "the hint's arrow is the one at the line's other end",
        find: "Math.sign(hinted.by) === slide.by",
        replace: "Math.sign(hinted.by) !== slide.by",
      },
    ],
  },
  {
    module: "src/engine/position/network-draw.ts",
    cases: [
      {
        within: "redrawNetwork",
        why: "power crosses a line on its way",
        find: "onLine.has(c) ? 0 : v",
        replace: "v",
      },
      {
        within: "redrawNetwork",
        why: "a square on its way meets the squares it passes",
        find: "onLine.has(c) ? 0 : armsMet(",
        replace: "armsMet(",
      },
      {
        within: "ridingWith",
        why: "the ring stays on the cell its piece is leaving",
        find: "asked.by === slid.by ? slid.by : 0",
        replace: "asked.by === slid.by ? 0 : 0",
      },
      {
        within: "ridingWith",
        why: "the ring rides a slide the step did not ask for",
        find: "slid && asked?.slide === slid.slide && asked.by === slid.by ?",
        replace: "slid ?",
      },
      {
        within: "redrawNetwork",
        why: "a square the wires do not reach flashes",
        find: "reach[c] >= 0 ? flash.win(reach[c]) : WIN_NONE",
        replace: "flash.win(reach[c])",
      },
      {
        within: "redrawNetwork",
        why: "a square repainted beside a wall paints over it",
        find: "    painted = true;\n",
        replace: "    painted = false;\n",
      },
      {
        within: "keyOf",
        why: "a square stays dark when power reaches it",
        find: "(s.lit ? 1 << 4 : 0)",
        replace: "0",
      },
      {
        within: "drawWired",
        why: "the line two lit wires cross is ink",
        find: "s.arms & s.met & d && s.lit ? COL_LIT : COL_WIRE",
        replace: "COL_WIRE",
      },
      {
        within: "drawWired",
        why: "a neighbor's arm is cut short at the line",
        find: "(s.arms | s.met) & d",
        replace: "s.arms & d",
      },
    ],
  },
  {
    module: "src/engine/position/line-slide.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "slideBetween",
        why: "an undo slides its line on the way it went",
        find: "back ? -slid.by : slid.by",
        replace: "slid.by",
      },
      {
        within: "slideBetween",
        why: "a Solve is drawn as its last slide alone",
        find: "return slidWhole(before.position, after.position, sp.lineCells[slid.slide], by)",
        replace: "return by !== 0",
      },
      {
        within: "compiledSlide",
        why: "a saved slide of a whole turn is played",
        find: "Math.abs(by) >= cells.length",
        replace: "Math.abs(by) > cells.length",
      },
      {
        within: "compiledSlide",
        why: "a line no move slides is slid",
        find: "rules.legal(p, move) ? move : null",
        replace: "move",
      },
      {
        within: "slidWhole",
        why: "a move that slides its line the other way is played",
        find: "return now.every((v, c) => v === expected[c]);",
        replace: "return true;",
      },
    ],
  },
  {
    module: "src/engine/position/planners/slides.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "slideDistance",
        why: "every tangle is priced, the ones the exact searches unwind too",
        find: "Math.max(0, cycles - past)",
        replace: "cycles",
      },
      {
        within: "travelTable",
        why: "travel does not go round the edges",
        find: "toroidalDist(from % w, to % w, w)",
        replace: "Math.abs((from % w) - (to % w))",
      },
      {
        within: "plannedSlides",
        why: "a plan opens by taking back the player's last slide",
        find: "lineOf(m) === slid.slide &&",
        replace: "false &&",
      },
      {
        within: "plannedSlides",
        why: "a slide goes the search's way, which may take its piece round the edge",
        find: "cells.indexOf(facts.lands) - cells.indexOf(facts.moved)",
        replace: "on",
      },
      {
        within: "plannedSlides",
        why: "a slide by arrows alone asks for more clicks than it need",
        find: "2 * ahead <= n",
        replace: "true",
      },
      {
        within: "puzzleOf",
        why: "a plan goes on past a finished board that it did not aim at",
        find: "rules.finished({ ...p, [layer]: board })",
        replace: "goal.every((v, c) => v === board[c])",
      },
      {
        within: "slideLeft",
        why: "a slide past the hinted one, or the other way, keeps its step",
        find: "return short ? left : null;",
        replace: "return left;",
      },
      {
        within: "slideLeft",
        why: "the hinted slide made the other way round does not complete its step",
        find: "left % n === 0",
        replace: "left === 0",
      },
    ],
  },
  {
    module: "src/engine/position/planners/stages.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "generatorsOf",
        why: "a move back that does not undo its move is planned as its inverse",
        find: "both.src.some((s, c) => s !== c) || both.spin.some((t) => t !== 0)",
        replace: "false",
      },
      {
        within: "plannedStages",
        why: "Equivalent: a lone move planned while every finished piece is in place can change a cell before its stage only by trading finished pieces that are alike, since a piece of its own moved there is wrong after it and the planner never plans that. The board after it is the one before, and only the words a lone move gets differ, which the clear test keeps as Twiddle's.",
        equivalent: true,
        find: "clear(segs[i].moves[0], stage);",
        replace: "true;",
      },
      {
        within: "plannedStages",
        why: "a piece facing the wrong way counts as in place",
        find: "(turned === null || b[turned.layer][c] === 0)",
        replace: "true",
      },
      {
        within: "settling",
        why: "a run that leaves its stage's cell wrong says its piece lands",
        find: "if (!settled[last][c]) return -1;",
        replace: "",
      },
      {
        within: "toldRun",
        why: "the piece served is outlined where it stood before the run",
        find: "ats.push(cx.effects[t].src.indexOf(ats[ats.length - 1]))",
        replace: "ats.push(ats[ats.length - 1])",
      },
      {
        within: "toldRun",
        why: "a returning piece is striped where it ends, not where it stands",
        find: ".map((c) => cx.effects[t].src[c])",
        replace: "",
      },
      {
        within: "toldRun",
        why: "a lifted piece is striped a move late",
        find: "before.filter((c) => firstLift(c) === k + 1)",
        replace: "before.filter((c) => firstLift(c) === k + 2)",
      },
      {
        within: "toldRun",
        why: "a run's second move is said as the start of another",
        find: "continues: k > 0,",
        replace: "continues: k > 1,",
      },
      {
        within: "toldRun",
        why: "the move is said to be the back, and the back the move",
        find: "inverse: t % 2 === 1,",
        replace: "inverse: t % 2 === 0,",
      },
      {
        within: "partFacts",
        why: "every small cycle is said to be the second",
        find: 'second: p.kind === "small" && p.second,',
        replace: 'second: p.kind === "small",',
      },
    ],
  },
  {
    module: "src/engine/position/search/permutation-parts.ts",
    cases: [
      {
        within: "partsOf",
        why: "a remainder's roles name moves the player never saw",
        find: "const has = (r: Role) => !seg.remainder && roles.includes(r);",
        replace: "const has = (r: Role) => roles.includes(r);",
      },
      {
        within: "bracketParts",
        why: "a pair around another is read as a cycle with it",
        find: "a[0] < b[0] && b[0] < a[1] && a[1] < b[1]",
        replace: "a[0] < b[0] && b[0] < a[1]",
      },
      {
        within: "linedUp",
        why: "a move that carries the piece on is read as lining up",
        find: "&& next && ats[k] === ats[k + 1]",
        replace: "&& next",
      },
      {
        within: "matesOf",
        why: "a move is paired with itself made again, not with its inverse",
        find: "moves[open[k]] === (t ^ 1)",
        replace: "moves[open[k]] === t",
      },
    ],
  },
  {
    module: "src/engine/position/slide-follow.ts",
    testedVia: "src/engine/position/planners/slides.ts",
    cases: [
      {
        within: "followHomes",
        why: "a step drops the piece whose journey the last step said it goes on with",
        find: "before !== undefined && before.ends !== before.lands",
        replace: "false",
      },
      {
        within: "followHomes",
        why: "a step follows a piece that is home while others are not",
        find: "astray.length > 0 ? astray : cells",
        replace: "cells",
      },
    ],
  },
  {
    module: "src/engine/position/slide-follow.ts",
    cases: [
      {
        within: "followPlan",
        why: "a step drops the piece on its way for one it takes to an earlier place",
        find: "nearer.find((t) => t.piece === journey) ??",
        replace: "",
      },
      {
        within: "followPlan",
        why: "a piece that has arrived is followed on",
        find: "left === 0 ? null : piece",
        replace: "piece",
      },
      {
        within: "followPlan",
        why: "a piece is said to belong wherever the plan leaves it",
        find: "goal[ends] === start[piece]",
        replace: "true",
      },
    ],
  },
  {
    module: "src/engine/position/like-travel.ts",
    cases: [
      {
        within: "makeMatcher",
        why: "a row takes its cheapest column, whichever rows it puts out",
        find: "rowDual[rowOf[j]] += delta;",
        replace: "",
      },
      {
        within: "likeTravel",
        why: "like pieces are matched to their places in order",
        find: "total += match(cost, k);",
        replace: "for (let i = 0; i < k; i++) total += cost[i * k + i];",
      },
    ],
  },
  {
    module: "src/engine/position/network-finish.ts",
    cases: [
      {
        within: "parityAllows",
        why: "a board no even moves reach is taken",
        find: "return (moving - cyclesOf(goes, moves)) % 2 === 0;",
        replace: "return true;",
      },
      {
        within: "parityAllows",
        why: "a board is refused by its parity though two of its pieces are alike",
        find: "if (wanted[to[c]] >= 0) return true;",
        replace: "",
      },
      {
        within: "reachOfMoves",
        why: "moves that are odd are called even",
        find: "(size - cyclesOf(src, all)) % 2 === 0",
        replace: "true",
      },
      {
        within: "networkTree",
        why: "a piece that never moves is put elsewhere",
        find: "if (moves[c]) left[piece]++;",
        replace: "if (moves[c] || true) left[piece]++;",
      },
    ],
  },
  {
    module: "src/engine/position/finished.ts",
    testedVia: "src/engine/position/network-finish.ts",
    cases: [
      {
        within: "grownFinish",
        why: "the board found is one the moves cannot reach",
        find: "parityAllows(reach, from, t) && rules.finished(on(t))",
        replace: "rules.finished(on(t))",
      },
      {
        within: "grownFinish",
        why: "the deal's own board is passed over for one found",
        find: "if (grown !== null) return grown;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/position/place.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "placedBoard",
        why: "Solve leaves every turn as it was",
        find: "{ ...p, ...finished, [pieces]",
        replace: "{ ...p, [pieces]",
      },
      {
        within: "placedBoard",
        why: "a saved Solve that finishes nothing is played",
        find: "return rules.finished(placed) ? placed : null;",
        replace: "return placed;",
      },
      {
        within: "placedBoard",
        why: "a saved Solve changes a piece into another",
        find: " || has.some((v, i) => v !== had[i])",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/position/hold.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "nearest",
        why: "of two places as near, the dragged piece goes to the right one",
        find: "a.x - b.x",
        replace: "b.x - a.x",
      },
      {
        within: "holdInput",
        why: "a piece jumps to put its first cell under the pointer, whichever cell it is held by",
        find: "pointed.x - grip.x",
        replace: "pointed.x",
      },
      {
        within: "putDown",
        why: "putting a piece back where it was picked up is a move, which the board refuses",
        find: "at === from ? UI_UPDATE : { hold: from, to: at }",
        replace: "({ hold: from, to: at })",
      },
      {
        within: "holdInput",
        why: "a press on no piece leaves the keyboard's piece held, and the next drag moves it",
        find: "const hid = hideCursor(cursor);\n      HOLD.of(ui).held = null;",
        replace: "const hid = hideCursor(cursor);",
      },
      {
        within: "changedState",
        why: "a piece held through an undo is still held on the board it left",
        find: "changedState(ui: PositionUi): void {\n    HOLD.of(ui).held = null;",
        replace: "changedState(_ui: PositionUi): void {",
      },
      {
        within: "walkHeld",
        why: "a key takes a held piece from one side of the board round to the other",
        find: "x < 0 || x >= size.w || !held.reach.has(at)",
        replace: "!held.reach.has(at)",
      },
      {
        within: "interpretMove",
        why: "a canceled journey leaves the cursor where the piece was taken to",
        find: "moveTo(cursor, held, held.from, s.board);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/carry-input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "release",
        why: "a release on a cell two legal moves reach makes the first, a guess between a peg and another",
        find: "found.length === 1 ? found[0] : (near ?? UI_UPDATE)",
        replace: "found.length > 0 ? found[0] : (near ?? UI_UPDATE)",
      },
      {
        within: "carryArrow",
        why: "an arrow puts a piece down on a hop that does not lie that way",
        find: "Math.sign(t.x - at.x) === delta.dx &&",
        replace: "Math.sign(t.x - at.x) === delta.dx ||",
      },
      {
        within: "release",
        why: "a tap on the piece already picked up picks it up again, and never puts it back",
        find: "LIFT.of(ui).lifted = lifted.again\n      ? null\n      :",
        replace: "LIFT.of(ui).lifted = false\n      ? null\n      :",
      },
      {
        within: "press",
        why: "a tap that cannot put the piece down leaves it lifted, and the next drag moves it",
        find: "LIFT.of(ui).lifted = null;\n  return hid || lifted !== null ? UI_UPDATE : null;",
        replace: "return hid || lifted !== null ? UI_UPDATE : null;",
      },
      {
        within: "letGo",
        why: "a piece lifted through an undo is still lifted on the board it left",
        find: "  lift.lifted = null;\n  lift.traced = null;",
        replace: "  lift.traced = null;",
      },
      {
        within: "carryArrow",
        why: "the cursor stays where the piece was lifted, off the piece after its hop",
        find: "cursor.x = landed.x;",
        replace: "",
      },
      {
        within: "unitOf",
        why: "a press on a tube names the cell it is on, so only the tube's top ball lifts it",
        find: "cx.columns ? cell % s.board.w : cell",
        replace: "cell",
      },
      {
        within: "select",
        why: "Enter on a tube with a run picked up puts it down, and never pours it into that tube",
        find: "const found = cx.columns || cx.walks ? between(cx, s, lifted.from, at, ui) : [];",
        replace: "const found: M[] = [];",
      },
      {
        within: "tubeBeyond",
        why: "the cursor goes onto a string that is gone",
        find: "nearestTube(gone,",
        replace: "nearestTube([],",
      },
      {
        within: "tubeStep",
        why: "the up arrow moves one tube along, not a row up",
        find: "if (button === CURSOR_UP) return -perRow;",
        replace: "if (button === CURSOR_UP) return -1;",
      },
    ],
  },

  {
    module: "src/engine/position/pieces.ts",
    cases: [
      {
        within: "redrawPieces",
        why: "a held piece is drawn where it was picked up, not where it would land",
        find: "held?.reach.get(held.at) ?? state.position",
        replace: "state.position",
      },
      {
        within: "goalCells",
        why: "the goal tints one cell, whatever the main piece's shape",
        find: "c >= 0; c = pieces.indexOf(draw.main, c + 1)",
        replace: "c >= 0; c = -1",
      },
      {
        within: "pieceMarks",
        why: "each cell of a straight piece is ringed apart",
        find: "        evidenceColor: COL_HINT_OUTLINE,\n        joinTargets,",
        replace: "        evidenceColor: COL_HINT_OUTLINE,",
      },
      {
        within: "redrawPieces",
        why: "a piece is outlined as if its neighbors were part of it",
        find: "edgesAt(x, y, (n) => pieces[n] === piece)",
        replace: "edgesAt(x, y, (n) => pieces[n] !== 0)",
      },
      {
        within: "flagsKey",
        why: "a hint's stripes stay on the board when the hint goes",
        find: "(c.stripes ? 4 : 0) |",
        replace: "",
      },
      {
        within: "flagsKey",
        why: "a hint's ring and outline stay on the board when the hint goes",
        find: "(sides << 5)",
        replace: "0",
      },
      {
        within: "arrowsOf",
        why: "a bent piece's arrow lies on its first run of cells, not its longest",
        find: "cells.length > run.length",
        replace: "run.length === 0",
      },
      {
        within: "arrowsOf",
        why: "a wall beside a piece is taken for a rule that keeps it from going there",
        find: "[draw.wall]: none",
        replace: "[draw.wall]: shown[draw.wall]",
      },
      {
        within: "drawnKey",
        why: "a cell keeps the arrow of the piece that left it",
        find: " |\n  (c.arrow << 24)",
        replace: "",
      },
      {
        within: "pieceTones",
        why: "the win flash crosses a piece as if its middle were its first column",
        find: "sum.x += c % w;",
        replace: "",
      },
      {
        within: "faceOf",
        why: "the main piece is not lit up while it is held",
        find: "held ? COL_MAIN_GRABBED : COL_MAIN",
        replace: "COL_MAIN",
      },
    ],
  },

  {
    module: "src/engine/position/board.ts",
    cases: [
      {
        within: "playJourney",
        why: "a piece's second journey in a row counts again",
        find: "if (carried?.at !== m.hold)",
        replace: "if (carried?.at !== m.to)",
      },
      {
        within: "playJourney",
        why: "a piece taken back to where it began still counts",
        find: "count: count - 1, carried: null",
        replace: "carried: null",
      },
      {
        within: "playJourney",
        why: "a piece's row of journeys is taken to begin at its last one",
        find: "carried: { from: carried.from, at: m.to }",
        replace: "carried: { from: m.hold, at: m.to }",
      },
      {
        within: "startedAgain",
        why: "a line from the start goes on with the piece the player last took",
        find: "count: 0,\n  carried: null,",
        replace: "count: 0,",
      },
      {
        within: "positionPlay",
        why: "a move that is no journey leaves the row of journeys going",
        find: "      count: s.count + weight,\n      carried: null,",
        replace: "      count: s.count + weight,",
      },
      {
        within: "playPlacing",
        why: "a Solve that places the board is taken for the slide before it",
        find: "count: s.count + 1,\n    carried: null,\n    slid: null,",
        replace: "count: s.count + 1,\n    carried: null,",
      },
      {
        within: "positionPlay",
        why: "a compiled move with a binder called place is taken for a Solve",
        find: 'm === null || "move" in m)',
        replace: "m === null)",
      },
    ],
  },

  {
    module: "src/engine/position/sticks.ts",
    cases: [
      {
        within: "orderSettled",
        why: "a pile where two ropes meet with no chain of dots between them is read",
        find: "if (met.some((j) => j < i && !shown.has(j))) return false;",
        replace: "if (met.some((j) => j < i && shown.size < 0)) return false;",
      },
      {
        within: "dotIsOn",
        why: "a dot near a rope it is not on is read as clear of it",
        find: "else if (nearer(dot, t, DOT_CLEAR)) return null;",
        replace: "else if (nearer(dot, t, 0)) return null;",
      },
    ],
  },

  {
    module: "src/engine/position/sticks-draw.ts",
    cases: [
      {
        within: "coverDots",
        why: "a rope over a lower rope's dot leaves the dot painted over it",
        find: "if (of > j || !rests[of]) continue;",
        replace: "if (of >= 0 || !rests[of]) continue;",
      },
      {
        within: "paintJoints",
        why: "two ropes tied at a dot are patched there as if they crossed",
        find: "distance(at, e) < 1",
        replace: "distance(at, e) < 0",
      },
      {
        within: "paintJoints",
        why: "a crossing is painted all in one rope's color, which shows that rope on top",
        find: "const color = bodyOf(of);",
        replace: "const color = bodyOf(i);",
      },
    ],
  },

  {
    module: "src/engine/position/wait-draw.ts",
    cases: [
      {
        within: "marksShown",
        why: "a mark is drawn as its knot alone, with no arrow to the piece it waits for",
        find: "[colors.wait, waits],",
        replace: "[colors.wait, []],",
      },
      {
        within: "heldPiece",
        why: "a piece picked for a mark is not held until a drag begins",
        find: "pressed?.dragged ? pressed.of.path : picked",
        replace: "pressed?.dragged ? pressed.of.path : null",
      },
    ],
  },

  {
    module: "src/engine/position/path-draw.ts",
    cases: [
      {
        within: "movingPaths",
        why: "a path an undo brings back is there at once",
        find: "add(after, before, now, 1 - progress);",
        replace: "",
      },
      {
        within: "movingPaths",
        why: "a path that leaves stops with its tail on the canvas",
        find: "cells.length - 1 + ahead + PAST",
        replace: "cells.length - 1 + ahead",
      },
      {
        within: "stretch",
        why: "a bent path cuts its corners as it leaves",
        find: "...cells.slice(Math.floor(gone) + 1), ",
        replace: "",
      },
      {
        within: "crossedTiles",
        why: "a path that leaves stays drawn on the border it went over",
        find: "k <= ahead + 1",
        replace: "k <= ahead",
      },
      {
        within: "cellLook",
        why: "a path on its way is drawn at rest too",
        find: "s.moving.has(s.numbers[c]) ? 0 : s.numbers[c]",
        replace: "s.numbers[c]",
      },
      {
        within: "paintCell",
        why: "the win flash lights the cells a path is on",
        find: "look.path === 0 && lit !== null ? lit : COL_SURFACE",
        replace: "lit !== null ? lit : COL_SURFACE",
      },
      {
        within: "cellLook",
        why: "a hint's ring and outline stay on the board when the hint goes",
        find: "(s.marks.marks.packed(x, y) << 11)",
        replace: "0",
      },
      {
        within: "crosses",
        why: "a mark's line is drawn in every cell of the box round it",
        find: "return first <= last;",
        replace: "return true;",
      },
      {
        within: "redrawPaths",
        why: "a mark's line stays on the board when it is no longer shown",
        find: "const linesMoved = shownLines[tile] !== lineKey;",
        replace: "const linesMoved = false;",
      },
      {
        within: "cellLook",
        why: "a picked path is drawn as any other",
        find: "(path !== 0 && path === s.held ? 1 << 20 : 0)",
        replace: "0",
      },
      {
        within: "cellLook",
        why: "the path that lost the board is drawn as any other until it is drawn again",
        find: "(path !== 0 && path === s.caught ? 1 << 21 : 0)",
        replace: "0",
      },
      {
        within: "pathScene",
        why: "a mark's line is drawn to a path that is still coming back",
        find: "filter(([path]) => !moving.has(path))",
        replace: "filter(() => true)",
      },
    ],
  },

  {
    module: "src/engine/position/path-art.ts",
    cases: [
      {
        within: "paintPath",
        why: "a line that turns in its head's cell covers half of the head",
        find: "const neck = Math.ceil(thick / 2) + 1;",
        replace: "const neck = 0;",
      },
      {
        within: "corners",
        why: "a straight line is drawn as a stroke a cell, with a knob at each",
        find: "if (straight) out.pop();",
        replace: "",
      },
      {
        within: "STITCHES",
        why: "every thread is one color, so threads side by side run together",
        find: "COL_THREAD + (path % REGION_LINES.length)",
        replace: "COL_THREAD",
      },
      {
        within: "paintStitches",
        why: "a thread at rest has no stitches, only the line under the cloth",
        find: "dr.drawLine(part(0.24), part(0.76), color, over);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/paths.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "nextCell",
        why: "a path goes off one side of the board and on round the other",
        find: "x < 0 || x >= w || next < 0",
        replace: "next < 0",
      },
      {
        within: "readPaths",
        why: "a path of one cell is read",
        find: "if (!before.has(c)) r.fail(DESC_MALFORMED);",
        replace: "",
      },
      {
        within: "readPaths",
        why: "a loop, or one of two ways to a cell, is read as cells of no path",
        find: "if (ways.some((v, c) => v !== 0 && numbers[c] === 0)) r.fail(DESC_MALFORMED);",
        replace: "",
      },
      {
        within: "pathsLeft",
        why: "the status bar counts the cells with no head in place of the paths",
        find: "v === 1",
        replace: "v === 0",
      },
      {
        within: "leavesWhole",
        why: "a path may leave its ways and its head behind",
        find: "return [paths, way, head].every(",
        replace: "return [paths].every(",
      },
      {
        within: "leavesWhole",
        why: "a path may leave cells behind, or take another path with it",
        find: "left !== 0 && numbers[c] === left ? 0 : v",
        replace: "after[layer][c] === 0 ? 0 : v",
      },
    ],
  },

  {
    module: "src/engine/position/game.ts",
    cases: [
      {
        within: "unturnedOf",
        why: "a tiling's grid of squares is never turned, as a list is",
        find: "isList(play.size) && play.size.tiles === undefined",
        replace: "isList(play.size)",
      },
      {
        within: "unturnedOf",
        why: "a list of places is turned on its side as a grid is",
        find: "? LISTED",
        replace: "? null",
      },
      {
        within: "newStateOf",
        why: "a board that was not shuffled has a target of 0",
        find: "shuffles === 0 ? null : shuffles",
        replace: "shuffles",
      },
      {
        within: "leavingOf",
        why: "Solve takes off the pieces of the board as dealt, not those left",
        find: "leavingLine(takes.move, left, rulesOf(s), s.position)",
        replace: "leavingLine(takes.move, left, rulesOf(s), s.start)",
      },
      {
        within: "positionGame",
        why: "a board of paths is solved by its planner, not by its moves",
        find: "parts.solve ?? hinted.solve;",
        replace: "hinted.solve ?? parts.solve;",
      },
      {
        within: "partsSaid",
        why: "the score the moves add to goes unsaid",
        find: 'score === undefined ? "" : `Score: ${s.position[score][0]}`,',
        replace: '"",',
      },
      {
        within: "selectedText",
        why: "what the selected cells would score goes unsaid",
        find: "return `Selected: ${count} (${after[score][0] - s.position[score][0]})`;",
        replace: "return `Selected: ${count}`;",
      },
      {
        within: "positionParts",
        why: "a lost board blinks again when Undo and Redo bring it back",
        find: 'dir > 0 && status(from) === "ongoing" && status(to) === "lost" ? LOSS_BLINK_S : 0,',
        replace: 'status(to) === "lost" ? LOSS_BLINK_S : 0,',
      },
    ],
  },

  {
    module: "src/engine/midend/status-line.ts",
    cases: [
      {
        within: "movesSaid",
        why: "a par is said to be the fewest there are",
        find: 'target.proved ? "min" : "par"',
        replace: '"min"',
      },
      {
        within: "movesSaid",
        why: "the target is not said",
        find: "${made}${aim}",
        replace: "${made}",
      },
      {
        within: "statusWords",
        why: "a part with nothing to say leaves a gap",
        find: 'part !== ""',
        replace: "true",
      },
    ],
  },

  {
    module: "src/engine/position/discs-draw.ts",
    cases: [
      {
        within: "redrawDiscs",
        why: "a square of the value that is off the board is drawn as a cell",
        find: "if (values[c] === off) continue;",
        replace: "if (values[c] === -1) continue;",
      },
      {
        within: "redrawDiscs",
        why: "the source of a drag still shows its piece",
        find: "const isHole = values[c] === hole || c === draggedFrom;",
        replace: "const isHole = values[c] === hole;",
      },
      {
        within: "paintDragged",
        why: "the dragged sprite is not set a half tile off the pointer",
        find: "x: pointer.x - Math.floor(ts / 2),",
        replace: "x: pointer.x,",
      },
      {
        within: "numberedSlot",
        why: "two numbers a doubling apart share a color",
        find: "Math.floor(Math.log2(n))",
        replace: "Math.floor(Math.log2(n) / 2)",
      },
    ],
  },

  {
    module: "src/engine/position/shapes-deal.ts",
    cases: [
      {
        within: "grownStart",
        why: "a grown board is kept though it does not touch all four edges",
        find: "if (!spans || touchesEdges(grid, w, h, off)) return grid;",
        replace: "return grid;",
      },
      {
        within: "touchesEdges",
        why: "a board that touches the left edge alone is taken to touch all four",
        find: "return edges === 15;",
        replace: "return (edges & 1) === 1;",
      },
      {
        within: "update",
        why: "a jump is undone over a square that already holds a piece",
        find: "if (v1 === piece && v2 !== piece && v3 !== piece) {",
        replace: "if (v1 === piece && v3 !== piece) {",
      },
      {
        within: "undoJumps",
        why: "an undone jump leaves the piece it took out of the board",
        find: "grid[(m.y + m.dy) * w + (m.x + m.dx)] = piece;",
        replace: "grid[(m.y + m.dy) * w + (m.x + m.dx)] = hole;",
      },
      {
        within: "shapedStart",
        why: "a class of holes is chosen by its first cell alone, so no hole of another is dealt",
        find: "grid[pick(pick(board.holes.map((of) => of(sp))))] = hole;",
        replace: "grid[pick(board.holes.map((of) => of(sp)))[0]] = hole;",
      },
    ],
  },

  {
    module: "src/engine/position/planners/finishes.ts",
    cases: [
      {
        within: "JumpBoard.legal",
        why: "a jump lands on a square that holds a piece",
        find: "if (pieces[jumps[k]] && pieces[jumps[k + 1]] && !pieces[jumps[k + 2]])",
        replace: "if (pieces[jumps[k]] && pieces[jumps[k + 1]])",
      },
      {
        within: "JumpBoard.frozen",
        why: "a piece that a piece can arrive beside is called frozen",
        find: "return q >= 0 && reach[q] === 1;",
        replace: "return q >= 0 && pieces[q] === 1;",
      },
      {
        within: "JumpBoard.spread",
        why: "a piece beside the edge of the board is taken to face a piece",
        find: "if (q < 0 || !pieces[q]) sides++;",
        replace: "if (q >= 0 && !pieces[q]) sides++;",
      },
      {
        within: "play",
        why: "a jump leaves the piece it took on the board",
        find: "pieces[jumps[k + 1]] = forward ? 0 : 1;",
        replace: "pieces[jumps[k + 1]] = 1;",
      },
      {
        within: "beam",
        why: "the beam keeps the most scattered positions and not the most compact",
        find: ".sort((a, b) => a.spread - b.spread)",
        replace: ".sort((a, b) => b.spread - a.spread)",
      },
    ],
  },

  {
    module: "src/engine/position/tubes-deal.ts",
    cases: [
      {
        within: "tubesStart",
        why: "a tube dealt of one color is kept",
        find: "if (!sorted) return layer;",
        replace: "return layer;",
      },
      {
        within: "tubesStart",
        why: "the balls are dealt into the last tubes, and the empty ones are not the spare",
        find: "layer[(i % h) * w + Math.floor(i / h)] = v;",
        replace: "layer[(i % h) * w + (w - 1 - Math.floor(i / h))] = v;",
      },
    ],
  },

  {
    module: "src/engine/position/planners/reaches.ts",
    cases: [
      {
        within: "packedKey",
        why: "two positions that differ only in the order of their columns are two",
        find: "codes.sort();",
        replace: "",
      },
      {
        within: "sweep",
        why: "the sweep lists positions past its budget",
        find: "if (queue.length > how.budget) return null;",
        replace: "if (queue.length > how.budget + 100000) return null;",
      },
      {
        within: "lineOf",
        why: "of the moves that bring the board nearer, the first is taken, not the roomiest",
        find: "bestBy(nearer, (s) => liveRoom(s.board))",
        replace: "bestBy(nearer, () => 0)",
      },
      {
        within: "takesAgain",
        why: "a move that adds to its source column before the line takes from it still frees it",
        find: "if (binderOf(m, how.to) % w === source) return false;",
        replace: "if (binderOf(m, how.to) % w === source) return true;",
      },
      {
        within: "factsOf",
        why: "a move into a column that is not empty starts it",
        find: "empty(p[how.layer], w, h, target) &&",
        replace: "true &&",
      },
      {
        within: "factsOf",
        why: "a move that ties for the most room is the roomiest",
        find: "room?.alone === true &&",
        replace: "room !== null &&",
      },
      {
        within: "factsOf",
        why: "a rival is named where there are two",
        find: "rivals.length === 1\n",
        replace: "rivals.length <= 2\n",
      },
    ],
  },

  {
    module: "src/engine/position/sprinkle.ts",
    cases: [
      {
        within: "sprinkled",
        why: "a board is dealt again where too few squares are left for the gems",
        find: "if (open.length < want) continue;",
        replace: "",
      },
      {
        within: "sprinkled",
        why: "a board is dealt again where a part of it is far from every square a gem could be on",
        find: "if (farthest(w, h, open) > near) {",
        replace: "if (farthest(w, h, open) > near + 100) {",
      },
      {
        within: "sprinkled",
        why: "a gem goes on a square that is bare, not on one a wall or a mine holds",
        find: "filter((c) => values[c] === 0)",
        replace: "filter(() => true)",
      },
      {
        within: "sprinkled",
        why: "the ball is set down on a square the deal names, not on any",
        find: "token[homes[randomUpto(rng, homes.length)]] = 1;",
        replace: "token[randomUpto(rng, size)] = 1;",
      },
      {
        within: "sprinkled",
        why: "the distance a board may be spread over relaxes as boards are refused",
        find: "if (++rejected === fill.patience) {",
        replace: "if (++rejected === fill.patience + 1e9) {",
      },
      {
        within: "spreadCounts",
        why: "a count spread over classes gives each class the whole count",
        find: "const share = shareOf(count, groups.length);",
        replace: "const share = count;",
      },
      {
        within: "sprinkleRoom",
        why: "a class with exactly its share of tiles is called too small",
        find: "classCells(classes).some((cells) => cells.length < need)",
        replace: "classCells(classes).some((cells) => cells.length <= need)",
      },
      {
        within: "sprinkleRoom",
        why: "a board whose every cell is counted is called room enough for the token",
        find: "return total >= size ? room.once : null;",
        replace: "return total > size ? room.once : null;",
      },
      {
        within: "farthest",
        why: "a step to a neighbor on a diagonal counts as one",
        find: "for (let dx = -1; dx <= 1; dx++)",
        replace: "for (let dx = 0; dx <= 0; dx++)",
      },
    ],
  },

  {
    module: "src/engine/position/unplay.ts",
    cases: [
      {
        within: "unplayed",
        why: "a level is unplayed again where the planner's search does not finish it",
        find: "if (finishesWithin(how, w, h, p, start.budget)) break;",
        replace: "break;",
      },
      {
        within: "Unplaying.route",
        why: "a route counts only the rock it carves, so it keeps to open ground",
        find: "dist[next] = dist[c] + (this.kind[next] === ROCK ? 1 : 0);",
        replace: "dist[next] = dist[c] + 1;",
      },
      {
        within: "Unplaying.play",
        why: "a piece invented out of rock is on a goal",
        find: "if (kind[from] === ROCK) this.goal[from] = 1;",
        replace: "",
      },
      {
        within: "unplayLevel",
        why: "rock no round touched is wall",
        find: "if (kind[c] === ROCK) kind[c] = WALL;",
        replace: "",
      },
      {
        within: "Heap.pop",
        why: "squares of equal distance leave the heap in upstream's order",
        find: "const child = this.above(l, r) ? r : l;",
        replace: "const child = this.above(r, l) ? l : r;",
      },
    ],
  },

  {
    module: "src/engine/position/planners/pushes.ts",
    cases: [
      {
        within: "agrees",
        why: "the planner refuses a compiled move that allows other pushes",
        find: "if (theirs.size !== ours.size || [...ours].some((k) => !theirs.has(k)))",
        replace: "if (false)",
      },
      {
        within: "PushBoard.apply",
        why: "a crate pushed into a pit fills it",
        find: "terrain[t] = FLOOR;",
        replace: "",
      },
      {
        within: "PushBoard.pushes",
        why: "no crate is pushed into a wall",
        find: "if (t < 0 || barrels[t] || terrain[t] === WALLED) continue;",
        replace: "if (t < 0 || barrels[t]) continue;",
      },
      {
        within: "settleRivals",
        why: "a rival push that leaves a crate stuck is a trap",
        find: "facts.trap = true;",
        replace: "facts.trap = false;",
      },
      {
        within: "settleRivals",
        why: "the rivals' judging is told",
        find: "facts.verdict = verdict;",
        replace: 'facts.verdict = "unsettled";',
      },
      {
        within: "shutBy",
        why: "a goal that a crate would wall off the one a push fills is told",
        find: "if (from.every((d, c) => c === target || d < 0)) return x;",
        replace: "",
      },
      {
        within: "planHint",
        why: "a run of pushes of one crate onto a goal is told as one",
        find: "!telling(facts) && m === planned.line[0]",
        replace: "false",
      },
    ],
  },

  {
    module: "src/engine/position/planners/tours.ts",
    cases: [
      {
        within: "restsOf",
        why: "a slide that runs the token onto a loss is no slide",
        find: "if (rules.lost(after)) continue;",
        replace: "",
      },
      {
        within: "restsOf",
        why: "the cells a slide collects are in the order it crosses them",
        find: ".sort((a, b) => along(a) - along(b));",
        replace: ".sort((a, b) => along(b) - along(a));",
      },
      {
        within: "safeLeg",
        why: "a leg is taken only where a tour of the rest is found from where it ends",
        find: "routes(rests, left, edges[edges.length - 1].to)[0] !== undefined",
        replace: "true",
      },
      {
        within: "exhaustive",
        why: "the search for a tour counts the cells it has collected along the way",
        find: "const mask = had[i] | bitOf(v);",
        replace: "const mask = had[i];",
      },
      {
        within: "exhaustive",
        why: "the search for a tour spends only its budget",
        find: 'if (at.length > how.budget) return "over";',
        replace: 'if (at.length > how.budget + 100000) return "over";',
      },
      {
        within: "grabOf",
        why: "a grab that runs the token onto a loss is no grab",
        find: "if (rules.lost(there)) continue;",
        replace: "",
      },
      {
        within: "factsOf",
        why: "what a grab strands is counted on the board it leaves",
        find: "rules.witnesses(how.strands as D, rules.play(p, grab)).length",
        replace: "rules.witnesses(how.strands as D, p).length",
      },
      {
        within: "factsOf",
        why: "a slide with no rival that is safe is the only one, and one every rival loses is too",
        find: 'claim.kind === "none" ? "none" : claim.kind === "only" ? "only" : "unsettled",',
        replace: '"unsettled",',
      },
      {
        within: "growTour",
        why: "one tour reaches for the cell dearest to go out to and back from, and one the cheapest",
        find: 'reach === "nearest" ? cost < bestCost : cost > bestCost',
        replace: "cost < bestCost",
      },
      {
        within: "spliceDetour",
        why: "a diverted step costs one slide fewer than the two paths it is built of",
        find: "out + onwards - 1 < bestCost",
        replace: "out + onwards < bestCost",
      },
      {
        within: "shortenTour",
        why: "a tour is shortened sweeping both ways",
        find: "tour = shortenPass(g, tour, -1);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/cards-draw.ts",
    cases: [
      {
        within: "beneathOf",
        why: "a dealt number is written with a line of zeros beneath it",
        find: "if (beneath.every(({ layer }) => position[layer][c] === 0)) return null;",
        replace: "",
      },
      {
        within: "cardLabels",
        why: "how a number was made is written over its value",
        find: "origin: { x: cx, y: r.y + Math.floor(r.h * 0.8) },",
        replace: "origin: { x: cx, y: r.y + Math.floor(r.h * 0.42) },",
      },
      {
        within: "mergeOf",
        why: "a place that is filled from empty counts as the place merged into",
        find: "else if (a[c] !== 0) changed.push(c);",
        replace: "else changed.push(c);",
      },
      {
        within: "drawMerging",
        why: "the frame after a merge leaves the sliding card where it last stood",
        find: 'ds.shown.fill("", 0, ds.layout.places.length);',
        replace: "",
      },
      {
        within: "redrawCards",
        why: "a card that shows the same is painted again every frame",
        find: "if (key === ds.shown[c] && moving === null) return;",
        replace: "if (moving === null && false) return;",
      },
      {
        within: "drawGround",
        why: "the picked card and the chosen button are drawn unlit",
        find: "look.tone ? winSlot(look.tone) : look.picked ? COL_PICKED : ground,",
        replace: "look.tone ? winSlot(look.tone) : ground,",
      },
      {
        within: "drawLabels",
        why: "a number the chosen button cannot join is written in ink",
        find: "dr.drawText(origin, options, look.dim ? COL_DIM : COL_TEXT, text);",
        replace: "dr.drawText(origin, options, COL_TEXT, text);",
      },
      {
        within: "redrawCards",
        why: "a hint's ring on a button is not drawn",
        find: "ring: ringedButtons.has(move),",
        replace: "ring: false,",
      },
      {
        within: "newCardsDrawState",
        why: "the win flash sweeps past the buttons as if they were not there",
        find: "...layout.buttons,",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/tiling-draw.ts",
    cases: [
      {
        within: "tilingMoveTime",
        why: "a long line of rolls plays at a roll's own pace, never quickened",
        find: "return rolls * rollTime(rolls);",
        replace: "return rolls * ROLL_TIME;",
      },
      {
        within: "rollShown",
        why: "an undo plays the roll forward from its end",
        find: "at = drawn === null ? 0 : tilingMoveTime(draw, was, now, via) - at;",
        replace: "",
      },
      {
        within: "redrawTiling",
        why: "a tile's paint goes up into the solid before it lands",
        find: "const shown = was ?? now;",
        replace: "const shown = now;",
      },
      {
        within: "rollPose",
        why: "the solid turns about its edge the wrong way",
        find: "angle: (roll.angle * t) / ROLL_TIME,",
        replace: "angle: (-roll.angle * t) / ROLL_TIME,",
      },
      {
        within: "drawSolid",
        why: "the solid's hidden faces are drawn over its shown ones",
        find: "if (v1x * v2y - v1y * v2x <= 0) continue;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/cards-layout.ts",
    cases: [
      {
        within: "cardsLayout",
        why: "the places start under the target's top, not under its box",
        find: "const top = target === null ? gap : target.y + target.h + gap;",
        replace: "const top = target === null ? gap : target.y + gap;",
      },
      {
        within: "cardsGrid",
        why: "a press in the gap round a card is on no card",
        find: "const at = places.findIndex((r) => inside(p, grown(r, half)));",
        replace: "const at = places.findIndex((r) => inside(p, grown(r, -half)));",
      },
      {
        within: "cardsGrid",
        why: "the cursor walks off the short last row onto a place the list lacks",
        find: "const nx = Math.min(widthOf(shape, ny) - 1, Math.max(0, rx + d.dx));",
        replace: "const nx = Math.min(shape.row - 1, Math.max(0, rx + d.dx));",
      },
      {
        within: "cardsLayout",
        why: "the buttons' row is laid over the last row of cards",
        find: "const below = top + rows * (ts + gap);",
        replace: "const below = top + (rows - 1) * (ts + gap);",
      },
      {
        within: "cardsGrid",
        why: "a press on a button is on no target",
        find: "return k < 0 ? null : { x: k, y: 1 };",
        replace: "return null;",
      },
    ],
  },

  {
    module: "src/engine/position/cards-deal.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "cardsPosition",
        why: "cards of any integer are dealt as 32 bits, and a large product wraps",
        find: "[start.cards]: start.open ? Float64Array.from(cards) : cards,",
        replace: "[start.cards]: cards,",
      },
      {
        within: "aimedCards",
        why: "a target made in fewer moves than the tier's count is dealt at that tier",
        find: "if (moves === fewest && value >= least && value <= most) sizes.push(value);",
        replace:
          "if (moves <= fewest && value >= least && value <= most) sizes.push(value);",
      },
      {
        within: "dealtCards",
        why: "a deck's cards are drawn with replacement, so a card may come up more often than the deck holds it",
        find: "out.push(...pile.slice(0, want));",
        replace:
          "out.push(...Array.from({ length: want }, () => pile[randomUpto(rng, pile.length)]));",
      },
      {
        within: "dealtCards",
        why: "a counted deck deals its setting's count less one, and the rest one more",
        find: "d.count === null ? 0 : settingOf(settings, p, d.count),",
        replace:
          "d.count === null ? 0 : Math.max(0, settingOf(settings, p, d.count) - 1),",
      },
    ],
  },

  {
    module: "src/engine/position/planners/folds.ts",
    testedVia: "src/engine/position/hint.ts",
    cases: [
      {
        within: "foldsPlanner",
        why: "a board whose values can no longer make the goal is not proved lost",
        find: "canFinish: (s) => on(s).fewest() !== null,",
        replace: "canFinish: () => true,",
      },
      {
        within: "firstFold",
        why: "the hint's first fold is the one on the smallest value, not the biggest",
        find: "if (!found || n.a.value > best.a.value) best = n;",
        replace: "if (!found || n.a.value < best.a.value) best = n;",
      },
      {
        within: "rivalStarts",
        why: "two starts that leave the same board are counted as two ways",
        find: "if (key !== own && !starts.has(key)) starts.set(key, board);",
        replace: "if (key !== own) starts.set(key + starts.size, board);",
      },
      {
        within: "foldOn",
        why: "a fold is taken to land its value on the place its first binder names",
        find: "const into = after[how.layer][s] === 0 ? t : s;",
        replace: "const into = s;",
      },
      {
        within: "combiner",
        why: "a pair met again is answered with the first pair's values",
        find: "const had = row.get(y);",
        replace: "const had = row.values().next().value;",
      },
    ],
  },

  {
    module: "src/engine/position/planners/gathers.ts",
    cases: [
      {
        within: "Packer.roll",
        why: "a painted face rolled onto a painted tile is taken to swap paint with it",
        find: "if (tile !== face) {",
        replace: "if (tile || face) {",
      },
      {
        within: "rollFacts",
        why: "a leg goes on past the roll that picks its tile up",
        find: "if (collects(i)) legStart = i + 1;",
        replace: "if (collects(i)) legStart = i;",
      },
      {
        within: "rollFacts",
        why: "every roll that puts paint down is said to be forced",
        find: 'forced: lands === "down" && !canCollectWithoutDropping(packer, at[i]),',
        replace: 'forced: lands === "down",',
      },
      {
        within: "landsPainted",
        why: "a roll with no roll from its square onto the goal is said to come round to it",
        find: "  return lands;",
        replace: "  return true;",
      },
      {
        within: "assertAgrees",
        why: "the planner refuses a compiled roll that allows other rolls",
        find: "if (theirs.join() !== ours.join())",
        replace: "if (false)",
      },
    ],
  },

  {
    module: "src/engine/points/points.ts",
    cases: [
      {
        within: "crossingPairs",
        why: "two lines that share a point do not cross at it",
        find: "if (f.a === e.a || f.a === e.b || f.b === e.a || f.b === e.b) continue;",
        replace: "if (f.a === e.a) continue;",
      },
    ],
  },
  {
    module: "src/engine/position/graph-deal.ts",
    cases: [
      {
        within: "dealtGraph",
        why: "a board whose lines cross nowhere on the circle is dealt again",
        find: "} while (crossingPairs(circle, numbered()).length === 0);",
        replace: "} while (false);",
      },
    ],
  },
  {
    module: "src/engine/points/layout.ts",
    cases: [
      {
        within: "solvedLayout",
        why: "Solve lands on the drawing the deal kept",
        find: "(aux ? fromAux(aux, n, lines, w) : null) ??",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/position/points-input.ts",
    cases: [
      {
        within: "droppedAt",
        why: "a point let go outside the frame is held inside it",
        find: "Math.max(POINT_MARGIN, ",
        replace: "Math.max(-1000, ",
      },
    ],
  },

  {
    module: "src/engine/points/untangle.ts",
    cases: [
      {
        within: "Board.land",
        why: "a spot is planned where a drop within half a pixel crosses other lines",
        find: "      if (!this.steady(v, p, this.drift)) continue;\n",
        replace: "",
      },
      {
        within: "followsSpot",
        why: "a drop that crosses other lines than the spot follows its step",
        find: "if (!withinReach(got, want)) return false;",
        replace: "if (!withinReach(got, want)) return true;",
      },
      {
        within: "legOf",
        why: "a journey's later leg is not marked as continuing it",
        find: "continues: leg > 0,",
        replace: "continues: false,",
      },
    ],
  },

  {
    module: "src/engine/position/pick-input.ts",
    cases: [
      {
        within: "pickedMoves",
        why: "a pick joins its two cards only in the order the move binds them",
        find: "return (x === p && y === q) || (x === q && y === p);",
        replace: "return x === p && y === q;",
      },
      {
        within: "pickInput",
        why: "a click on the picked card keeps it picked",
        find: "if (pick?.at === x) return putDown(ui);",
        replace: "",
      },
      {
        within: "pickInput",
        why: "a button's key with nothing picked does not pick the card at the cursor",
        find: "PICK.of(ui).pick = { at: cursor.x, button: null };",
        replace: "",
      },
      {
        within: "dimmedBy",
        why: "the picked card is dimmed with the ones it cannot join",
        find: "[...pickable].filter((c) => c !== at && joining(button, at, c) === null),",
        replace: "[...pickable].filter((c) => joining(button, at, c) === null),",
      },
      {
        within: "pickGesture",
        why: "a hint taps the button again where it is chosen already, unchoosing it",
        find: "if (!held || pick?.button !== k) out.push(tap({ x: k, y: 1 }));",
        replace: "out.push(tap({ x: k, y: 1 }));",
      },
    ],
  },

  {
    module: "src/engine/position/strings-draw.ts",
    cases: [
      {
        within: "runForward",
        why: "the last color is gathered on whichever string comes first",
        find: "own[to] === landed[0]",
        replace: "landed.length > 0",
      },
      {
        within: "strungFlight",
        why: "an undo plays the move forward",
        find: "const time = back ?",
        replace: "const time = false ?",
      },
      {
        within: "drawString",
        why: "a string that is gone is drawn still",
        find: "if (l.own !== null) drawHung(dr, ts, lane, l.own, l);",
        replace: "drawHung(dr, ts, lane, l.own ?? 0, l);",
      },
      {
        within: "drawHung",
        why: "a bead picked up alone drops, and those under it stay",
        find: "y >= l.lifted.from;",
        replace: "y === l.lifted.from;",
      },
    ],
  },

  {
    module: "src/engine/position/movers-search.ts",
    cases: [
      {
        within: "add",
        why: "a position come to by fewer slides keeps the longer way",
        find: "if (i >= 0 && this.made[i] <= made) return -1;",
        replace: "if (i >= 0) return -1;",
      },
      {
        within: "floorTo",
        why: "the floor under what is left is no floor, and a longer line passes for the shortest",
        find: "far[n] = far[c] + 1;",
        replace: "far[n] = far[c] + 3;",
      },
      {
        within: "slidesToEach",
        why: "a square another mover stops on is taken for one the marked one reaches",
        find: "&& mover === 0 &&",
        replace: "&&",
      },
    ],
  },

  {
    module: "src/engine/position/movers.ts",
    cases: [
      {
        within: "purposesOf",
        why: "a slide that stops another is said to be on its way",
        find: "if (stopped >= 0) return",
        replace: "if (stopped > 99) return",
      },
      {
        within: "purposesOf",
        why: "a mover its own walk took into the way is said to be clearing it",
        find: "crosses(floor, o, began)",
        replace: "true",
      },
      {
        within: "byWalks",
        why: "slides are made in any order, whether or not each still goes as it did",
        find: "if (slideTo(floor, now, s.from, s.way) !== s.to) return;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/movers-deal.ts",
    cases: [
      {
        within: "canBeWorkedBack",
        why: "a goal the marked mover reaches alone is dealt",
        find: "if (comesAlone(floor, at, goal)) return false;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/planners/brings.ts",
    cases: [
      {
        within: "played",
        why: "a compiled move that stops elsewhere passes unseen",
        find: "!== `${before[i + 1]}`",
        replace: "=== null",
      },
      {
        within: "toldOf",
        why: "a walk another mover breaks into is told as going straight on",
        find: ": slides[slides.length - 1] >= slides.length,",
        replace: ": false,",
      },
    ],
  },

  {
    module: "src/engine/position/planners/merges.ts",
    cases: [
      {
        within: "choices",
        why: "any number's merges are tried in place of a smallest one's, which misses the finishes that take it later",
        find: "if (values[c] !== least) continue;",
        replace: "if (values[c] === 0) continue;",
      },
      {
        within: "merged",
        why: "a move that is no merge of equals passes unseen",
        find: "now[to] !== 2 * was[to]",
        replace: "now[to] === 0",
      },
      {
        within: "cornered",
        why: "a merge that can be avoided, or that loses one way round alone, is shown as the reason",
        find: "both.every((o) => loses(p, o)) && !loses(right, m)",
        replace: "loses(p, m) && !loses(right, m)",
      },
      {
        within: "cornered",
        why: "a merge that loses the board after the right move too is shown as the wrong one's doing",
        find: " && !loses(right, m)",
        replace: "",
      },
      {
        within: "build",
        why: "a board proved lost is not said to have no solution",
        find: '.kind !== "lost"',
        replace: '.kind !== "found?"',
      },
    ],
  },

  {
    module: "src/engine/position/split-deal.ts",
    cases: [
      {
        within: "splitStart",
        why: "a board of several ways is dealt",
        find: "if (!judge.oneWay(values))",
        replace: "if (values.length === 0)",
      },
      {
        within: "splitStart",
        why: "a board of another tier is dealt",
        find: "splitTier(start, n) === tier",
        replace: "splitTier(start, n) >= 0",
      },
      {
        within: "splitTier",
        why: "a board to be looked far ahead on once is dealt as an easy one",
        find: " && asks.deep <= deep[i]",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/planners/mends.ts",
    cases: [
      {
        within: "searched",
        why: "a position no move mends is taken up again as if one did, and a longer line passes for the shortest",
        find: "list.putBack(n);",
        replace: "",
      },
      {
        within: "add",
        why: "a position come to by fewer moves keeps the longer way",
        find: "<= n.made) return;",
        replace: "< Number.POSITIVE_INFINITY) return;",
      },
      {
        within: "nextOf",
        why: "a count that is no bound passes unseen",
        find: "if (astray < n.astray - 1)",
        replace: "if (astray < 0)",
      },
      {
        within: "factsOf",
        why: "the move offered is counted among its own rivals",
        find: "rules.moves(p).filter((m) => !same(m))",
        replace: "rules.moves(p)",
      },
    ],
  },

  {
    module: "src/engine/position/tubes-draw.ts",
    cases: [
      {
        within: "drawTube",
        why: "the run picked up stays in its tube, so nothing shows it is held",
        find: "y: inside.y + y * ts - (held(y) ? lift : 0),",
        replace: "y: inside.y + y * ts,",
      },
      {
        within: "dragFlight",
        why: "a run the pointer drags hangs from the pointer's corner, not its middle",
        find: "const x = pointer.x - Math.floor(ts / 2);",
        replace: "const x = pointer.x;",
      },
      {
        within: "pickedUp",
        why: "the run flies from the moment it is pressed, and never shows as lifted in its tube",
        find: "!within(tubeAt(b, ts, t).region, pointer);",
        replace: "true;",
      },
      {
        within: "redrawTubes",
        why: "the frame after a flight leaves the balls that flew where they were",
        find: "if (ds.flying || flight !== null) {",
        replace: "if (flight !== null) {",
      },
      {
        within: "pourFlight",
        why: "a pour lands its balls in the tube it left",
        find: "const toTop = slotRect(b, ts, landed * w + pour.to);",
        replace: "const toTop = slotRect(b, ts, landed * w + pour.from);",
      },
    ],
  },

  {
    module: "src/engine/input/octants.ts",
    cases: [
      {
        within: "octantOf",
        why: "a press two right and one up is aimed east, not north-east",
        find: "Math.PI / 8) / (Math.PI / 4)",
        replace: "0) / (Math.PI / 4)",
      },
    ],
  },

  {
    module: "src/engine/position/aim-input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "aimInput",
        why: "letting go on the token sends it where the drag last pointed, not calls it off",
        find: "return was < 0 ? UI_UPDATE : (sending(cx, s, ui, was) ?? UI_UPDATE);",
        replace: "return sending(cx, s, ui, was < 0 ? 2 : was) ?? UI_UPDATE;",
      },
      {
        within: "aimedAt",
        why: "a drag toward a wall is aimed at it, so letting go makes no move but the arrow shows",
        find: "return sending(cx, s, ui, octant) === null ? -1 : octant;",
        replace: "return octant;",
      },
      {
        within: "keyStep",
        why: "the top row's digits are no directions, so the diagonals are out of reach",
        find: "numpadDirection(button | MOD_NUM_KEYPAD) ?? cursorDelta(button)",
        replace: "numpadDirection(button) ?? cursorDelta(button)",
      },
      {
        within: "sending",
        why: "a key into a crate steps nowhere, where it should push it",
        find: "if (own !== undefined || otherwise === undefined) return own ?? null;",
        replace: "return own ?? null;",
      },
      {
        within: "sending",
        why: "a man boxed in by crates has no step, so no key finds him to push",
        find: "const token = actedOn(cx, s, ui);",
        replace: "const token = tokenOf(cx, s, ui);",
      },
      {
        within: "wayOf",
        why: "a press far along a row and a little below it sends a token of four ways down",
        find: "Math.abs(dx) > Math.abs(dy) ?",
        replace: "Math.abs(dx) < Math.abs(dy) ?",
      },
      {
        within: "picks",
        why: "Enter past the last token picks none",
        find: "(AIM.of(ui).mover % most) + 1",
        replace: "AIM.of(ui).mover + 1",
      },
      {
        within: "keysBeside",
        why: "a press goes to the keys, so a tap walks nowhere",
        find: "return (pointer ? inner : keyed).interpretMove(",
        replace: "return keyed.interpretMove(",
      },
    ],
  },

  {
    module: "src/engine/position/run-input.ts",
    cases: [
      {
        within: "runInput",
        why: "a press beside a crate starts a drag, where it should walk there",
        find: "if (on && !taps(s, sq, ui) && starts(s, at)) {",
        replace: "if (on && starts(s, at)) {",
      },
      {
        within: "aimedRun",
        why: "a drag pushes one square however far it goes",
        find: "const n = Math.round(Math.max(Math.abs(ox), Math.abs(oy)) / ts);",
        replace:
          "const n = Math.min(1, Math.round(Math.max(Math.abs(ox), Math.abs(oy)) / ts));",
      },
      {
        within: "aimedRun",
        why: "a drag off the board still aims a run",
        find: "if (p.x < inset || p.y < inset || p.x >= inset + w * ts || p.y >= inset + h * ts)",
        replace: "if (false)",
      },
      {
        within: "aimedRun",
        why: "a drag from the man toward a crate aims nothing",
        find: "for (const from of [at, ...ahead]) {",
        replace: "for (const from of [at]) {",
      },
      {
        within: "runLine",
        why: "a drag past where the crate can go aims nothing, where it should stop at the wall",
        find: "if (m === undefined) break;",
        replace: "if (m === undefined) return [];",
      },
    ],
  },

  {
    module: "src/engine/position/cells-draw.ts",
    cases: [
      {
        within: "drawPaint",
        why: "the mine a lost ball sits on shows through the splat",
        find: 'else if (painter === "mine" && !lost) {',
        replace: 'else if (painter === "mine") {',
      },
      {
        within: "joinFlags",
        why: "a wall's block stops at its grid line, so walls that touch are not one mass",
        find: "(left ? JOIN_LEFT : 0) |",
        replace: "0 |",
      },
      {
        within: "redrawCells",
        why: "the win flash lights a wall, whose block covers the tile",
        find: "const tone: WinTone = wall ? 0 : flash.win(sweepStep(x, y));",
        replace: "const tone: WinTone = flash.win(sweepStep(x, y));",
      },
      {
        within: "tokenFlags",
        why: "the ball never shows the way the swipe is aimed",
        find: "((aim + 1) << AIM_SHIFT) |",
        replace: "0 |",
      },
      {
        within: "tokenFlags",
        why: "the hint's arrow is drawn in the player's ink",
        find: "(hinted >= 0 && aim === hinted ? HINTED : 0)",
        replace: "0",
      },
      {
        within: "aimOf",
        why: "the hint's arrow points the way of the square it rings, as the player's does",
        find: "octantOf(ring.x - (at % w), ring.y - Math.floor(at / w))",
        replace: "octantOf(ring.y - Math.floor(at / w), ring.x - (at % w))",
      },
      {
        within: "markFlags",
        why: "a hint's outline is on every square, not the one it names",
        find: 'for (const c of named.of("outline", CELL)) flags[index(c)] |= OUTLINED;',
        replace: "for (let c = 0; c < w * h; c++) flags[c] |= OUTLINED;",
      },
      {
        within: "markFlags",
        why: "a push's ring is on the crate's square only, not the one it goes onto",
        find: "const across = (j: Journey) => [index(j.from), index(j.to)];",
        replace: "const across = (j: Journey) => [index(j.from)];",
      },
      {
        within: "markFlags",
        why: "a striped push is drawn with no stripes",
        find: 'for (const c of pushMarks("stripes").flatMap(across)) flags[c] |= STRIPED;',
        replace: "",
      },
      {
        within: "travelViewOf",
        why: "a gem the ball is still to reach is already gone",
        find: "return f < (reach < 0 ? steps : reach) ? before : now;",
        replace: "return now;",
      },
      {
        within: "travelViewOf",
        why: "a square off the token's path changes as it sets out, not as it arrives",
        find: "(reach < 0 ? steps : reach)",
        replace: "(reach < 0 ? 0 : reach)",
      },
      {
        within: "traveling",
        why: "a token that travels by a step move goes along the line, through a wall",
        find: "if (travel === null || rulesOn === null) return line;",
        replace: "return line;",
      },
      {
        within: "traveling",
        why: "an undo's route is found in the later position, so it goes round what the move left",
        find: "const found = dir < 0 ? find(board, next, shown) : find(board, shown, next);",
        replace: "const found = find(board, shown, next);",
      },
      {
        within: "pushedFrom",
        why: "a push is not read, so the man goes along the line onto the crate's square",
        find: "if (!on(x + dx, y + dy) || !changed((y + dy) * w + x + dx)) continue;",
        replace: "continue;",
      },
      {
        within: "pushedFrom",
        why: "a run of pushes is not read, so the man walks round the crate and it jumps to its square",
        find: "while (on(fx, fy) && !changed(fy * w + fx))",
        replace: "while (false)",
      },
      {
        within: "traveling",
        why: "a run of pushes that ends where a walk could reach is drawn as that walk",
        find: "if (pushed === null) {",
        replace:
          "if (pushed === null || routeOf(rules, earlier, mover, travel, from, to) !== null) {",
      },
      {
        within: "redrawCells",
        why: "the ball leaves a trail: the square it left still shows it",
        find: "const here = travel === null && token !== null && token[c] !== 0;",
        replace: "const here = token !== null && token[c] !== 0;",
      },
      {
        within: "cellsMoveTime",
        why: "a slide takes no time to show, so the ball jumps",
        find: "return timeOf(travelOf(board, was, now, dir));",
        replace: "return 0;",
      },
      {
        within: "redrawCells",
        why: "the squares the ball overlaps between two of its own are not repainted",
        find: "const ball = overlapOn(moving, x, y, ts);",
        replace: "const ball = null;",
      },
      {
        within: "traveling",
        why: "a move no route explains sends the man along the line, through a wall",
        find: "return route === null ? null : { path: route, push: null };",
        replace: "return route === null ? line : { path: route, push: null };",
      },
      {
        within: "drawCell",
        why: "a square owns no grid line, so a piece crossing one is cut by it",
        find: "dr.clip({ x, y, w: ts, h: ts });",
        replace: "dr.clip(face);",
      },
      {
        within: "travelViewOf",
        why: "a pushed crate jumps to its square at the end, not sliding ahead of the man",
        find: "if (push === null || prev === null || f < push.at || f >= push.at + push.steps)",
        replace: "if (true)",
      },
      {
        within: "redrawCells",
        why: "a drag's run is not previewed",
        find: "const run = aimedRun(ui, settled);",
        replace: "const run = null as ReturnType<typeof aimedRun>;",
      },
      {
        within: "redrawCells",
        why: "a run called off leaves its arrow on the squares it crossed",
        find: "aimed === null ? 0 : aimed.from * w * h + aimed.onto + 1,",
        replace: "0,",
      },
      {
        within: "travelViewOf",
        why: "a crate pushed a run of squares slides one square and jumps the rest",
        find: "at: pointAt(push.from, push.onto, (f - push.at) / push.steps),",
        replace: "at: pointAt(push.from, push.onto, Math.min(1, f - push.at)),",
      },
      {
        within: "travelViewOf",
        why: "a pushed crate stays on its square while it slides away, drawn twice",
        find: "if (push !== null && c === push.from) return f < push.at ? before : now;",
        replace: "if (push !== null && c === push.from) return before;",
      },
      {
        within: "traveling",
        why: "an undo slides the crate back over the man's last step, not his first",
        find: "at: path.length - 1 - push.at - push.steps,",
        replace: "at: push.at,",
      },
      {
        within: "travelViewOf",
        why: "the pushed crate's letter is lost on its way",
        find: 'paints: paintsOf(changed, before).filter((p) => p.painter !== "floor"),',
        replace:
          'paints: paintsOf(changed, () => 1).filter((p) => p.painter !== "floor"),',
      },
      {
        within: "drawPaint",
        why: "an empty target is a filled disc, not a ring",
        find: "disc(Math.floor(ts / 3), ground);",
        replace: "disc(Math.floor(ts / 3), COL_GEM);",
      },
      {
        within: "drawPaint",
        why: "a barrel's letter is not written",
        find: "if (letter > 0)",
        replace: "if (letter < 0)",
      },
      {
        within: "redrawCells",
        why: "the layers are painted top first, so a target covers its barrel",
        find: "paintsOf(layers, (l) => shown(l, c)),\n  );",
        replace: "paintsOf(layers, (l) => shown(l, c)).toReversed(),\n  );",
      },
      {
        within: "cellsText",
        why: "the text shows the bottom layer, so a barrel on a target reads as the target",
        find: "const top = paintsOf(layers, (l) => position[l][c]).findLast(",
        replace: "const top = paintsOf(layers, (l) => position[l][c]).find(",
      },
    ],
  },

  {
    module: "src/engine/position/colors-draw.ts",
    cases: [
      {
        within: "edgesOf",
        why: "a line is drawn between two squares of the same color",
        find: "values[ny * w + nx] !== v",
        replace: "values[ny * w + nx] !== -1",
      },
      {
        within: "drawSquare",
        why: "the cursor is drawn in the line's color, not black",
        find: "COL_ON_SQUARE,",
        replace: "COL_BOUND,",
      },
      {
        within: "redrawColors",
        why: "a square whose neighbor changes keeps its old line",
        find: "edges: edgesOf(values, w, h, x, y),",
        replace: "edges: 0,",
      },
      {
        within: "waveStep",
        why: "the win flash sweeps the diagonal where the draw names its source",
        find: "const source = waveSource?.(board) ?? null;",
        replace: "const source = null;",
      },
    ],
  },

  {
    module: "src/engine/render/win-wave.ts",
    cases: [
      {
        within: "lossBlink",
        why: "a lost board's blink holds through its second beat",
        find: "if (flash.time <= 0 || beat === 1) return flash;",
        replace: "if (flash.time <= 0) return flash;",
      },
      {
        within: "winSlot",
        why: "a lost board blinks in the win's color",
        find: "return tone === WIN_LOST ? COL_ERROR : tone === WIN_LEAD ? lead : body;",
        replace: "return tone === WIN_LEAD ? lead : body;",
      },
    ],
  },

  {
    module: "src/engine/position/waits.ts",
    cases: [
      {
        within: "chainOf",
        why: "a pull takes a path its marks free that would snag before one that can leave",
        find: "const among = free.length > 0 ? free : ready;",
        replace: "const among = ready;",
      },
      {
        within: "toggleWait",
        why: "a path is marked as waiting on itself",
        find: "wait === on || ",
        replace: "",
      },
      {
        within: "toggleWait",
        why: "the order the marks were made in makes two boards differ",
        find: ".sort((a, b) => a.wait - b.wait || a.on - b.on)",
        replace: "",
      },
      {
        within: "waitsLeft",
        why: "a mark stays when the path it waits on has left",
        find: "keys.has(m.wait) && keys.has(m.on)",
        replace: "keys.has(m.wait)",
      },
      {
        within: "falseWaits",
        why: "the way out is read the wrong way round",
        find: "blockers(keyOf(wait)).some((c) => pieces.at(position, c) === on)",
        replace: "blockers(keyOf(on)).some((c) => pieces.at(position, c) === wait)",
      },
    ],
  },

  {
    module: "src/engine/position/planners/follows.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "piecesOn",
        why: "the first path on the way out in reading order is followed, not the nearest",
        find: "best === null || far(c) < far(best) ? c : best",
        replace: "best ?? c",
      },
      {
        within: "nextStep",
        why: "the plan begins with the path that waits, not the one waited on",
        find: "headOf(waits[0].on)",
        replace: "headOf(waits[0].wait)",
      },
      {
        within: "nextStep",
        why: "a mark the player has made is planned again, which takes it off",
        find: "if (!isMade(mark)) return",
        replace: "return",
      },
      {
        within: "nextStep",
        why: "with no marks, a path is sent whether or not it can leave",
        find: "heads.find((c) => nearest(c) === null)",
        replace: "heads[0]",
      },
      {
        within: "pullStep",
        why: "the pull takes the pressed path alone, and not the chain a press takes",
        find: "for (const one of chainOf(waits, pressed, leaves).order) {",
        replace: "for (const one of [pressed]) {",
      },
    ],
  },

  {
    module: "src/engine/position/wait-input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "pieceUnder",
        why: "a path can be picked for a mark on a lost board, which refuses it",
        find: "at === null || isLost(s)",
        replace: "at === null",
      },
      {
        within: "waitInput",
        why: "the first path again does not call the mark off",
        find: "WAITS.of(ui).picked = picked === null ? path : null;",
        replace: "WAITS.of(ui).picked = path;",
      },
      {
        within: "changedState",
        why: "a path picked before a change of the board is still picked after it",
        find: "WAITS.of(ui).picked = null;",
        replace: "",
      },
      {
        within: "interpretMove",
        why: "a drag that comes back to its own path pulls it",
        find: "if (pressed.dragged) return UI_UPDATE;",
        replace: "",
      },
      {
        within: "interpretMove",
        why: "a drag marks the second path as waiting on the first",
        find: "return mark(pressed.of.path, on);",
        replace: "return mark(on, pressed.of.path);",
      },
    ],
  },

  {
    module: "src/engine/position/path-deal.ts",
    cases: [
      {
        within: "layPaths",
        why: "a path waits on one that waits on it, through another",
        find: "for (const d of path.out) cells.add(d);",
        replace: "",
      },
      {
        within: "layPaths",
        why: "a path is laid on its own way out, or in a circle",
        find: "!bars.has(c) && !cells.includes(c)",
        replace: "!cells.includes(c)",
      },
      {
        within: "layPaths",
        why: "a head is laid on the way out of a path it waits on",
        find: "if (bars.has(head)) continue;",
        replace: "",
      },
      {
        within: "layPaths",
        why: "a path is made longer where that closes a circle",
        find: "grow(path.cells, barred(path.out), longest);",
        replace: "grow(path.cells, new Set(), longest);",
      },
      {
        within: "laidStart",
        why: "a board its rules cannot empty is dealt",
        find: "if (leavingLine(start.leaves, left, rules, position) === null)",
        replace: "if (position === null)",
      },
    ],
  },

  {
    module: "src/engine/position/input.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "tapInput",
        why: "only a press on a path's head makes its move",
        find: "if (along === undefined) return cell === pressed;",
        replace: "if (along !== null) return cell === pressed;",
      },
      {
        within: "tapInput",
        why: "a press on an empty cell moves a path",
        find: "paths[pressed] !== 0 && paths[cell] === paths[pressed]",
        replace: "paths[pressed] === 0 || paths[cell] === paths[pressed]",
      },
      {
        within: "tapInput",
        why: "a press that cannot make the gesture's move makes none",
        find: "(otherwise === undefined ? null : made(otherwise))",
        replace: "null",
      },
      {
        within: "tapInput",
        why: "a tap of a layer gives the pressed cell, not the value it shows",
        find: "if (of !== undefined) return cell === s.position[of][pressed];",
        replace: "if (of !== undefined) return cell === pressed;",
      },
      {
        within: "tapInput",
        why: "the cursor stops at the board's edge where the game says it wraps",
        find: "...(wrap === true ? { wrap } : {}),",
        replace: "",
      },
      {
        within: "changedState",
        why: "a move, Undo and Redo keep what was selected",
        find: "SELECT.of(ui).selected = null;",
        replace: "",
      },
      {
        within: "selectingAt",
        why: "a press selects where no move's binder is among the cells",
        find: "return made === undefined ? null : { cells, made };",
        replace: "return { cells, made };",
      },
      {
        within: "selectingVerbs",
        why: "a press where no move is keeps what was selected",
        find: "if (!SELECT.of(ui).selected) return null;",
        replace: "return null;",
      },
      {
        within: "selectingVerbs",
        why: "a second press on a selected cell lets go in place of making the move",
        find: "return selecting(s, selected.at)?.made ?? UI_UPDATE;",
        replace: "return UI_UPDATE;",
      },
    ],
  },

  {
    module: "src/engine/position/planners/clears.ts",
    cases: [
      {
        within: "removal",
        why: "a column emptied does not close up to the left",
        find: "if (oy < h - 1) ox++;",
        replace: "ox++;",
      },
      {
        within: "removal",
        why: "the squares above a removed one do not fall",
        find: "      oy--;\n",
        replace: "      oy = Math.min(oy - 1, y - 1);\n",
      },
      {
        within: "groupsOf",
        why: "a square alone is a group",
        find: "if (group.length > 1) out.push(group.sort((a, b) => a - b));",
        replace: "out.push(group.sort((a, b) => a - b));",
      },
      {
        within: "clearer",
        why: "a position a claim holds of is searched on, not given up at a glance",
        find: "lostAtAGlance: (v) => rules.deadEnd(at(v)) !== null,",
        replace: "lostAtAGlance: () => false,",
      },
      {
        within: "clearer",
        why: "the moves are tried with the most squares alone first",
        find: "rank: fewest(at(after)).length * 65536 + salted(g[0], salt),",
        replace: "rank: -fewest(at(after)).length * 65536 + salted(g[0], salt),",
      },
      {
        within: "namesCellFirst",
        why: "a trap that names no cell leads one that names a cell",
        find: "): number => Number(a.victim === null) - Number(b.victim === null);",
        replace: "): number => Number(b.victim === null) - Number(a.victim === null);",
      },
      {
        within: "clearer",
        why: "the compiled move is not held to the removal the planner plays",
        find: "if (own.length !== compiled.length || own.some((v, i) => v !== compiled[i]))",
        replace: "if (false)",
      },
    ],
  },

  {
    module: "src/engine/position/planners/looks.ts",
    cases: [
      {
        within: "regionScore",
        why: "a step to a neighbor of the same value costs one",
        find: "if (cost[e] < 0 && values[e] === values[c]) {",
        replace: "if (cost[e] < 0 && values[e] === -1) {",
      },
      {
        within: "regionScore",
        why: "a smaller region scores better than a larger one",
        find: "if (next.length === 0) return [d, layer.length, -none];",
        replace: "if (next.length === 0) return [d, layer.length, none];",
      },
      {
        within: "looksLine",
        why: "it looks one move further ahead than it is told",
        find: "level < how.depth - 1",
        replace: "level < how.depth",
      },
      {
        within: "looksLine",
        why: "a line that runs out of moves is called finished",
        find: "if (move === null) return { line, finished: false };",
        replace: "if (move === null) return { line, finished: true };",
      },
    ],
  },

  {
    module: "src/engine/position/hint.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "positionHint",
        why: "words for a lost board load on a planner that proves none, and are never said",
        find: "if (module.lost !== undefined && planner.canFinish === undefined)",
        replace: "if (false)",
      },
      {
        within: "noSolutionBy",
        why: "a lost board's words go unsaid, the hint refusing as having no solution",
        find: "if (finishes || lost === undefined) return !finishes;",
        replace: "return !finishes;",
      },
    ],
  },

  {
    module: "src/engine/position/gestures/tap.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "showing",
        why: "the hint presses the first cell of a value, far from what its move changes",
        find: "const pressed = cells.find((c) => adj4[c].some(changed)) ?? cells[0];",
        replace: "const pressed = cells[0];",
      },
      {
        within: "selectStep",
        why: "the hint presses once where its move's cells are not yet selected",
        find: "return SELECT.peek(ui).selected?.cells.includes(cell) === true",
        replace: "return true",
      },
    ],
  },

  {
    module: "src/engine/position/journey.ts",
    cases: [
      {
        within: "onlyAxis",
        why: "a piece that goes any way is kept to its row",
        find: "along === goes.length",
        replace: "along > 0",
      },
      {
        within: "reachOf",
        why: "a held piece goes through walls and other pieces",
        find: "if (!rules.legal(p, move)) continue;",
        replace: "",
      },
      {
        within: "reachOf",
        why: "every step is asked of the board the hold began on, so a piece cannot go on from a place it was taken to",
        find: "rules.legal(p, move)",
        replace: "rules.legal(start, move)",
      },
      {
        within: "reachOf",
        why: "a piece is held by any of its cells, so a place is not its first cell's",
        find: " || start[pieces].indexOf(piece) !== hold",
        replace: "",
      },
      {
        within: "reachOf",
        why: "a held piece goes one cell and no further",
        find: "  for (const [from, p] of reached) {",
        replace: "  for (const [from, p] of [...reached]) {",
      },
      {
        within: "takenWhole",
        why: "a move that changes another piece as well is taken for a journey",
        find: "return expected.every((v, c) => after[c] === v);",
        replace: "return expected.every((v, c) => v !== piece || after[c] === v);",
      },
    ],
  },

  {
    module: "src/engine/position/journey-search.ts",
    cases: [
      {
        within: "Journeys",
        why: "a piece goes through the others",
        find: "if (other !== 0 && other !== a + 1) return false;",
        replace: "",
      },
      {
        within: "Journeys",
        why: "a piece is blocked by the squares it leaves",
        find: "if (other !== 0 && other !== a + 1) return false;",
        replace: "if (other !== 0) return false;",
      },
      {
        within: "Journeys",
        why: "the main piece is taken for another of its shape",
        find: '`${piece === this.main ? "main " : ""}${cells.join(" ")}`',
        replace: 'cells.join(" ")',
      },
      {
        within: "Journeys",
        why: "a journey is one cell long",
        find: "queue[tail++] = at;",
        replace: "",
      },
      {
        within: "Journeys",
        why: "a limit allows one journey fewer",
        find: "if (kept.depth[i] >= limit)",
        replace: "if (kept.depth[i] + 1 >= limit)",
      },
      {
        within: "Journeys",
        why: "a search that kept its whole budget has no answer, though it settled it",
        find: "if (kept.count >= budget)",
        replace: "if (kept.count + 1 >= budget)",
      },
      {
        within: "Journeys",
        why: "the rules are asked again of every step",
        find: "shape.steps[at] = steps;",
        replace: "",
      },
      {
        within: "Journeys",
        why: "a furthest position is looked for past the limit",
        find: "limit === undefined ? {} : { limit }",
        replace: "{}",
      },
      {
        within: "Journeys",
        why: "a position is furthest from the start, not from finishing",
        find: "walk(finished, bounds, false)",
        replace: "walk([codesOf(start)], bounds, false)",
      },
    ],
  },

  {
    module: "src/engine/position/scatter.ts",
    cases: [
      {
        within: "scattered",
        why: "a piece lies along the crossed cells, so the board may never finish",
        find: "if (place.filter((c) => crossed.has(c)).length > 1) continue;",
        replace: "",
      },
      {
        within: "scattered",
        why: "pieces are put down until none fits, whatever the fill",
        find: "if (covered >= least) break;",
        replace: "",
      },
      {
        within: "waysOf",
        why: "a shape is never reflected",
        find: "[rows, rows.toReversed()]",
        replace: "[rows]",
      },
      {
        within: "scatteredStart",
        why: "a board its rule makes no harder is dealt",
        find: 'limit: taken - 1 }).kind !== "found"',
        replace: 'limit: taken }).kind !== "found"',
      },
      {
        within: "scatteredStart",
        why: "a board whose journeys cannot be taken back is dealt",
        find: "|| fewest.line.length !== taken)",
        replace: "&& fewest.line.length !== taken)",
      },
      {
        within: "scatteredStart",
        why: "a limit under the least deals no board",
        find: "Math.min(start.least, limit ?? start.least)",
        replace: "start.least",
      },
    ],
  },

  {
    module: "src/engine/position/planners/journeys.ts",
    cases: [
      {
        within: "journeyChain",
        why: "a journey is for the next piece moved, whether or not it needs the room",
        find: "if (madeWith(j, filled)) continue;",
        replace: "",
      },
      {
        within: "journeyChain",
        why: "a piece that goes on again is taken for one that makes room",
        find: "if (line[j].hold === to) return { ...alone, onward: true };",
        replace: "",
      },
      {
        within: "journeyChain",
        why: "the piece that waits is marked where it will stand, not where it stands",
        find: "if (line[k].to === waits) waits = line[k].hold;",
        replace: "",
      },
      {
        within: "journeyChain",
        why: "a plan goes on past the main piece's next journey",
        find: "line.slice(0, next + 1)",
        replace: "line",
      },
    ],
  },

  {
    module: "src/engine/game-id/settings/choice.ts",
    cases: [
      {
        within: "isRuleset",
        why: "a choice of a size with a field of its own is offered as the game mode",
        find: '(s.gives === "size" && s.kw === undefined)',
        replace: '(s.gives === "size")',
      },
      {
        within: "choiceRefusal",
        why: "a board type that takes only odd sides takes an even one",
        find: "(p.w % 2 === 0 || p.h % 2 === 0)",
        replace: "(p.w % 2 === 0 && p.h % 2 === 0)",
      },
    ],
  },

  {
    module: "src/engine/position/joined-draw.ts",
    cases: [
      {
        within: "redrawJoined",
        why: "a tile is never bridged to its neighbor of the same value on the right",
        find: "if (right && values[i + 1] === value) tile |= JOIN_RIGHT;",
        replace: "",
      },
      {
        within: "redrawJoined",
        why: "a selected tile is drawn as the others are",
        find: "if (selected.has(i)) tile |= SELECTED;",
        replace: "",
      },
      {
        within: "redrawJoined",
        why: "a lost board's tiles keep the middle of a live one",
        find: "if (over) tile |= LOST;",
        replace: "",
      },
      {
        within: "redrawJoined",
        why: "the cursor shows on a finished board",
        find: "ui.cursor.y === y &&\n        !over",
        replace: "ui.cursor.y === y",
      },
      {
        within: "drawTile",
        why: "an empty value is painted as a color",
        find: "const bare = value === empty;",
        replace: "const bare = false;",
      },
    ],
  },

  {
    module: "src/engine/game-id/settings/number.ts",
    cases: [
      {
        within: "absentOf",
        why: "an ID that leaves the region size out reads it as its default, not the width",
        find: 's.absent === "w"',
        replace: "false",
      },
      {
        within: "boundRefusal",
        why: "a region the size of the whole board is dealt",
        find: 'if (s.under === "area" && v >= area)',
        replace: 'if (s.under === "area" && v > area)',
      },
      {
        within: "number",
        why: "a number never unsaid goes unsaid at its default, and a menu's first board names it not",
        find: ': s.unsaid === "never"\n                  ? null\n',
        replace: ": false\n                  ? null\n",
      },
      {
        within: "number",
        why: "a 0 in an ID is read as 0 where it is the default",
        find: 'v === 0 && s.zero === "default" ? s.default : v',
        replace: "v",
      },
      {
        within: "boundRefusal",
        why: "a block wider than the shorter side by one is dealt",
        find: 's.atMost === "side" && v > side',
        replace: 's.atMost === "side" && v > side + 1',
      },
      {
        within: "crowdedRefusal",
        why: "a board with one ball past a bound on its count is dealt",
        find: "v * numberOf(other(crowded.by), p) > most",
        replace: "v * numberOf(other(crowded.by), p) > most + 1",
      },
      {
        within: "numberRefusal",
        why: "a board past a bound on its count is dealt in a brief ID's params",
        find: "(full ? crowdedRefusal(",
        replace: "(false ? crowdedRefusal(",
      },
      {
        within: "decimalSegment",
        why: "a decimal only the deal reads is in a brief ID",
        find: "(!full && s.brief !== true) || ",
        replace: "",
      },
      {
        within: "decimalSegment",
        why: "a decimal an ID leaves out is the default board's",
        find: "setNumber(s, p, s.default);",
        replace: "",
      },
      {
        within: "decimalSegment",
        why: "a decimal is written with more digits than upstream's",
        find: "formatG(v)",
        replace: "v",
      },
      {
        within: "wordsOf",
        why: "a share is named by a hundredth of its percentage",
        find: "Math.round(v * 100)",
        replace: "v",
      },
      {
        within: "number",
        why: "a decimal is typed as a whole number",
        find: "if (s.decimal === true) setNumber(s, p, atof(v));",
        replace: "if (s.decimal === true) setNumber(s, p, parseConfigInt(v));",
      },
      {
        within: "number",
        why: "a number left out at its default is written there",
        find: "numberOf(s, p) === s.default",
        replace: "false",
      },
      {
        within: "numberRefusal",
        why: "a limit of none is refused as a number below the least",
        find: "if (s.none !== undefined && v === NONE) return null;",
        replace: "",
      },
      {
        within: "numberRefusal",
        why: "a brief ID's limit is held to no range",
        find: " && s.brief !== true) return null;",
        replace: ") return null;",
      },
      {
        within: "number",
        why: "a limit of none is written as its letter and -1",
        find: "numberOf(s, p) === NONE ? none.letter : written",
        replace: "written",
      },
      {
        within: "number",
        why: "a brief ID leaves out a limit it should write, so a shared link names another",
        find: '(s.gives === "size" && s.counted !== true) || s.brief === true',
        replace: 's.gives === "size" && s.counted !== true',
      },
      {
        within: "number",
        why: "the Custom dialog refuses the negative number that means none",
        find: "...(s.none === undefined ? { bounds: { min: s.min, max: s.max } } : {}),",
        replace: "bounds: { min: s.min, max: s.max },",
      },
      {
        within: "boundRefusal",
        why: "a count leaves no square spare",
        find: "v > area - s.spare",
        replace: "v > area",
      },
    ],
  },

  {
    module: "src/engine/position/laid.ts",
    cases: [
      {
        within: "limitOf",
        why: "a limit of none is searched to as a limit below nothing, so no board is dealt",
        find: "most === NONE ? {} : { limit: most }",
        replace: "{ limit: most }",
      },
    ],
  },

  {
    module: "src/engine/position/network.ts",
    cases: [
      {
        within: "acrossOf",
        why: "a board that does not wrap has no wall round it",
        find: "if (!wraps) addBorderBarriers(all, w, h);",
        replace: "",
      },
      {
        within: "acrossOf",
        why: "the sides of a cell meet through a barrier",
        find: "if (walls & d) continue;",
        replace: "",
      },
      {
        within: "wrapsOf",
        why: "no board wraps",
        find: "sizes?.[wraps] === 1",
        replace: "sizes?.[wraps] === 2",
      },
      {
        within: "barriersOf",
        why: "no barrier is written",
        find: "to[d] < 0 ? walls | d : walls",
        replace: "walls",
      },
      {
        within: "grownTree",
        why: "a share of barriers is never placed",
        find: "dealValue(p, tree.barriers, 0)",
        replace: "0",
      },
    ],
  },

  {
    module: "src/engine/position/rolls.ts",
    cases: [
      {
        within: "findMoveDest",
        why: "a roll lands on a tile that shares one rolled-over corner, not both",
        find: "if (match === 2) return { dest: i, skey: [skey[0], skey[1]] };",
        replace: "if (match >= 1) return { dest: i, skey: [skey[0], skey[1]] };",
      },
      {
        within: "rollGeometry",
        why: "each face takes the paint of the face that takes its own: the permutation inverted",
        find: "if (dist < 0.1) source[i] = j;",
        replace: "if (dist < 0.1) source[j] = i;",
      },
      {
        within: "rollTables",
        why: "the face resting on the tiling is the first, not the lowest",
        find: "down: lowestFace(solid),",
        replace: "down: 0,",
      },
    ],
  },
  {
    module: "src/engine/position/params.ts",
    cases: [
      {
        within: "settle",
        why: "a tiled board's faces are not given their solid's count",
        find: "...(tiles.faces === undefined ? {} : { [tiles.faces]: t?.solid.nfaces ?? 0 }),",
        replace: "",
      },
      {
        within: "paramsRefusal",
        why: "a board short of the deal's room is not refused",
        find: "if (short !== null) return `The grid is too small to place ${short}.`;",
        replace: "",
      },
      {
        within: "settle",
        why: "a tiling's tiles are counted as a grid's, one side times the other",
        find: "[list.list]: t === null ? 0 : tilingArea(t.tiling, t.d1, t.d2),",
        replace: "[list.list]: t === null ? 0 : t.d1 * t.d2,",
      },
      {
        within: "positionParams",
        why: "a patch of triangles is turned on its side, as a grid of squares is",
        find: "if (t === null || !turns(t.tiling)) return null;",
        replace: "if (t === null) return null;",
      },
      {
        within: "settingItems",
        why: "a tiled board's name leaves its default solid unsaid",
        find: 's !== tiler || i.type !== "choices"',
        replace: "true",
      },
      {
        within: "paramsOf",
        why: "a menu's tiled board loses its sides",
        find: "[tiles.w]: board.sizes?.[tiles.w] ?? 0,",
        replace: "[tiles.w]: 0,",
      },
      {
        within: "codecOf",
        why: "a tiling's sides are written after the settings, not straight after its choice",
        find: "...(tiles === null ? [] : [dims(paramConfig, TILE_SIDES.w, TILE_SIDES.h)]),",
        replace: "",
      },
      {
        within: "codecOf",
        why: "an old ID's retired letter is refused",
        find: "...(sh.play.unused ?? []).map((letter) => unusedLetter<BoardParams>(letter)),",
        replace: "",
      },
      {
        within: "settle",
        why: "a board whose sides are sums of sizes keeps the sides it was dealt, not the sizes' sums",
        find: "p.h = list === null ? sum(sums.h) : 1;",
        replace: "p.h = p.h || (list === null ? sum(sums.h) : 1);",
      },
      {
        within: "settle",
        why: "a list's strip is as high as it is long",
        find: "p.h = list === null ? sum(sums.h) : 1;",
        replace: "p.h = list === null ? sum(sums.h) : p.w;",
      },
      {
        within: "settle",
        why: "a list's fixed length is no size the rules read",
        find: "if (list?.length !== undefined) p.sizes = { ...p.sizes, [list.list]: list.length };",
        replace: "",
      },
      {
        within: "settle",
        why: "a board's height is the sum of the width's sizes",
        find: "p.w = sum(sums.w);",
        replace: "p.w = sum(sums.h);",
      },
    ],
  },

  {
    module: "src/engine/position/segments/at.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "at",
        why: "a list board's cell is read as a column and a row",
        find: "if (seg.index === true) layer[r.int(0, w * h - 1)] = seg.once;",
        replace: "if (false) layer[r.int(0, w * h - 1)] = seg.once;",
      },
      {
        within: "at",
        why: "a list board's cell is written as a column and a row",
        find: "seg.index === true ? `${c}` :",
        replace: "false ? `${c}` :",
      },
    ],
  },

  {
    module: "src/engine/position/segments/blank.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "layerOf",
        why: "a layer over the faces is left as long as the cells",
        find: "new Int32Array(sizes?.[seg.faces] ?? 0)",
        replace: "new Int32Array(size)",
      },
      {
        within: "layerOf",
        why: "a count of the board left blank is a layer of cells",
        find: "if (seg.board === true)",
        replace: "if (false)",
      },
      {
        within: "layerOf",
        why: "a carried layer of any integer left blank is held as 32 bits, and a large product wraps",
        find: "seg.open === true ? new Float64Array(size) : new Int32Array(size)",
        replace: "new Int32Array(size)",
      },
    ],
  },

  {
    module: "src/engine/position/segments/bits.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "bits",
        why: "capital hex is read as lowercase",
        find: "Int32Array.from(readBitmap(r, size, seg.upper === true))",
        replace: "Int32Array.from(readBitmap(r, size))",
      },
    ],
  },

  {
    module: "src/engine/position/segments/counted.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "readRunEnd",
        why: "a letter's count is read as one cell",
        find: "const end = c + (r.peekIs(isDigit) ? r.int(2, size) : 1);",
        replace: "const end = c + 1;",
      },
      {
        within: "writeCounted",
        why: "a run is written as one cell and a count of one",
        find: "while (!alone(cells[c]) && cells[end] === cells[c]) end++;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/segments/list.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "list",
        why: "a piece is taken any number of times",
        find: "left.set(layer[c], more - 1);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/segments/number.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "number",
        why: "a size the desc writes is read and not kept as the board's",
        find: "dealt[seg.number] =",
        replace: "void",
      },
    ],
  },

  {
    module: "src/engine/position/segments/table.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "table",
        why: "a cell held once is counted by the cells it fills as one run",
        find: "counts[k] += end - c;",
        replace: "counts[k] += 1;",
      },
      {
        within: "table",
        why: "a desc with no cell held once, or two, loads",
        find: "if (held[k] !== null && counts[k] !== 1)",
        replace: "if (held[k] !== null && counts[k] > 1000)",
      },
      {
        within: "table",
        why: "a cell no letter stands for is written as the last letter",
        find: "if (letter === undefined)",
        replace: "if (letter === undefined && false)",
      },
      {
        within: "tableRows",
        why: "a series' next letter stands for the first's tuple",
        find: "(v, k) => (k === at ? v + i : v)",
        replace: "(v) => v",
      },
    ],
  },

  {
    module: "src/engine/position/segments/tubes.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "tubes",
        why: "a tube's letter is read as the color before it",
        find: "const v = letters.indexOf(l) + 1;",
        replace: "const v = letters.indexOf(l);",
      },
      {
        within: "tubes",
        why: "a tube's balls are read from its top down",
        find: "layer[y * w + x] = v;",
        replace: "layer[(h - 1 - y) * w + x] = v;",
      },
      {
        within: "tubes",
        why: "a color with more balls than a tube holds is taken as a board",
        find: "if (counts.some((n, v) => v > 0 && n !== h))",
        replace: "if (counts.some((n, v) => v > 0 && n > h))",
      },
    ],
  },

  {
    module: "src/engine/position/segments/values.ts",
    testedVia: "src/engine/position/desc.ts",
    cases: [
      {
        within: "readLetters",
        why: "a letter of a square is read as the value of its place from the other end",
        find: "} else layer[c] = letters.indexOf(l);",
        replace: "} else layer[c] = letters.length - 1 - letters.indexOf(l);",
      },
      {
        within: "readLetters",
        why: "a second marked letter is taken for another ball",
        find: "if (marked !== null) r.fail(DESC_REPEATED);",
        replace: "",
      },
      {
        within: "readNumbers",
        why: "a free value past its domain's most is read",
        find: "if (layer[c] < least || layer[c] > most) r.fail(DESC_OUT_OF_RANGE);",
        replace: "if (layer[c] < least) r.fail(DESC_OUT_OF_RANGE);",
      },
      {
        within: "values",
        why: "a desc with no marked letter starts a board with no ball",
        find: "if (marked === null) r.fail(DESC_MALFORMED);",
        replace: "",
      },
      {
        within: "values",
        why: "the marked cell is written as its value's own letter",
        find: "(c === marked && mark !== undefined ? mark.letter : letters[v])",
        replace: "(letters[v])",
      },
      {
        within: "values",
        why: "values of any integer read from an ID are held as 32 bits, and a large product wraps",
        find: "seg.open === true ? new Float64Array(size) : new Int32Array(size)",
        replace: "new Int32Array(size)",
      },
    ],
  },

  {
    module: "src/engine/game-id/params-codec.ts",
    testedVia: [
      "src/engine/fill/game-id.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "num",
        why: "a bare number is never read, since no tag begins it",
        find: 'const absent = tag === "" ? !(s[i] >= "0" && s[i] <= "9") : s[i] !== tag;',
        replace: 'const absent = tag === "" ? true : s[i] !== tag;',
      },
      {
        within: "paramsCodec",
        why: "a setting not read is set again to what its absence means",
        find: "const tried = { ...p };",
        replace: "const tried = p;",
      },
      {
        within: "paramsCodec",
        why: "a setting left out keeps the default board's",
        find: 'for (const seg of anyOrder) seg.decode("", 0, p);',
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/position/random-deal.ts",
    testedVia: "src/engine/position/game.ts",
    cases: [
      {
        within: "randomStart",
        why: "a finished start is dealt",
        find: "if (!rules.finished(p)) return p;",
        replace: "return p;",
      },
      {
        within: "randomStart",
        why: "a value past the most is dealt",
        find: "least + randomUpto(rng, most - least + 1)",
        replace: "least + randomUpto(rng, most - least + 2)",
      },
    ],
  },

  {
    module: "src/engine/position/shuffle-deal.ts",
    cases: [
      {
        within: "shuffler",
        why: "a shuffle takes back the move before it",
        find: "(counts[inverse] ?? 0) === 0 && ",
        replace: "",
      },
      {
        within: "shuffler",
        why: "a shuffle goes further round a line than the other way would",
        find: " && 2 * (counts[i] + 1) <= order",
        replace: "",
      },
      {
        within: "shuffler",
        why: "a shuffle stops short of half of the way round a line",
        find: "2 * (counts[i] + 1) <= order",
        replace: "2 * (counts[i] + 1) < order",
      },
      {
        within: "shuffler",
        why: "a move crossed by another is never taken back",
        find: "for (const j of moves[i].crossed) counts[j] = 0;",
        replace: "",
      },
      {
        within: "shuffled",
        why: "a shuffle that comes back to the finish is dealt",
        find: "if (!rules.finished(position)) return position;",
        replace: "return position;",
      },
      {
        within: "shuffler",
        why: "a shuffle plays moves the deal leaves out",
        find: "rules.moves(finished).filter((m) => start.only(m, sp, dealt))",
        replace: "rules.moves(finished)",
      },
      {
        within: "shuffler",
        why: "a shuffle with no move left to it throws",
        find: "open.length === 0 || tried >= STRICT",
        replace: "tried >= STRICT",
      },
      {
        within: "shuffler",
        why: "two moves that undo themselves alternate for ever",
        find: "open.length === 0 || tried >= STRICT",
        replace: "open.length === 0",
      },
      {
        within: "timesOf",
        why: "a board whose number of moves is 0 is shuffled by none",
        find: "unset(sp, { ...p.sizes } as B) + randomUpto(rng, 2)",
        replace: "0",
      },
      {
        within: "timesOf",
        why: "a number the size says is always played exactly, so one parity is dealt",
        find: " + randomUpto(rng, 2)",
        replace: "",
      },
      {
        within: "timesOf",
        why: "the number of moves is worked out without the board's sizes",
        find: "{ ...p.sizes } as B",
        replace: "{} as B",
      },
      {
        within: "shuffleMoves",
        why: "two moves that turn the pieces differently are one",
        find: "`${src.join()} ${spin.join()}`",
        replace: "`${src.join()}`",
      },
      {
        within: "shuffleMoves",
        why: "a move that only turns its pieces is left out",
        find: "src[c] !== c || spin[c] !== 0",
        replace: "src[c] !== c",
      },
      {
        within: "shuffleMoves",
        why: "a move is undone by one that leaves its turns",
        find: "inverse(effect, ways)",
        replace:
          "inverse({ ...effect, spin: new Uint8Array(effect.spin.length) }, ways)",
      },
      {
        within: "timesOf",
        why: "the size says the number of moves where the setting does",
        find: "stated === 0 && unset !== null",
        replace: "unset !== null",
      },
      {
        within: "shuffledTree",
        why: "a tree shuffled back to a finished board is dealt",
        find: "if (!rules.finished(position)) return",
        replace: "return",
      },
      {
        within: "shuffledTree",
        why: "a tree the rules do not call finished is shuffled",
        find: "if (!rules.finished(finished))",
        replace: "if (false)",
      },
      {
        within: "shuffled",
        why: "a board of no shuffles is the finished one, dealt for ever",
        find: "times === 0 && unshuffled !== null",
        replace: "times < 0 && unshuffled !== null",
      },
    ],
  },

  {
    module: "src/engine/position/arrange-deal.ts",
    cases: [
      {
        within: "arranged",
        why: "an arrangement of values from 1 is dealt from 0",
        find: "start.from + i",
        replace: "i",
      },
    ],
  },

  {
    module: "src/engine/position/carve.ts",
    cases: [
      {
        within: "carved",
        why: "the main piece is merged with its neighbors",
        find: " || a === main || b === main",
        replace: "",
      },
      {
        within: "carved",
        why: "two pieces found not to merge are tried again along another edge",
        find: "if (refusedBy(a).has(b)) continue;",
        replace: "",
      },
      {
        within: "carved",
        why: "a merge that stops the board finishing is kept",
        find: "    if (now === null) {",
        replace: "    if (now === null) {\n      pieces = merged;",
      },
      {
        within: "carved",
        why: "the fewest given is the board's before its pieces were merged",
        find: "    best = now;",
        replace: "",
      },
      {
        within: "carved",
        why: "a merged piece forgets what its second part was refused with",
        find: "for (const other of refusedBy(b)) {",
        replace: "for (const other of new Set<number>()) {",
      },
    ],
  },

  {
    module: "src/engine/solve/latin.ts",
    cases: [
      {
        within: "latinGenerate",
        why: "the generator lets a row reuse a digit already in its column",
        find: "      for (let k = 0; k < i; k++) present[sq[row[k] * o + j] - 1] = 1;",
        replace:
          "      for (let k = 0; k < i - 1; k++) present[sq[row[k] * o + j] - 1] = 1;",
      },
      {
        within: "latinGenerateRect",
        why: "a w×h rectangle is cropped from a min(w,h)-square, overrunning it",
        find: "  const o = Math.max(w, h);\n  const latin = latinGenerate(o, rs);",
        replace: "  const o = Math.min(w, h);\n  const latin = latinGenerate(o, rs);",
      },
    ],
  },

  {
    module: "src/engine/board/grid/index.ts",
    cases: [
      {
        within: "gridNew",
        why: "the cairo tiling is unreachable through the dispatch",
        find: '    case "cairo":\n      return gridNewCairo(width, height);\n',
        replace: "",
      },
      {
        within: "gridNew",
        why: "kites and kagome are dispatched to each other",
        find: '    case "kites":\n      return gridNewKites(width, height);',
        replace: '    case "kites":\n      return gridNewKagome(width, height);',
      },
      {
        within: "gridNew",
        why: "a malformed or missing description reaches the generators unchecked",
        find: "  assertGridDescValid(type, width, height, desc);",
        replace: "  void assertGridDescValid;",
      },
      {
        within: "gridNew",
        why: "triangular ignores its version flag, so old game IDs rebuild wrong",
        find: "      return gridNewTriangular(width, height, desc);",
        replace: "      return gridNewTriangular(width, height, null);",
      },
      {
        within: "gridNew",
        why: "Penrose P2 (kite/dart) builds the P3 (rhomb) tiling",
        find: '      return gridNewPenrose("p2", width, height, need(desc, RECORD));',
        replace:
          '      return gridNewPenrose("p3", width, height, need(desc, RECORD));',
      },
      {
        within: "gridComputeSize",
        why: "the promised extent is computed with width and height swapped",
        find: "  return gridSizeFor(type, width, height);",
        replace: "  return gridSizeFor(type, height, width);",
      },
    ],
  },

  {
    module: "src/engine/midend/midend.ts",
    cases: [
      {
        within: "Midend.newGameFromId",
        why: "an undecodable params string in a game ID is accepted silently",
        find: '      params = this.game.decodeParams(paramsStr);\n    } catch (e) {\n      return e instanceof UnreadableParams\n        ? e.message\n        : "This game ID starts with parameters this puzzle can\'t read.";',
        replace:
          "      params = this.game.decodeParams(paramsStr);\n    } catch {\n      return undefined;",
      },
      {
        within: "Midend.newGameFromId",
        why: "a game ID whose params fail validation is accepted",
        find: "    const pErr = paramsError(this.game, params, generating);\n    if (pErr) return pErr;",
        replace:
          "    const pErr = paramsError(this.game, params, generating);\n    void pErr;",
      },
      {
        // `bound-abcd-generable-sizes` D4: this argument was a literal `true`,
        // which made `full` dead across sixteen games that gate a bound on it —
        // a generation-only bound also refused an already-described board.
        within: "Midend.newGameFromId",
        why: "a generation-only param bound also rejects a game ID that carries its desc",
        find: '    const generating = id[sep] === "#";',
        replace: "    const generating = true;",
      },
      {
        within: "Midend.record",
        why: "a new move after an undo no longer truncates the redo branch",
        find: "    this.history = this.history.slice(0, this.pos + 1);\n    this.moveLog = this.moveLog.slice(0, this.pos);",
        replace:
          "    this.history = this.history.slice();\n    this.moveLog = this.moveLog.slice();",
      },
      {
        within: "Midend.undo",
        why: "undo walks off the start of history instead of stopping at state 0",
        find: "    if (this.pos > 0) {",
        replace: "    if (this.pos >= 0) {",
      },
      {
        within: "Midend.undo",
        why: "undo takes back one mark of a drag and leaves the rest",
        find: "      while (to > 0 && this.joined[to]) to--;",
        replace: "",
      },
      {
        within: "Midend.redo",
        why: "redo runs past the end of history",
        find: "    if (this.pos < this.history.length - 1) {",
        replace: "    if (this.pos <= this.history.length - 1) {",
      },
      {
        within: "Midend.redo",
        why: "redo replays one mark of a drag and leaves the rest",
        find: "      while (to < this.history.length - 1 && this.joined[to]) to++;",
        replace: "",
      },
      {
        within: "Midend.afterTransition",
        why: "a step onto another desc is not announced, so the game ID names a board no longer in play",
        find: "    if (settled) this.emitIdChange();\n",
        replace: "",
      },
      {
        within: "Midend.replay",
        why: "a loaded save's undo position is not clamped to the replayed history",
        find: "      this.pos = Math.min(env.pos, this.history.length - 1);",
        replace: "      this.pos = env.pos;",
      },
      {
        within: "Midend.syncTimer",
        why: "the tick runs during animation but not for the solve timer",
        find: "    const want = this.timerRunning() || this.animating;",
        replace: "    const want = this.animating;",
      },
      {
        within: "Midend.preferredSize",
        why: "preferredSize ignores the game's preferred tile size",
        find: "    return this.game.computeSize(this.boardParams, this.preferredTileSize);",
        replace: "    return this.game.computeSize(this.boardParams, 1);",
      },
      {
        within: "Midend.getColorPalette",
        why: "getColorPalette hands on copies, which have lost their authored dark values",
        find: "    return resolvePalette(this.game);",
        replace: "    return resolvePalette(this.game).map((c) => [...c]);",
      },
      {
        within: "Midend.darkPalette",
        why: "darkPalette claims an authored dark value for every color, defeating per-token authoring",
        find: "      const dark = color && darkValue(color);",
        replace: "      const dark = color;",
      },
      {
        within: "Midend.delete",
        why: "a deleted midend keeps its callbacks and goes on emitting to a torn-down adapter",
        find: "    this.notify = undefined;\n    this.notifyTimer = undefined;",
        replace: "    void this.notify;",
      },
    ],
  },

  {
    // The midend's collaborators are reached through `Midend`, so the
    // midend's own tests are theirs.
    module: "src/engine/midend/midend-params.ts",
    testedVia: "src/engine/midend/midend.ts",
    cases: [
      {
        within: "ChosenParams.set",
        why: "an undecodable params string from the Custom dialog is accepted silently",
        find: "      decoded = this.game.decodeParams(params);\n    } catch (e) {\n      return e instanceof UnreadableParams\n        ? e.message\n        : `These parameters can't be read (${(e as Error).message}).`;",
        replace:
          "      decoded = this.game.decodeParams(params);\n    } catch {\n      return undefined;",
      },
    ],
  },

  {
    module: "src/engine/midend/midend-hints.ts",
    testedVia: "src/engine/midend/midend.ts",
    cases: [
      {
        within: "HintSession.request",
        why: "a hint deduces from a board with known mistakes instead of refusing",
        find: "    if (this.findMistakes() > 0) {",
        replace: "    if (this.findMistakes() < 0) {",
      },
      {
        within: "HintSession.request",
        why: "a finished board is handed to the game's hint instead of refused",
        find: '    if (this.host.statusOf(this.host.state()) === "solved") return ALREADY_SOLVED;\n',
        replace: "",
      },
      {
        within: "HintSession.request",
        why: "Hint on a game without hints reports success instead of refusing",
        find: '      return "This game does not support hints";',
        replace: "      return undefined;",
      },
    ],
  },

  {
    module: "src/engine/midend/midend-save.ts",
    testedVia: "src/engine/midend/midend.ts",
    cases: [
      {
        within: "readSave",
        why: "a corrupt save is loaded instead of refused",
        find: "    return { ok: false, error: `Could not read save: ${(e as Error).message}` };",
        replace: "    return { ok: false, error: undefined };",
      },
      {
        within: "readSave",
        why: "a save whose params no longer decode is loaded anyway",
        find: "    return { ok: false, error: `Invalid saved parameters: ${(e as Error).message}` };",
        replace: "    return { ok: false, error: undefined };",
      },
      {
        within: "readSave",
        why: "a save from a different puzzle is loaded into this game",
        find: '    return { ok: false, error: `Save is for "${env.puzzleId}", not "${game.id}"` };',
        replace: "    return { ok: false, error: undefined };",
      },
      {
        within: "writeSave",
        why: "the save omits the timer, so a loaded game restarts its clock",
        find: "    timerElapsed: record.elapsed,",
        replace: "    timerElapsed: 0,",
      },
      {
        within: "writeSave",
        why: "a solved-with-help game forgets it was solved with help",
        find: "    cheated: record.cheated,",
        replace: "    cheated: false,",
      },
    ],
  },

  {
    module: "src/engine/midend/save.ts",
    cases: [
      {
        within: "isSaveEnvelope",
        why: "a save whose undo position is not a number is accepted",
        find: '    typeof v["pos"] === "number" &&',
        replace: "    true &&",
      },
      {
        within: "isSaveEnvelope",
        why: "a save whose move list is not an array is accepted",
        find: '    Array.isArray(v["moves"]) &&',
        replace: "    true &&",
      },
      {
        within: "isSaveEnvelope",
        why: "a save-format version the decoder cannot read is accepted anyway",
        find: '    v["v"] === 3 &&',
        replace: "    true &&",
      },
      {
        within: "isSaveEnvelope",
        why: "a non-string ui blob is accepted and handed to the game's decoder",
        find: '    (v["ui"] === undefined || typeof v["ui"] === "string")',
        replace: "    true",
      },
      {
        within: "decodeSave",
        why: "a file that is no saved game is silently treated as an empty game",
        find: '    throw new Error("this file is not a saved game.");',
        replace: "    return { v: 1 };",
      },
    ],
  },

  {
    module: "src/engine/board/dsf.ts",
    cases: [
      {
        within: "Dsf.merge",
        why: "merge picks the smaller class as the root, breaking root identity",
        find: "    if (this.classSize[ra] > this.classSize[rb]) {",
        replace: "    if (this.classSize[ra] < this.classSize[rb]) {",
      },
      {
        within: "Dsf.merge",
        why: "a merge of two already-equivalent elements double-counts the size",
        find: "    if (ra === rb) return;",
        replace: "    if (false) return;",
      },
      {
        within: "Dsf.merge",
        why: "class sizes stop accumulating, so every class reports size 1",
        find: "      this.classSize[ra] += this.classSize[rb];",
        replace: "      this.classSize[ra] += 0;",
      },
      {
        within: "Dsf",
        why: "reinit leaves the old class sizes behind",
        find: "  /** Restore the singleton partition (every element its own root). */\n  reinit(): void {\n    for (let i = 0; i < this.parent.length; i++) {\n      this.parent[i] = i;\n      this.classSize[i] = 1;",
        replace:
          "  /** Restore the singleton partition (every element its own root). */\n  reinit(): void {\n    for (let i = 0; i < this.parent.length; i++) {\n      this.parent[i] = i;",
      },
      {
        within: "Dsf.size",
        why: "size() reports the queried element's own count, not its root's",
        find: "    return this.classSize[this.canonify(i)];",
        replace: "    return this.classSize[i];",
      },
    ],
  },

  {
    module: "src/engine/board/bucket-queue.ts",
    cases: [
      {
        within: "BucketQueue",
        why: "the queue forgets a priority below the last taken, so what is pushed there is never popped",
        find: "    if (priority < this.least) this.least = priority;",
        replace: "    if (false) this.least = priority;",
      },
    ],
  },

  {
    module: "src/engine/board/plane.ts",
    cases: [
      {
        within: "nearestShare",
        why: "a distance is measured to the whole line, not to the segment",
        find: "clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1)",
        replace: "((p.x - a.x) * vx + (p.y - a.y) * vy) / len2",
      },
    ],
  },

  {
    module: "src/engine/board/clamp.ts",
    cases: [
      {
        within: "clamp",
        why: "clamp lets a value below the low bound through",
        find: "  Math.max(min, Math.min(value, max));",
        replace: "  Math.min(value, max);",
      },
    ],
  },

  {
    module: "src/engine/mechanics/border-grid.ts",
    cases: [
      {
        within: "outOfBounds",
        why: "the y axis is not bounds-checked, so a click above the grid wraps",
        find: "  return x < 0 || x >= w || y < 0 || y >= h;",
        replace: "  return x < 0 || x >= w;",
      },
      {
        within: "margin",
        why: "the half-tile margin is dropped, shifting every hit-test by half a cell",
        find: "const margin = (ts: number): number => Math.floor(ts / 2);",
        replace: "const margin = (ts: number): number => 0;",
      },
      {
        within: "pointerEdge",
        why: "a press names the engine's direction, not the bit its border is saved in",
        find: "    dir: SQUARE_DIRS.indexOf(side.dir),",
        replace: "    dir: side.dir,",
      },
      {
        within: "moveBorderCursor",
        why: "the cursor is not clamped, so it walks off the grid",
        find: "  ui.cursor.x = clamp(ui.cursor.x + d.dx, 1, 2 * w - 1);",
        replace: "  ui.cursor.x = ui.cursor.x + d.dx;",
      },
    ],
  },

  {
    module: "src/engine/solve/deduction-fixpoint.ts",
    cases: [
      {
        within: "firstFiring",
        why: "the ladder does not restart from the top after a rung fires",
        // The whole pass, because the plant needs a variable of its own: every
        // rung is tried after a firing, and the pass reports the last to fire.
        find: [
          "  for (const technique of techniques) {",
          "    beforeTechnique?.(technique);",
          "    techniqueTries.count++;",
          "    const ret = technique.run();",
          '    if (ret < 0) return "contradiction";',
          "    if (ret > 0) {",
          "      firings?.set(technique.id, (firings.get(technique.id) ?? 0) + 1);",
          "      return technique;",
          "    }",
          "  }",
          "  return null;",
        ].join("\n"),
        replace: [
          "  let last: DeductionTechnique | null = null;",
          "  for (const technique of techniques) {",
          "    beforeTechnique?.(technique);",
          "    techniqueTries.count++;",
          "    const ret = technique.run();",
          '    if (ret < 0) return "contradiction";',
          "    if (ret > 0) {",
          "      firings?.set(technique.id, (firings.get(technique.id) ?? 0) + 1);",
          "      last = technique;",
          "    }",
          "  }",
          "  return last;",
        ].join("\n"),
      },
      {
        within: "firstFiring",
        why: "a rung's contradiction is treated as no progress",
        find: '    if (ret < 0) return "contradiction";',
        replace: "    if (ret < 0) continue;",
      },
      {
        within: "singleFirings",
        why: "a contradiction is forgotten, so the next call runs the ladder again",
        find: "      if (impossible) return null;",
        replace: "      void impossible;",
      },
      {
        within: "runDeductionFixpoint",
        why: "the recording-path step budget is never ticked, so a runaway hangs",
        find: "    budget?.tick();",
        replace: "    void budget;",
      },
    ],
  },

  {
    module: "src/engine/solve/ladder-runtime.ts",
    cases: [
      {
        within: "ladderTechniques",
        why: "the grade regresses when a hard technique unlocks an easier one",
        find: "        if (ret > 0 && tier > (grades[scale] ?? Number.NEGATIVE_INFINITY))",
        replace: "        if (ret > 0)",
      },
      {
        within: "admits",
        why: "the difficulty cap is ignored, so every board is graded at the top tier",
        find: "  if (cap === undefined || entry.tier > cap) return false;",
        replace: "  if (cap === undefined) return false;",
      },
      {
        within: "admits",
        why: "a scale with no cap runs, so Solo's killer techniques run on a board with no cages",
        find: "  if (cap === undefined || entry.tier > cap) return false;",
        replace: "  if (cap !== undefined && entry.tier > cap) return false;",
      },
    ],
  },

  {
    module: "src/engine/board/square-edges.ts",
    cases: [
      {
        within: "rot",
        why: "rotation by n quarter-turns drops the wrap, losing arms off the top",
        find: "export function rot(x: number, n: number): number {",
        replace: "export function rot(x: number, n: number): number {\n  n = 0;",
      },
      {
        within: "opposite",
        why: "opposite() returns the arm itself, so connections match one-sided",
        find: "export function opposite(x: number): number {",
        replace: "export function opposite(x: number): number {\n  return x;",
      },
      {
        within: "sideAt",
        why: "a press by the board's rim aims at a side with no square across it",
        find: "  return g.around[cell * 4 + dir] >= 0 ? { cell, dir } : null;",
        replace: "  return { cell, dir };",
      },
      {
        within: "sideAt",
        why: "a press near a square's middle aims at a side, so a tap meant for the square marks an edge",
        find: "  if (Math.max(Math.abs(dx), Math.abs(dy)) < m.tile * still) return null;",
        replace: "",
      },
      {
        within: "squareEdges",
        why: "a square's edge below is not recorded, so the square under it does not see the edge from above",
        find: "    around[(i + w) * 4 + UP] = e;",
        replace: "",
      },
    ],
  },

  // --- control group -------------------------------------------------------
  // Purpose-written local tests landed for these three in
  // `audit-test-suite-strength`. They should score at or near the top; if they
  // do not, the instrument is wrong before any conclusion drawn from it is.

  {
    module: "src/engine/mechanics/wires.ts",
    cases: [
      {
        within: "growSpanningTree",
        why: "the spanning tree may close a loop by growing into a used tile",
        find: "      if (tiles[y3 * w + x3]) continue; // already used — would make a loop",
        replace: "      if (false) continue;",
      },
      {
        within: "growSpanningTree",
        why: "on a non-wrapping grid the frontier steps off the top edge",
        find: "        if (d === U && y2 === 0) continue;",
        replace: "        if (false) continue;",
      },
    ],
  },

  {
    module: "src/engine/generate/divvy.ts",
    cases: [
      {
        within: "divvyRectangle",
        why: "a region may be grown past its target size",
        find: "export function divvyRectangle(w: number, h: number, k: number, rng: RandomState): Dsf {",
        replace:
          "export function divvyRectangle(w: number, h: number, k: number, rng: RandomState): Dsf {\n  k = k + 1;",
      },
      {
        within: "addremcommon",
        why: "the connectivity check that keeps every region 4-connected always passes",
        find: "  const neighbors = new Int32Array(8);\n  for (let dir = 0; dir < 8; dir++) {",
        replace:
          "  if (w) return true;\n  const neighbors = new Int32Array(8);\n  for (let dir = 0; dir < 8; dir++) {",
      },
    ],
  },

  {
    module: "src/engine/generate/redivide.ts",
    cases: [
      {
        within: "redivide",
        why: "a region divided again is grown to the first region's size, not its own",
        find: 'const piece = peel(p, pool, needAt(sizes, id, "a size"), rng, ringless);',
        replace:
          'const piece = peel(p, pool, needAt(sizes, ids[0], "a size"), rng, ringless);',
      },
      {
        within: "withoutRings",
        why: "a division is returned with its rings, unmended",
        find: "for (let steps = ringSteps(p, k); rings.length > 0; steps--) {",
        replace: "for (let steps = ringSteps(p, k); rings.length < 0; steps--) {",
      },
      {
        within: "ringed",
        why: "a part's joins are counted as a tree's one too few, so a square of four reads as no ring",
        find: "new Array<number>(n / 2 - (k - 1)).fill(region),",
        replace: "new Array<number>(Math.max(0, n / 2 - k)).fill(region),",
      },
    ],
  },

  {
    module: "src/engine/fill/params/span.ts",
    cases: [
      {
        within: "turned",
        why: "no board reads as turned on its side, so its ID drops the letter",
        find: "s.wide !== s.high && p.w === spanOn(s, p) + s.high;",
        replace: "false;",
      },
      {
        within: "setSpan",
        why: "both sides take the width's offset",
        find: "[n + s.wide, n + s.high];",
        replace: "[n + s.wide, n + s.wide];",
      },
    ],
  },

  {
    module: "src/engine/fill/extras/picks.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "toggle",
        why: "a third number takes a pick's place while both are held",
        find: "const slot = at >= 0 ? at : picks.indexOf(null);",
        replace: "const slot = at >= 0 ? at : Math.max(0, picks.indexOf(null));",
      },
      {
        within: "numberUnder",
        why: "a right press by a square's side picks its number, taking the edge's cross",
        find: "if (Math.max(off(p.x, x), off(p.y, y)) >= ts * MIDDLE) return null;",
        replace: "if (Math.min(off(p.x, x), off(p.y, y)) >= ts * MIDDLE) return null;",
      },
      {
        within: "pickArm",
        why: "a digit no square shows takes one of the two picks",
        find: "if (!listOf(b.dealt, kind).v.includes(typed)) return null;",
        replace: "if (typed < 0) return null;",
      },
    ],
  },

  {
    module: "src/engine/fill/set-panel.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "setPanel",
        why: "a cross counts as a domino laid",
        find: "if (b.values[e] === alone) {",
        replace: "if (b.values[e] !== 0) {",
      },
      {
        within: "setPanel",
        why: "a set laid twice reads as placed",
        find: 'n === 1 ? "placed" : "conflict"',
        replace: 'n >= 1 ? "placed" : "conflict"',
      },
      {
        within: "squaresOfSet",
        why: "only the first square of a lit set's pair is lit",
        find: ".flatMap((e) => [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]);",
        replace: ".flatMap((e) => [sp.edgeEnds[2 * e]]);",
      },
    ],
  },

  {
    module: "src/engine/fill/ui-changed.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "endHelp",
        why: "the picked numbers stay lit on the solved board",
        find: "for (const extra of helped) extra.won?.(ui);",
        replace: "for (const extra of helped) void extra;",
      },
    ],
  },

  {
    module: "src/engine/hint/serving.ts",
    cases: [
      {
        within: "Needs",
        why: "a plan shows the notes its answer could be reached without",
        find: "leaveOut(tried);",
        replace: "",
      },
      {
        within: "planned",
        why: "a plan shows every firing of its walk",
        find: "return ordered(steps, readers, follows).map((i) => shown[i].firing);",
        replace: "return walk.map((w) => w.firing);",
      },
    ],
  },
  {
    module: "src/engine/hint/move-judge.ts",
    cases: [
      {
        within: "movedFacts",
        why: "the squares a bulb lights are judged as the player's own",
        find: "g === f || alone.grid[g.at] !== g.value",
        replace: "true",
      },
    ],
  },
  {
    module: "src/engine/hint/arranging.ts",
    cases: [
      {
        within: "arranged",
        why: "a plan keeps the order its steps were found in",
        find: "if (best === null || given.cost <= best.cost) best = given;",
        replace: "best = given;",
      },
      {
        within: "Steps",
        why: "a step is put before one it needs",
        find: "!within(this.needs[i], done)",
        replace: "false",
      },
      {
        within: "Steps",
        why: "a harder step is put before an easier one",
        find: "rank > lowest ||",
        replace: "false ||",
      },
    ],
  },
  {
    module: "src/engine/solve/described-rules.ts",
    testedVia: [
      "src/engine/fill/board.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "linesHeld",
        why: "a dot holding every line it takes leaves its other edges open",
        find: "full(sp.edgeEnds[2 * e]) ||",
        replace: "false ||",
      },
      {
        within: "linesHeld",
        why: "a complete piece of line leaves the edges off it open",
        find: "(complete ||",
        replace: "(false ||",
      },
      {
        within: "linesHeld",
        why: "a piece with a square short of its lines is complete",
        find: "!short.has(root(c))",
        replace: "true",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/loop-sample.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "sampleTiledLoop",
        why: "no edge of a tiling is on the grown loop",
        find: "(on(e) ? sample.loop.value : sample.rest)",
        replace: "sample.rest",
      },
      {
        within: "flatGrid",
        why: "a turned edge's sites are read at its ends alone",
        find: "[cell, ...sp.adj4[cell]].flatMap((c) => sp.adj4Edges[c])",
        replace: "sp.adj4Edges[cell]",
      },
      {
        within: "sideTurner",
        why: "a face only asked of is kept in the score's state",
        find: "if (keep) {",
        replace: "if (true) {",
      },
      {
        within: "sampleLoop",
        why: "the loop is grown with no lean toward its sites",
        find: ": loopBias(sample, sp, sites);",
        replace: ": undefined;",
      },
    ],
  },

  {
    module: "src/engine/fill/hint/carried.ts",
    testedVia: [
      "src/engine/fill/hint.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "carrier",
        why: "a line already on the board is carried by a later step",
        find: "some((e) => !before.has(e)),",
        replace: "some(() => true),",
      },
      {
        within: "carrier",
        why: "a step carries nothing",
        find: "for (let more = true; more; ) {",
        replace: "for (let more = false; more; ) {",
      },
    ],
  },

  {
    module: "src/engine/solve/ladder-walk.ts",
    cases: [
      {
        within: "asTechnique",
        why: "a technique stated first no longer holds the later ones back",
        find: 'prerequisite: entry.asked === "first",',
        replace: "prerequisite: false,",
      },
      {
        within: "asTechnique",
        why: "a technique stated last is taken beside the walk's work",
        find: 'fallback: entry.asked === "last",',
        replace: "fallback: false,",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/add.ts",
    testedVia: "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    cases: [
      {
        within: "showsPhantom",
        why: "a blank square is drawn with both its rails",
        find: "if (++seen[given.has(a) ? b : a] === 2) return true;",
        replace: "",
      },
      {
        within: "addUpTo",
        why: "a given the board finishes without is left on it",
        find: "for (const i of added) {",
        replace: "for (const i of [] as number[]) {",
      },
    ],
  },

  {
    module: "src/engine/generate/rim-walk.ts",
    cases: [
      {
        within: "rimWalk",
        why: "a walk asked to keep 1s apart is not bent",
        find: "if (spread && !spreadOnes(cover, path, rs)) continue;",
        replace: "",
      },
      {
        within: "walk",
        why: "the walk leaves with a row or column bare",
        find: "if (cover.complete) return path;",
        replace: "return path;",
      },
    ],
  },

  {
    module: "src/engine/fill/line-ahead.ts",
    cases: [
      {
        within: "lineAhead",
        why: "a number with room loses its line to a stroke a new way",
        find: "if (n !== 0 && along === null && sides.length < board.takes(i)) return [];",
        replace: "",
      },
      {
        within: "likeRises",
        why: "the side toward the number met is the one ahead",
        find: "return meets.map((m) => (m ? -1 : 1));",
        replace: "return meets.map((m) => (m ? 1 : -1));",
      },
    ],
  },

  {
    module: "src/engine/fill/numbered.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/chaining/chaining.compiled.ts",
    ],
    cases: [
      {
        within: "numberedLines",
        why: "a line through numbers in order is read as joining like numbers",
        find: "ordered: module.ordersLines?.(sp, b.dealt) ?? false,",
        replace: "ordered: false,",
      },
      {
        within: "lineContinuity",
        why: "a hint's next step carries on from no number's line",
        find: "return on.length === 0 ? [] : [Math.min(...on)];",
        replace: "return [];",
      },
      {
        within: "lineContinuity",
        why: "a cross is carried on from as a line is",
        find: "return taken.facts[at] === PLACE && taken.facts[at + 2] === line;",
        replace: "return true;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/chains.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/chaining/chaining.compiled.ts",
    ],
    cases: [
      {
        within: "chainsFor",
        why: "a number that no longer agrees with its piece breaks nothing",
        find: "if (b.values[e] === numbered.line) from.push(sp.edgeEnds[2 * e]);",
        replace: "continue;",
      },
      {
        within: "chainsFor",
        why: "no number's disc fills",
        find: "word |= NUMBER_WHOLE;",
        replace: "word |= 0;",
      },
      {
        within: "chainOrder",
        why: "the win flash sweeps the board instead of running along the lines",
        find: "chainSteps(numberedLines(module, b, numbered))",
        replace: "null",
      },
    ],
  },

  {
    module: "src/engine/render/region-walls.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "pairWalls",
        why: "a board with no rim is walled round anyway",
        find: "((y === 0 ? rim : walled(i - w, i)) ? TOP : 0) |",
        replace: "((y === 0 ? true : walled(i - w, i)) ? TOP : 0) |",
      },
    ],
  },

  {
    module: "src/engine/fill/board.ts",
    testedVia: [
      "src/engine/fill/buttons/buttons.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "takesAt",
        why: "a square marked to hold no line takes its two still",
        find: "allows?.(c) === none",
        replace: "false",
      },
      {
        within: "takesAt",
        why: "a line leaving the board is not one of a square's two",
        find: "(exitsOf?.(sp, board.dealt, c) ?? 0);",
        replace: "0;",
      },
    ],
  },
  // A wide domain: the values past what a mask holds.
  // An outline a setting shapes, its walls in the ID, and a size read off them.
  {
    module: "src/engine/solve/describe-runtime/outline.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "onOutline",
        why: "a hexagon keeps the far corner it trims",
        find: "&& w - 1 - i + (h - 1 - j) >= corner",
        replace: "",
      },
    ],
  },
  // Settings written as one letter and a code, and what they leave of the
  // others.
  {
    module: "src/engine/fill/params/code.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "segments",
        why: "params without the letter keep the default board's settings",
        find: ": s.codes[s.absent];",
        replace: ': { code: "", values: {} };',
      },
    ],
  },
  {
    module: "src/engine/fill/game-id.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "fillParams",
        why: "params naming no tier take one their settings refuse",
        find: "if (offered === null || offered.includes(wanted)) return wanted;",
        replace: "return wanted;",
      },
      {
        within: "fillRefusal",
        why: "a hexagonal board of an even height is dealt",
        find: "if (outlineRefusal(on, p.w, p.h) !== null)",
        replace: "if (outlineRefusal(on, p.w, p.h) === null)",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/stream.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "runTo",
        why: "a run of capitals is read one square short",
        find: "r.char().charCodeAt(0) - 64",
        replace: "r.char().charCodeAt(0) - 65",
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/draw.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "pathThrough",
        why: "an arrow joins two consecutive numbers placed apart",
        find: "if (steps[from].includes(to)) carry({ from, to });",
        replace: "if (to >= 0) carry({ from, to });",
      },
      {
        within: "paintNumber",
        why: "a number's arrow off its line reads as placed on it",
        find: "offLine.has(arrow.k)\n      ? COL_ERROR",
        replace: "offLine.has(-1)\n      ? COL_ERROR",
      },
    ],
  },
  {
    module: "src/engine/fill/board.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "newBoard",
        why: "a board holds no size read off its clues",
        find: "if (module.readSizes !== undefined)",
        replace: "if (module.readSizes === null)",
      },
    ],
  },
  // Numbers moved out to a rim's arrows.
  {
    module: "src/engine/fill/deal/move-out.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "movedOut",
        why: "a number moved to an arrow is given on its square as well",
        find: "taken.set(at, -1);",
        replace: "",
      },
      {
        within: "movedOut",
        why: "a kept number is moved out like any other",
        find: "!kept.has(offsets[k] + i)",
        replace: "kept.has(offsets[k] + i) !== null",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/stream.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "ownNumberAt",
        why: "a number on the rim is read as the square's own number",
        find: "if (at.rim.has(e)) {",
        replace: "if (at.rim.has(-1)) {",
      },
      {
        within: "stream",
        why: "a rim square holding an arrow is written as a wall",
        find: "&& onRim(e) < 0",
        replace: "",
      },
    ],
  },
  // A wide domain's answer and a dealt tour.
  {
    module: "src/engine/fill/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "encodeAnswer",
        why: "an answer past a digit a square is written as if within one",
        find: "all.every((v) => v < 36)",
        replace: "true",
      },
    ],
  },
  {
    module: "src/engine/fill/domain.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "onlyValues",
        why: "a square with several values left is dealt holding one",
        find: "if (only !== 0) return 0;",
        replace: "if (only !== 0) return only;",
      },
    ],
  },
  {
    module: "src/engine/fill/solving.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "marksOf",
        why: "a square's marks hold no value past what a mask holds",
        find: "wideOf(module).holds(sp, board.dealt, c, d),",
        replace: "d < 32 && wideOf(module).holds(sp, board.dealt, c, d),",
      },
    ],
  },
  {
    module: "src/engine/fill/line-at.ts",
    testedVia: [
      "src/engine/fill/buttons/buttons.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "holdsLine",
        why: "a square a line leaves the board by may be marked to hold none",
        find: "(module.exitsOf?.(sp, board.dealt, c) ?? 0) > 0 ||",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/line-room.ts",
    testedVia: [
      "src/engine/fill/buttons/buttons.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "lineFits",
        why: "a third line is laid at a square",
        find: "takes(c),",
        replace: "takes(c) + 1,",
      },
    ],
  },

  {
    module: "src/engine/fill/squares/input.ts",
    testedVia: [
      "src/engine/fill/buttons/buttons.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "pressed",
        why: "a drag from a square with a line marks squares too",
        find: "button === LEFT_BUTTON &&",
        replace: "false &&",
      },
      {
        within: "squareInput",
        why: "a right press in a square marks the edge nearest it",
        find: "squaresAndEdges<FillBoard, D>(origin).secondaryAim",
        replace: "((_b: FillBoard, _d: D, p: Point) => p)",
      },
      {
        within: "pending",
        why: "a drag marks squares whose mark is not the first's",
        find: "if (marks[s] !== held) continue;",
        replace: "",
      },
      {
        within: "spanning",
        why: "a drag off its row and column takes the square under it",
        find: "else if (x === drag.sx)",
        replace: "else if (y >= 0)",
      },
      {
        within: "drawing",
        why: "a drag that drew a line also clicks on release",
        find: "if (endSweep(ui)) return UI_UPDATE;",
        replace: "endSweep(ui);",
      },
    ],
  },

  {
    module: "src/engine/fill/trace/input.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "traceInput",
        why: "a square takes any number of lines",
        find: "takes: (b, i) => takesAt(module, b)(i),",
        replace: "takes: () => 4,",
      },
      {
        within: "traceInput",
        why: "the line being drawn shows nothing until it is let go",
        find: "return changes.length === 0 ? b : applyEdit(module, b, moveOf(b, changes));",
        replace: "return b;",
      },
      {
        within: "traceInput",
        why: "a step's gesture clicks an edge that holds its value, taking it off",
        find: "if (b.values[e] === v || (v === secondary) !== crossing) continue;",
        replace: "if ((v === secondary) !== crossing) continue;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/numbers.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "paintStone",
        why: "every stone is drawn dark",
        find: 'const dark = stone === "black";',
        replace: "const dark = true;",
      },
      {
        within: "paintStone",
        why: "a broken stone shows no ring",
        find: "if (broken) dr.drawCircle(",
        replace: "if (false) dr.drawCircle(",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/lattice.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "paintLattice",
        why: "the lattice's lines run off the board",
        find: "if (nx < 0 || ny < 0 || nx >= boardW || ny >= h) continue;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/loop-wave.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/threading/threading.compiled.ts",
    ],
    cases: [
      {
        within: "loopOrder",
        why: "the win highlight has no loop to run round",
        find: "out[c] = steps[n];",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/render/sites/hint-rings.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "heldBy",
        why: "a hint asking a square hold none rings it without saying so",
        find: "draw === null ?",
        replace: "true ?",
      },
      {
        within: "heldBy",
        why: "a step asking for two values rings both alike",
        find: "placed === undefined",
        replace: "true",
      },
    ],
  },

  {
    module: "src/engine/fill/squares/targets.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "marking",
        why: "a square a line runs to is marked to hold none",
        find: "if (v === play?.secondary && play?.lines !== undefined && holdsLine(module, b, s))",
        replace: "if (false)",
      },
      {
        within: "squaresAndEdges",
        why: "the right button takes an edge as far from its line as the left does",
        find: "ds.tileSize / 2 - at.out > edgeStrip(ds.tileSize)",
        replace: "false",
      },
    ],
  },

  {
    module: "src/engine/fill/edge-alone.ts",
    testedVia: "src/engine/fill/buttons/buttons.ts",
    cases: [
      {
        within: "edgesBeside",
        why: "the edges at the second of the two squares are not beside, so a domino shares a square with another",
        find: "for (const c of [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]) {",
        replace: "for (const c of [sp.edgeEnds[2 * e]]) {",
      },
      {
        within: "readBeside",
        why: "an open edge beside a domino reads as open, so the hint asks for its cross",
        find: "out[e] = blank;",
        replace: "out[e] = 0;",
      },
      {
        within: "emptyRuledBeside",
        why: "a whole answer's crosses are left standing beside its dominoes",
        find: "if (values[e] !== alone && touches(sp, taken, e)) values[e] = 0;",
        replace: "if (values[e] === alone && !touches(sp, taken, e)) values[e] = 0;",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/every-set.ts",
    cases: [
      {
        within: "everySetDealt",
        why: "the sets are returned as first dealt, unmended, wherever the ladder stops",
        find: "for (let stalled = 0; !at.solved; stalled++) {",
        replace: "for (let stalled = 0; !at.solved; stalled++) {\n    return dealt();",
      },
      {
        within: "setsOf",
        why: "no set holds a value twice, so a set of dominoes has no doubles",
        find: "setsOf(v, most, k - 1)",
        replace: "setsOf(v + 1, most, k - 1)",
      },
      {
        within: "everySetDealt",
        why: "a part's cells all take the first value of its set",
        find: "v[c] = sets[i][j];",
        replace: "v[c] = sets[i][0];",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/swapped.ts",
    cases: [
      {
        within: "dealSwapped",
        why: "a swap is kept whether or not the search still proves one answer",
        find: "if (!one()) swap([...moves].reverse());",
        replace: "if (!one() && false) swap([...moves].reverse());",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/once-each.ts",
    cases: [
      {
        within: "onceEachDealt",
        why: "the letters are returned as first dealt, unmended, wherever the ladder stops",
        find: "    step();",
        replace: "    return dealt();",
      },
      {
        within: "valuesInParts",
        why: "a part's cells take one value each in the same order, so a part can hold a value twice",
        find: "const order = cells.map((_, j) => least + j);",
        replace: "const order = cells.map((_, j) => least + Math.min(j, 1));",
      },
      {
        within: "onceEachDealt",
        why: "a swap of read letters is kept however many more edges it leaves undecided",
        find: "if (next.open.length > stood.at.open.length + worse) {",
        replace: "if (next.open.length > at.open.length + worse + 1000) {",
      },
      {
        within: "sharedSwaps",
        why: "the swap that sets two groups apart takes a cell of the other part, not the one holding the value",
        find: "const from = part.find((c) => v[c] === v[holder]);",
        replace: "const from = part.find((c) => v[c] !== v[holder]);",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/one-in.ts",
    cases: [
      {
        within: "oneInMended",
        why: "the board is kept as drawn whatever other answer the search meets",
        find: "    if (other.every((v, c) => v === g[c])) return clues;",
        replace: "    return clues;",
      },
      {
        within: "oneInMended",
        why: "a clue moves to a square the other answer also gives its group, which keeps that answer",
        find: "const to = group(g, sp, at).filter((c) => !theirs.has(c));",
        replace: "const to = group(g, sp, at).filter((c) => theirs.has(c));",
      },
      {
        within: "oneInMended",
        why: "a clue that strays is rewritten where it stands, so the other answer stays",
        find: "const at = to[randomUpto(rs, to.length)];",
        replace: "const at = from;",
      },
      {
        within: "oneInMended",
        why: "a clue dealt beside a number stays where the number left it",
        find: "next = movedClue(next, b, from, at, (c) => value(g, sp, c, at), n);",
        replace:
          "next = movedClue(next, b, from, from, (c) => value(g, sp, c, from), n);",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/keeping.ts",
    testedVia: "src/engine/fill/deal.ts",
    cases: [
      {
        within: "turningTo",
        why: "a clue hidden to ? keeps its size, so nothing is hidden",
        find: "Array.from(all.v, (v, i) => (of.has(i) ? v : to)),",
        replace: "Array.from(all.v, (v) => v),",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/hide-settings.ts",
    testedVia: "src/engine/fill/deal.ts",
    cases: [
      {
        within: "hiddenKinds",
        why: "a kind hidden on one ruleset's boards is hidden on every board",
        find: "(h.under === undefined || isUnder(deal, p, variations, h.under)),",
        replace: "true,",
      },
    ],
  },

  {
    module: "src/engine/fill/segments/cells.ts",
    testedVia: "src/engine/fill/desc.ts",
    cases: [
      {
        within: "readBracketed",
        why: "a number under 10 is read in brackets, which nothing writes",
        find: "const n = r.int(10, max);",
        replace: "const n = r.int(0, max);",
      },
      {
        within: "cells",
        why: "a kind whose values are letters is written in the desc alphabet, 0 as `0`",
        find: "out += lettered",
        replace: "out += false",
      },
      {
        within: "cells",
        why: "a kind whose values are letters is read in the desc alphabet, `A` as 36",
        find: "const read = letters === undefined ? c2n : (ch: string) => letterAt(letters, ch);",
        replace: "const read = c2n;",
      },
    ],
  },

  {
    module: "src/engine/fill/glyphs.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "clueWord",
        why: "a kind whose values are letters is written as its numeral",
        find: "if (letters === undefined) return String(v);",
        replace: "return String(v);",
      },
      {
        within: "clueDrawn",
        why: "a value its kind says is a sign (a `?`) is drawn as its numeral",
        find: "return said !== undefined && isSign(said) ? said : clueWord(deal, kind, v);",
        replace: "return clueWord(deal, kind, v);",
      },
      {
        within: "numberWords",
        why: "a board's numbers are their numerals though its number kind's values are letters",
        find: "const lettered = numbers.find((k) => deal.lettered?.[k] !== undefined);",
        replace: "const lettered = undefined;",
      },
    ],
  },

  {
    module: "src/engine/generate/pentomino-division.ts",
    cases: [
      {
        within: "tightest",
        why: "two pieces of one shape are laid side by side",
        find: "p.beside.every((x) => shape[x] !== p.shape)",
        replace: "p.beside.length > 0",
      },
      {
        within: "tightest",
        why: "a shape is laid twice where each is laid once",
        find: "used?.[p.shape] !== 1",
        replace: "used?.[p.shape] !== 2",
      },
    ],
  },

  {
    module: "src/engine/fill/shaping/lay.ts",
    cases: [
      {
        within: "fiveAt",
        why: "five letters close past a side the player marked open",
        find: "return openSide ? null : G;",
        replace: "return G;",
      },
      {
        within: "layEdit",
        why: "a piece laid over another leaves its walls",
        find: "if (!same(P)) loosen(d, P);",
        replace: "if (same(P)) loosen(d, P);",
      },
      {
        within: "letterEdit",
        why: "a given square takes a penciled letter",
        find: "givenAt(c) === 0 && pieces[c] === null",
        replace: "pieces[c] === null",
      },
    ],
  },

  {
    module: "src/engine/fill/shaping/shade.ts",
    cases: [
      {
        within: "nearest",
        why: "a shape is laid over the edge of its part",
        find: "!on.every((d) => inside.has(d))",
        replace: "!on.some((d) => inside.has(d))",
      },
      {
        within: "shadeLaying",
        why: "a shape that must turn to fit is not laid",
        find: "k < turned.length",
        replace: "k < 1",
      },
      {
        within: "shadeLaying",
        why: "a shape laid leaves the part's other shaded squares",
        find: "return [c, lies ? shaded : 0];",
        replace: "return lies ? [c, shaded] : [];",
      },
    ],
  },

  {
    module: "src/engine/fill/shaping/input.ts",
    cases: [
      {
        within: "picks",
        why: "a picked shape is never turned",
        find: "if (s.picked === shape) s.ways",
        replace: "if (s.picked === -2) s.ways",
      },
    ],
  },

  {
    module: "src/engine/fill/shaping/state.ts",
    cases: [
      {
        within: "letter",
        why: "a letter the answer refuses is no mistake",
        find: "letters[c] !== pentominoOf(board.w, cells.get(of[c]) ?? []) + 1",
        replace: "letters[c] > 12",
      },
    ],
  },

  {
    module: "src/engine/board/polyominoes.ts",
    cases: [
      {
        within: "polyominoes",
        why: "a shape is never mirrored",
        find: "i === 3 ? [-x, y] : [-y, x]",
        replace: "[-y, x]",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/tetromino-regions.ts",
    cases: [
      {
        within: "layOnce",
        why: "two pieces of one shape are laid side by side",
        find: "tetrominoShape(sp, pieces[owner[c]]) === shape",
        replace: "tetrominoShape(sp, pieces[owner[c]]) === -1",
      },
      {
        within: "layOnce",
        why: "pieces side by side cover a two by two",
        find: "!closesSquare(sp, cells, held)",
        replace: "cells.length > 0",
      },
      {
        within: "layOnce",
        why: "a piece is laid on a region that was kept",
        find: "!held(c) && kept.region[c] === -1",
        replace: "!held(c)",
      },
      {
        within: "layTetrominoes",
        why: "a kept region's squares are given back",
        find: "const region = kept.region.slice();",
        replace: "const region = kept.region.map(() => -1);",
      },
    ],
  },

  {
    module: "src/engine/generate/unlike-areas.ts",
    cases: [
      {
        within: "drawn",
        why: "two areas of one size are left touching",
        find: "if (theirs === size) clash = true;",
        replace: "if (theirs === size) clash = false;",
      },
      {
        within: "joinLoneSquares",
        why: "a lone square joins though the joined area touches one of its size",
        find: "area.every((a) => sp.adj4[a].every((b) => inside.has(b) || g[b] !== size));",
        replace: "area.length > 0;",
      },
    ],
  },

  {
    module: "src/engine/fill/extras/select.ts",
    testedVia: "src/engine/fill/numbers/numbers.ts",
    cases: [
      {
        within: "gather",
        why: "a given joins the selection",
        find: "if (b.fixed[c] === 0 && !kept.cells.includes(c))",
        replace: "if (!kept.cells.includes(c))",
      },
      {
        within: "gatheredBy",
        why: "a drag leaves out the cell the press selected",
        find: "if (selectUi.of(ui).cells.length === 0 && ui.cursor.visible)",
        replace: "if (selectUi.of(ui).cells.length < 0 && ui.cursor.visible)",
      },
    ],
  },

  {
    module: "src/engine/fill/render/sites/edge-rings.ts",
    testedVia: "src/engine/fill/set-panel.ts",
    cases: [
      {
        within: "drawEdgeRing",
        why: "a domino's spot is ringed on the side between its squares, not round them",
        find: "some((p) => p.painter.covers)",
        replace: "some((p) => !p.painter)",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/edge-values.ts",
    testedVia: [
      "src/engine/fill/set-panel.ts",
      "src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts",
      "src/generated/engine/testing/fixtures/flowing/flowing.compiled.ts",
    ],
    cases: [
      {
        within: "sideInk",
        why: "an arrow running left or up takes no piece's color",
        find: "!isLineValue(play, v) || piece === 0",
        replace: "v !== play.primary || piece === 0",
      },
      {
        within: "paintRunStart",
        why: "a cross counts as a line, so a ring follows crosses",
        find: "if (!isLineValue(play, value)) continue;",
        replace: "",
      },
      {
        within: "coveredSide",
        why: "a domino's halves are lit one at a time on the win flash",
        find: "painter.covers === true) return d;",
        replace: "painter.covers === undefined) return d;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/read-walls.ts",
    cases: [
      {
        within: "readWallsOf",
        why: "a pair read from its far square has no wall",
        find: "const e = edgeOf.get(a * n + c) ?? edgeOf.get(c * n + a);",
        replace: "const e = edgeOf.get(c * n + a);",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/hide.ts",
    testedVia: [
      "src/engine/fill/numbers/numbers.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "ranked",
        why: "a tier's order is read as the lowest tier's",
        find: "list.at[u[0] - offsets[k]], cx.p.diff);",
        replace: "list.at[u[0] - offsets[k]], 0);",
      },
      {
        within: "groupsOf",
        why: "a set of clues is never tried together",
        find: "if (group.size > u.length) out.push([...group].sort(byIndex));",
        replace: "if (group.size < 0) out.push([...group].sort(byIndex));",
      },
    ],
  },

  {
    module: "src/engine/fill/answer.ts",
    cases: [
      {
        within: "answerOf",
        why: "a board holding its answer is judged by the one its clues reach",
        find: "if (board.held !== null) return board.held;",
        replace: "",
      },
      {
        within: "status",
        why: "another board that meets every clue is won",
        find: 'if (held !== null) return g.every((v, c) => v === held[c]) ? "solved" : "ongoing";',
        replace: "",
      },
      {
        within: "clearMistakes",
        why: "a wall a cleared claim leaves standing wrong is left on the board",
        find: "wrong = findMistakes(module, { ...board, values });",
        replace: "wrong = [];",
      },
      {
        within: "mark",
        why: "a mark naming a clue its meaning says wrong of the answer is no mistake",
        find: "refusedMarks(board.mark, (kept) => markHolds(answer, sp, board.dealt, kept));",
        replace: "[];",
      },
      {
        within: "value",
        why: "a wall of a claim that may still grow is found a mistake",
        find: "const values = meantValues(module, board);",
        replace: "const values = board.values;",
      },
    ],
  },

  {
    module: "src/engine/fill/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/digging/digging.compiled.ts"],
    cases: [
      {
        within: "findMistakes",
        why: "a dead board's marks are called mistakes, which it takes no move to fix",
        find: "if (answer === null || board.dead !== null) return [];",
        replace: "if (answer === null) return [];",
      },
    ],
  },

  {
    module: "src/engine/fill/ties/state.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "tie",
        why: "a tie the answer bears out is the one found wrong",
        find: "module.tieHolds?.(answer, sp, board.dealt, e) === false",
        replace: "module.tieHolds?.(answer, sp, board.dealt, e) === true",
      },
      {
        within: "tiePart",
        why: "the ladder starts blind to the sides the player tied",
        find: "if (tied === 1) marks.edgeCands[e] &= only;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/ties/input.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "tieVerbs",
        why: "a drag begun on an open side lets go the tied ones it passes",
        find: "holds: (b, e) => tieSlot.of(b)[e],",
        replace: "holds: () => 0,",
      },
    ],
  },

  {
    module: "src/engine/fill/ties/draw.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "packTies",
        why: "a wrong tie is drawn as a right one",
        find: "const code = wrong.has(e) ? WRONG : outlined.has(e) ? CITED : PLAYER;",
        replace: "const code = PLAYER;",
      },
    ],
  },

  {
    module: "src/engine/fill/text-format.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "centerDots",
        why: "a black dot is printed as a white one",
        find: 'dots.set(hy * (2 * w + 1) + hx, list.v[k] === least ? "o" : "O");',
        replace: 'dots.set(hy * (2 * w + 1) + hx, "o");',
      },
      {
        within: "gridFormat",
        why: "a dot on an edge is printed as the edge's value",
        find: "dotAt(2 * x, 2 * y + 1) ??",
        replace: "",
      },
      {
        within: "edgeCellText",
        why: "a number on a board of walls is printed as its numeral where its values are letters",
        find: "if (n >= 0) return `${framed}${reading.numberText?.(kind, n) ?? n}`;",
        replace: "if (n >= 0) return `${framed}${n}`;",
      },
      {
        within: "gridFormat",
        why: "a column of single digits is printed narrower than a row's two-digit number",
        find: "cellWidth = Math.max(cellWidth, edgeCell(x, y).length + 2);",
        replace: "cellWidth = Math.max(cellWidth, 3);",
      },
      {
        within: "edgeCellText",
        why: "a clue's shape is printed nowhere: no frame's capital goes before its number",
        find: 'f < 0 || frames === undefined ? "" : frames.said[f][0].toUpperCase();',
        replace: '"";',
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/numbers.ts",
    testedVia: "src/engine/fill/render.ts",
    cases: [
      {
        within: "FRAMES",
        why: "a tall clue is framed wide, and a wide one tall",
        find: "tall: [0.7, 1],",
        replace: "tall: [1, 0.7],",
      },
      {
        within: "shownClue",
        why: "a number is drawn its numeral where its kind says a sign for it, or its values are letters",
        find: "const text = cx.numberText(at.kind, n);",
        replace: "const text = String(n);",
      },
      {
        within: "paintNumber",
        why: "a clue's frame is never drawn",
        find: "if (full.frame !== null)",
        replace: "if (full.frame === undefined)",
      },
    ],
  },

  {
    module: "src/engine/render/hint-mark.ts",
    cases: [
      {
        within: "ringPieces",
        why: "a joined block rings as cells alone, as only a straight run did",
        find: "if (box.w * box.h === piece.length) pieces.push(piece);",
        replace: "if (box.w === 1 || box.h === 1) pieces.push(piece);",
      },
      {
        within: "drawPieceRing",
        why: "a block's ring is rounded on the block's side, and cuts through a number in its corner square",
        find: "      corner: Math.min(...bands.map(({ box }) => Math.min(box.w, box.h))),\n",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/render/hint.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "decidedRectangles",
        why: "a step deciding a rectangle whole is ringed edge by edge",
        find: "      edges.length >= 2 &&",
        replace: "      edges.length >= 2000 &&",
      },
      {
        within: "hintPass",
        why: "a dead board's refusal marks nothing",
        find: "stepMarks(hint ?? deadEnd)",
        replace: "stepMarks(hint)",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/tints.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts",
    ],
    cases: [
      {
        within: "darkTints",
        why: "a board with no colored clues fills no region dark",
        find: "return dark === null ? null : Uint32Array.from(dark, (d) => (d ? TINT_DARK : 0));",
        replace: "return null;",
      },
      {
        within: "tintsOfClues",
        why: "every clue wears the one fill, so neighbors' are alike",
        find: "out[c] = fills[k];",
        replace: "out[c] = 0;",
      },
      {
        within: "clueWords",
        why: "a finished rectangle keeps the plain finished shade, not its clue's fill",
        find: "for (const c of G) out[c] = clue[held] + 1;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/edge-values.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts",
    ],
    cases: [
      {
        within: "paintEdgeValues",
        why: "an open mark is drawn inside a claim, whose fill says it",
        find: "if (placed === undefined || f.tint & (1 << (TINT_INSIDE_SHIFT + d))) continue;",
        replace: "if (placed === undefined) continue;",
      },
      {
        within: "sideInk",
        why: "a claim's walls are ink, as if they were the region's end",
        find: "? pal.COL_TINT_LINE + line - 1",
        replace: "? placed.slot[0]",
      },
      {
        within: "sideInk",
        why: "a line a hint step reasons from is drawn as any line",
        find: "const reasoned = (f.hintWord & (1 << (HINT_SIDE_SHIFT + d))) !== 0;",
        replace: "const reasoned = false;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/finished.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "darkOf",
        why: "a finished region round a white dot is filled dark too",
        find: "if (list.v[k] === least || finished[first] !== 1) return;",
        replace: "if (finished[first] !== 1) return;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/surface.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts",
      "src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "darkOf",
        why: "a square with no letter is drawn as any other",
        find: "(valueAt[c] < 0 ? 1 : 0)",
        replace: "(valueAt[c] < 0 ? 0 : 0)",
      },
      {
        within: "groundOf",
        why: "a finished region round a black dot is painted as round a white one",
        find: "(tint & TINT_FILL) === TINT_DARK",
        replace: "(tint & TINT_FILL) === 99",
      },
      {
        within: "groundOf",
        why: "a colored clue's fill is painted nowhere",
        find: "(tint & TINT_FILL) > 0",
        replace: "(tint & TINT_FILL) > 9",
      },
      {
        within: "openedGround",
        why: "an opened square takes a covered square's ground",
        find: 'return ground === "open" ? COL_CELL',
        replace: 'return ground === "covered" ? COL_CELL',
      },
    ],
  },

  {
    module: "src/engine/fill/render/setup.ts",
    testedVia: "src/engine/fill/render.ts",
    cases: [
      {
        within: "clueKindsOf",
        why: "the kind drawn as frames is drawn as a number too",
        find: "(k) => !drawnApart(play, k)",
        replace: "() => true",
      },
    ],
  },

  {
    module: "src/engine/fill/hint.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "fillHint",
        why: "a probed board's forced step claims no rival was refuted",
        find: ": { searching: true as const }),",
        replace: ": {}),",
      },
      {
        within: "boardReads.struck",
        why: "a square a line runs to is asked for its mark",
        find: "beside.shows?.(module, b, grid, c) === true",
        replace: "false",
      },
      {
        within: "doneOf",
        why: "a plan ends on a board whose claim's wall, read as none, the board still draws",
        find: ": board.values[c] !== 0",
        replace: ": false",
      },
      {
        within: "unseenOf.unseen",
        why: "opening a wall the board draws is taken as no step where a claim reads it as none",
        find: "b.values[f.at] === 0 &&",
        replace: "true &&",
      },
      {
        within: "unseenOf.unseen",
        why: "a step only opening a walled region the board fills already is asked for",
        find: "b.values[f.at] === 0 && heldValues(module, b, grid)[f.at] === f.value",
        replace: "false",
      },
      {
        within: "unseenOf.unseen",
        why: "a step asks for crosses the domino it lays clears",
        find: "besideAlone(spaceOf(module, b), after, alone, f.at)",
        replace: "false",
      },
      {
        within: "unseenOf.unseen",
        why: "a step asks for crosses the lines it draws settle",
        find: "f.value === module.play.secondary &&",
        replace: "false &&",
      },
      {
        within: "notThePlayers",
        why: "a domino that clears a cross beside it is judged off its own step",
        find: "b.values[e] === 0 &&\n",
        replace: "false &&\n",
      },
      {
        within: "fillHint",
        why: "a hint says a number term as its numeral where the board's numbers are letters",
        find: ": { value: numberWords(module.deal, module.numbers ?? []) }),",
        replace: ": {}),",
      },
      {
        within: "squareName",
        why: "a `?` is named beside a shape (`tall ? clue`)",
        find: "const name = [...words, ...(words.length > 0 ? [] : signs), ...numerals];",
        replace: "const name = [...words, ...signs, ...numerals];",
      },
      {
        within: "showsOf",
        why: "a square is named by its first clue's numeral where its kinds say words",
        find: "if (said === undefined) return values[0]?.v ?? -1;",
        replace: "return values[0]?.v ?? -1;",
      },
    ],
  },

  {
    module: "src/engine/fill/divide.ts",
    cases: [
      {
        within: "equalParts",
        why: "a division asked for as trees keeps the rings it was drawn with",
        find: "return divide.trees === true ? withoutRings(sp, parts, k, rs) : parts;",
        replace: "return parts;",
      },
      {
        within: "rectangleParts",
        why: "a division into rectangles is stretched by nothing, whatever its setting",
        find: "const by = stretch === undefined || asked === undefined ? 0 : asked.setting(stretch);",
        replace: "const by = 0;",
      },
      {
        within: "rectangleParts",
        why: "every square of a rectangle is numbered a part of its own",
        find: "for (const c of sp.cells) part[c] = corners[c] === c ? parts++ : part[corners[c]];",
        replace: "for (const c of sp.cells) part[c] = parts++;",
      },
    ],
  },

  {
    module: "src/engine/generate/rectangles.ts",
    cases: [
      {
        within: "removeSingletons",
        why: "a singleton is left alone, a region of one square",
        find: "      if (dirs.length === 0) {",
        replace:
          "      if (dirs.length >= 0) continue;\n      if (dirs.length === 0) {",
      },
      {
        within: "rectangleDivision",
        why: "the base grid is the board, however far it is to be stretched",
        find: "const denom = Math.fround(1 + Math.fround(stretch));",
        replace: "const denom = 1;",
      },
    ],
  },

  {
    module: "src/engine/fill/deal/mend-walls.ts",
    cases: [
      {
        within: "mendedWalls",
        why: "the division is returned as drawn, unmended",
        find: "while (open.length > 0) {",
        replace: "while (open.length < 0) {",
      },
      {
        within: "mendedWalls",
        why: "a step is kept however many more edges it leaves undecided",
        find: "if (nextOpen.length > open.length + worse) continue;",
        replace: "if (nextOpen.length > open.length + worse + 1000) continue;",
      },
    ],
  },

  {
    module: "src/engine/solve/described-rules.ts",
    cases: [
      {
        within: "wallGroups",
        why: "a wall no longer parts the squares either side of it into two groups",
        find: "values[e] !== wall",
        replace: "values[e] !== -1",
      },
      {
        within: "regionsHeld",
        why: "an open edge inside every closed group is read as none, one region or not",
        find: "(of[a] === of[b] && isOne(of[a]))",
        replace: "of[a] === of[b]",
      },
      {
        within: "opensRegions",
        why: "a region closed off by its last wall leaves its inside to a technique",
        find: "if (one(cells, sp)) open(m, side);",
        replace: "",
      },
      {
        within: "opensRegions",
        why: "squares joined round leave the edge between them to a technique",
        find: "if (joined !== null) open(m, joined);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/board.ts",
    cases: [
      {
        within: "heldValues",
        why: "the live errors never read a closed region's open edges as none",
        find: "(G) => oneRegion(G, sp, board.dealt),",
        replace: "() => false,",
      },
      {
        within: "decidedValues",
        why: "a position with open edges left inside its closed regions is finished",
        find: "return held.includes(0) ? null : held;",
        replace: "return held;",
      },
    ],
  },
  {
    module: "src/engine/fill/solving.ts",
    cases: [
      {
        within: "aimUnder",
        why: "a square under a dot is open, so the hint gives it to its dot",
        find: "for (const c of sp.centerCells[p]) marked[c] = q;",
        replace: "",
      },
      {
        within: "marksOf",
        why: "the hint reads a claim's walls as the region's end before it holds",
        find: "const values = meantValues(module, board).slice();",
        replace: "const values = board.values.slice();",
      },
      {
        within: "solveBoard",
        why: "a ladder that has placed every wall has not finished while an edge inside a region is open",
        find: "? decidedValues(module, board, marks.grid)",
        replace: "? (marks.grid.includes(0) ? null : marks.grid)",
      },
    ],
  },

  {
    module: "src/engine/fill/search.ts",
    cases: [
      {
        within: "searchedPositions",
        why: "the search goes on past a position whose rules already break",
        find: ").length > 0",
        replace: ").length > 1_000_000",
      },
    ],
  },

  {
    module: "src/engine/fill/render/tile-words.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "givenAt",
        why: "a number's square on a board of walls is not the given, and an edge's fixed lifts a square",
        find: "if (cx.edges === null) return",
        replace: "if (cx.edges !== null) return",
      },
      {
        within: "liftsNumbers",
        why: "a board of walls whose every square holds a number lifts them all as givens",
        find: "cx.numbers.reduce((n, kind) => n + listOf(dealt, kind).at.length, 0) < w * h;",
        replace:
          "cx.numbers.reduce((n, kind) => n + listOf(shown.dealt, kind).at.length, 0) <= w * h;",
      },
    ],
  },
  {
    module: "src/engine/fill/render/tile.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "paintNumberLayer",
        why: "a number on a board of walls stands on an island's disc",
        find: "cx.edges !== null && cx.rimWall === 0 && play.alone",
        replace: "cx.edges !== null && play.alone",
      },
    ],
  },

  {
    module: "src/engine/fill/segments/stream.ts",
    testedVia: "src/engine/fill/desc.ts",
    cases: [
      {
        within: "elementAt",
        why: "a stray character ends a stream whose last run is left off, refused as too long",
        find: 'if (seg.lastRun === false && r.peek() === null) return "end";',
        replace: 'if (seg.lastRun === false) return "end";',
      },
      {
        within: "elementAt",
        why: "a code with nothing after it leaves its follower no clue, so Patches' `S` is no `?`",
        find: "else if (code.follows !== null && code.unwritten !== null)",
        replace: "else if (false)",
      },
      {
        within: "codeText",
        why: "the value a code leaves unwritten is written after it (`S0`)",
        find: '(after >= 0 && after !== code.unwritten ? String(after) : "")',
        replace: '(after >= 0 ? String(after) : "")',
      },
      {
        within: "clueWriter",
        why: "the segment's own number is written before a code that holds it, which drops the shape",
        find: "(c) => v < 0 || c.kind === seg.digits || c.followsKind === seg.digits,",
        replace: "(c) => v < 0,",
      },
    ],
  },

  {
    module: "src/engine/fill/game-id.ts",
    cases: [
      {
        within: "noBoardRefusal",
        why: "a size at sizes with no board is dealt",
        find: 'else if (isNumber(s) && s.gives === "size" && holds.noBoard?.(p, s.id))',
        replace: 'else if (isNumber(s) && s.gives === "size" && false)',
      },
      {
        within: "paramSegments",
        why: "an unused letter after the size is read before the settings written with it",
        find: `    ...here("size"),
    // After the settings written with the size: upstream's Rectangles
    // writes its \`a\` after its \`e\`.
    ...unused("size"),`,
        replace: `    ...unused("size"),
    ...here("size"),`,
      },
      {
        within: "fillParams",
        why: "a params string naming no tier takes the default board's",
        find: "const wanted = deal.unnamedTier ?? defaults().diff;",
        replace: "const wanted = defaults().diff;",
      },
    ],
  },

  {
    module: "src/engine/render/ring.ts",
    cases: [
      {
        within: "ringFits",
        why: "a ring rounded on a cell's side, not its own, does not say so, and is held to its own",
        find: "return cornered === null ? null : { ...cornered, corner };",
        replace: "return cornered;",
      },
      {
        within: "ringFits",
        why: "a block's ring is always rounded on a cell's side, even where it fits rounder",
        find: "if (fit !== null || corner >= Math.min(box.w, box.h)) return fit;",
        replace: "if (corner >= Math.min(box.w, box.h)) return fit;",
      },
    ],
  },

  {
    module: "src/engine/fill/render.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "redraw",
        why: "an extra's drag under way draws the board as it was, not as the drag would leave it",
        find: "cx.extraDragging(ui) ||",
        replace: "false ||",
      },
      {
        within: "redraw",
        why: "an arrow drag under way draws the board as it was, not as the drag would leave it",
        find: "liveDrag(aimUi.peek(ui).drag)?.dragged === true ||",
        replace: "false ||",
      },
    ],
  },

  {
    module: "src/engine/fill/aim-search.ts",
    testedVia: "src/engine/fill/search.ts",
    cases: [
      {
        within: "aimBranch",
        why: "a search assumes no arrow, branching on the edges alone",
        find: "if (kind === null) return null;",
        replace: "return null;",
      },
      {
        within: "aimBranch",
        why: "an assumed arrow leaves the square opposite unmarked",
        find: "if (mirrored) next.markAt(opp(sp, best, at[q]), q);",
        replace: "",
      },
      {
        within: "aimBranch",
        why: "a square is assumed for a dot its region cannot reach",
        find: "if (reaches[q][c]) K.push(q);",
        replace: "K.push(q);",
      },
      {
        within: "aimBranch",
        why: "a search held against an answer meets it first, and calls a board of several answers one",
        find: "if (fewest.includes(last)) fewest = [...fewest.filter((q) => q !== last), last];",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/aim-drag.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "marksAfter",
        why: "an arrow aimed at a dot leaves the square opposite unaimed",
        find: "const m = mirrored ? opp(sp, to, at[q]) : to;",
        replace: "const m = to;",
      },
      {
        within: "aimRules",
        why: "an arrow may stand in a square round another dot",
        find: "if (i !== q) for (const c of sp.centerCells[o]) out[c] = 1;",
        replace: "",
      },
      {
        within: "marksAfter",
        why: "a square pointed elsewhere leaves its old partner's arrow",
        find: "for (const s of [to, m]) if (mark[s] !== q) lift(s);",
        replace: "",
      },
      {
        within: "pending",
        why: "an arrow dragged off the board stays",
        find: "if (from < 0 && to < 0) return null;",
        replace: "if (to < 0) return null;",
      },
      {
        within: "interpret",
        why: "a press on a square by a line drags from the square, not the line",
        find: 'if (q < 0 && (c < 0 || onLine(cx, b, ds, ui, p))) return "pass";',
        replace: 'if (q < 0 && c < 0) return "pass";',
      },
      {
        within: "gesture",
        why: "the hint drags to a square its mirror's drag already pointed",
        find: "if (cx.mirrored) done.add(opp(sp, c, at[q]));",
        replace: "",
      },
      {
        within: "aimRules",
        why: "an arrow stands where its dot's region cannot reach",
        find: "if (reachOf(b, q)[c] !== 1) return false;",
        replace: "",
      },
      {
        within: "aimRules",
        why: "an arrow stands in a finished region",
        find: "return finished === null || (finished[c] === 0 && finished[m] === 0);",
        replace: "return true;",
      },
      {
        within: "aimRules",
        why: "the rings show with the player's preference off",
        find: "if (ad === null || !ad.of.reverse || !aimUi.of(ui).rings)",
        replace: "if (ad === null || !ad.of.reverse)",
      },
      {
        within: "pick",
        why: "a reverse drag picks a dot however far the pointer is",
        find: "reach: PICK_REACH,",
        replace: "reach: Number.POSITIVE_INFINITY,",
      },
      {
        within: "keyedDrag",
        why: "the keyboard's reverse drag picks no dot",
        find: "ad.of.q = cx.rules.aimable(b, ad.of.to, q) ? q : -1;",
        replace: "ad.of.q = -1;",
      },
    ],
  },

  {
    module: "src/engine/fill/claims/drag.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "drawn",
        why: "a box round no clue, or two, is drawn open inside",
        find: "if (ia && iz) into.set(e, held === 1 ? none : 0);",
        replace: "if (ia && iz) into.set(e, none);",
      },
      {
        within: "resized",
        why: "a resize takes up a wall its claim shares with another",
        find: "else if ((ia && !held(z)) || (iz && !held(a))) into.set(e, 0);",
        replace: "else if (ia || iz) into.set(e, 0);",
      },
      {
        within: "pending",
        why: "a right drag clears the box's sides as well as its inside",
        find: `        inBox(box, a % b.w, Math.floor(a / b.w)) &&
        inBox(box, z % b.w, Math.floor(z / b.w))`,
        replace: `        inBox(box, a % b.w, Math.floor(a / b.w)) ||
        inBox(box, z % b.w, Math.floor(z / b.w))`,
      },
      {
        within: "resizeBox",
        why: "a resize grows over another claim",
        find: "cd.of.box = tries.find(free) ?? cd.of.box;",
        replace: "cd.of.box = tries[0];",
      },
      {
        within: "moveTo",
        why: "a drag is taken as a click, as it never leaves its press",
        find: "dragLeft(cd, ex, ey);",
        replace: "",
      },
      {
        within: "keyboard",
        why: "an arrow moves a keyboard drag's far end half a square",
        find: "ui.cursor.x + 2 * delta.dx",
        replace: "ui.cursor.x + delta.dx",
      },
      {
        within: "gesture",
        why: "the hint's drag is refused, and its step played as clicks",
        find: "? [drag(from, to)] : null;",
        replace: "? null : null;",
      },
    ],
  },

  {
    module: "src/engine/fill/claims/tints.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "claimTints",
        why: "a claim short of its size wears no fill until it holds",
        find: "out[c] = (out[c] & ~TINT_FILL) | (clue[owner[c]] + 1);",
        replace: "out[c] = out[c];",
      },
    ],
  },

  {
    module: "src/engine/fill/breaks-alone.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "breaksAlone",
        why: "a region is shaded finished though a number inside it is broken",
        find: '.some((v) => v.clue < 0 || !outside(v.rule.slice("clue.".length), v.clue));',
        replace: ".some((v) => v.clue < 0);",
      },
      {
        within: "breaksAlone",
        why: "a group is judged on the whole board, so a neighbor's error takes its shade",
        find: "const alone = new Uint8Array(g.length);",
        replace: "const alone = Uint8Array.from(g);",
      },
    ],
  },

  {
    module: "src/engine/fill/claims/claims.ts",
    cases: [
      {
        within: "shutGroups",
        why: "a group walled off by chance, its inside undecided, is read as a claim",
        find: "if (r === of[sp.edgeEnds[2 * e + 1]] && g[e] !== none) shut.add(r);",
        replace: "if (r === of[sp.edgeEnds[2 * e + 1]] && g[e] === wall) shut.add(r);",
      },
      {
        within: "opened",
        why: "a claim's walls read as none though its rules hold",
        find: "owner[c] >= 0 && settled[c] === 0 && owner[d] < 0 && standing[d] === 0;",
        replace: "owner[c] >= 0 && owner[d] < 0 && standing[d] === 0;",
      },
      {
        within: "opened",
        why: "a wall two claims share is read as none",
        find: "owner[c] >= 0 && settled[c] === 0 && owner[d] < 0 && standing[d] === 0;",
        replace: "owner[c] >= 0 && settled[c] === 0 && standing[d] === 0;",
      },
      {
        within: "opened",
        why: "a wall against a region that holds is read as none",
        find: "owner[c] >= 0 && settled[c] === 0 && owner[d] < 0 && standing[d] === 0;",
        replace: "owner[c] >= 0 && settled[c] === 0 && owner[d] < 0;",
      },
    ],
  },

  {
    module: "src/engine/fill/game-hooks.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "statusbarOf",
        why: "the status line leaves out what an extra says there",
        find: "...(extras?.(ui) ?? []),",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/status-line.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "statusLine",
        why: "a status line's width is the board's height",
        find: 'return String(name === "w" ? b.w : name === "h" ? b.h : sizes[name]);',
        replace:
          'return String(name === "w" ? b.h : name === "h" ? b.h : sizes[name]);',
      },
      {
        within: "statusLine",
        why: "the count of a value counts every other cell",
        find: "b.values.filter((v) => v === Number(name)).length",
        replace: "b.values.filter((v) => v !== Number(name)).length",
      },
      {
        within: "openingStatus",
        why: "a dead board's status does not say so",
        find: '...(board.dead === null ? [] : ["DEAD!"]),',
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/generate/symmetric-blacks.ts",
    cases: [
      {
        within: "SYMMETRIES",
        why: "4-fold rotation places only the 2-fold image, breaking the symmetry",
        find: "[SYMM_ROT4]: { degree: 4,",
        replace: "[SYMM_ROT4]: { degree: 2,",
      },
    ],
  },

  // --- second wave ---------------------------------------------------------
  // Chosen by blast radius rather than by size: `params.ts` has 90 importers
  // and `color-mkhighlight.ts` 37, so a defect in either reaches most of the
  // collection at once — and both are small enough that a reader can check any
  // claim about them in a minute.

  {
    module: "src/engine/game-id/decimal.ts",
    cases: [
      {
        within: "parseLeadingInt",
        why: "`next` stops at the run's start, so every trailing suffix is re-parsed",
        find: '  return {\n    value: Number.parseInt(s.slice(start, i) || "0", 10),\n    next: i,\n  };',
        replace:
          '  return {\n    value: Number.parseInt(s.slice(start, i) || "0", 10),\n    next: start,\n  };',
      },
      {
        within: "digitValue",
        why: "a character past `9` reads as a digit, so `:` becomes a clue of ten",
        find: "  return v >= 0 && v <= 9 ? v : null;",
        replace: "  return v >= 0 ? v : null;",
      },
    ],
  },
  {
    module: "src/engine/game-id/params.ts",
    cases: [
      {
        within: "parseDimensions",
        why: "a bare square params form (`7`) parses its height as 0 instead of 7",
        find: "  return { w, h: w, next: wParse.next };",
        replace: "  return { w, h: 0, next: wParse.next };",
      },
      {
        within: "parseDimensions",
        why: "the dimension parser consumes the `x` separator as part of the height",
        find: "    const hParse = parseLeadingInt(s, wParse.next + 1);",
        replace: "    const hParse = parseLeadingInt(s, wParse.next);",
      },
      {
        within: "atof",
        why: "a non-numeric custom-params field yields NaN, which slips past every bound check",
        find: "export function atof(s: string): number {\n  const value = Number.parseFloat(s);\n  return Number.isNaN(value) ? 0 : value;",
        replace:
          "export function atof(s: string): number {\n  const value = Number.parseFloat(s);\n  return value;",
      },
      {
        within: "formatG",
        why: "a float param is encoded with full double precision, so it re-reads as a different number",
        find: "  return stripTrailingZeros(value.toFixed(Math.max(0, 5 - exponent)));",
        replace: "  return String(value);",
      },
      {
        within: "formatG",
        why: "%g never switches to exponential notation, so a tiny value encodes as 0.000000",
        find: "  if (exponent < -4 || exponent >= 6) {",
        replace: "  if (false) {",
      },
    ],
  },

  {
    module: "src/engine/color/color-mkhighlight.ts",
    cases: [
      {
        within: "mkhighlight",
        why: "the highlight of a near-white board is mixed past white and leaves the gamut",
        find: "  const highlight: Color = dw < K ? [1, 1, 1] : colorMix(background, white, K / dw);",
        replace: "  const highlight: Color = colorMix(background, white, K / dw);",
      },
      {
        within: "mkhighlight",
        why: "the lowlight is the board itself, so a bevel has no shaded edge",
        find: "colorMix(background, black, K / db);",
        replace: "background;",
      },
      {
        within: "resolvePalette",
        why: "the board is handed on as a copy, which has lost its authored dark value",
        find: "game.colors(BOARD)",
        replace: "game.colors([...BOARD])",
      },
    ],
  },

  {
    module: "src/engine/board/findloop.ts",
    cases: [
      {
        within: "scheduleFrom",
        why: "a back-edge to an ancestor is not recorded, so no loop is ever found",
        find: "      shallowestReachable[u] = Math.min(shallowestReachable[u], depth[w]);\n      f.anyLoop = true;",
        replace: "      void depth[w];",
      },
      {
        within: "fold",
        why: "reachability is not folded into the parent, so every edge above a loop reads as a bridge",
        find: "  shallowestReachable[parent[u]] = Math.min(\n    shallowestReachable[parent[u]],\n    shallowestReachable[u],\n  );",
        replace: "  void shallowestReachable[u];",
      },
      {
        within: "fold",
        why: "subtree sizes stop accumulating, so a bridge reports 1 vertex on its far side",
        find: "  subtreeSize[parent[u]] += subtreeSize[u];",
        replace: "  subtreeSize[parent[u]] += 0;",
      },
      {
        within: "findLoops.isBridge",
        why: "isBridge is only checked one way round, so half the queries answer null",
        find: "      const backward = isBridgeOneWay(w, u);",
        replace: "      const backward = null;",
      },
      {
        within: "findLoops.isBridge",
        why: "isBridge reports the two sides swapped",
        find: "        return { uVertices: backward.vVertices, vVertices: backward.uVertices };",
        replace:
          "        return { uVertices: backward.uVertices, vVertices: backward.vVertices };",
      },
      {
        within: "scheduleFrom",
        why: "the edge back to the parent is followed, so every tree edge looks like a loop",
        find: "    if (w === parent[u]) continue;",
        replace: "    if (false) continue;",
      },
    ],
  },

  {
    // The shared machinery behind explained hints, and the largest module in the
    // engine. Cases are biased toward **the claims a hint utters** rather than
    // toward branch coverage: a narration whose premise is not actually checked
    // is the failure `docs/hints.md` § "The quality bar" rule 5 names, and it is
    // invisible to a render snapshot, which records whatever the game emits.
    module: "src/engine/fill/candidates/candidate-hint.ts",
    cases: [
      {
        within: "planPrefs",
        why: "with no ui the plan folds the trivial eliminations away instead of teaching them",
        find: "    autoClean: ui?.notes?.typing?.autoPencil ?? false,",
        replace: "    autoClean: ui?.notes?.typing?.autoPencil ?? true,",
      },
      {
        within: "nakedSingles",
        why: "a cell with two candidates left is announced as a forced single",
        find: "    if ((pencil[i] & (pencil[i] - 1)) !== 0) continue; // more than one bit set",
        replace: "    if (false) continue; // more than one bit set",
      },
      {
        within: "nakedSingles",
        why: "a filled cell's stale notes are announced as the next placement",
        find: "    if (grid[i] !== 0 || pencil[i] === 0) continue;",
        replace: "    if (pencil[i] === 0) continue;",
      },
      {
        within: "regionDuplicateMarks",
        why: "the placed cell itself is offered as a candidate to cross out",
        find: "    if (j === home || seen.has(j)) continue;",
        replace: "    if (seen.has(j)) continue;",
      },
      {
        within: "regionDuplicateMarks",
        why: "a cell reachable through two of the cell's regions is struck twice",
        find: "    const j = reached[i];\n    if (j === home || seen.has(j)) continue;",
        replace: "    const j = reached[i];\n    if (j === home) continue;",
      },
      {
        within: "obviousCandidateMarks",
        why: "the mistaken-board guard goes, so a cell can be emptied of every note and the cleanup oscillates",
        find: "      removable &= removable - 1;",
        replace: "      removable &= removable;",
      },
      {
        within: "obviousCandidateMarks",
        why: "the cleanup never strikes the top candidate",
        find: "for (const n of valuesIn(removable)) marks",
        replace: "for (const n of valuesIn(removable).slice(0, -1)) marks",
      },
      {
        within: "adaptiveMarkAll",
        why: "a press on a fully-cleaned board adds an empty undo entry instead of doing nothing",
        find: "  if (marks.length === 0) return null;",
        replace:
          '  if (marks.length === 0) return { type: "pencilStrike", marks } as unknown as M;',
      },
      {
        within: "lazyPopulate.ensure",
        why: "the working fill overwrites notes the player narrowed, so the plan teaches strikes on candidates no longer on their board",
        find: "        if (!wGrid[i] && wPen[i] === 0) wPen[i] = full(i);",
        replace: "        if (!wGrid[i]) wPen[i] = full(i);",
      },
      {
        within: "lazyPopulate",
        why: "an already-noted board still opens with a redundant “pencil everything in” step",
        find: "  let populated = !anyEmptyLacksNotes(state.grid, state.pencil);",
        replace: "  let populated = false;",
      },
      {
        within: "emitObviousCleanStep",
        why: "the cleanup's marks are not applied to the working notes, so the plan re-teaches strikes it already made",
        find: "  for (const m of marks) pencil[m.y * w + m.x] &= ~valueBit(m.n);",
        replace: "  for (const m of marks) void m;",
      },
      {
        within: "emitObviousCleanStep",
        why: "“fill, then clear the obvious ones” splits into two hints instead of one journey",
        find: '      prev.move.type === "pencilAll",',
        replace: "      false,",
      },
      {
        within: "emitObviousCleanStep",
        why: "the builder is told a cleanup step was emitted when there was nothing obvious to clear",
        find: "  if (marks.length === 0) return false;",
        replace: "  if (marks.length === 0) return true;",
      },
      {
        within: "populateStep",
        why: "the populate opener paints a board mark, breaking the one step allowed to paint nothing",
        find: "    highlights: { area: [], targets: [], marks: [] },",
        replace: "    highlights: { area: [{ x: 0, y: 0 }], targets: [], marks: [] },",
      },
      {
        within: "marksLeft",
        why: "a toggle that would re-add an absent candidate counts as following the strike",
        find: '  if (present !== (sm.type === "pencilStrike")) return "off";',
        replace: "  if (false) return null as never;",
      },
      {
        within: "marksLeft",
        why: "striking an unrelated candidate counts as following the strike step",
        find: '  if (hit < 0) return "off"; // touched a non-target candidate',
        replace: '  if (false) return "off"; // touched a non-target candidate',
      },
      {
        within: "keepCandidateHintTrack",
        why: "a shrunk strike keeps highlighting the cell whose candidate the player just crossed out",
        find: "        targets: remaining.map((k) => ({ x: k.x, y: k.y })),",
        replace: "        targets: sm.marks.map((k) => ({ x: k.x, y: k.y })),",
      },
      {
        within: "refreshCandidateHintStep",
        why: "a stored mark on a cell that has since been filled is still displayed",
        find: "        grid[y * w + x] === 0 && ((pencil[y * w + x] & valueBit(n)) !== 0) === want,",
        replace: "        ((pencil[y * w + x] & valueBit(n)) !== 0) === want,",
      },
      {
        within: "refreshCandidateHintStep",
        why: "the populate step stays displayed after every empty cell already has notes",
        find: "    return anyEmptyLacksNotes(grid, pencil) ? step : null;",
        replace: "    return step;",
      },
    ],
  },

  {
    // The list joiner every strike's words and the stated clauses' `{struck}`
    // go through; the hint suites pin its sentences.
    module: "src/engine/contract/hint-words.ts",
    cases: [
      {
        within: "joinWith",
        why: "a two-value list narrates as “1, 2” with no “and”",
        find: "  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;",
        replace: "  if (parts.length === 2) return `${parts[0]}, ${parts[1]}`;",
      },
    ],
  },

  {
    // The sentences several games speak word for word, moved out of
    // `candidate-hint.ts` and `latin-hint.ts` by `extract-hint-strings`. Its own
    // tests are the engine hint suites that pin those sentences, so both cases
    // keep asking the files they asked before the move.
    module: "src/engine/fill/candidates/hint-text.ts",
    cases: [
      {
        within: "populateText",
        why: "the populate opener says “cell” for a game whose board positions are squares",
        find: "  return `Start by penciling every candidate ${noun} into each empty ${cell}.`;",
        replace:
          "  return `Start by penciling every candidate ${noun} into each empty cell.`;",
      },
    ],
  },

  {
    // The shared search behind Sixteen's and Netslide's hints. The load-bearing
    // property is not "finds a route" but **plan stability across recomputes** —
    // a plan is recomputed whenever the player goes their own way, and a first
    // move that does not provably shorten the distance to the goal is how a hint
    // ends up walking a board round a loop for ever. Cases are biased there.
    module: "src/engine/position/search/slide-planner.ts",
    cases: [
      {
        within: "toroidalDist",
        why: "distance is measured the long way round, ignoring the wrap",
        find: "  return Math.min(d, len - d);",
        replace: "  return d;",
      },
      {
        within: "slidePieces",
        why: "a row's pieces slide the opposite way to the move's delta",
        find: "      const from = (((x - delta) % w) + w) % w;",
        replace: "      const from = (((x + delta) % w) + w) % w;",
      },
      {
        within: "slidePieces",
        why: "a column's pieces slide the opposite way to the move's delta",
        find: "      const from = (((y - delta) % h) + h) % h;",
        replace: "      const from = (((y + delta) % h) + h) % h;",
      },
      {
        within: "slidePieces",
        why: "cells outside the slid line are not carried over, so the rest of the board is blanked",
        find: "  dest.set(src);",
        replace: "  void src;",
      },
      {
        // Lives in `cellBits` since the exact search stopped keying boards as
        // strings: both it and `makeKeyFn` read their cell width from here, so
        // this one defect now reaches the forward search and the exact one alike.
        within: "cellBits",
        why: "the board key is one bit too narrow, so two different boards can key alike",
        find: "  while (1 << bits <= maxValue) bits++;",
        replace: "  while (1 << bits < maxValue) bits++;",
      },
      {
        within: "makeKeyFn",
        why: "packed cells overlap in the key, so distinct boards collide and get pruned as visited",
        find: "      packed |= arr[i] << (k * bits);",
        replace: "      packed |= arr[i] << k;",
      },
      {
        within: "invert",
        why: "the backward search's edges are not reversed, so its half of the path runs the wrong way",
        find: "  return { ...m, delta: -m.delta };",
        replace: "  return { ...m };",
      },
      {
        // The stronger pruning is now *derived* — `sameLineMovesCompose` reads
        // off the move set whether two slides of one line collapse into one — so
        // the defect to plant is applying it to a game whose slides do not
        // compose, which is Netslide's ±1 move set and where a shortest path
        // really does slide one line twice running.
        within: "redundantIn",
        why: "sliding the same line twice running is pruned, so any path needing a double slide is missed",
        find: "    return strict || m.delta === -prev.delta;",
        replace: "    return true;",
      },
      {
        // **Was marked EQUIVALENT, and is not.** The earlier verdict measured
        // the right thing and stopped one question short, which is worth keeping
        // in view: taking a level's first meet rather than its cheapest was run
        // against an independent breadth-first search over 601 scrambles of a
        // 4×4 board and against the real planner over ~3,900 more, and never
        // once returned a non-shortest path. Re-measured over another 352 boards
        // during the search rewrite (2026-09-08): still never. The reason is
        // sound — the search always grows the *smaller* frontier, so the two
        // depths stay within one of each other and a level's meets sit at the
        // same other-side depth.
        //
        // But path length is not the only thing this edit changes. Answering
        // mid-level also answers *before the next budget check*, so a search that
        // should have given up returns a path instead. A differential of the
        // rewritten search against the old one caught exactly that: of 426
        // boards, the two agreed move for move everywhere except two, both of
        // them in the budget-exhausted regime, where the mutant answered and the
        // original refused. That is a real difference in a real code path — the
        // budget exists precisely because these searches do run out — and
        // nothing in the suite sees it. So it is carried as a genuine SURVIVED
        // rather than excused.
        //
        // Nothing cheap catches it, and that was measured too: the planner's own
        // suite is green under this mutation, and a purpose-built guard checking
        // exact plans against an independent BFS over 352 boards was green as
        // well, at 13.7 s. A guard for it would have to reach a board where a
        // level's meets straddle the state cap.
        within: "level",
        why: "the first meet in a level is taken rather than the cheapest, so the search answers before its budget check and can return a path where it should refuse",
        find: "if (total >= bestTotal) return;",
        replace: "if (best !== null) return;",
      },
      {
        within: "planSlides",
        why: "a board that is already finished is reported as a partial plan",
        find: "    return { moves: [], reachedGoal: true };",
        replace: "    return { moves: [], reachedGoal: false };",
      },
      {
        // EQUIVALENT. `isGoal` is read at exactly two sites and both spell it
        // `h === 0 || isGoal(board)`, so the default is only ever consulted on a
        // board whose heuristic is *non-zero* — and `heuristic` is contractually
        // "zero at `goal`". A game that supplies no `isGoal` therefore never
        // reaches the default, and a game that supplies one (Netslide, whose win
        // condition is weaker than the goal board) is covered by the test above
        // it. The default stays because it is what makes `isGoal` optional at
        // all; asserting it would mean asserting a board that cannot occur.
        within: "planSlides",
        why: "the default goal test never fires, so every plan on a game without one is partial",
        equivalent: true,
        find: "  const isGoal = p.isGoal ?? ((board: Int32Array) => arrayToKey(board) === goalKey);",
        replace: "  const isGoal = p.isGoal ?? ((): boolean => false);",
      },
      {
        // This case used to plant the opposite defect — the exact search running
        // up front for a game that had asked to keep it in reserve — back when a
        // game could ask. Keeping it in reserve *is* the defect
        // (`fix-sixteen-hint-recompute-stability`), so what is worth planting now
        // is the search failing to run at all.
        within: "planSlides",
        why: "a game that asked for the exact search never gets it, so every board past the heuristic's reach falls back to a partial plan",
        find: "  if (p.exactSearch) {",
        replace: "  if (false) {",
      },
      {
        within: "bestFirst",
        why: "the partial plan is routed to the worst board the search saw rather than the best",
        find: "    if (curr.h < bestNode.h) bestNode = curr;",
        replace: "    if (curr.h > bestNode.h) bestNode = curr;",
      },
      {
        within: "bestFirst",
        why: "the game's veto on the opening move is applied at every depth, not just the first",
        find: "      if (curr.g === 0 && p.rejectFirstMove?.(move)) continue;",
        replace: "      if (p.rejectFirstMove?.(move)) continue;",
      },
      {
        within: "bestFirst",
        why: "the search is greedy best-first rather than A*, so moves already spent stop counting",
        find: "      open.push(nextG + nextH, {",
        replace: "      open.push(nextH, {",
      },
      // Two cases retired here with the code they planted defects in, and
      // nothing is left uncovered by their going: the no-progress gate
      // (`const noProgress = bestNode.move === null;`) and the `usedExactSearch`
      // flag are both deleted, the first because gating the exact search is the
      // defect and the second because it existed only so a game's tests could
      // assert the gate still gated. There is no remaining configuration for
      // them to be the only case for.
      {
        within: "pathTo",
        why: "the forward path is handed back leaf-first, so the plan plays in reverse",
        find: "  return path.reverse();",
        replace: "  return path;",
      },
      {
        within: "joinPaths",
        why: "the bidirectional path's forward half is not reversed before its backward half is appended",
        find: "  path.reverse();",
        replace: "  void path;",
      },
      {
        // The one that actually happened, and the reason the deep search's
        // database is asserted directly rather than through its answers. It does
        // not break anything — it makes half the database unmatchable, so the
        // search returns "no plan" for boards it holds, which is indistinguishable
        // from a search that cannot reach far enough. It produced a confident
        // wrong conclusion about Sixteen's endgame before a referee caught it.
        within: "hash",
        why: "the database's key is narrowed on the way in and compared unsigned on the way out, so half of it is invisible",
        find: "    return hash | 0;",
        replace: "    return hash >>> 0;",
      },
      {
        within: "sameLineMovesCompose",
        why: "slides of one line are assumed to compose for every game, so a shortest path that slides one line twice running is pruned away from the games whose moves do not",
        find: "        if (sum !== 0 && !deltas.has(sum)) return false;",
        replace: "        if (false) return false;",
      },
      {
        within: "deepPlan",
        why: "the deep search stops one ply short, so the boards it exists for stay out of reach",
        find: "    if (depth === caps.forwardDepth || depth + 1 >= bestTotal) return;",
        replace:
          "    if (depth + 1 >= caps.forwardDepth || depth + 1 >= bestTotal) return;",
      },
    ],
  },

  {
    // The shared random-loop generator. Per corpus rule 2 the cases stay off the
    // draw order and off *which* loop comes out, and aim instead at the two
    // things this module owns: the coloring is a single closed loop, and the
    // bias is told of every coloring, as the doc comment promises. Reversing
    // `faceScore`'s sign, or counting opposite-colored neighbors in
    // `faceNumNeighbors`, changes which loop a seed yields, not whether it is
    // one, so neither is a case.
    module: "src/engine/generate/loopgen.ts",
    cases: [
      {
        within: "generateLoop",
        why: "a bias is never told of the seed face",
        find: "  bias?.colored(board, seed);",
        replace: "",
      },
      {
        within: "faceColor",
        why: "the infinite exterior reads as inside, so the boundary is drawn round the wrong side",
        find: "  return f === null ? FACE_BLACK : board[f.index];",
        replace: "  return f === null ? FACE_WHITE : board[f.index];",
      },
      {
        within: "canColorFace",
        why: "a face need not touch its own color, so a region can start anywhere and the loop breaks into pieces",
        find: "if (faceNumNeighbors(board, testFace, color) === 0) return false;",
        replace: "",
      },
      {
        // EQUIVALENT, argued and then measured. `transitions` counts state
        // changes around a *closed* walk, so it is always even and only `0` is
        // newly admitted — and `0`, given the `foundSame` precondition above it,
        // means the face is a lone gray hole entirely enclosed by `color`. The
        // algorithm appears never to make one: candidacy is refreshed for every
        // face touching a newly-colored one, edge *or* corner, so an enclosed
        // region's last gray face is colored while its boundary still has two
        // transitions. "Appears" is doing real work in that sentence, so it was
        // measured rather than asserted — 1,319 (tiling, size, seed) runs across
        // all eleven periodic tilings `gridNew` builds without a description,
        // byte-identical colorings throughout. The sweep's own sensitivity was
        // checked first: changing the random-flip pass's acceptance moves 1,310
        // of those 1,319 rows.
        within: "canColorFace",
        why: "a coloring with fewer than two transitions is allowed, so a face can be walled off inside the wrong region",
        equivalent: true,
        find: "  return transitions === 2;",
        replace: "  return transitions <= 2;",
      },
      {
        within: "canColorFace",
        why: "the transition walk stops at two rather than past them, so a four-transition face passes the test",
        find: "        if (transitions > 2) break;",
        replace: "        if (transitions >= 2) break;",
      },
      {
        within: "generateLoop",
        why: "no face is seeded white, so there is no inside and no boundary at all",
        find: "  board[seed] = FACE_WHITE;",
        replace: "  board[seed] = FACE_BLACK;",
      },
      {
        // EQUIVALENT on the evidence, and the weaker of the two arguments here:
        // the observation is simply that the two candidate lists empty on the
        // same iteration, over the same 1,319-run sweep described above, so
        // stopping on either is stopping on both. There is no proof offered that
        // they must — which is precisely why this stays in the corpus rather
        // than being deleted. A tiling on which one list empties first would
        // leave faces gray, and the harness reporting this case as CAUGHT is how
        // that would announce itself. Loopy's generator also throws outright on a
        // gray face, so the consumer side is guarded independently.
        within: "growLoop",
        why: "coloring stops as soon as either list empties, leaving faces gray",
        equivalent: true,
        find: "  while (lightable.size > 0 || darkable.size > 0) {",
        replace: "  while (lightable.size > 0 && darkable.size > 0) {",
      },
      {
        within: "LoopCandidates.colored",
        why: "a face just colored stays in the other candidate list and can be colored again",
        find: "    this.lightable.delete(i);\n    this.darkable.delete(i);",
        replace: "    this.lightable.delete(i);",
      },
      {
        within: "LoopCandidates.colored",
        why: "colorability is recomputed for the already-colored neighbors instead of the gray ones",
        find: "        if (faceColor(this.board, f) !== FACE_GRAY) continue;",
        replace: "        if (faceColor(this.board, f) === FACE_GRAY) continue;",
      },
      {
        within: "growTendrils",
        why: "tendrils grow from faces with two opposite neighbors, not one, so a flip can cut the loop",
        find: "      } else if (faceNumNeighbors(board, g.faces[jf], opp) === 1) {",
        replace: "      } else if (faceNumNeighbors(board, g.faces[jf], opp) === 2) {",
      },
      {
        within: "growLoop",
        why: "the bias is never told which face was actually committed",
        find: "    bias?.colored(board, i);",
        replace: "",
      },
    ],
  },

  {
    // The grid module's only floating-point code, and **display/input only** —
    // `gridNearestEdge` decides which edge a click lands on, `gridFindIncenter`
    // where a clue digit is drawn. Neither reaches a description, a generator or
    // a solver, which is the boundary that makes float arithmetic safe here.
    module: "src/engine/board/grid/grid-geometry.ts",
    cases: [
      {
        within: "pointLineDistance",
        why: "perpendicular distance is left as twice the triangle area, so edge length skews which edge a click picks",
        find: "  return det / Math.sqrt(sq(ax - bx) + sq(ay - by));",
        replace: "  return det;",
      },
      {
        within: "gridNearestEdge",
        why: "an edge the click is off the far end of is eligible again",
        find: "    if (a2 >= e2 + b2) continue;",
        replace: "    if (false) continue;",
      },
      {
        within: "gridNearestEdge",
        why: "an edge the click is off the near end of is eligible again",
        find: "    if (b2 >= e2 + a2) continue;",
        replace: "    if (false) continue;",
      },
      {
        within: "gridNearestEdge",
        why: "the half-edge-length cut goes, so a click anywhere off the board still toggles an edge",
        find: "    if (4 * sq(dist) > e2) continue;",
        replace: "    if (false) continue;",
      },
      {
        within: "gridNearestEdge",
        why: "an exact tie goes to the highest-index edge, so a click on a vertex toggles a different one",
        find: "    if (bestEdge === null || dist < bestDistance) {",
        replace: "    if (bestEdge === null || dist <= bestDistance) {",
      },
      {
        within: "gridFindIncenter",
        why: "the incenter is recomputed on every request rather than read from the face",
        find: "  if (f.hasIncenter) return;",
        replace: "  if (false) return;",
      },
      {
        within: "gridFindIncenter",
        why: "the incenter is computed but never marked cached",
        find: "  f.hasIncenter = true;",
        replace: "  f.hasIncenter = false;",
      },
      {
        within: "gridFindIncenter",
        why: "the incenter's x is stored with the C's `(int)(v + 0.5)`, which truncates toward zero and so misplaces a clue digit by up to a unit on the negative coordinates a grid mostly has",
        find: "  f.ix = Math.round(xBest);",
        replace: "  f.ix = Math.trunc(xBest + 0.5);",
      },
      {
        within: "farthestInside",
        why: "a face with no interior point found silently reports the origin instead of failing",
        find: "  if (!(bestDist > 0)) {",
        replace: "  if (false) {",
      },
      {
        within: "pointInFace",
        why: "the crossing test's y interval is open at both ends, so a vertex on the ray is miscounted",
        find: "    if ((y >= ys && y < ye) || (y >= ye && y < ys)) {",
        replace: "    if ((y > ys && y < ye) || (y > ye && y < ys)) {",
      },
      {
        within: "pointInFace",
        why: "the crossing test's denominator is left negative, flipping the inequality on downward edges",
        find: "      if (denom < 0) {\n        num = -num;\n        denom = -denom;\n      }",
        replace:
          "      if (false) {\n        num = -num;\n        denom = -denom;\n      }",
      },
      {
        // EQUIVALENT, and the argument is the classic one for ray casting: the
        // horizontal line through the point crosses a closed polygon an even
        // number of times, so the crossings to the left and the crossings to the
        // right have the *same parity*. Counting either answers the same
        // question. The direction is worth naming in the doc comment — it is how
        // a reader checks the tie handling — but it is not a decision the result
        // depends on.
        within: "pointInFace",
        why: "the ray is cast to the left instead of the right, inverting inside and outside",
        equivalent: true,
        find: "      if ((x - xs) * denom >= (y - ys) * num) inside = !inside;",
        replace: "      if ((x - xs) * denom <= (y - ys) * num) inside = !inside;",
      },
      {
        within: "minSquaredDistanceToBoundary",
        why: "the distance to the boundary takes the furthest corner rather than the nearest",
        find: "    if (mindist > dist) mindist = dist;",
        replace: "    if (mindist < dist) mindist = dist;",
      },
      {
        within: "minSquaredDistanceToBoundary",
        why: "an edge whose perpendicular foot lies outside the segment still counts, understating the room available",
        find: "    if (pde > 0 && pde < ede) {",
        replace: "    if (true) {",
      },
      // The next three are EQUIVALENT for one shared reason, which the module's
      // own doc comment states outright: "a near-singular system yields a wild
      // candidate point, which the point-in-polygon and minimum-distance vetting
      // then discards". Removing a guard turns a *rejected* subset into a `NaN`
      // or infinite candidate, and `pointInFace` answers false for both — every
      // comparison against `NaN` is false, and an infinite x makes the crossing
      // test fire on every edge spanning the point's y, which is an even number
      // of them. So the guards are an economy, not a correctness measure, and
      // they stay because a wild number propagating is worse to debug than a
      // subset skipped. Their being *caught* would mean a candidate now survives
      // vetting, which is the thing worth hearing about.
      {
        within: "solveQuadraticPoints",
        why: "a quadratic with no real root yields NaN candidate points instead of none",
        equivalent: true,
        find: "  if (!(disc >= 0)) return [];",
        replace: "  if (false) return [];",
      },
      {
        within: "solve2x2Matrix",
        why: "a singular 2x2 system is inverted anyway, so three collinear dots yield an infinite candidate",
        equivalent: true,
        find: "  const det = mx[0] * mx[3] - mx[1] * mx[2];\n  if (det === 0) return null;",
        replace:
          "  const det = mx[0] * mx[3] - mx[1] * mx[2];\n  if (false) return null;",
      },
      {
        within: "solve3x3Matrix",
        why: "a singular 3x3 system is inverted anyway, so three parallel edges yield an infinite candidate",
        equivalent: true,
        find: "  if (det === 0) return null;\n\n  const inv = [",
        replace: "  if (false) return null;\n\n  const inv = [",
      },
      {
        within: "farthestInside",
        why: "the 3-subset enumeration never starts at a vertex, so vertex-led candidate points are missed",
        find: "  for (let i = 0; i + 2 < 2 * order; i++) {",
        replace: "  for (let i = 0; i + 2 < order; i++) {",
      },
    ],
  },

  {
    module: "src/engine/board/grid/grid-core.ts",
    cases: [
      {
        within: "makeEdges",
        why: "two faces sharing a dot pair get two edges instead of one shared edge",
        find: "      const found = edgeByDots.get(key);",
        replace: "      const found = undefined;",
      },
      {
        within: "makeEdges",
        why: "the edge dedup key collides, so unrelated dot pairs share an edge",
        find: "      const key = lo * numDots + hi;",
        replace: "      const key = lo + hi;",
      },
      {
        within: "dotRings",
        why: "a dot's degree is counted from one endpoint only, halving its edge list",
        find: "    e.dot1.order++;\n    e.dot2.order++;",
        replace: "    e.dot1.order++;",
      },
      {
        within: "dotRings",
        why: "the anticlockwise walk is dropped, so a boundary dot's face list stays half-empty",
        find: "if (reached < d.order) ringAnticlockwise(d, reached);",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/game-id/dot-runs.ts",
    cases: [
      {
        within: "readDotRuns",
        why: "the open form reads a dot one past the board's last place",
        find: "if (pos >= s) r.fail(DESC_TOO_LONG);",
        replace: "if (pos > s) r.fail(DESC_TOO_LONG);",
      },
      {
        within: "writeDotRuns",
        why: "the open form writes a run's 25s in the case of the dot ending it",
        find: "BASE[closed ? kind : 0]",
        replace: "BASE[kind]",
      },
      {
        within: "writeDotRuns",
        why: "the open form writes the closing letter after its last dot",
        find: "i < (closed ? s + 1 : s)",
        replace: "i < s + 1",
      },
    ],
  },

  {
    module: "src/engine/fill/segments/dots.ts",
    testedVia: "src/engine/fill/desc.ts",
    cases: [
      {
        within: "dots",
        why: "a kind at centers is read over the cells",
        find: "const n = sp[universeOf(deal, seg.dots)].length;",
        replace: "const n = sp.cells.length;",
      },
      {
        within: "dots",
        why: "the segment is read in the closed form whatever it says",
        find: `          v.push(seg.cases[kind]);
        },
        seg.closed ?? true,`,
        replace: `          v.push(seg.cases[kind]);
        },
        true,`,
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/edge-values.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "edgeWordsOf",
        why: "an edge the board fixes open is drawn as a cross",
        find: "shown.fixed[e] !== 0 && held === blank;",
        replace: "shown.fixed[e] !== 0 && held === -1;",
      },
    ],
  },

  {
    module: "src/engine/generate/symmetric.ts",
    cases: [
      {
        within: "opposite",
        why: "a square's image is taken one square off",
        find: "const ox = 2 * (p % s.sx) - x;",
        replace: "const ox = 2 * (p % s.sx) - x + 2;",
      },
      {
        within: "symmetricDivision",
        why: "the first pass is kept, not the wiggliest",
        find: "if (wig > most) {",
        replace: "if (most < 0) {",
      },
      {
        within: "growOrMove",
        why: "a part grows over squares whose images are taken",
        find: "if (images.every((o) => o >= 0 && s.owner[o] < 0)) {",
        replace: "if (images.every((o) => o >= 0)) {",
      },
    ],
  },

  {
    module: "src/engine/fill/divide.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "symmetricParts",
        why: "every square of a symmetric division is put in one part",
        find: "const id = ids.get(centers[c]) ?? ids.size;",
        replace: "const id = 0;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/sites/centers.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts",
    ],
    cases: [
      {
        within: "paintCenter",
        why: "a white dot is drawn black, and a black one white",
        find: "light ? pal.COL_DOT_LIGHT : pal.COL_DOT",
        replace: "light ? pal.COL_DOT : pal.COL_DOT_LIGHT",
      },
      {
        within: "centers",
        why: "a dot is drawn half a square left of its place",
        find: "x: lay.coord(((p % across) + 1) / 2, ts),",
        replace: "x: lay.coord((p % across) / 2, ts),",
      },
      {
        within: "paintCenter",
        why: "a broken dot's rim is drawn in ink",
        find: "err ? COL_ERROR : COL_INK",
        replace: "COL_INK",
      },
      {
        within: "paintCenter",
        why: "a dot a hint step reasons from wears no halo",
        find: "if (haloed) dr.drawCircle(at, r + halo, COL_HINT_OUTLINE, COL_HINT_OUTLINE);",
        replace: "",
      },
      {
        within: "paintCenter",
        why: "the dot a reverse drag picked is ringed as thinly as the others",
        find: "const width = ring === RING_PICKED ? 3 : ring === 0 ? 0 : 1;",
        replace: "const width = ring === 0 ? 0 : 1;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/aims.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "aimStep",
        why: "an arrow is aimed half a square right of its dot",
        find: "(p % across) + 1 - (2 * (c % w) + 1),",
        replace: "(p % across) + 2 - (2 * (c % w) + 1),",
      },
      {
        within: "aimWords",
        why: "an arrow Check & Save found wrong is drawn in ink",
        find: "(wrong.has(c) ? AIM_WRONG : 0) |",
        replace: "0 |",
      },
      {
        within: "paintAim",
        why: "an arrow a drag under way would place is drawn in ink",
        find: "aim & AIM_WRONG ? COL_ERROR : aim & AIM_PREVIEW ? drag : COL_INK,",
        replace: "aim & AIM_WRONG ? COL_ERROR : COL_INK,",
      },
      {
        within: "aimWords",
        why: "a square the dot is the middle of draws an arrow aimed nowhere",
        find: "if (dx === 0 && dy === 0) continue;",
        replace: "",
      },
    ],
  },

  {
    module: "src/engine/fill/edit.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "applyEdit",
        why: "a mark on an answer on the edges may be set past the squares",
        find: 'const mark = edited(board.mark, edit.mark ?? [], "keeps no marks");',
        replace:
          'const mark = edited(Int32Array.from({ length: Math.max(n, board.mark.length) }, (_, c) => board.mark[c] ?? -1), edit.mark ?? [], "keeps no marks");',
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/live-errors.ts",
    testedVia: "src/engine/fill/game.ts",
    cases: [
      {
        within: "errorWords",
        why: "a dot a rule breaks is marked on the square its center's number names",
        find: "    center: centerErrors,\n",
        replace: "    center: discErrors,\n",
      },
    ],
  },
  {
    module: "src/engine/fill/discs.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "discPoint",
        why: "a disc at a point is drawn a square right of it",
        find: "? { x: k % (w + 1), y: Math.floor(k / (w + 1)) }",
        replace: "? { x: (k % (w + 1)) + 1, y: Math.floor(k / (w + 1)) }",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/joints.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "packJoints",
        why: "a square draws a spill over the corner its own line covers, and none elsewhere",
        find: "if (reaches(c, k)) return;",
        replace: "if (!reaches(c, k)) return;",
      },
      {
        within: "packJoints",
        why: "no spill is packed, so a joint is pinched where its tiles meet",
        find: "joints.add(c, spill << (2 * k));",
        replace: "joints.add(c, 0);",
      },
    ],
  },

  {
    module: "src/engine/fill/render/sites/discs.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "discs",
        why: "the number a hint reads keeps the board's ink",
        find: "const ink = err ? COL_ERROR : lit ? COL_HINT_OUTLINE : COL_INK;",
        replace: "const ink = err ? COL_ERROR : COL_INK;",
      },
      {
        within: "discs",
        why: "a point's lone digit is drawn at the small size a signed number needs",
        find: "sign === null && text.length === 1 ? Math.floor(ts / 2) : r",
        replace: "r",
      },
    ],
  },

  {
    module: "src/engine/fill/render/geometry.ts",
    testedVia: [
      "src/engine/fill/render.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "rimOf",
        why: "a board with numbers on its rim has no room round it",
        find: "const disc = (ts: number): number => (pointed ? Math.floor(ts / 3) + 1 : 0);",
        replace: "const disc = (_ts: number): number => 0;",
      },
    ],
  },

  {
    module: "src/engine/fill/text-format.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "withDiscClues",
        why: "a number at a point is printed a place right of it",
        find: "if (t !== null) chars[4 * x] = t;",
        replace: "if (t !== null) chars[4 * x + 1] = t;",
      },
    ],
  },

  {
    module: "src/engine/render/pieces/diagonal.ts",
    testedVia: [
      "src/engine/render/pieces/index.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "diagonal",
        why: "a line a rule breaks keeps the board's ink",
        find: "const color = error ? COL_ERROR : slot[0];",
        replace: "const color = slot[0];",
      },
    ],
  },

  {
    module: "src/engine/fill/render/layers/piece.ts",
    testedVia: [
      "src/engine/fill/render/tile.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    ],
    cases: [
      {
        within: "slotsOf",
        why: "a faded line is drawn in the board's ink",
        find: "if (faded) return slot.map(() => pal.COL_HIGHLIGHT_PAINT + highlight);",
        replace: "if (faded) return slot;",
      },
    ],
  },

  {
    module: "src/engine/fill/buttons/buttons.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
      "src/generated/engine/testing/fixtures/flagging/flagging.compiled.ts",
    ],
    cases: [
      {
        within: "valueVerbs",
        why: "a punctuation key places nothing",
        find: ": /[A-Z]/.test(k) ? letterKey(k) : symbolKey(k);",
        replace: ': letterKey(k === "/" ? "Q" : k);',
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/lines.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "straight",
        why: "a line of points stops at its second",
        find: "out.push(y * pw + x);",
        replace: "if (out.length < 2) out.push(y * pw + x);",
      },
    ],
  },
  {
    module: "src/engine/fill/solving.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "marksOf",
        why: "a mark on the edges starts with no meaning, so no strike is one",
        find: "marks.edgeCands.fill(module.edgeMarkValues);",
        replace: "marks.edgeCands.fill(0);",
      },
    ],
  },
  {
    module: "src/engine/fill/hint/tie-steps.ts",
    cases: [
      {
        within: "placeTies",
        why: "a tie cited after a square it speaks of is filled is asked late all the same",
        find: "at = tie.tick;",
        replace: "at = at + 0;",
      },
      {
        within: "placeTies",
        why: "a tie is asked after the tie its sentence cites",
        find: "for (const e of tie.cites) cite(e, at);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/lines.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "path",
        why: "a way between two squares crosses a side that is not one of the set",
        find: "if (from.has(q) || !open.has(e)) return;",
        replace: "if (from.has(q)) return;",
      },
    ],
  },
  {
    module: "src/engine/fill/ties/draw.ts",
    testedVia: "src/generated/engine/testing/fixtures/leaning/leaning.compiled.ts",
    cases: [
      {
        within: "packTies",
        why: "a tie a step reasons from is drawn as any other",
        find: "outlined.has(e) ? CITED : PLAYER",
        replace: "PLAYER",
      },
    ],
  },
  {
    module: "src/engine/generate/paths.ts",
    cases: [
      {
        within: "touches",
        why: "a path may run back beside itself",
        find: "return true;\n    }\n  return false;",
        replace: "return false;\n    }\n  return false;",
      },
      {
        within: "growTour",
        why: "a path stalled short of a square is taken as laid",
        find: "return line.length === n ? line : null;",
        replace: "return line;",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/paths.ts",
    testedVia: "src/engine/fill/deal.ts",
    cases: [
      {
        within: "dealPaths",
        why: "the board is stripped at the lowest tier alone",
        find: "for (const tier of laid.tiers(p.diff)) laid.strip(finishesAt(laid, tier));",
        replace: "laid.strip(finishesAt(laid, 0));",
      },
      {
        within: "singlePath",
        why: "a wall the board can do without is left on it",
        find: "if (!keeps()) up.add(e);",
        replace: "up.add(e);",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/wall-runs.ts",
    testedVia: "src/engine/fill/desc.ts",
    cases: [
      {
        within: "listed",
        why: "the list takes the edges between the rows from the wrong squares",
        find: "out.push(sp.edgeOf(y * w + x, (y + 1) * w + x));",
        replace:
          "out.push(sp.edgeOf(y * w + x, y * w + x + 1 - (x + 1 === w ? 1 : 0)));",
      },
    ],
  },
  {
    module: "src/engine/fill/render/layers/edge-values.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "outerSides",
        why: "a line leaving the board is not drawn to its edge",
        find: "out[cell] |= line << (EDGE_VALUE_BITS * side);",
        replace: "out[cell] |= 0;",
      },
      {
        within: "paintEdgeValues",
        why: "a cited side the board blocks is drawn as a line it tries",
        find: "paintBar(f, d);",
        replace: "tried?.painter.thin?.(f.dr, f.tile, d, COL_HINT_OUTLINE);",
      },
    ],
  },
  {
    module: "src/engine/render/path-arrow.ts",
    cases: [
      {
        within: "nearestOnLine",
        why: "an arrow onto a thread goes to its first point, not the nearest",
        find: "if (distance(q, p) < distance(best, p)) best = q;",
        replace: "",
      },
      {
        within: "reach",
        why: "an arrow onto a thread stops at its middle, not its edge",
        find: 'if ("stroke" in o) return o.stroke.width / 2;',
        replace: 'if ("stroke" in o) return 0;',
      },
      {
        within: "connection",
        why: "an arrow is drawn between two sprites that overlap",
        find: "if (end - start < 1) return null;",
        replace: "",
      },
      {
        within: "anchors",
        why: "an arrow is drawn between two threads that cross",
        find: "if (segmentsTouch(p[i - 1], p[i], q[j - 1], q[j])) return null;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/render/pieces/edge-value.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "partnerOf",
        why: "a square's two sides of track are drawn as two ends",
        find: "return others.length === 1 ? others[0] : null;",
        replace: "return null;",
      },
    ],
  },
  {
    module: "src/engine/fill/render/sites/line-clues.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "lineClues",
        why: "a line's number stays past its end, over the exits",
        find: "const before = row ? cx.ends?.rows === 4 : cx.ends?.columns === 2;",
        replace: "const before = false;",
      },
    ],
  },
  {
    module: "src/engine/fill/render/layers/loop-wave.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "loopOrder",
        why: "the win runs round a loop where the line has two ends",
        find: "if (from !== undefined) return stepsFrom(from, links, b.w * b.h);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/exits.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "exitsOn",
        why: "the column's exit is lettered before the row's",
        find: "column(p) - column(q) ||",
        replace: "column(q) - column(p) ||",
      },
    ],
  },
  {
    module: "src/engine/fill/render/tile-words.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "givenAt",
        why: "a square dealt its sides is not drawn lifted",
        find: "(lifts !== null && lifts.valueAt[i] >= 0)",
        replace: "false",
      },
    ],
  },

  {
    module: "src/engine/fill/segments/numbers.ts",
    testedVia: [
      "src/engine/fill/desc.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "endAt",
        why: "a column's mark is put at its other end",
        find: "cell: ends.columns === 1 ? x : (h - 1) * w + x,",
        replace: "cell: x,",
      },
      {
        within: "numbers",
        why: "a marked line is written without its sign",
        find: "out += seg.ends.sign;",
        replace: "out += '';",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/stream.ts",
    testedVia: [
      "src/engine/fill/desc.ts",
      "src/generated/engine/testing/fixtures/laying/laying.compiled.ts",
    ],
    cases: [
      {
        within: "numberTextOf",
        why: "a number past 9 is written as two characters, not its letter",
        find: "write: n2cUpper,",
        replace: "write: String,",
      },
    ],
  },
  {
    module: "src/engine/fill/trace/input.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/flowing/flowing.compiled.ts",
    ],
    cases: [
      {
        within: "edgeValues",
        why: "a line that runs one way is drawn one way whatever way the drag went",
        find: "return back;",
        replace: "return primary;",
      },
      {
        within: "edgeValues",
        why: "every line is read as running from its edge's first square",
        find: "sp.edgeEnds[2 * e + (v === back ? 1 : 0)],",
        replace: "sp.edgeEnds[2 * e],",
      },
    ],
  },
  {
    module: "src/engine/render/pieces/edge-value.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/flowing/flowing.compiled.ts",
      "src/engine/fill/game.ts",
    ],
    cases: [
      {
        within: "runsOut",
        why: "an arrow points back along its line on two sides",
        find: "forth === (d === 1 || d === 2);",
        replace: "forth === (d === 3 || d === 2);",
      },
    ],
  },
  {
    module: "src/engine/solve/spelled.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts"],
    cases: [
      {
        within: "spelledTrails",
        why: "a trail's places count from 0, so its first square reads as off it",
        find: "places[c] = i + 1;",
        replace: "places[c] = i;",
      },
      {
        within: "spelledWords",
        why: "a word two trails spell is said twice, and counted twice",
        find: "[...new Set(words)].sort()",
        replace: "words.sort()",
      },
    ],
  },
  {
    module: "src/engine/generate/word-list/lay.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts"],
    cases: [
      {
        within: "layWords",
        why: "letters counted from 0, so a word reads shifted by one",
        find: "words[j].charCodeAt(k) - 96;",
        replace: "words[j].charCodeAt(k) - 97;",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/words.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts"],
    cases: [
      {
        within: "repeated",
        why: "a length is written once however many words have it",
        find: "new Array<number>(counts[i]).fill(v)",
        replace: "[v]",
      },
      {
        within: "letterRuns",
        why: "a dark run at the board's end is left off",
        find: "return dark > 0 ? out + String(dark) : out;",
        replace: "return out;",
      },
    ],
  },
  {
    module: "src/engine/fill/word-panel.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts"],
    cases: [
      {
        within: "squaresOfWord",
        why: "a pick lights every trail that still fits, whatever it spells",
        find: ".filter((k) => words[k] === word)",
        replace: ".filter(() => word !== null)",
      },
      {
        within: "wordPanel",
        why: "the dictionary reads an empty board, so a cross rules nothing out",
        find: "const fits = new Set(fitting(module, b).map((k) => words[k]));",
        replace:
          "const fits = new Set(fitting(module, { ...b, values: b.values.map(() => 0) }).map((k) => words[k]));",
      },
    ],
  },
  {
    module: "src/engine/fill/record-boxes.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts"],
    cases: [
      {
        within: "isPiece",
        why: "a word is read off a line running either way",
        find: "!lined(e) || !runs(e, squares[k])",
        replace: "!lined(e)",
      },
      {
        within: "isPiece",
        why: "a word inside a longer piece of line fills a box",
        find: "return count === squares.length - 1;",
        replace: "return true;",
      },
      {
        within: "filledSlots",
        why: "the boxes are filled out of reading order",
        find: "sort(([a], [b]) => a - b)",
        replace: "sort(([a], [b]) => b - a)",
      },
    ],
  },
  {
    module: "src/engine/fill/hint/described-firing-hint.ts",
    testedVia: "src/generated/engine/testing/fixtures/spelling/spelling.compiled.ts",
    cases: [
      {
        within: "spelled",
        why: "a step's words are not the reference aid's keys, so none is marked",
        find: "w.toLowerCase(),",
        replace: "w,",
      },
    ],
  },
  {
    module: "src/engine/fill/hubs/input.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "hubsInput",
        why: "a press marks an edge a line crosses",
        find: "if (x >= 0 && isLineValue(play, b.values[x])) return null;",
        replace: "",
      },
      {
        within: "hubsInput",
        why: "a hub takes a line past its number",
        find: "if (v === primary && !lineFits(module, b, e)) return null;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/hubs/hubs.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "hubsOf",
        why: "a spoke a line crosses is shown open",
        find: "|| (x >= 0 && lined(x))",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/hubs/draw.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "hubColors",
        why: "a hub with all its lines is not lifted",
        find: "p.satisfied && lines === hubs.numbers[i]",
        replace: "false",
      },
      {
        within: "errorsOf",
        why: "a group closed off has no red rim",
        find: "else rim[sp.edgeEnds[2 * e]] = rim[sp.edgeEnds[2 * e + 1]] = 1;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/gaps.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/skirting/skirting.compiled.ts",
    ],
    cases: [
      {
        within: "clues",
        why: "a clue is dealt with a number that is not true",
        find: "at.map((c) => this.valueAt(c, this.way[c]) ?? 0),",
        replace: "at.map(() => 0),",
      },
      {
        within: "thin",
        why: "no clue the board can do without is taken off",
        find: "if (now <= shown && this.left() === 0) shown = now;",
        replace: "if (this.left() === 0) shown = now;",
      },
    ],
  },
  {
    module: "src/engine/fill/squares/trace.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/skirting/skirting.compiled.ts",
    ],
    cases: [
      {
        within: "squareMarks",
        why: "a square with an arrow is marked",
        find: "if (holdsArrow(module, b, i)) return null;",
        replace: "",
      },
      {
        within: "squareMarks",
        why: "a square a line runs to is shaded",
        find: "(v) => v !== none || !holdsLine(module, b, i),",
        replace: "() => true,",
      },
      {
        within: "squareMarks",
        why: "a right drag from a line's square marks that square, unseen",
        find: "lined(b, i) ? null :",
        replace: "false ? null :",
      },
      {
        within: "squareMarks",
        why: "a right drag marks a square not like its first",
        find: "squareSlot.of(b)[i]),\n    drag",
        replace: "0),\n    drag",
      },
    ],
  },
  {
    module: "src/engine/generate/gapped-loop.ts",
    cases: [
      {
        within: "foldBlock",
        why: "a fold parts the loop in two",
        find: "if (drawn === 0 || drawn === 4 || (drawn === 2 && top === bottom)) return false;",
        replace: "if (drawn === 0 || drawn === 4) return false;",
      },
      {
        within: "misfit",
        why: "gaps side by side weigh nothing",
        find: "PAIR_WEIGHT * Math.max(",
        replace: "0 * Math.max(",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/thinned.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "thin",
        why: "the last line of a hub is thinned away",
        find: "if (ends(e).some((c) => degree[c] === 1)) continue;",
        replace: "",
      },
      {
        within: "dealThinned",
        why: "a line comes off a board that then has several answers",
        find: "return module.isAnswer(g, sp, clues, cx.variations) && finishes(clues, p.diff);",
        replace: "return true;",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/cells.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "cells",
        why: "a blocked square is read as a square with no number alone",
        find: "marked[i].push(c);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/edge-target.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "kingElement",
        why: "a diagonal's point names the edge beside it",
        find: "return sp.edgeOf(y * sp.w + x, ty * sp.w + tx);",
        replace: "return sp.edgeOf(y * sp.w + x, y * sp.w + tx);",
      },
    ],
  },
  {
    module: "src/engine/solve/described-rules.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts",
    ],
    cases: [
      {
        within: "linesHeld",
        why: "an edge a line crosses is left open",
        find: "(x >= 0 && isLine(values[x])) ||",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/spans.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "linesBetween",
        why: "two islands side by side are joined by a line",
        find: "if (k >= run || k < 2) continue;",
        replace: "if (k >= run) continue;",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/spans.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "spanReading",
        why: "a line across a line drawn may still be drawn",
        find: "crossedByDrawn(spans, board, span) ||",
        replace: "",
      },
      {
        within: "spanReading",
        why: "an island marked done takes more lines",
        find: "lockedAt(play, board, span.a) ||",
        replace: "",
      },
      {
        within: "spanReading",
        why: "a line takes more than its island still needs",
        find: "lo + wants[span.a], ",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "wrongSpans",
        why: "a limit under the answer is no mistake",
        find: "|| limitOn(board, span, most) < needed",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "clearMistakes",
        why: "an island a cleared line leaves short stays marked done",
        find: '...wrong.filter((m) => m.kind !== "value")',
        replace: '...mistakes.filter((m) => m.kind !== "value")',
      },
    ],
  },
  {
    module: "src/engine/fill/spans/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "fillSpans",
        why: "Solve keeps a limit of the player's",
        find: "if (limits[e]) limit.push(e, 0);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/generate/islands.ts",
    cases: [
      {
        within: "lineEnd",
        why: "a new island is placed right beside another",
        find: "if (isIsland(nx + dy, ny + dx) || isIsland(nx - dy, ny - dx)) return null;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/generate/islands.ts",
    cases: [
      {
        within: "growIslands",
        why: "a board with no island along an edge is kept",
        find: "!edged.every(Boolean)",
        replace: "false",
      },
    ],
  },
  {
    module: "src/engine/fill/turning/deal.ts",
    testedVia: ["src/generated/engine/testing/fixtures/turning/turning.compiled.ts"],
    cases: [
      {
        within: "network",
        why: "a tree the ladder cannot settle is dealt as it is grown",
        find: "all: all && isAnswerOf(module, board, marks.grid)",
        replace: "all: possible",
      },
      {
        within: "drawTurned",
        why: "the pieces are dealt as the answer turns them",
        find: "scrambleTurns(tiles, w, h, rs);",
        replace: "",
      },
      {
        within: "drawTurned",
        why: "no wall is drawn, whatever share is asked",
        find: "placeBarriers(barriers, candidates, w, h, rate, rs);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/turning/draw.ts",
    testedVia: ["src/generated/engine/testing/fixtures/turning/turning.compiled.ts"],
    cases: [
      {
        within: "wiresInError",
        why: "the preference leaves loops through unlocked squares showing",
        find: "if (loops)",
        replace: "if (true)",
      },
      {
        within: "turnAnimLength",
        why: "undoing a turn does not spin it back",
        find: "turnedOf(dir === -1 ? a : b)",
        replace: "turnedOf(b)",
      },
    ],
  },
  {
    module: "src/engine/fill/turning/input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/turning/turning.compiled.ts"],
    cases: [
      {
        within: "noteEdge",
        why: "a wall and the grid's edge take a note",
        find: "wallsOf(module, b)[i] & dir",
        replace: "false",
      },
      {
        within: "jumble",
        why: "a jumble turns a locked square",
        find: "if (lockedAt(b, i)) continue;",
        replace: "",
      },
      {
        within: "moveView",
        why: "a board that does not wrap scrolls",
        find: "if (shift && !wraps) return null;",
        replace: "",
      },
      {
        within: "gestureOf",
        why: "a hint's lock is gestured as if notes mode were off",
        find: "notesOn: ui.notes?.on ?? false,",
        replace: "notesOn: false,",
      },
    ],
  },
  {
    module: "src/engine/fill/turning/turning.ts",
    testedVia: ["src/generated/engine/testing/fixtures/turning/turning.compiled.ts"],
    cases: [
      {
        within: "wallsOf",
        why: "a grid that does not wrap has no edge wall",
        find: "if (e < 0 || walled.has(e)) out[i] |= d;",
        replace: "if (walled.has(e)) out[i] |= d;",
      },
      {
        within: "recordedValues",
        why: "a note outranks a lock",
        find: "if (out[e] === 0) out[e] = b.values[e];",
        replace: "out[e] = b.values[e] || out[e];",
      },
      {
        within: "nextToReveal",
        why: "a square turned right is revealed before one turned wrong",
        find: "open.find((i) => (tiles[i] & 0xf) !== solution[i]) ?? open[0]",
        replace: "open[0]",
      },
    ],
  },
  {
    module: "src/engine/fill/turning/hint.ts",
    testedVia: ["src/generated/engine/testing/fixtures/turning/turning.compiled.ts"],
    cases: [
      {
        within: "tellStep",
        why: "the turn's lock is no leg of its journey",
        find: "turned,\n    );",
        replace: "false,\n    );",
      },
      {
        within: "turnTrack",
        why: "a turn made another way drops the plan",
        find: 'return "onTrack";',
        replace: 'return "off";',
      },
    ],
  },
  {
    module: "src/engine/fill/spans/input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "release",
        why: "a line past its limit is not taken off",
        find: "drawn >= limit ? 0 : drawn + 1",
        replace: "drawn + 1",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "lowered",
        why: "a limit goes under the lines drawn",
        find: "Math.max(drawn, 1)",
        replace: "1",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "release",
        why: "a marked island's lines are still changed",
        find: "if (locked(cx, b, span)) return null;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/draw.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "islandLook",
        why: "a satisfied island is lifted against the preference",
        find: "spansUi.of(ui).satisfied && ",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/draw.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "lineLook",
        why: "a limit is not written",
        find: "limit: limit > 0 && limit < most ? limit : 0,",
        replace: "limit: 0,",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/hint.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "targetsOf",
        why: "a step asks for no line",
        find: "const lines = fewest(now) > fewest(was) ? fewest(now) : null;",
        replace: "const lines = null;",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/hint.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "toward",
        why: "a line drawn against the step is followed",
        find: "if (want === null) return false;",
        replace: "if (want === null) continue;",
      },
    ],
  },
  {
    module: "src/engine/fill/game-id.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "unreachedRefusal",
        why: "a board the description says is never dealt is dealt",
        find: "u.tiers.includes(p.diff) &&",
        replace: "u.tiers.includes(-1) &&",
      },
    ],
  },
  {
    module: "src/engine/fill/spans/draw.ts",
    testedVia: ["src/generated/engine/testing/fixtures/spanning/spanning.compiled.ts"],
    cases: [
      {
        within: "drawOpen",
        why: "the line a step asks about is not ringed",
        find: "if (look === null || !look.ringed) continue;",
        replace: "if (look === null || !look.locked) continue;",
      },
    ],
  },
  {
    module: "src/engine/fill/follow/follow.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/stringing/stringing.compiled.ts",
    ],
    cases: [
      {
        within: "settleFollow",
        why: "a number is not linked to the next one its arrow reaches",
        find: "if (d === 0) continue;",
        replace: "continue;",
      },
    ],
  },
  {
    module: "src/engine/fill/follow/input.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/stringing/stringing.compiled.ts",
    ],
    cases: [
      {
        within: "droppedOn",
        why: "a right drag off the board takes one square's links alone",
        find: "before ? [from] : setMates(board, from)",
        replace: "[from]",
      },
    ],
  },
  // The lines drawn on a board numbered along one path, and its input.
  {
    module: "src/engine/fill/sequence/sequence.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "cleanLines",
        why: "a line stays between two numbers",
        find: "if (numberAt(values, f, p) !== 0) setLine(joins, size, c, p, false);",
        replace: "if (p < 0) setLine(joins, size, c, p, false);",
      },
      {
        within: "numberAlongLines",
        why: "a line out of a number forces nothing",
        find: "values[p] = other;\n        placed = true;",
        replace: "placed = false;",
      },
      {
        within: "lineOffers",
        why: "a line's end offers only what counts on",
        find: "if (m < 1 || m > f.last || at[m] !== NOWHERE) return PAST_END;",
        replace: "if (m < 1 || m > f.last) return PAST_END;",
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/selection.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "seek",
        why: "a number with neither neighbor offers none",
        find: "s.dir = hasNext && hasPrev ? 0 : hasNext ? -1 : 1;",
        replace: "s.dir = hasNext || hasPrev ? 0 : 1;",
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "pressedAgain",
        why: "a press on a square tapped again goes no further round",
        find: "if (cycle?.cell !== i || read.values[cycle.anchor] !== cycle.n) return null;",
        replace: "if (cycle?.cell !== -2) return null;",
      },
      {
        within: "placeTyped",
        why: "a typed number is dropped by what comes next",
        find: "return { set: [c, typed] };",
        replace: "return UI_UPDATE;",
      },
      {
        within: "alongArrow",
        why: "a drag off an arrow's line drops nothing",
        find: "return t > 0 &&",
        replace: "return t > 99 &&",
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/hint.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "followRun",
        why: "a run the plan began is not carried on",
        find: "if (!run || run.lo === run.hi) return [];",
        replace: "return [];",
      },
      {
        within: "keepSequenceTrack",
        why: "a run placed a number at a time is taken as off the plan",
        find: 'return "onTrack";',
        replace: 'return "off";',
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/runs.ts",
    testedVia: "src/engine/fill/sequence/hint.ts",
    cases: [
      {
        within: "runRoutes",
        why: "a route need not reach the run's far end",
        find: "return !far || stepDistance(f, c, far.cell) <= len - k;",
        replace: "return true;",
      },
    ],
  },
  {
    module: "src/engine/fill/sequence/hint-marks.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "sequenceHintMarks",
        why: "a whole run's route is not ringed",
        find: "for (const c of route) if (values[c] === 0) hinted[c] |= HINT_RING;",
        replace: "",
      },
    ],
  },
  // A flag of the deal's in the hide, and a board of an outline a setting gives.
  {
    module: "src/engine/fill/deal/context.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "dealContext",
        why: "a flag of the deal's reads as off in the hide's formulas",
        find: "sizes[s.id] = dealOn(s, p) ? 1 : 0;",
        replace: "sizes[s.id] = 0;",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/hide.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "keptOf",
        why: "a kept clue's orbit is hidden while it stays",
        find: "for (const j of orbitClues(cx, list, i) ?? []) out.add(j);",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/game-id/settings/settings.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "symmetryOf",
        why: "a flag's symmetry holds while it is off",
        find: 'return settingOf(deal, p, id) === 1 ? s.symmetry : "none";',
        replace: "return s.symmetry;",
      },
    ],
  },
  {
    module: "src/engine/fill/game-id.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "turnedParams",
        why: "a hexagon is turned on its side",
        find: "turnsOver(outlineOn(outline, sizesOf(p), variationsOf(p)).shape)",
        replace: "outlineOn(outline, sizesOf(p), variationsOf(p)).rim !== null",
      },
    ],
  },
  {
    module: "src/engine/fill/game-id.ts",
    testedVia: ["src/generated/engine/testing/fixtures/winding/winding.compiled.ts"],
    cases: [
      {
        within: "fillParams",
        why: "a refusal by measure does not name the ruleset",
        find: '.map((s) => s.choices[choiceOf(s, p)]?.name ?? "")',
        replace: '.map(() => "")',
      },
    ],
  },
  {
    module: "src/engine/fill/tessellation.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "writeTiling",
        why: "an ID leaves out the patch its clues are on",
        find: "gridDesc === null ? clues :",
        replace: "true ? clues :",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/draw.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "drawPhases",
        why: "the preference hides no ruled-out edge",
        find: "color === COL_RULED_OUT && !ruledOut",
        replace: "false",
      },
      {
        within: "drawOverNotes",
        why: "a wrong ruled-out edge is left uncrossed",
        find: "if (b.values[e] !== 0 && !scene.lined(e))",
        replace: "if (false)",
      },
      {
        within: "tilingText",
        why: "a tiling with no layout in characters is printed anyway",
        find: "if (!isSquareLattice(g)) return null;",
        replace: "if (g.numFaces === 0) return null;",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/state.ts",
    testedVia: [
      "src/engine/fill/tessellating.test.ts",
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "tilingState",
        why: "the ladder never reads a corner note",
        find: "if (mask !== 0) marks.edgeCands[a] &= mask;",
        replace: "if (mask === 0) marks.edgeCands[a] &= 7;",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/aid.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "followed",
        why: "a follow runs on where a dot has two ways",
        find: "if (ways.length !== 1 || values[next.index] !== held) break;",
        replace: "if (ways.length === 0 || values[next.index] !== held) break;",
      },
      {
        within: "settled",
        why: "a dot short of its lines is ruled out",
        find: "!== full) return;",
        replace: "> full) return;",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/walk.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "boundOf",
        why: "two edges beside each other are never counted as one",
        find: "i += 2;",
        replace: "i++;",
      },
      {
        within: "citing",
        why: "a corner's count cites no corner it was taken over",
        find: "for (const a of witness.corners) bits.push([a, bound]);",
        replace: "",
      },
      {
        within: "closedHolds",
        why: "a cross the closed loop decides is not one the walk holds",
        find: "return closed;",
        replace: "return false;",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/hint.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "refreshLines",
        why: "a step half taken still rings the edge already set",
        find: 'role !== "ring" || kind !== ASKED_EDGE.name || kept.has(key),',
        replace: "true,",
      },
      {
        within: "tilingHint",
        why: "a press turning the step's note leaves the hint",
        find: 'return got[1] !== 0 && (got[1] & ~mask) === 0 ? "completed" : "onTrack";',
        replace: 'return got[1] !== 0 && (got[1] & ~mask) === 0 ? "completed" : "off";',
      },
      {
        within: "journey",
        why: "a step's notes are not a journey leading to it",
        find: "pl.steps[k].continuesPrevious = true;",
        replace: "pl.steps[k].continuesPrevious = false;",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/notes.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "cornerArc",
        why: "a corner is read the wrong way round its dot",
        find: "sweep: inCorner ? up : up - TAU",
        replace: "sweep: inCorner ? up - TAU : up",
      },
      {
        within: "movedTo",
        why: "a release far from its press is still a tap",
        find: "dragLeft(drag, p.x, p.y, ts / 2);",
        replace: "",
      },
      {
        within: "stepped",
        why: "the right button goes the left's way",
        find: "button === RIGHT_BUTTON ? -1 : 0",
        replace: "button === RIGHT_BUTTON ? 1 : 0",
      },
    ],
  },
  {
    module: "src/engine/fill/tiling/input.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "tilingInput",
        why: "Shift+arrow walks instead of aiming",
        find: "isCursorMove(button) && raw & MOD_SHFT",
        replace: "false",
      },
      {
        within: "tilingInput",
        why: "a hover over an empty edge lights it",
        find: "e !== null && isLineValue(play, b.values[e]) ? e : -1",
        replace: "e !== null ? e : -1",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/patches.ts",
    cases: [
      {
        within: "dealOnPatches",
        why: "a patch that runs out of boards ends the deal",
        find: "if (!varies || !(e instanceof RetryLimitExceeded)) throw e;",
        replace: "throw e;",
      },
      {
        within: "dealOnPatches",
        why: "an aperiodic patch is given no bound of its own",
        find: "deal(patch.grid, varies ? PATCH_BOARDS : undefined)",
        replace: "deal(patch.grid, undefined)",
      },
    ],
  },
  {
    module: "src/engine/generate/patch.ts",
    cases: [
      {
        within: "drawPatch",
        why: "a patch far under its size is taken",
        find: "2 * grid.numFaces > usualFaces(w, h)",
        replace: "true",
      },
    ],
  },
  {
    module: "src/engine/game-id/settings/bounds.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
      "src/generated/engine/testing/fixtures/doubling/doubling.compiled.ts",
    ],
    cases: [
      {
        within: "beyond",
        why: "a one-sided bound reads the sides swapped",
        find: "const n = m.of(p.w, p.h);",
        replace: "const n = m.of(p.h, p.w);",
      },
      {
        within: "tierless",
        why: "a bound on one tier holds of every tier",
        find: "tier === p.diff && ",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/game-id.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "fillParams",
        why: "a tiling's refusal leaves out which tiling",
        find: "deal.tiling === undefined ? [] : [tilingChoice(deal, p).name]",
        replace: "[]",
      },
    ],
  },
  {
    module: "src/engine/fill/deal.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "dealBoard",
        why: "a patch counts a draw its tier cannot finish against its boards",
        find: "if (short === null) attempt();",
        replace: "attempt();",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/hide.ts",
    testedVia: [
      "src/generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts",
    ],
    cases: [
      {
        within: "hiddenFrom",
        why: "a tiling is hidden from at the lowest tier first",
        find: 'const askedFirst = cx.tiling !== undefined || cx.deal.hideFrom === "askedTier";',
        replace: 'const askedFirst = cx.deal.hideFrom === "askedTier";',
      },
    ],
  },
  {
    module: "src/engine/game-id/board-menu.ts",
    cases: [
      {
        within: "presetBoards",
        why: "the rarer boards are left off the menu",
        find: "...(menu.more === undefined ? {} : { more: menu.more.map(paramsOf) }),",
        replace: "",
      },
      {
        within: "presetBoards",
        why: "every board is offered as the first is",
        find: "offers.get(encode(p, true))",
        replace: "offers.get(encode(boards[0], true))",
      },
      {
        within: "startParams",
        why: "a menu's board loses the tier it names",
        find: "const { w, h, diff = 0, variations = [] } = board;",
        replace: "const { w, h, variations = [] } = board; const diff = 0;",
      },
    ],
  },
  {
    module: "src/engine/fill/segments/held.ts",
    testedVia: [
      "src/engine/fill/desc.ts",
      "src/generated/engine/testing/fixtures/seeking/seeking.compiled.ts",
    ],
    cases: [
      {
        within: "places",
        why: "a desc holding one stone twice loads as holding it once",
        find: "if (answer[c] === of) r.fail(DESC_REPEATED);",
        replace: "if (answer[c] === of) continue;",
      },
      {
        within: "places",
        why: "a desc of another size is read as this board's",
        find: "if (bytes[0] !== sp.w || bytes[1] !== sp.h) r.fail(DESC_MALFORMED);",
        replace: "if (bytes[0] !== sp.w) r.fail(DESC_MALFORMED);",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/mend-held.ts",
    testedVia: [
      "src/engine/fill/first-deal.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "mendedAnswer",
        why: "the answer is kept as drawn, unmended",
        find: "if (stopped === null) {",
        replace:
          "if (stopped === null || draws > 0) {\n        if (stopped !== null) return answer;",
      },
      {
        within: "mendedAnswer",
        why: "an answer finished only with what an earlier one opened is kept",
        find: "if (had === null) return answer;",
        replace: "return answer;",
      },
    ],
  },
  {
    module: "src/engine/fill/first-deal.ts",
    testedVia: [
      "src/engine/fill/edit.ts",
      "src/engine/fill/new-state.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "dealRound",
        why: "the ladder that judges a deal reads the player's marks",
        find: "openedRound(module, { ...board, values: board.values.map(() => 0) }, g, c),",
        replace: "openedRound(module, board, g, c),",
      },
      {
        within: "openedRound",
        why: "an answer is taken whose first probe opens no neighbor",
        find: "opened.dead === null && probedList(probed, opened).valueAt[c] === probed.floods",
        replace: "opened.dead === null",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/probe.ts",
    testedVia: [
      "src/engine/fill/edit.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "openCells",
        why: "a square whose answer is not the opened value opens anyway",
        find: "if (held[c] !== opens) dead.push(c);",
        replace: "if (held[c] === -2) dead.push(c);",
      },
      {
        within: "openCells",
        why: "a chord past a wrong mark opens its safe squares",
        find: "if (dead.length > 0) return { ...board, dead };",
        replace: "if (dead.length < 0) return { ...board, dead };",
      },
      {
        within: "chord",
        why: "a number chords before its marks number its count",
        find: "if (count !== probedList(probed, board).valueAt[c]) return null;",
        replace: "if (count > probedList(probed, board).valueAt[c]) return null;",
      },
      {
        within: "openCells",
        why: "a clue of none opens its own square alone",
        find: "if (value === probed.floods)",
        replace: "if (value === -2)",
      },
      {
        within: "openCells",
        why: "the squares left are not marked once every safe one is open",
        find: "values[c] = d;",
        replace: "void d;",
      },
      {
        within: "probeSlots",
        why: "a beam is revealed where it went in and not where it came out",
        find: "if (probed.twins !== undefined && value < sp.slots.length) reveal(value);",
        replace:
          "if (probed.twins === undefined && value < sp.slots.length) reveal(value);",
      },
      {
        within: "probedText",
        why: "each end of a beam is counted as a pair of its own",
        find: "if (b === a || b >= list.byAt.length || list.byAt[b] < k) continue;",
        replace: "if (b === a || b >= list.byAt.length) continue;",
      },
    ],
  },
  {
    module: "src/engine/fill/params/range.ts",
    testedVia: [
      "src/engine/fill/params/settings.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
    ],
    cases: [
      {
        within: "rangeRefusal",
        why: "a board is dealt with more than its squares hold",
        find: 'if (s.under === "area" && (full ? high : low) >= area)',
        replace: 'if (s.under === "area" && low >= area)',
      },
      {
        within: "rangeText",
        why: "a range is shown by its fewest alone",
        find: "return low === high ? String(low) : `${low}-${high}`;",
        replace: "return low <= high ? String(low) : `${low}-${high}`;",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/check.ts",
    testedVia: [
      "src/engine/fill/edit.ts",
      "src/engine/fill/game.ts",
      "src/engine/fill/probe/input.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
    ],
    cases: [
      {
        within: "checkBoard",
        why: "a claim a revealed beam refutes is shown one the player had not seen",
        find: "if (theirs.valueAt[s] !== at) contradicted.push(s);",
        replace: "if (theirs.valueAt[s] === at) contradicted.push(s);",
      },
      {
        within: "checkBoard",
        why: "a claim no revealed beam refutes is taken for the answer",
        find: "} else if (answers.valueAt[s] !== theirs.valueAt[s]) telling.push(s);",
        replace: "} else if (answers.valueAt[s] === -2) telling.push(s);",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/input.ts",
    testedVia: ["src/engine/fill/buttons/buttons.ts", "src/engine/fill/game.ts"],
    cases: [
      {
        within: "lineMarked",
        why: "a line with open squares has its crosses taken off",
        find: "open.length > 0",
        replace: "open.length === 0",
      },
      {
        within: "stepped",
        why: "the cursor walks into the rim's corner",
        find: "if (onGrid || slotAt(b.w, b.h, to.x, to.y) >= 0 || isButton(b, to.x, to.y))",
        replace: "if (true)",
      },
    ],
  },
  // A board its probes pin to one answer.
  {
    module: "src/engine/fill/probe/answer.ts",
    testedVia: [
      "src/engine/fill/answer.ts",
      "src/engine/fill/deal/samplers.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
    ],
    cases: [
      {
        within: "allProbed",
        why: "a board is counted on one slot's clue, not every one probes can show",
        find: ".slots.map((_, s) => s),",
        replace: ".slots.slice(0, 1).map((_, s) => s),",
      },
    ],
  },
  {
    module: "src/engine/fill/deal/samplers.ts",
    testedVia: [
      "src/engine/fill/deal.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
    ],
    cases: [
      {
        within: "pinnedAnswer",
        why: "a stone is kept where the board has several answers",
        find: 'held: g }) === "one";',
        replace: 'held: g }) !== "out-of-reach";',
      },
      {
        within: "pinnedAnswer",
        why: "every board is dealt its fewest",
        find: "most > least ? least + randomUpto(rs, most - least + 1) : least",
        replace: "least",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/hint.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts",
    ],
    cases: [
      {
        within: "probedHint",
        why: "a slot is probed whose answer the squares settled already give",
        find: "}) >= 0,",
        replace: "}) >= -1,",
      },
      {
        within: "foundSteps",
        why: "squares the revealed clues settle are offered as a search's run",
        find: "board.dealt) < 0)",
        replace: "board.dealt) < -1)",
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/beams.ts",
    testedVia: ["src/generated/engine/testing/fixtures/sounding/sounding.compiled.ts"],
    cases: [
      {
        within: "beamIn",
        why: "an open square is read as empty, so a beam not yet settled is judged",
        find: "g[d] > 0 ? g[d] === DEFLECTS : null",
        replace: "g[d] === DEFLECTS",
      },
    ],
  },
  {
    module: "src/engine/hint/stated.ts",
    cases: [
      {
        within: "shownOf",
        why: "two elements that show the same are not told apart",
        find: "const name = cx.names?.(e) ?? plain;",
        replace: "const name = plain;",
      },
      {
        within: "expand",
        why: "a has whose squares are not there says nothing",
        find: "squaresNamed(p.name, cx).length === 0 ? no : yes",
        replace: "squaresNamed(p.name, cx).length === 0 ? [] : yes",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/dig-hint.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "plan",
        why: "a dead board is hinted on",
        find: "if (board.dead !== null)\n",
        replace: "if (board.dead === undefined)\n",
      },
      {
        within: "keepTrack",
        why: "a probe step is completed by its first square",
        find: 'if (left.length === 0) return "completed";',
        replace: 'if (left.length < squares.length) return "completed";',
      },
    ],
  },
  {
    module: "src/engine/fill/probe/dig.ts",
    testedVia: [
      "src/engine/fill/deal/mend-held.ts",
      "src/engine/fill/hint.ts",
      "src/generated/engine/testing/fixtures/digging/digging.compiled.ts",
    ],
    cases: [
      {
        within: "open",
        why: "a square a flood opened is not read as safe",
        find: "if (board.fixed[c] && !marks.known(c)) marks.placeAt(c, opens);",
        replace:
          "if (board.fixed[c] && !marks.known(c) && safe.includes(c)) marks.placeAt(c, opens);",
      },
    ],
  },
  {
    module: "src/engine/game-id/settings/flag.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "casedSegment",
        why: "the letter of a variation off is read by nothing",
        find: "if (!text.startsWith(off, i)) return yes.decode(text, i, p);",
        replace: "return yes.decode(text, i, p);",
      },
    ],
  },
  {
    module: "src/engine/game-id/settings/number.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "givesWidth",
        why: "the width's setting writes a size beside the grid, not the width",
        find: 'isNumber(s) && s.gives === "size" && s.id === "w";',
        replace: "false;",
      },
      {
        within: "leastRefusal",
        why: "a least that is the width holds nothing",
        find: 'const least = bound === "w" ? p.w : bound;',
        replace: 'const least = bound === "w" ? 0 : bound;',
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/common.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "pairOff",
        why: "a value the second side holds first is never paired with the first's",
        find: "if (left[a] < 0) paired++;",
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-choose.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts",
    ],
    cases: [
      {
        within: "fittingRows",
        why: "a row part written is left though it can still reach a score",
        find: "made[field] <= scored[f] && made[field] + left >= scored[f]",
        replace: "made[field] <= scored[f] && made[field] >= scored[f]",
      },
      {
        within: "chooseRow",
        why: "the row suggested leaves the most rows standing",
        find: "if (w < worst) {",
        replace: "if (w > worst || worst === Number.POSITIVE_INFINITY) {",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-hint.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts",
    ],
    cases: [
      {
        within: "rowHint",
        why: "a row other than the one suggested is read as following the hint",
        find: 'return rowOf(m)?.every((v, c) => v === asked[c]) === true ? "completed" : "off";',
        replace: 'return "completed";',
      },
      {
        within: "suggestionStep",
        why: "a hinted row lets go of the squares the player holds",
        find: "ui === undefined ? [] : rowUi.of(ui).holds;",
        replace: "[] as boolean[];",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-probe.ts",
    testedVia: [
      "src/engine/fill/edit.ts",
      "src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts",
    ],
    cases: [
      {
        within: "rowOutcome",
        why: "the board takes a row past its limit before it is lost",
        find: 'return written.length >= rowLimit(rows, board) ? "lost" : "ongoing";',
        replace: 'return written.length > rowLimit(rows, board) ? "lost" : "ongoing";',
      },
      {
        within: "filledEnough",
        why: "a board taking blanks sends a row of nothing but blanks",
        find: "takesBlanks(rows, board) ? row.some((v) => v !== 0) : row.every((v) => v !== 0);",
        replace: "takesBlanks(rows, board) || row.every((v) => v !== 0);",
      },
      {
        within: "writeRow",
        why: "a row is written to a board already won or lost",
        find: 'if (rowOutcome(rows, board) !== "ongoing") throw new Error("edit: the board is over");',
        replace: "",
      },
    ],
  },
  {
    module: "src/engine/fill/board.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "notesDealtFull",
        why: "a board of rows deals its slots no notes",
        find: "module.play?.fullNotes === true || writesRows(module);",
        replace: "module.play?.fullNotes === true;",
      },
    ],
  },
  {
    module: "src/engine/fill/answer.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "note",
        why: "a slot with every value ruled out passes the check",
        find: "const emptied = (c: number): boolean => writesRows(module) && notes[c] === 0;",
        replace: "const emptied = (_c: number): boolean => false;",
      },
    ],
  },
  {
    module: "src/engine/fill/notes.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "applyNoteMove",
        why: "emptying a slot beside rows leaves it no value",
        find: "if (move.n === 0 && writesRows(module) && notes !== null) {",
        replace: "if (move.n === -1) {",
      },
    ],
  },
  {
    module: "src/engine/fill/numbers/numbers.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "typeInto",
        why: "a value typed beside rows is placed, which the board refuses",
        find: "writesRows(module) &&\n    !pencil &&",
        replace: "writesRows(module) &&\n    pencil &&",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts"],
    cases: [
      {
        within: "rowsChanged",
        why: "a held square comes back empty in the next row",
        find: "row.holds[c] = !over && b.kept.includes(c);",
        replace: "ui.holds[c] = false;",
      },
      {
        within: "broken",
        why: "a row that breaks a rule is sent",
        find: '.filter((v) => !v.rule.startsWith("clue."))',
        replace: ".filter(() => false)",
      },
      {
        within: "submit",
        why: "the row move forgets which squares are held",
        find: "kept: holds.flatMap((h, c) => (h ? [c] : [])),",
        replace: "kept: [],",
      },
      {
        within: "pressAt",
        why: "a tap on a square below leaves typing on the row",
        find: "notesModeOf(ui).on = true;\n    return UI_UPDATE;",
        replace: "notesModeOf(ui).on = false;\n    return UI_UPDATE;",
      },
    ],
  },

  {
    module: "src/engine/fill/render/rows.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/guessing/guessing.compiled.ts",
    ],
    cases: [
      {
        within: "answered",
        why: "a finished board's grid does not show the answer",
        find: ": { ...b, values: Int16Array.from(b.held), pencil: null };",
        replace: ": b;",
      },
      {
        within: "paintScore",
        why: "every scored value is a light peg",
        find: "const peg = i < exact ? 0 : i < total ? 1 : null;",
        replace: "const peg = i < total ? 1 : null;",
      },
      {
        within: "canvasOf",
        why: "the board is no taller for the rows it takes",
        find: "h: inner.h + bandOf(rx, ts, limit),",
        replace: "h: inner.h,",
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/placed.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "placedMarks",
        why: "a repeated value is marked elsewhere for a copy already claimed",
        find: "marks[i] = ELSEWHERE;\n    spare[v]--;",
        replace: "marks[i] = ELSEWHERE;",
      },
      {
        within: "placedKey",
        why: "a value elsewhere counts as one in place",
        find: "key += digit;\n    spare[v]--;",
        replace: "key += IN_PLACE * digit;\n    spare[v]--;",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "typeKey",
        why: "a letter past a full row reaches the app's shortcuts",
        find: "return cx.keyboard ? UI_UPDATE : null;",
        replace: "return null;",
      },
    ],
  },
  {
    module: "src/engine/fill/render/rows.ts",
    testedVia: [
      "src/engine/fill/game.ts",
      "src/generated/engine/testing/fixtures/wording/wording.compiled.ts",
    ],
    cases: [
      {
        within: "keyStatusOf",
        why: "a key shows its last mark and not its best",
        find: "best.set(v, Math.max(best.get(v) ?? ABSENT, records[r][x]));",
        replace: "best.set(v, records[r][x]);",
      },
    ],
  },
  {
    module: "src/engine/solve/describe-runtime/worded.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "spellsGuess",
        why: "a row that spells no word is sent",
        find: "isGuess(String.fromCharCode(...letters.map((v) => 96 + v)));",
        replace: "letters.length > 0;",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-input.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "refusal",
        why: "a refused row is not spelled out in the words refusing it",
        find: 'replace("{row}", () => entries.map(draw).join(""));',
        replace: 'replace("{row}", "");',
      },
    ],
  },
  {
    module: "src/engine/fill/probe/row-words.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "fittingIn",
        why: "a word the scores rule out is listed as fitting",
        find: "placedKey(row, 0, letters, w * len, len) === scored[r])",
        replace: "placedKey(row, 0, letters, w * len, len) >= 0)",
      },
    ],
  },
  {
    module: "src/engine/fill/probe/word-choose.ts",
    testedVia: ["src/generated/engine/testing/fixtures/wording/wording.compiled.ts"],
    cases: [
      {
        within: "chooseWord",
        why: "the look-ahead is skipped and a word is left unfound in the rows",
        find: "if (among.length > SEARCH_AMONG) return best();",
        replace: "if (among.length > 0) return best();",
      },
    ],
  },
  {
    module: "src/engine/fill/buttons/verbs.ts",
    cases: [
      {
        within: "clicking",
        why: "swapped buttons still do their own clicks",
        find: "(ui.buttonsSwapped === true ? theirs : own)(b, t)",
        replace: "own(b, t)",
      },
    ],
  },
];
