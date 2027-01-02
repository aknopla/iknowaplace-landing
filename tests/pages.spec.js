// The text pages, in a browser: privacy, terms, contact and the page for an
// address that has none. S19 of AP-477, and the browser half of S13 and S14:
// the pages are served at their addresses without ".html" and nothing on them
// fails to load.
'use strict';
const { test, expect } = require('@playwright/test');
const { watch, sideways } = require('./support/browser.js');
const { TEXT_WIDTHS, TEXT_DRAWN } = require('./support/sizes.js');
const { BASE, AT_ROOT } = require('./support/servers.js');
const data = require('../questions.js');

const EMAIL = 'hi@iknowaplace.app';
const TEXT_PAGES = [
  { address: 'privacy', name: 'Privacy Policy', question: 'What do you keep about me?', fill: 'rgb(39, 157, 253)', list: true },
  { address: 'terms-of-service', name: 'Terms & Conditions', question: 'What are the rules?', fill: 'rgb(224, 169, 18)', list: true },
  { address: 'contact', name: 'Contact us', question: 'How do I reach you?', fill: 'rgb(22, 204, 149)', list: false },
];
const SIZES = TEXT_DRAWN;
// As drawn, in px, at 1440 and at 390.
const TYPE = { 1440: { question: 72, h2: 34, lead: 22, text: 18 }, 390: { question: 34, h2: 27, lead: 19, text: 17 } };

async function open(page, address, size) {
  await page.setViewportSize(size);
  const response = await page.goto(address);
  await page.evaluate(() => document.fonts.ready);
  return response;
}

