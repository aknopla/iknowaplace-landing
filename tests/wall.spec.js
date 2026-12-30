// The wall at 700 px and wider, where a sign opens under the pointer or on
// keyboard focus: S5, S6, S7, S8, S10 and S17 of AP-477.
'use strict';
const { test, expect } = require('@playwright/test');
const { WIDE, WIDE_EDGES, STACK_WIDE, name } = require('./support/sizes.js');
const { watch, settle, openWall, clipped, sideways, rectOf } = require('./support/browser.js');
const data = require('../questions.js');
const picker = require('../picker.js');

const SIGNS = '#wall .sign';

// What an opened sign must show, by its question.
function expected(question) {
  if (question === data.UNANSWERED.q) {
    return {
      texts: ['Nobody has mapped this yet.', 'Start it and choose what every place must answer.'],
      rows: [],
      button: 'Start this beat',
    };
  }
  const item = data.ANSWERED.find((it) => it.q === question);
  const beat = data.BEATS[item.beat];
  return {
    texts: [`b. ${item.beat}`, beat.place === null ? 'Example answers' : beat.place],
    rows: beat.rows,
    button: 'See the places',
  };
}

// Runs in the page: where every sign is, to a hundredth of a px.
function signRects() {
  return [...document.querySelectorAll('#wall .sign')].map((sign) => {
    const r = sign.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((x) => Math.round(x * 100) / 100);
  });
}

