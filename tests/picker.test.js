// S4: what the picker returns for each window size.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pickWall, restRects, shareAnEdge, FILLS, STACK_ANSWERED } = require('../picker.js');
const { ANSWERED } = require('../questions.js');
const { WIDE, NARROW, ALL, name } = require('./support/sizes.js');

const slots = (wall) => wall.columns.flat(2);
const answered = (wall) => slots(wall).filter((s) => s.kind === 'answered');
const pick = (size, most) => pickWall(size.width, size.height, ANSWERED.length, most);

for (const size of ALL) {
  const wall = pick(size);

  test(`${name(size)}: the answered signs are the first of the list, none skipped`, () => {
    const ranks = answered(wall).map((s) => s.rank).sort((a, b) => a - b);
    assert.ok(ranks.length >= 4, `only ${ranks.length} answered signs`);
    assert.deepEqual(ranks, ranks.map((_, i) => i));
    assert.equal(wall.answered, ranks.length);
  });

  test(`${name(size)}: exactly one unanswered sign, alone in the last row of the last column`, () => {
    assert.equal(slots(wall).filter((s) => s.kind === 'unanswered').length, 1);
    const lastColumn = wall.columns[wall.columns.length - 1];
    assert.deepEqual(lastColumn[lastColumn.length - 1], [{ kind: 'unanswered' }]);
  });

  test(`${name(size)}: no fill is used twice while another is unused`, () => {
    const counts = new Map(FILLS.map((f) => [f.name, 0]));
    for (const sign of answered(wall)) {
      assert.ok(counts.has(sign.fill), `"${sign.fill}" is not one of the nine fills`);
      counts.set(sign.fill, counts.get(sign.fill) + 1);
    }
    const used = [...counts.values()];
    assert.ok(Math.max(...used) - Math.min(...used) <= 1, `fills used ${used.join(', ')} times`);
  });

  test(`${name(size)}: no two signs that share an edge at rest share a fill`, () => {
    const rects = restRects(wall, size.width, size.height).filter((r) => r.slot.kind === 'answered');
    for (const a of rects) {
      for (const b of rects) {
        if (a !== b && shareAnEdge(a, b)) {
          assert.notEqual(a.slot.fill, b.slot.fill, `questions ${a.slot.rank + 1} and ${b.slot.rank + 1} touch`);
        }
      }
    }
  });

  test(`${name(size)}: a row holds one sign or two`, () => {
    for (const row of wall.columns.flat()) assert.ok(row.length === 1 || row.length === 2);
  });
}

for (const size of WIDE) {
  test(`${name(size)}: three columns, the main box first in the centre`, () => {
    const wall = pick(size);
    assert.equal(wall.mode, 'columns');
    assert.equal(wall.columns.length, 3);
    assert.deepEqual(wall.main, { column: 1, row: 0 });
    assert.deepEqual(wall.columns[1][0], [{ kind: 'main' }]);
    assert.equal(slots(wall).filter((s) => s.kind === 'main').length, 1);
    for (const column of wall.columns) assert.ok(column.length >= 2, 'a column with one row');
  });
}

for (const size of NARROW) {
  test(`${name(size)}: one column, the main box first, nine answered signs`, () => {
    const wall = pick(size);
    assert.equal(wall.mode, 'stack');
    assert.equal(wall.columns.length, 1);
    assert.deepEqual(wall.main, { column: 0, row: 0 });
    assert.deepEqual(wall.columns[0][0], [{ kind: 'main' }]);
    assert.equal(wall.answered, STACK_ANSWERED);
  });
}

test('the first nine questions wear the nine fills in order, at every size', () => {
  for (const size of ALL) {
    for (const sign of answered(pick(size))) {
      if (sign.rank < FILLS.length) assert.equal(sign.fill, FILLS[sign.rank].name);
    }
  }
});

test('the wall switches to one column under 700 px, whatever the height', () => {
  assert.equal(pickWall(699, 2000, 10).mode, 'stack');
  assert.equal(pickWall(700, 400, 10).mode, 'columns');
});

test('a cap on the answered signs drops the last of the list first', () => {
  for (const size of WIDE) {
    const full = pick(size);
    for (let most = full.answered; most >= 1; most -= 1) {
      const wall = pick(size, most);
      assert.deepEqual(answered(wall).map((s) => s.rank).sort((a, b) => a - b), [...Array(most).keys()]);
      assert.equal(slots(wall).filter((s) => s.kind === 'unanswered').length, 1);
      assert.equal(slots(wall).filter((s) => s.kind === 'main').length, 1);
    }
  }
});

test('a short list leaves the right column an answered sign beside the unanswered one', () => {
  for (const size of WIDE) {
    for (let available = 4; available <= 12; available += 1) {
      const wall = pickWall(size.width, size.height, available);
      assert.ok(wall.columns[2].length >= 2, `${name(size)} with ${available} questions`);
    }
  }
});

test('the table of window sizes against the number of signs', (t) => {
  // Not an assertion about one number: the record the ticket asks for.
  for (const size of ALL) t.diagnostic(`${name(size)}: ${pick(size).answered} answered + 1 unanswered`);
});