for (const { address, name, question, fill, list } of TEXT_PAGES) {
  test(`/${address} is served without .html and loads whole`, async ({ page }) => {
    const failed = watch(page);
    const response = await open(page, address, SIZES[0]);
    expect(response.status()).toBe(200);
    expect(failed).toEqual([]);
    // Nothing moves and the page needs no script.
    expect(await page.locator('script').count()).toBe(0);
  });

  for (const size of SIZES) {
    const at = `/${address} at ${size.width}×${size.height}`;

    test(`S19: ${at} shows one sign, in the page's fill, asking the page's question`, async ({ page }) => {
      await open(page, address, size);
      const sign = page.locator('.page-sign');
      await expect(sign).toHaveCount(1);
      await expect(sign.locator('.q')).toHaveText(question);
      await expect(sign.locator('.q')).toHaveCSS('text-transform', 'uppercase');
      await expect(sign.locator('.q')).toHaveCSS('font-weight', '800');
      await expect(sign).toHaveCSS('background-color', fill);
      // The page's proper name is its h1, inside the sign.
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(sign.getByRole('heading', { level: 1 })).toHaveText(name);
      // The sign is as wide as the band, under the same top bar as the landing page.
      const widths = await page.evaluate(() => {
        const band = document.querySelector('.band');
        const style = getComputedStyle(band);
        return {
          sign: document.querySelector('.page-sign').getBoundingClientRect().width,
          band: band.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
          bandColour: style.backgroundColor,
        };
      });
      expect(Math.abs(widths.sign - widths.band)).toBeLessThanOrEqual(0.5);
      expect(widths.bandColour).toBe('rgb(0, 0, 0)');
      const top = page.locator('header.top');
      await expect(top.locator('.logo')).toBeVisible();
      await expect(top.getByRole('link', { name: 'Get the app' })).toHaveAttribute('href', data.APP_URL);
      await expect(page.getByRole('contentinfo')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    });

    test(`S19: ${at} keeps the fill to the sign, and the text to 680 px of ink on white`, async ({ page }) => {
      await open(page, address, size);
      const found = await page.evaluate((fillColour) => {
        const out = { filled: [], wide: [], notInk: [], overflow: [], weights: new Set(), italic: [] };
        const sign = document.querySelector('.page-sign');
        for (const el of document.body.querySelectorAll('*')) {
          const style = getComputedStyle(el);
          if (!el.getClientRects().length) continue;
          if (style.backgroundColor === fillColour && el !== sign) out.filled.push(el.className || el.tagName);
          if (el.scrollWidth > el.clientWidth + 1 && style.display !== 'inline') out.overflow.push(`${el.tagName}.${el.className}`);
        }
        const prose = document.querySelector('.prose');
        out.proseWidth = prose.getBoundingClientRect().width;
        out.proseBackground = getComputedStyle(document.querySelector('main')).backgroundColor;
        for (const el of prose.querySelectorAll('*')) {
          const style = getComputedStyle(el);
          if (el.getBoundingClientRect().width > 680.5) out.wide.push(el.tagName);
          if (style.color !== 'rgb(17, 17, 17)') out.notInk.push(`${el.tagName} ${style.color}`);
          if (style.fontStyle !== 'normal') out.italic.push(el.tagName);
          out.weights.add(style.fontWeight);
        }
        out.weights = [...out.weights].sort();
        const px = (selector) => { const el = document.querySelector(selector); return el ? parseFloat(getComputedStyle(el).fontSize) : null; };
        out.type = { question: px('.page-sign .q'), h2: px('.prose h2'), lead: px('.prose > p:first-child'), text: px('.prose h2 + p') };
        out.rule = getComputedStyle(document.querySelector('.prose h2')).borderTopWidth;
        out.lineHeight = parseFloat(getComputedStyle(document.querySelector('.prose h2 + p')).lineHeight) / out.type.text;
        const link = prose.querySelector('a');
        out.link = link ? [getComputedStyle(link).textDecorationLine, getComputedStyle(link).textDecorationThickness, getComputedStyle(link).color] : null;
        return out;
      }, fill);
      expect(found.filled).toEqual([]);
      expect(found.wide).toEqual([]);
      expect(found.proseWidth).toBeLessThanOrEqual(680);
      expect(found.notInk).toEqual([]);
      expect(found.italic).toEqual([]);
      expect(found.overflow).toEqual([]);
      expect(found.proseBackground).toBe('rgb(255, 255, 255)');
      // Two weights of Inter and no third.
      expect(found.weights).toEqual(['500', '800']);
      // The sizes as drawn, within a px.
      const want = TYPE[size.width];
      expect(Math.abs(found.type.question - want.question)).toBeLessThanOrEqual(1);
      expect(Math.abs(found.type.h2 - want.h2)).toBeLessThanOrEqual(1);
      expect(Math.abs(found.type.text - want.text)).toBeLessThanOrEqual(0.5);
      if (found.type.lead !== null) expect(Math.abs(found.type.lead - want.lead)).toBeLessThanOrEqual(1);
      expect(found.rule).toBe('4px');
      expect(found.lineHeight).toBeCloseTo(1.6, 2);
      if (found.link) expect(found.link).toEqual(['underline', '2px', 'rgb(17, 17, 17)']);
      expect(await page.evaluate(sideways)).toBe(0);
      // The fill does come behind a link under the pointer.
      const link = page.locator('.prose a').first();
      if (await link.count()) {
        await link.hover();
        await expect(link).toHaveCSS('background-color', fill);
      }
    });

    if (list) {
      test(`S19: ${at} lists its sections under "On this page", each row leading to its section`, async ({ page }) => {
        await open(page, address, size);
        const rail = page.getByRole('navigation', { name: 'On this page' });
        await expect(rail).toBeVisible();
        const headings = await page.locator('.prose h2').evaluateAll((all) => all.map((h) => ({ id: h.id, text: h.textContent })));
        expect(headings.length).toBeGreaterThanOrEqual(3);
        const rows = rail.locator('ol > li > a');
        await expect(rows).toHaveCount(headings.length);
        for (let i = 0; i < headings.length; i += 1) {
          await expect(rows.nth(i).locator('b')).toHaveText(String(i + 1));
          await expect(rows.nth(i).locator('span')).toHaveText(headings[i].text.replace(/^\d+\.\s*/, ''));
          await expect(rows.nth(i)).toHaveAttribute('href', `#${headings[i].id}`);
          await expect(rows.nth(i)).toHaveCSS('border-top-width', '2px');
        }
        // Right of the text at 1440, above it at 390; never following the scroll.
        const boxes = await page.evaluate(() => {
          const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY, width: r.width }; };
          return { rail: box('.rail'), prose: box('.prose'), position: getComputedStyle(document.querySelector('.rail')).position };
        });
        expect(boxes.position).toBe('static');
        if (size.width >= 1100) {
          expect(boxes.rail.left).toBeGreaterThanOrEqual(boxes.prose.right);
          expect(Math.abs(boxes.rail.top - boxes.prose.top)).toBeLessThanOrEqual(1);
          expect(boxes.rail.width).toBe(300);
        } else {
          expect(boxes.rail.bottom).toBeLessThanOrEqual(boxes.prose.top);
        }
        // A row leads to its section.
        const last = headings.length - 1;
        await rows.nth(last).click();
        await expect(page).toHaveURL(new RegExp(`#${headings[last].id}$`));
        await expect(page.locator(`#${headings[last].id}`)).toBeInViewport();
        // The fill comes behind a row under the pointer.
        await page.evaluate(() => window.scrollTo(0, 0));
        await rows.first().hover();
        await expect(rows.first()).toHaveCSS('background-color', fill);
      });
    } else {
      test(`S19: ${at} has no list, and its button starts an email`, async ({ page }) => {
        await open(page, address, size);
        await expect(page.locator('.rail')).toHaveCount(0);
        const sign = page.locator('.page-sign');
        await expect(sign.getByText('We read every message.', { exact: true })).toBeVisible();
        const rows = sign.locator('.answer');
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0).locator('dt')).toHaveText('Email');
        await expect(rows.nth(0).locator('dd')).toHaveText(EMAIL);
        await expect(rows.nth(1).locator('dt')).toHaveText('We aim to reply');
        await expect(rows.nth(1).locator('dd')).toHaveText('Within one business day');
        await expect(sign.getByRole('link', { name: 'Write to us' })).toHaveAttribute('href', `mailto:${EMAIL}`);
      });
    }
  }
}