for (const size of WIDE) {
  test.describe(`at ${name(size)}`, () => {
    test('the page loads whole, and the wall is the one the picker chose', async ({ page }) => {
      const failed = watch(page);
      await openWall(page, size);
      expect(failed).toEqual([]);
      const pick = picker.pickWall(size.width, size.height, data.ANSWERED.length);
      const wall = page.locator('#wall');
      await expect(wall).toHaveAttribute('data-mode', 'columns');
      // No sign had to be dropped after measuring: the picker's thresholds hold.
      await expect(wall).toHaveAttribute('data-fewer', '0');
      await expect(wall).toHaveAttribute('data-answered', String(pick.answered));
      await expect(page.locator(`${SIGNS}.sign--answered`)).toHaveCount(pick.answered);
      // The questions shown are the first of the list.
      const shown = await page.locator(`${SIGNS}.sign--answered .q`).allTextContents();
      expect([...shown].sort()).toEqual(data.ANSWERED.slice(0, pick.answered).map((it) => it.q).sort());
    });

    test('the stylesheet and the picker agree on the wall\'s box', async ({ page }) => {
      await openWall(page, size);
      const metrics = picker.wallMetrics(size.width, size.height);
      const dom = await page.evaluate(() => {
        const wall = document.getElementById('wall');
        const box = wall.getBoundingClientRect();
        return {
          width: box.width,
          height: box.height,
          gap: parseFloat(getComputedStyle(wall).columnGap),
          columns: [...wall.querySelectorAll('.col')].map((c) => c.getBoundingClientRect().width),
          main: document.querySelector('.main-box').getBoundingClientRect().height,
        };
      });
      expect(Math.abs(dom.width - metrics.wallWidth)).toBeLessThanOrEqual(1);
      expect(Math.abs(dom.height - metrics.wallHeight)).toBeLessThanOrEqual(1);
      expect(Math.abs(dom.gap - metrics.gap)).toBeLessThanOrEqual(0.5);
      dom.columns.forEach((w, i) => expect(Math.abs(w - metrics.columns[i])).toBeLessThanOrEqual(1));
      // The main box's height is an estimate in the picker: within a line of type.
      expect(Math.abs(dom.main - metrics.mainHeight)).toBeLessThanOrEqual(12);
    });

    test('S7: the first section fills the window and nothing scrolls sideways', async ({ page }) => {
      await openWall(page, size);
      const bottom = await page.evaluate(() => document.querySelector('.first').getBoundingClientRect().bottom + window.scrollY);
      expect(bottom).toBeGreaterThanOrEqual(0.9 * size.height);
      expect(await page.evaluate(sideways)).toBe(0);
    });

    test('S5, S6, S8: every sign opens under the pointer; the main box stays; nothing clips', async ({ page }) => {
      await openWall(page, size);
      expect(await page.evaluate(clipped)).toEqual([]);
      const main = await page.evaluate(rectOf('.main-box'));
      const atRest = await page.evaluate(signRects);
      const count = await page.locator(SIGNS).count();
      for (let i = 0; i < count; i += 1) {
        const sign = page.locator(SIGNS).nth(i);
        await sign.hover();
        await expect(sign).toHaveClass(/is-open/);
        await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(1);
        const question = await sign.locator('.q').textContent();
        // S5: to the pixel.
        expect(await page.evaluate(rectOf('.main-box')), `main box with ${question} open`).toEqual(main);
        // S6: the opened sign, and every sign that made room for it.
        expect(await page.evaluate(clipped), `with ${question} open`).toEqual([]);
        // S8: what it shows.
        const want = expected(question);
        for (const text of want.texts) await expect(sign.getByText(text, { exact: true })).toBeVisible();
        await expect(sign.locator('.answer')).toHaveCount(want.rows.length);
        for (const [asked, answer] of want.rows) {
          const row = sign.locator('.answer', { hasText: asked });
          await expect(row.locator('dt')).toHaveText(asked);
          await expect(row.locator('dd')).toHaveText(answer);
        }
        const button = sign.getByRole('link', { name: want.button });
        await expect(button).toBeVisible();
        await expect(button).toHaveAttribute('href', data.APP_URL);
        // Shown means painted: every line of the details is opaque and in place.
        const paint = await sign.locator('.d > *').evaluateAll((parts) => parts.map((part) => {
          const style = getComputedStyle(part);
          return `${style.opacity} ${style.transform} ${style.visibility}`;
        }));
        expect(paint.length).toBeGreaterThanOrEqual(3);
        // The last is the button, which dims when the pointer happens to be on it.
        const shown = paint.pop();
        expect(['1 none visible', '0.85 none visible']).toContain(shown);
        for (const state of paint) expect(state).toBe('1 none visible');
        // An opened sign is never smaller than it was at rest.
        const now = (await page.evaluate(signRects))[i];
        expect(now[2]).toBeGreaterThanOrEqual(atRest[i][2] - 0.5);
        expect(now[3]).toBeGreaterThanOrEqual(atRest[i][3] - 0.5);
      }
      // The pointer leaves: the wall is as it was.
      await page.mouse.move(size.width / 2, 2);
      await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(0);
      expect(await page.evaluate(signRects)).toEqual(atRest);
    });

    test('S10: Tab reaches every sign and focus opens it', async ({ page, browserName }) => {
      await openWall(page, size);
      const main = await page.evaluate(rectOf('.main-box'));
      const count = await page.locator(SIGNS).count();
      // Safari moves to links and other non-form elements with Option+Tab.
      const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
      const reached = new Set();
      // The top bar's two links, then each sign and the button inside it.
      for (let press = 0; press < 2 * count + 4 && reached.size < count; press += 1) {
        await page.keyboard.press(key);
        const at = await page.evaluate(() => {
          const signs = [...document.querySelectorAll('#wall .sign')];
          const active = document.activeElement;
          return { index: signs.indexOf(active), open: active.classList.contains('is-open') };
        });
        if (at.index < 0) continue;
        reached.add(at.index);
        expect(at.open, `sign ${at.index} opens on focus`).toBe(true);
        await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(1);
        expect(await page.evaluate(clipped)).toEqual([]);
        expect(await page.evaluate(rectOf('.main-box'))).toEqual(main);
      }
      expect(reached.size).toBe(count);
    });

    test('S10: with reduced motion nothing moves, and the end states are the same', async ({ page }) => {
      const count = data.ANSWERED.length + 1;
      const states = {};
      for (const motion of ['no-preference', 'reduce']) {
        await openWall(page, size, motion);
        states[motion] = [];
        const signs = await page.locator(SIGNS).count();
        for (let i = 0; i < Math.min(signs, count); i += 1) {
          await page.locator(SIGNS).nth(i).hover();
          if (motion === 'reduce') {
            // Nothing is in motion the moment after the sign opens.
            await expect(page.locator(SIGNS).nth(i)).toHaveClass(/is-open/);
            expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
          } else {
            await settle(page);
          }
          states[motion].push(await page.evaluate(signRects));
        }
        await page.mouse.move(size.width / 2, 2);
      }
      expect(states.reduce).toEqual(states['no-preference']);
    });

    test('S17: one outlined sign, bottom right; no two signs that touch share a fill', async ({ page }) => {
      await openWall(page, size);
      await expect(page.locator(`${SIGNS}.sign--unanswered`)).toHaveCount(1);
      const found = await page.evaluate(() => {
        const wall = document.getElementById('wall');
        const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const one = wall.querySelector('.sign--unanswered');
        const column = one.closest('.col');
        const style = getComputedStyle(one);
        return {
          wall: box(wall),
          one: box(one),
          column: box(column),
          lastColumn: column === [...wall.querySelectorAll('.col')].pop(),
          aloneInRow: one.parentElement.querySelectorAll('.sign').length === 1,
          lastRow: one.parentElement === column.lastElementChild,
          others: [...column.querySelectorAll('.sign')].filter((s) => s !== one).map((s) => box(s).height),
          outline: [style.borderTopWidth, style.borderTopColor, style.backgroundColor],
          gap: parseFloat(getComputedStyle(wall).columnGap),
          signs: [...wall.querySelectorAll('.sign--answered')].map((s) => ({
            ...box(s),
            fill: s.dataset.fill,
            q: s.querySelector('.q').textContent,
            painted: [getComputedStyle(s).backgroundColor, getComputedStyle(s.querySelector('.q')).color],
          })),
        };
      });
      expect(found.lastColumn && found.aloneInRow && found.lastRow).toBe(true);
      expect(Math.abs(found.one.right - found.wall.right)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(found.one.bottom - found.wall.bottom)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(found.one.width - found.column.width)).toBeLessThanOrEqual(0.5);
      expect(found.others.length).toBeGreaterThanOrEqual(1);
      for (const height of found.others) expect(found.one.height).toBeGreaterThanOrEqual(height - 0.5);
      expect(found.outline).toEqual(['3px', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)']);

      // Two signs share an edge when one gap apart on one axis and overlapping on the other.
      const apart = found.gap + 1;
      const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1;
      const touch = (a, b) => (
        (overlap(a.top, a.bottom, b.top, b.bottom) && (Math.abs(a.right - b.left) <= apart || Math.abs(b.right - a.left) <= apart))
        || (overlap(a.left, a.right, b.left, b.right) && (Math.abs(a.bottom - b.top) <= apart || Math.abs(b.bottom - a.top) <= apart))
      );
      const fills = picker.FILLS.map((f) => f.name);
      let pairs = 0;
      const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
      for (const a of found.signs) {
        expect(fills).toContain(a.fill);
        // The fill is painted, with its ink, not only named.
        const fill = picker.FILLS.find((f) => f.name === a.fill);
        expect(a.painted, a.q).toEqual([rgb(fill.bg), rgb(fill.ink)]);
        for (const b of found.signs) {
          if (a === b || !touch(a, b)) continue;
          pairs += 1;
          expect(a.fill, `${a.q} beside ${b.q}`).not.toBe(b.fill);
        }
      }
      expect(pairs).toBeGreaterThan(0);
      // Each fill once before any twice.
      const used = fills.map((f) => found.signs.filter((s) => s.fill === f).length);
      expect(Math.max(...used) - Math.min(...used)).toBeLessThanOrEqual(1);
    });
  });
}

test('the wall changes with the window: three columns, one, and back', async ({ page }) => {
  await openWall(page, { width: 1280, height: 720 });
  await expect(page.locator('#wall')).toHaveAttribute('data-mode', 'columns');
  await page.setViewportSize(STACK_WIDE);
  await expect(page.locator('#wall')).toHaveAttribute('data-mode', 'stack');
  await settle(page);
  expect(await page.evaluate(clipped)).toEqual([]);
  await expect(page.locator('#wall .main-box')).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('#wall')).toHaveAttribute('data-mode', 'columns');
  await settle(page);
  expect(await page.evaluate(clipped)).toEqual([]);
  expect(await page.evaluate(sideways)).toBe(0);
});

