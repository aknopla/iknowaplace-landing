// Which signs the wall shows, where, and in which colour, for a window of a
// given size. One pure function, `pickWall`: no document, no measuring. The
// page (wall.js) lays out what it returns; the unit tests call it directly.
//
// The wall is three columns at 700 px and wider, one below. In three columns:
//
//   left          centre        right
//   ┌─────────┐   ┌─────────┐   ┌─────────┐
//   │ sign    │   │ main    │   │ sign    │
//   ├────┬────┤   │ box     │   ├─────────┤
//   │sign│sign│   ├────┬────┤   │ sign    │
//   ├────┴────┤   │sign│sign│   ├─────────┤
//   │ sign    │   ├────┴────┤   │ the one │
//   └─────────┘   │ sign    │   │ outlined│
//                 └─────────┘   └─────────┘
//
// A column is a list of rows; a row holds one sign or two side by side. The
// main box is always the first row of the centre column, and the unanswered
// sign always the last row of the right column, alone in its row.
(function () {
  'use strict';

  // The nine fills, in the order the answered questions take them: the first
  // question wears the first fill, and so on. Ink is the colour of the text.
  const FILLS = [
    { name: 'flame', bg: '#FC4A0C', ink: '#111111', kin: 'warm' },
    { name: 'violet', bg: '#6D0EFB', ink: '#FFFFFF', kin: 'violet' },
    { name: 'gold', bg: '#E0A912', ink: '#111111', kin: 'warm' },
    { name: 'azure', bg: '#279DFD', ink: '#111111', kin: 'azure' },
    { name: 'fuchsia', bg: '#FA53FD', ink: '#111111', kin: 'fuchsia' },
    { name: 'red', bg: '#FF0000', ink: '#111111', kin: 'warm' },
    { name: 'orange', bg: '#FF8000', ink: '#111111', kin: 'warm' },
    { name: 'mint', bg: '#16CC95', ink: '#111111', kin: 'green' },
    { name: 'green', bg: '#00FF0D', ink: '#111111', kin: 'green' },
  ];
  // `kin` groups fills that read alike side by side (flame beside red). It
  // matters only to a sign past the ninth, which wears a fill a second time.

  const STACK_BELOW = 700;     // px of window width: narrower is one column
  const STACK_ANSWERED = 9;    // answered signs in the one-column wall

  // Shares of the wall's width, gaps aside: left, centre, right.
  const COLUMN_SHARE = [0.29, 0.41, 0.30];
  // The main box's height as a share of its width. Its type scales with the
  // centre column, so its height does too, until its type stops growing.
  const MAIN_ASPECT = 0.54;
  const MAIN_MOST = 560;

  // Thresholds, in px. Each says how much room a shape needs before the wall
  // uses it; they were set by rendering the wall at many window sizes
  // (tests/wall.spec.js holds the five the ticket names).
  const SIDE_THREE_ROWS = 540;   // wall height at which a side column takes three rows
  const CENTRE_TWO_ROWS = 340;   // height under the main box at which the centre takes two rows
  const PAIR_WIDTH = 350;        // column width at which a row may hold two signs
  const PAIR_ROW_HEIGHT = 210;   // row height at which a side column's row may: a narrow sign needs the lines
  const MIN_WALL_HEIGHT = 480;   // the wall is never shorter; a shorter window scrolls
  const MIN_UNDER_MAIN = 320;    // nor is the room under the main box: a sign there must be able to open

  const clamp = (lo, x, hi) => Math.min(hi, Math.max(lo, x));

  // The wall's box for a window, as the stylesheet sizes it. These repeat the
  // clamp() lines of wall.css; tests/wall.spec.js holds the two together.
  function wallMetrics(width, height) {
    const gutter = clamp(20, 0.038 * width + 9, 64);
    const gap = clamp(8, 0.0083 * width, 16);
    const edge = clamp(20, 0.025 * width, 36);            // above the bar and under the wall
    const mark = clamp(36, 0.03 * width, 44);             // the side of the mark's front square
    const bar = mark * (1.107 + 2 / 3);                   // the tile: the mark plus its clear space
    const barGap = clamp(14, 0.018 * width, 26);
    const wallWidth = width - 2 * gutter;
    const inner = wallWidth - 2 * gap;
    const columns = COLUMN_SHARE.map((share) => share * inner);
    const mainHeight = Math.min(columns[1] * MAIN_ASPECT, MAIN_MOST);
    const wallHeight = Math.max(
      MIN_WALL_HEIGHT,
      mainHeight + gap + MIN_UNDER_MAIN,
      height - edge - bar - barGap - edge,
    );
    return { gutter, gap, wallWidth, wallHeight, columns, mainHeight };
  }

  // The slots of the three-column wall, in the order the questions take them:
  // question 1 takes the first slot, question 2 the second, and so on, so a
  // window with room for fewer shows the first few with none skipped.
  // A slot is [column, row, place in the row].
  function slotOrder(shape) {
    const { sideRows, centreRows, pairs } = shape;
    const L = 0, C = 1, R = 2;
    const first = [[L, 0, 0], [L, 1, 0], [C, 1, 0]];
    if (sideRows === 3) first.push([L, 2, 0], [R, 1, 0]); else first.push([R, 0, 0]);
    if (centreRows === 2) first.push([C, 2, 0]);
    if (sideRows === 3) first.push([R, 0, 0]);
    // Then the second sign of a row, where the column is wide enough for two.
    const second = [];
    if (pairs[L]) second.push([L, 1, 1]);
    if (pairs[C]) second.push([C, 1, 1]);
    if (pairs[C] && centreRows === 2) second.push([C, 2, 1]);
    if (pairs[R] && sideRows === 3) second.push([R, 1, 1]);
    if (pairs[L] && sideRows === 3) second.push([L, 2, 1]);
    if (pairs[L]) second.push([L, 0, 1]);
    if (pairs[R]) second.push([R, 0, 1]);
    return first.concat(second);
  }

  function shapeFor(width, height) {
    const m = wallMetrics(width, height);
    const sideRows = m.wallHeight >= SIDE_THREE_ROWS ? 3 : 2;
    const sideRow = (m.wallHeight - (sideRows - 1) * m.gap) / sideRows;
    return {
      sideRows,
      centreRows: m.wallHeight - m.mainHeight - m.gap >= CENTRE_TWO_ROWS ? 2 : 1,
      pairs: m.columns.map((w, column) => w >= PAIR_WIDTH && (column === 1 || sideRow >= PAIR_ROW_HEIGHT)),
    };
  }

  function columnsWall(width, height, available, most) {
    let shape = shapeFor(width, height);
    let order = slotOrder(shape);
    let count = Math.min(available, most, order.length);
    // With too few questions for three rows a side, the right column would
    // hold the unanswered sign alone: use two rows a side instead.
    const reachesRight = (o, n) => o.slice(0, n).some(([column]) => column === 2);
    if (shape.sideRows === 3 && !reachesRight(order, count)) {
      shape = { sideRows: 2, centreRows: shape.centreRows, pairs: shape.pairs };
      order = slotOrder(shape);
      count = Math.min(available, most, order.length);
    }

    const columns = [[], [[{ kind: 'main' }]], []];
    for (let rank = 0; rank < count; rank += 1) {
      const [column, row, place] = order[rank];
      const rows = columns[column];
      while (rows.length <= row) rows.push([]);
      rows[row][place] = { kind: 'answered', rank };
    }
    for (const rows of columns) {
      // A row left empty by a short list closes up; a row keeps its order.
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        rows[i] = rows[i].filter(Boolean);
        if (rows[i].length === 0) rows.splice(i, 1);
      }
    }
    columns[2].push([{ kind: 'unanswered' }]);
    return { mode: 'columns', answered: count, columns, main: { column: 1, row: 0 } };
  }

  // One column: the main box, the answered signs with every second row a pair,
  // the unanswered sign last. The order of the rows is the phone board's.
  function stackWall(available, most) {
    const count = Math.min(available, most, STACK_ANSWERED);
    // Ranks, by row: one wide, two narrow, one wide, two narrow, …
    const pattern = [[0], [2, 8], [1], [7, 5], [3], [6, 4]];
    const rows = [[{ kind: 'main' }]];
    const placed = new Set();
    for (const ranks of pattern) {
      const row = ranks.filter((rank) => rank < count);
      row.forEach((rank) => placed.add(rank));
      if (row.length) rows.push(row.map((rank) => ({ kind: 'answered', rank })));
    }
    // A list longer than the pattern (it is not, today) keeps none hidden.
    for (let rank = 0; rank < count; rank += 1) {
      if (!placed.has(rank)) rows.push([{ kind: 'answered', rank }]);
    }
    rows.push([{ kind: 'unanswered' }]);
    return { mode: 'stack', answered: count, columns: [rows], main: { column: 0, row: 0 } };
  }

  // Where each sign sits at rest, in shares of the wall (0 to 1 each way), so
  // that two signs can be asked whether they share an edge.
  function restRects(wall, width, height) {
    const rects = [];
    const m = wallMetrics(width, height);
    const shares = wall.mode === 'columns' ? COLUMN_SHARE : [1];
    const mainShare = wall.mode === 'columns' ? m.mainHeight / m.wallHeight : 0.2;
    let x = 0;
    wall.columns.forEach((rows, c) => {
      const others = rows.filter((row) => row[0].kind !== 'main').length;
      const hasMain = rows.length !== others;
      const each = (1 - (hasMain ? mainShare : 0)) / Math.max(1, others);
      let y = 0;
      for (const row of rows) {
        const h = row[0].kind === 'main' ? mainShare : each;
        row.forEach((slot, i) => {
          const w = shares[c] / row.length;
          rects.push({ slot, x: x + i * w, y, w, h });
        });
        y += h;
      }
      x += shares[c];
    });
    return rects;
  }

  const EPS = 1e-9;
  function shareAnEdge(a, b) {
    const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    const touchX = Math.abs(a.x + a.w - b.x) < EPS || Math.abs(b.x + b.w - a.x) < EPS;
    const touchY = Math.abs(a.y + a.h - b.y) < EPS || Math.abs(b.y + b.h - a.y) < EPS;
    return (touchX && overlapY > EPS) || (touchY && overlapX > EPS);
  }

  // Fills: the first nine questions wear the nine fills in order. A tenth and
  // later one wears a fill a second time: one of the least used, that no sign
  // beside it wears; if it can, one whose kin no sign beside it wears either;
  // and of those the one whose first wearer is farthest away.
  function paint(wall, width, height) {
    const rects = restRects(wall, width, height);
    const answered = rects.filter((r) => r.slot.kind === 'answered').sort((a, b) => a.slot.rank - b.slot.rank);
    const wearers = new Map(FILLS.map((fill) => [fill.name, []]));
    const fillOf = new Map();
    for (const rect of answered) {
      let fill = FILLS[rect.slot.rank];
      if (!fill) {
        const beside = answered.filter((o) => fillOf.has(o) && shareAnEdge(o, rect)).map((o) => fillOf.get(o));
        const least = Math.min(...[...wearers.values()].map((list) => list.length));
        const tiers = [
          (f) => wearers.get(f.name).length === least && !beside.some((o) => o.kin === f.kin),
          (f) => wearers.get(f.name).length === least && !beside.includes(f),
          (f) => !beside.includes(f),
          () => true,
        ];
        const pool = tiers.map((allowed) => FILLS.filter(allowed)).find((list) => list.length);
        const far = (f) => Math.min(...wearers.get(f.name).map(
          (o) => Math.hypot(o.x + o.w / 2 - rect.x - rect.w / 2, o.y + o.h / 2 - rect.y - rect.h / 2),
        ));
        fill = pool.reduce((best, f) => (far(f) > far(best) ? f : best));
      }
      rect.slot.fill = fill.name;
      fillOf.set(rect, fill);
      wearers.get(fill.name).push(rect);
    }
    return wall;
  }

  // The fill of each beat's tile in the list of beats: the fill of the beat's
  // first question, so the list and the wall agree. A beat first asked about
  // past the ninth question, which has no fill of its own, takes the fill the
  // fewest tiles wear. Returns [{ beat, fill }] in the order the questions
  // first name the beats.
  function beatFills(answered) {
    const first = new Map();
    answered.forEach((item, rank) => { if (!first.has(item.beat)) first.set(item.beat, rank); });
    const worn = new Map(FILLS.map((fill) => [fill.name, 0]));
    const wear = (fill) => { worn.set(fill.name, worn.get(fill.name) + 1); return fill.name; };
    const out = [];
    const late = [];
    for (const [beat, rank] of first) {
      const row = { beat, fill: null };
      if (FILLS[rank]) row.fill = wear(FILLS[rank]); else late.push(row);
      out.push(row);
    }
    for (const row of late) {
      row.fill = wear(FILLS.reduce((best, fill) => (worn.get(fill.name) < worn.get(best.name) ? fill : best)));
    }
    return out;
  }

  // The wall for a window `width` by `height` px, given how many answered
  // questions there are to show. `most` caps the answered signs: the page
  // lowers it when a sign measured in the browser does not fit after all.
  function pickWall(width, height, available, most) {
    const cap = most === undefined ? Infinity : most;
    const wall = width < STACK_BELOW ? stackWall(available, cap) : columnsWall(width, height, available, cap);
    return paint(wall, width, height);
  }

  const api = { pickWall, wallMetrics, restRects, shareAnEdge, beatFills, FILLS, STACK_BELOW, STACK_ANSWERED, MIN_WALL_HEIGHT };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ikapPicker = api;
})();
