// The landing page below the wall: the second section, the one opened example
// under 700 px, and the footer. S11 and S18 of AP-477.
'use strict';
const { test, expect } = require('@playwright/test');
const { ALL, PHONE_WIDTHS, name } = require('./support/sizes.js');
const { openWall, clipped, sideways } = require('./support/browser.js');
const data = require('../questions.js');

test('S11: at 1920×1080 the second section is no wider than 1200 px, with a row for every beat and one for yours', async ({ page }) => {
  await openWall(page, { width: 1920, height: 1080 });
  const widths = await page.evaluate(() => {
    const inner = document.querySelector('.more-in');
    const box = inner.getBoundingClientRect();
    const parts = [...inner.querySelectorAll('*')].filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect());
    return { width: box.width, left: Math.min(...parts.map((r) => r.left)) - box.left, right: Math.max(...parts.map((r) => r.right)) - box.right };
  });
  expect(widths.width).toBeLessThanOrEqual(1200);
  expect(widths.width).toBeGreaterThan(1100);
  // Nothing inside hangs out of the content width.
  expect(widths.left).toBeGreaterThanOrEqual(-0.5);
  expect(widths.right).toBeLessThanOrEqual(0.5);

  await expect(page.getByRole('heading', { level: 2, name: 'Each question gets its own map.' })).toBeVisible();
  const beats = Object.keys(data.BEATS);
  const rows = page.locator('#beats > li');
  await expect(rows).toHaveCount(beats.length + 1);
  const names = await rows.locator('.beat-name').allTextContents();
  expect(names.slice(0, -1).sort()).toEqual([...beats].sort());
  expect(names[names.length - 1]).toBe('yours');
  await expect(rows.last().locator('.beat-asks')).toHaveText('No beat for your question? Start one.');
  for (const beat of beats) {
    await expect(page.locator(`#beats > li[data-beat="${beat}"] .beat-asks`)).toHaveText(data.BEATS[beat].asks.join(' · '));
  }
  // No two beats' tiles are the same colour.
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#beats .beat-tile')].map((t) => getComputedStyle(t).backgroundColor));
  expect(new Set(tiles).size).toBe(tiles.length);
});

test('S18: at 390×844 the second section shows one sign already open, the first question', async ({ page }) => {
  await openWall(page, { width: 390, height: 844 });
  const example = page.locator('#example');
  await expect(example).toBeVisible();
  await expect(example.locator('.example-label')).toHaveText('Here is one, answered.');
  const sign = example.locator('.sign');
  await expect(sign).toHaveCount(1);
  await expect(page.locator('.more .sign')).toHaveCount(1);
  const first = data.ANSWERED[0];
  const beat = data.BEATS[first.beat];
  await expect(sign.locator('.q')).toHaveText(first.q);
  await expect(sign.getByText(`b. ${first.beat}`, { exact: true })).toBeVisible();
  await expect(sign.locator('.w')).toHaveText(beat.place === null ? 'Example answers' : beat.place);
  await expect(sign.locator('.answer')).toHaveCount(beat.rows.length);
  for (const [asked, answer] of beat.rows) {
    const row = sign.locator('.answer', { hasText: asked });
    await expect(row.locator('dt')).toBeVisible();
    await expect(row.locator('dd')).toHaveText(answer);
  }
  // It is a picture of a sign: nothing in it can be tapped or tabbed to.
  await expect(sign.locator('a, button, [tabindex]')).toHaveCount(0);
  // It sits between the paragraph and the list.
  const tops = await page.evaluate(() => ['.more-para', '#example', '#beats', '.more-cta'].map((s) => document.querySelector(s).getBoundingClientRect().top));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
});

test('S18: at 1440×900 the second section shows no sign', async ({ page }) => {
  await openWall(page, { width: 1440, height: 900 });
  await expect(page.locator('#example')).toBeHidden();
  await expect(page.locator('.more .sign')).toBeHidden();
});