for (const size of WIDE_EDGES) {
  test(`at ${name(size)}, an edge of the three-column wall, every sign has room to open`, async ({ page }) => {
    await openWall(page, size);
    const wall = page.locator('#wall');
    await expect(wall).toHaveAttribute('data-mode', 'columns');
    await expect(wall).toHaveAttribute('data-fewer', '0');
    await expect(wall).toHaveAttribute('data-fit', 'measured');
    expect(await page.evaluate(sideways)).toBe(0);
    // The wall may be taller than this window, and hovering scrolls it: the
    // main box's place is read on the page, not in the window.
    const place = () => {
      const r = document.querySelector('.main-box').getBoundingClientRect();
      return [r.x + window.scrollX, r.y + window.scrollY, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    };
    const main = await page.evaluate(place);
    const count = await page.locator(SIGNS).count();
    expect(count).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < count; i += 1) {
      await page.locator(SIGNS).nth(i).hover();
      await expect(page.locator(SIGNS).nth(i)).toHaveClass(/is-open/);
      expect(await page.evaluate(clipped)).toEqual([]);
      expect(await page.evaluate(place)).toEqual(main);
    }
    // The picker's estimate of the wall's box holds here too.
    const metrics = picker.wallMetrics(size.width, size.height);
    const height = await page.evaluate(() => document.getElementById('wall').getBoundingClientRect().height);
    expect(Math.abs(height - metrics.wallHeight)).toBeLessThanOrEqual(1);
  });
}

