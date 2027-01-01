// The wall under 700 px, on a touch screen: one still column. S9 of AP-477.
'use strict';
const { test, expect } = require('@playwright/test');
const { NARROW, NARROWEST, TABLET, name } = require('./support/sizes.js');
const { watch, settle, openWall, clipped, sideways } = require('./support/browser.js');
const data = require('../questions.js');
const { STACK_ANSWERED } = require('../picker.js');

test.use({ hasTouch: true });

// Runs in the page: every element's box, as one string to compare.
function everyRect() {
  return [...document.body.querySelectorAll('*')].map((el) => {
    const r = el.getBoundingClientRect();
    return `${el.tagName}.${el.className}:${r.x},${r.y},${r.width},${r.height}`;
  }).join('\n');
}

for (const size of NARROW) {
  test.describe(`at ${name(size)}, with touch`, () => {
    test('S9: the main box first, nine questions, the unanswered sign last with its line', async ({ page }) => {
      const failed = watch(page);
      await openWall(page, size);
      expect(failed).toEqual([]);
      await expect(page.locator('#wall')).toHaveAttribute('data-mode', 'stack');
      const order = await page.evaluate(() => [...document.querySelectorAll('#wall .main-box, #wall .sign')]
        .map((el) => ({ kind: el.className, top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom }))
        .sort((a, b) => a.top - b.top));
      expect(order[0].kind).toContain('main-box');
      expect(order[order.length - 1].kind).toContain('sign--unanswered');
      // Nothing sits beside or below the unanswered sign.
      for (const other of order.slice(0, -1)) expect(other.bottom).toBeLessThanOrEqual(order[order.length - 1].top);
      await expect(page.locator('#wall .sign--answered')).toHaveCount(STACK_ANSWERED);
      expect(await page.locator('#wall .sign--answered .q').allTextContents())
        .toEqual(expect.arrayContaining(data.ANSWERED.slice(0, STACK_ANSWERED).map((it) => it.q)));
      const last = page.locator('#wall .sign--unanswered');
      await expect(last).toHaveCount(1);
      await expect(last.locator('.q')).toHaveText(data.UNANSWERED.q);
      await expect(last.getByText('Nobody has mapped this yet.', { exact: true })).toBeVisible();
      // Questions only: no sign holds answers or a button.
      await expect(page.locator('#wall .sign').locator('.d, .go, .answer')).toHaveCount(0);
      // Some full width, some two to a row.
      const widths = await page.evaluate(() => [...document.querySelectorAll('#wall .sign--answered')].map((s) => Math.round(s.getBoundingClientRect().width)));
      expect(new Set(widths).size).toBe(2);
    });

    test('S9: a tap on a sign changes nothing', async ({ page }) => {
      await openWall(page, size);
      const before = await page.evaluate(everyRect);
      const count = await page.locator('#wall .sign').count();
      expect(count).toBe(STACK_ANSWERED + 1);
      for (let i = 0; i < count; i += 1) {
        const sign = page.locator('#wall .sign').nth(i);
        // To the middle of the window: at its top and foot the bar and the second
        // section lie over the signs, and a tap there would be theirs.
        await sign.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const scroll = await page.evaluate(() => window.scrollY);
        const still = await page.evaluate(everyRect);
        await sign.tap();
        await settle(page);
        expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
        expect(await page.evaluate(everyRect), `after a tap on sign ${i}`).toBe(still);
        await expect(page.locator('#wall .is-open')).toHaveCount(0);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(everyRect)).toBe(before);
    });

    test('S9: Tab stops on no sign', async ({ page, browserName }) => {
      await openWall(page, size);
      const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
      const stops = [];
      // More presses than the page has links, so the whole order is walked.
      const links = await page.locator('a[href]').count();
      for (let press = 0; press < links + 2; press += 1) {
        await page.keyboard.press(key);
        stops.push(await page.evaluate(() => {
          const active = document.activeElement;
          return { inSign: !!active.closest('.sign'), tag: active.tagName, text: active.textContent.trim().slice(0, 30) };
        }));
      }
      expect(stops.filter((stop) => stop.inSign)).toEqual([]);
      // The walk did move: it reached the top bar's button and the footer.
      expect(stops.map((stop) => stop.text)).toEqual(expect.arrayContaining(['Get the app', 'Contact']));
      expect(await page.locator('#wall [tabindex]').count()).toBe(0);
    });

    test('S9: nothing is clipped and nothing scrolls sideways', async ({ page }) => {
      await openWall(page, size);
      expect(await page.evaluate(clipped)).toEqual([]);
      expect(await page.evaluate(sideways)).toBe(0);
      // Every question is set no smaller than the floor.
      const sizes = await page.evaluate(() => [...document.querySelectorAll('#wall .q')].map((q) => parseFloat(getComputedStyle(q).fontSize)));
      for (const px of sizes) expect(px).toBeGreaterThanOrEqual(15);
    });
  });
}