test('the list of sections moves beside the text at 1100 px', async ({ page }) => {
  for (const [width, beside] of [[1099, false], [1100, true]]) {
    await open(page, 'privacy', { width, height: 800 });
    const boxes = await page.evaluate(() => ({
      rail: document.querySelector('.rail').getBoundingClientRect(),
      prose: document.querySelector('.prose').getBoundingClientRect(),
    }));
    expect(boxes.rail.left >= boxes.prose.right, `at ${width} px`).toBe(beside);
    expect(await page.evaluate(sideways)).toBe(0);
  }
});

for (const width of TEXT_WIDTHS) {
  test(`no text page scrolls sideways or is wider than its box at ${width} px`, async ({ page }) => {
    for (const { address } of TEXT_PAGES) {
      await open(page, address, { width, height: 800 });
      expect(await page.evaluate(sideways), address).toBe(0);
      const overflow = await page.evaluate(() => [...document.body.querySelectorAll('*')]
        .filter((el) => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline')
        .map((el) => `${el.tagName}.${el.className}`));
      expect(overflow, address).toEqual([]);
      expect(await page.evaluate(() => document.querySelector('.prose').getBoundingClientRect().width)).toBeLessThanOrEqual(680);
    }
  });
}

test('/terms, the old address, leads to /terms-of-service', async ({ page }) => {
  await page.goto('terms');
  await page.waitForURL(/\/terms-of-service$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions');
});

for (const size of SIZES) {
  test(`S19: an unknown address shows the outlined sign at ${size.width}×${size.height}, with its styles and links working`, async ({ page }) => {
    const failed = watch(page);
    const response = await open(page, 'no/such/page', size);
    expect(response.status()).toBe(404);
    // Only the address itself answered 404: the stylesheet, fonts and icons loaded.
    expect(failed).toEqual([expect.stringMatching(/^404 .*\/no\/such\/page$/)]);
    const sign = page.locator('.page-sign');
    await expect(sign).toHaveCount(1);
    await expect(sign.locator('.q')).toHaveText('Where did that page go?');
    await expect(sign.locator('.q')).toHaveCSS('text-transform', 'uppercase');
    await expect(sign).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(sign).toHaveCSS('border-top-color', 'rgb(255, 255, 255)');
    await expect(sign).toHaveCSS('border-top-width', '3px');
    await expect(sign).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    expect(await page.evaluate(sideways)).toBe(0);
    await sign.getByRole('link', { name: 'Back to the questions' }).click();
    await page.waitForURL(/\/iknowaplace-landing\/$/);
  });
}

// The legacy site's addresses ended in a slash. Pages has no page at them, so
// the 404 page's script leads on: the status is 404, and only a browser moves.
for (const [old, now, heading] of [
  ['privacy/', 'privacy', 'Privacy Policy'],
  ['terms/', 'terms-of-service', 'Terms & Conditions'],
  ['terms-of-service/', 'terms-of-service', 'Terms & Conditions'],
  ['contact/', 'contact', 'Contact us'],
]) {
  test(`the legacy address /${old} leads to /${now}`, async ({ page }) => {
    const response = await page.goto(`${old}?from=old#top`);
    expect(response.status()).toBe(404);
    await page.waitForURL(new RegExp(`/iknowaplace-landing/${now}\\?from=old#top$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  });
}

// A folder's address has no page either, and must not be retried: Pages leads
// /icons back to /icons/, which would never end.
for (const folder of ['icons/', 'fonts/', 'tests/support/', 'icons']) {
  test(`a folder's address, /${folder}, shows the 404 page and stays there`, async ({ page }) => {
    const failed = watch(page);
    await page.goto(folder);
    await expect(page.locator('.page-sign .q')).toHaveText('Where did that page go?');
    await page.evaluate(() => document.fonts.ready);
    expect(new URL(page.url()).pathname).toBe(`/iknowaplace-landing/${folder.replace(/\/?$/, '/')}`);
    // One 404 for the address, and nothing else asked for twice or failed.
    expect(failed.filter((line) => !/^404 /.test(line))).toEqual([]);
    expect(failed.length).toBe(1);
  });
}

test('the preview address without its last slash leads to the site, as on Pages', async ({ page }) => {
  await page.goto(BASE.slice(0, -1));
  await page.waitForURL(/\/iknowaplace-landing\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every day, a question no app answers.');
});

test.describe('served at the root, as on the domain', () => {
  test('an unknown address shows the 404 page with its styles, and its links lead to the root', async ({ page }) => {
    const failed = watch(page);
    const response = await page.goto(`${AT_ROOT}no/such/page`);
    expect(response.status()).toBe(404);
    await page.evaluate(() => document.fonts.ready);
    expect(failed).toEqual([expect.stringMatching(/^404 .*\/no\/such\/page$/)]);
    await expect(page.locator('.page-sign')).toHaveCSS('border-top-width', '3px');
    await page.getByRole('link', { name: 'Back to the questions' }).click();
    await page.waitForURL(AT_ROOT);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every day, a question no app answers.');
  });

  test('a legacy address leads to its page, and the pages answer without .html', async ({ page }) => {
    await page.goto(`${AT_ROOT}terms/`);
    await page.waitForURL(`${AT_ROOT}terms-of-service`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions');
    expect((await page.goto(`${AT_ROOT}privacy`)).status()).toBe(200);
  });

  // A path that starts with two slashes reads as another host when it is
  // handed to the browser as an address. The 404 page never does that.
  for (const path of ['//other.example/', '//other.example/login/', '/%5Cother.example/', '//privacy/', '//a:b/']) {
    test(`the address ${path} shows the 404 page and goes nowhere`, async ({ page }) => {
      const asked = [];
      page.on('request', (request) => asked.push(new URL(request.url()).host));
      await page.goto(`${AT_ROOT.slice(0, -1)}${path}`);
      await expect(page.locator('.page-sign .q')).toHaveText('Where did that page go?');
      await expect(page.locator('.page-sign')).toHaveCSS('border-top-width', '3px');
      expect(new URL(page.url()).host).toBe(new URL(AT_ROOT).host);
      expect([...new Set(asked)]).toEqual([new URL(AT_ROOT).host]);
    });
  }
});

test('/terms, where a browser does not follow the refresh, is a whole page that links on', async ({ request, page }) => {
  const html = await (await request.get('terms')).text();
  // Shown without its refresh, as a browser that blocks it would.
  await page.route('**/terms', (route) => route.fulfill({ contentType: 'text/html', body: html.replace(/<meta http-equiv="refresh"[^>]*>/, '') }));
  await page.goto('terms');
  await expect(page.locator('header.top .logo')).toBeVisible();
  await expect(page.locator('.page-sign')).toHaveCSS('background-color', 'rgb(224, 169, 18)');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions');
  await page.getByRole('link', { name: 'Read the terms' }).click();
  await page.waitForURL(/\/terms-of-service$/);
});

test('the footer leads to privacy, terms and contact from a text page, and the mark leads home', async ({ page }) => {
  await page.goto('contact');
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await page.waitForURL(/\/privacy$/);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms' }).click();
  await page.waitForURL(/\/terms-of-service$/);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Contact' }).click();
  await page.waitForURL(/\/contact$/);
  await page.getByRole('banner').getByRole('link', { name: 'I know a place, home' }).click();
  await page.waitForURL(/\/iknowaplace-landing\/$/);
});

// Past its end a page is black, like its footer. Safari shows that under its
// floating bar (iOS 26 and later); here a window taller than the page does.
// /terms is left out: it leads on before it can be looked at.
for (const address of ['./', 'privacy', 'terms-of-service', 'contact', 'no/such/page']) {
  test(`below the footer of ${address} there is black, and no white strip`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(address);
    await page.evaluate(() => document.fonts.ready);
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 390, height: tall + 200 });
    const end = await page.evaluate(() => Math.ceil(document.body.getBoundingClientRect().bottom));
    expect(end).toBeLessThanOrEqual(tall + 100);
    const shot = (await page.screenshot({ clip: { x: 0, y: end, width: 390, height: 100 }, scale: 'css' })).toString('base64');
    const lightest = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data.reduce((most, v, i) => (i % 4 === 3 ? most : Math.max(most, v)), 0);
    }, shot);
    expect(lightest).toBe(0);
    // Safari takes the colour from <body>, which these browsers do not show.
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    // The last of the page's own white touches the footer.
    expect(await page.evaluate(() => document.querySelector('.foot').getBoundingClientRect().top
      - document.querySelector('main').getBoundingClientRect().bottom)).toBe(0);
  });
}