test('the latest input says which sign is open: the keyboard after the mouse, the mouse after the keyboard', async ({ page, browserName }) => {
  await openWall(page, { width: 1440, height: 900 });
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  const signs = page.locator(SIGNS);
  const last = (await signs.count()) - 1;
  // The mouse rests on the last sign, which is open.
  await signs.nth(last).hover();
  await expect(signs.nth(last)).toHaveClass(/is-open/);
  // Tab to the first sign: it opens, though the mouse has not moved.
  for (let press = 0; press < 6; press += 1) {
    await page.keyboard.press(key);
    if (await signs.first().evaluate((el) => el === document.activeElement)) break;
  }
  await expect(signs.first()).toBeFocused();
  await expect(signs.first()).toHaveClass(/is-open/);
  await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(1);
  // The mouse moves onto another sign: that one opens.
  await signs.nth(3).hover();
  await expect(signs.nth(3)).toHaveClass(/is-open/);
  await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(1);
  // The mouse leaves the wall: the sign the keyboard is on opens again.
  await page.mouse.move(720, 2);
  await expect(signs.first()).toBeFocused();
  await expect(signs.first()).toHaveClass(/is-open/);
  // Its button is next, and its ring is the sign's ink, not the band's white.
  await page.keyboard.press(key);
  const button = signs.first().locator('.go');
  await expect(button).toBeFocused();
  await expect(signs.first()).toHaveClass(/is-open/);
  await expect(button).toHaveCSS('outline-color', 'rgb(17, 17, 17)');
  await expect(button).toHaveCSS('outline-style', 'solid');
});

test('a sign that opens beside the pointer does not hand the pointer\'s sign on: only a move opens', async ({ page }) => {
  await openWall(page, { width: 1440, height: 900 });
  const signs = page.locator(SIGNS);
  const box = await signs.first().boundingBox();
  const at = { x: Math.round(box.x + 30), y: Math.round(box.y + 30) };
  await page.mouse.move(at.x, at.y);
  await expect(signs.first()).toHaveClass(/is-open/);
  // The wall is told the mouse "moved" to where it already is, but over
  // another sign, as a browser does when the boxes under a resting pointer
  // change. Then that it really moved there.
  const move = ([x, y]) => {
    const other = [...document.querySelectorAll('#wall .sign')].find((s) => !s.classList.contains('is-open'));
    other.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y }));
  };
  await page.evaluate(move, [at.x, at.y]);
  await expect(signs.first()).toHaveClass(/is-open/);
  await page.evaluate(move, [at.x + 1, at.y]);
  await expect(signs.first()).not.toHaveClass(/is-open/);
  await expect(page.locator(`${SIGNS}.is-open`)).toHaveCount(1);
});

test('the button in an opened sign dims under the pointer', async ({ page }) => {
  await openWall(page, { width: 1440, height: 900 });
  const sign = page.locator(SIGNS).first();
  await sign.hover();
  const button = sign.locator('.go');
  await expect(button).toHaveCSS('opacity', '1');
  await button.hover();
  await expect(button).toHaveCSS('opacity', '0.85');
  await expect(sign).toHaveClass(/is-open/);
});

test('a question too long to fit still leaves a wall whose signs open', async ({ page }) => {
  // The last resort of wall.js: the wall is down to one answered sign and a
  // word still does not fit, as for a visitor whose browser enlarges all text.
  const long = 'Supercalifragilisticexpialidocious?';
  await page.route('**/questions.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(data.UNANSWERED.q, long);
    await route.fulfill({ response, body });
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWall(page, { width: 700, height: 900 });
  const wall = page.locator('#wall');
  await expect(wall).toHaveAttribute('data-fit', 'forced');
  await expect(wall).toHaveAttribute('data-answered', '1');
  await expect(page.locator(`${SIGNS} .q`, { hasText: long })).toHaveCount(1);
  const count = await page.locator(SIGNS).count();
  for (let i = 0; i < count; i += 1) {
    await page.locator(SIGNS).nth(i).hover();
    await expect(page.locator(SIGNS).nth(i)).toHaveClass(/is-open/);
    await expect(page.locator(SIGNS).nth(i).locator('.go')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