for (const size of ALL) {
  test(`at ${name(size)} the whole page: no sideways scroll, nothing clipped, the buttons and the footer`, async ({ page }) => {
    await openWall(page, size);
    expect(await page.evaluate(sideways)).toBe(0);
    expect(await page.evaluate(clipped)).toEqual([]);
    // No text in the second section or the footer is wider than its box.
    const wide = await page.evaluate(() => [...document.querySelectorAll('.more *, .foot *, .top *')]
      .filter((el) => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline')
      .map((el) => `${el.className}: ${el.textContent.trim().slice(0, 40)}`));
    expect(wide).toEqual([]);
    const buttons = page.locator('a[data-app]');
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      await expect(button).toBeVisible();
      await expect(button).toHaveText('Get the app');
      await expect(button).toHaveAttribute('href', data.APP_URL);
    }
    const foot = page.locator('footer.foot');
    for (const [text, href] of [['Privacy', 'privacy'], ['Terms', 'terms-of-service'], ['Contact', 'contact']]) {
      await expect(foot.getByRole('link', { name: text })).toHaveAttribute('href', href);
    }
    // The top bar: the logo, one button.
    const top = page.locator('header.top');
    await expect(top.locator('.logo')).toBeVisible();
    await expect(top.locator('a.button')).toHaveCount(1);
  });
}

// The logo at every tested window size: the right drawing, loaded, whole, and
// no smaller than the logo kit allows. What is in the drawings is logo.test.js's.
for (const size of ALL) {
  test(`the logo is the kit's at ${name(size)}`, async ({ page }) => {
    await openWall(page, size);
    const logos = await page.evaluate(() => Promise.all([...document.querySelectorAll('.lockup .logo')].map(async (logo) => {
      const url = getComputedStyle(logo).backgroundImage.match(/url\("(.*)"\)/)[1];
      const image = new Image();
      image.src = url;
      await image.decode();
      const style = getComputedStyle(logo);   // the drawing's own size, without the room around it
      const box = { width: parseFloat(style.width), height: parseFloat(style.height) };
      return {
        file: url.split('/').pop(),
        width: box.width,
        stretch: (box.width / box.height) / (image.naturalWidth / image.naturalHeight),
      };
    })));
    expect(logos.map((l) => l.file)).toEqual(['logo.svg', 'logo-compact.svg']);
    for (const l of logos) {
      expect(l.width).toBeGreaterThanOrEqual(160);
      expect(Math.abs(l.stretch - 1)).toBeLessThan(0.02);   // an image's own size is in whole pixels
    }
  });
}

// No edge of the drawing is cut by its box, whatever the browser rounds. The
// box has room around the drawing, so the px along its four edges are black; a
// drawing that outgrew the box would light them.
for (const deviceScaleFactor of [1, 2, 3]) {
  test(`the logo is whole on phones and wider, at ${deviceScaleFactor} px to a CSS px`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ deviceScaleFactor, baseURL });
    const page = await context.newPage();
    for (const width of [...PHONE_WIDTHS, ...ALL.map((size) => size.width)]) {
      await openWall(page, { width, height: 800 });
      for (const selector of ['.top .logo', '.foot .logo']) {
        const logo = page.locator(selector);
        await logo.scrollIntoViewIfNeeded();
        const box = await logo.boundingBox();
        // Whole px inside the box, so no px of the screenshot lies beyond it.
        const x = Math.ceil(box.x);
        const y = Math.ceil(box.y);
        const clip = { x, y, width: Math.floor(box.x + box.width) - x, height: Math.floor(box.y + box.height) - y };
        const shot = (await page.screenshot({ clip })).toString('base64');
        const brightest = await page.evaluate(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          const [w, h] = [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
          const drawn = canvas.getContext('2d');
          drawn.drawImage(image, 0, 0);
          const most = (...area) => drawn.getImageData(...area).data.reduce((max, v, i) => (i % 4 === 3 ? max : Math.max(max, v)), 0);
          return { top: most(0, 0, w, 1), right: most(w - 1, 0, 1, h), bottom: most(0, h - 1, w, 1), left: most(0, 0, 1, h), all: most(0, 0, w, h) };
        }, shot);
        expect.soft(brightest, `${selector} at ${width} px`).toEqual({ top: 0, right: 0, bottom: 0, left: 0, all: 255 });
      }
    }
    await context.close();
  });
}
