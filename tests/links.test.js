// S12, and the unit half of S14: every link names a file that exists, every
// link is relative, and the sitemap lists every page.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  ROOT, ORIGIN, PAGES, NOT_PAGES, fileOf, read, htmlFiles, references, isExternal, served, between,
} = require('./support/site.js');

test('every HTML file at the root is a known page or a known exception', () => {
  const known = [...PAGES.map(fileOf), ...NOT_PAGES].sort();
  assert.deepEqual(htmlFiles(), known);
});

test('every link to this site names a file that exists', () => {
  for (const file of htmlFiles()) {
    for (const ref of references(read(file))) {
      if (isExternal(ref) || ref.startsWith('#')) continue;
      assert.ok(served(ref), `${file} links to "${ref}", which names no file`);
    }
  }
});

test('no link starts at the root of the domain', () => {
  // The site is served at / on the domain and under /iknowaplace-landing/ on
  // the preview address, so "/privacy" works on one and not the other.
  for (const file of [...htmlFiles(), ...fs.readdirSync(ROOT).filter((name) => name.endsWith('.css'))]) {
    const refs = file.endsWith('.css')
      ? [...read(file).matchAll(/url\(([^)]*)\)/g)].map((m) => m[1].replace(/["']/g, ''))
      : references(read(file));
    for (const ref of refs) {
      // The one exception: 404.html is served at any depth, and without
      // scripts it can only name the root of the domain.
      if (file === '404.html' && ref === '/') continue;
      assert.ok(!ref.startsWith('/'), `${file}: "${ref}" starts with a slash`);
    }
  }
});

test('a link between pages leaves out .html', () => {
  for (const file of htmlFiles()) {
    for (const ref of references(read(file))) {
      if (isExternal(ref)) continue;
      assert.ok(!/\.html(?:[#?]|$)/.test(ref), `${file}: "${ref}" names the file, not the address`);
    }
  }
});

test('every page names this repo, so a check can tell the site from the one it replaced', () => {
  for (const file of htmlFiles().filter((f) => !f.startsWith('google'))) {
    assert.match(read(file), /<meta name="source" content="aknopla\/iknowaplace-landing">/, file);
  }
});

test('every page names its own address as canonical', () => {
  for (const page of PAGES) {
    assert.ok(
      read(fileOf(page)).includes(`<link rel="canonical" href="${ORIGIN}/${page}">`),
      `${fileOf(page)} has no canonical link to ${ORIGIN}/${page}`,
    );
  }
});

test('the footer is the same on every page', () => {
  const footers = htmlFiles()
    .filter((f) => !f.startsWith('google'))
    .map((f) => [f, between(read(f), '<footer', '</footer>')]);
  for (const [file, footer] of footers) {
    assert.ok(footer, `${file} has no footer`);
    assert.equal(footer, footers[0][1], `${file}'s footer differs from ${footers[0][0]}'s`);
  }
});

test('the footer leads to privacy, terms and contact', () => {
  const footer = between(read('index.html'), '<footer', '</footer>');
  for (const page of ['privacy', 'terms-of-service', 'contact']) {
    assert.ok(footer.includes(`href="${page}"`), `the footer has no link to ${page}`);
  }
});

test('the sitemap lists every page and nothing else', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, PAGES.map((p) => `${ORIGIN}/${p}`).sort());
});

test('the files for crawlers are there, and robots.txt names the sitemap', () => {
  for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt', '404.html', '.nojekyll']) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} is missing`);
  }
  assert.match(read('robots.txt'), new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, 'm'));
});

test('llms.txt links only to pages that exist', () => {
  const links = [...read('llms.txt').matchAll(/\]\((https?:[^)]*)\)/g)].map((m) => m[1]);
  assert.ok(links.length > 0);
  for (const link of links) {
    assert.ok(link.startsWith(`${ORIGIN}/`), `${link} leaves the site`);
    assert.ok(PAGES.includes(link.slice(ORIGIN.length + 1)), `${link} is not a page`);
  }
});

test('/terms, the old address, leads to /terms-of-service', () => {
  assert.match(read('terms.html'), /<meta http-equiv="refresh" content="0; url=terms-of-service">/);
});

test('the page makes no request to another company', () => {
  // Fonts, styles, scripts and images come from this repo. A link a visitor
  // chooses to follow (an <a>) is not a request the page makes.
  for (const file of htmlFiles()) {
    const html = read(file);
    const loaded = [
      ...html.matchAll(/<(?:script|img|iframe|source|video|audio)\b[^>]*\ssrc="([^"]*)"/g),
      ...html.matchAll(/<link\b(?![^>]*rel="canonical")[^>]*\shref="([^"]*)"/g),
    ].map((m) => m[1]);
    for (const ref of loaded) assert.ok(!isExternal(ref), `${file} loads ${ref}`);
  }
  for (const css of fs.readdirSync(ROOT).filter((f) => f.endsWith('.css'))) {
    assert.doesNotMatch(read(css), /url\(\s*["']?(?:https?:)?\/\//, `${css} loads from another host`);
    assert.doesNotMatch(read(css), /@import/, `${css} imports a stylesheet`);
  }
});

test('every page\'s link-preview tags repeat its title, description and address, and name an image that exists', () => {
  const meta = (html, key) => {
    const found = html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`));
    return found ? found[1] : null;
  };
  for (const page of PAGES) {
    const html = read(fileOf(page));
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)[1];
    assert.equal(meta(html, 'og:title'), title, `${page || 'home'}: og:title`);
    assert.equal(meta(html, 'og:description'), meta(html, 'description'), `${page || 'home'}: og:description`);
    assert.equal(meta(html, 'og:url'), canonical, `${page || 'home'}: og:url`);
    const image = meta(html, 'og:image');
    assert.ok(image.startsWith(`${ORIGIN}/`), `${page || 'home'}: og:image is a full address on the domain`);
    assert.ok(served(image.slice(ORIGIN.length + 1)), `${page || 'home'}: og:image names no file`);
  }
});

test('every page carries the same icons, and each names a file that exists', () => {
  // 404.html writes its own in a script, so the lines are read from the source.
  const icons = (file) => [...read(file).matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]*)"[^>]*>/g)];
  const expected = ['icons/favicon-32.png', 'icons/favicon-16.png', 'icons/favicon.svg', 'icons/apple-touch-icon.png'];
  for (const file of htmlFiles().filter((f) => !f.startsWith('google'))) {
    assert.deepEqual(icons(file).map((m) => m[1]), expected, file);
  }
  for (const icon of expected) assert.ok(served(icon), `${icon} is missing`);
});

test('a script named by a page is seen by these tests', () => {
  // references() once dropped whole <script> elements, src and all.
  assert.deepEqual(references('<script src="wall.js"></script><script>var a = \'<a href="x">\';</script>'), ['wall.js']);
  assert.ok(references(read('index.html')).some((ref) => /^wall\.js(?:\?|$)/.test(ref)));
});

test('every email address in a page is kept from Cloudflare\'s rewriting', () => {
  // On the domain Cloudflare replaces an address it finds in a page and adds a
  // script that puts it back, unless the address is inside these comments.
  for (const file of htmlFiles()) {
    const html = read(file);
    const body = html.slice(html.indexOf('<body'));
    const left = body.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, '');
    assert.doesNotMatch(left, /[\w.+-]+@[\w-]+\.[\w.]+/, `${file} has an address outside <!--email_off-->`);
  }
  assert.match(read('contact.html'), /<!--email_off-->/);
});