// A touch screen 700 px or wider (a tablet) keeps the three-column wall. There
// is no pointer to hover with, so a tap opens a sign.
test('on a tablet a tap opens a sign, a tap on another moves on, a tap elsewhere closes', async ({ page }) => {
  const size = TABLET;
  await openWall(page, size);
  await expect(page.locator('#wall')).toHaveAttribute('data-mode', 'columns');
  const signs = page.locator('#wall .sign');
  const count = await signs.count();
  const main = await page.evaluate(() => JSON.stringify(document.querySelector('.main-box').getBoundingClientRect()));
  for (let i = 0; i < count; i += 1) {
    await signs.nth(i).tap({ position: { x: 12, y: 12 } });
    await expect(signs.nth(i)).toHaveClass(/is-open/);
    await expect(page.locator('#wall .sign.is-open')).toHaveCount(1);
    expect(await page.evaluate(clipped)).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(document.querySelector('.main-box').getBoundingClientRect()))).toBe(main);
    // The button inside the opened sign can be reached: it is shown and leads on.
    await expect(signs.nth(i).locator('.go')).toBeVisible();
    await expect(signs.nth(i).locator('.go')).toHaveAttribute('href', data.APP_URL);
  }
  await page.locator('.main-box').tap();
  await expect(page.locator('#wall .sign.is-open')).toHaveCount(0);
  await signs.first().tap({ position: { x: 12, y: 12 } });
  await expect(signs.first()).toHaveClass(/is-open/);
  await page.locator('header.top').tap({ position: { x: size.width / 2, y: 10 } });
  await expect(page.locator('#wall .sign.is-open')).toHaveCount(0);
});

test('on a tablet a tap where a closed sign\'s button will be opens the sign and goes nowhere', async ({ page }) => {
  // Nothing may leave for the App Store, and a test that fails must not ask it.
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const failed = watch(page);
  await openWall(page, TABLET);
  const signs = page.locator('#wall .sign');
  const count = await signs.count();
  const address = page.url();
  for (let i = 0; i < count; i += 1) {
    // Close whatever is open, then tap the bottom left, where the button rises in.
    await page.locator('.main-box').tap();
    await expect(page.locator('#wall .sign.is-open')).toHaveCount(0);
    const box = await signs.nth(i).boundingBox();
    await signs.nth(i).tap({ position: { x: 40, y: box.height - 28 } });
    await expect(signs.nth(i)).toHaveClass(/is-open/);
    expect(page.url()).toBe(address);
  }
  // A tap that had landed on a button would have asked for its address.
  await page.locator('.main-box').tap();
  await expect(page.locator('#wall .sign.is-open')).toHaveCount(0);
  expect(page.url()).toBe(address);
  expect(failed).toEqual([]);
});

test(`at ${name(NARROWEST)}, the narrowest phone, the page fits its window`, async ({ page }) => {
  await openWall(page, NARROWEST);
  expect(await page.evaluate(sideways)).toBe(0);
  expect(await page.evaluate(clipped)).toEqual([]);
  // The mark alone is the logo here; the button is whole.
  const logo = await page.locator('header.top .logo').boundingBox();
  expect(Math.abs(logo.width / logo.height - 1.18 / 1.1467)).toBeLessThan(0.02);
  await expect(page.locator('header.top a.button')).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: 'I know a place, home' })).toBeVisible();
});
