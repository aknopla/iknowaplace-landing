// The small pages, in a browser: they are served at their addresses without
// ".html", nothing on them fails to load, and none scrolls sideways.
'use strict';
const { test, expect } = require('@playwright/test');

const TEXT_PAGES = [
  ['privacy', 'Privacy Policy'],
  ['terms-of-service', 'Terms & Conditions'],
  ['contact', 'Contact us'],
];

// Every response the page asks for, so a test can say none failed.
function watch(page) {
  const failed = [];
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => failed.push(`failed ${r.url()}`));
  return failed;
}

for (const [address, heading] of TEXT_PAGES) {
  test(`/${address} is served without .html and shows "${heading}"`, async ({ page }) => {
    const failed = watch(page);
    const response = await page.goto(address);
    expect(response.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await page.evaluate(() => document.fonts.ready);
    expect(failed).toEqual([]);
  });

  for (const width of [320, 390, 1440]) {
    test(`/${address} does not scroll sideways at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(address);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
}

test('/terms, the old address, leads to /terms-of-service', async ({ page }) => {
  await page.goto('terms');
  await page.waitForURL(/\/terms-of-service$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions');
});

test('an unknown address shows the 404 page, with its styles and links working', async ({ page }) => {
  const failed = watch(page);
  const response = await page.goto('no/such/page');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is no page here.');
  await page.evaluate(() => document.fonts.ready);
  // Only the address itself answered 404: the stylesheet, fonts and icons loaded.
  expect(failed).toEqual([expect.stringMatching(/^404 .*\/no\/such\/page$/)]);
  await page.getByRole('link', { name: 'home page' }).click();
  await page.waitForURL(/\/iknowaplace-landing\/$/);
});

test('a legacy address that ends in a slash leads to the page', async ({ page }) => {
  await page.goto('privacy/');
  await page.waitForURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy');
});

test('the footer leads to privacy, terms and contact from a text page', async ({ page }) => {
  await page.goto('contact');
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await page.waitForURL(/\/privacy$/);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms' }).click();
  await page.waitForURL(/\/terms-of-service$/);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Contact' }).click();
  await page.waitForURL(/\/contact$/);
});
