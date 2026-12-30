// What the unit tests know about the site: where it is, which files are pages,
// and how to read an HTML file without a browser. Shared by every *.test.js.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const ORIGIN = 'https://iknowaplace.app';

// Every page a visitor can land on, by its address under the site's root.
// A new page gets a line here; the sitemap must then list it.
const PAGES = ['', 'privacy', 'terms-of-service', 'contact'];

// HTML files at the root that are served but are not pages of their own:
// the page for an unknown address, the old address of the terms, and the file
// Google reads to verify the domain.
const NOT_PAGES = ['404.html', 'terms.html', 'google1edec72870d84649.html'];

const fileOf = (page) => (page === '' ? 'index.html' : `${page}.html`);
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const htmlFiles = () => fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();

// Every address an HTML file points at: href, src and the target of a refresh.
function references(source) {
  // A script's body builds strings, it does not link; its opening tag does (src).
  const html = source.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g, '$1');
  const found = [];
  for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) found.push(m[1]);
  for (const m of html.matchAll(/http-equiv="refresh"\s+content="[^"]*url=([^"]*)"/g)) found.push(m[1]);
  return found;
}

const isExternal = (ref) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref);

// The file GitHub Pages serves for a relative address: the file itself,
// index.html for a directory, or the file with ".html" added.
function served(ref) {
  const clean = ref.split('#')[0].split('?')[0];
  const target = path.join(ROOT, clean);
  if (!target.startsWith(ROOT)) return null;
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    const index = path.join(target, 'index.html');
    return fs.existsSync(index) ? index : null;
  }
  return fs.existsSync(`${target}.html`) ? `${target}.html` : null;
}

// The words of a piece of HTML, markup aside: tags dropped, entities decoded,
// white space collapsed.
function textOf(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function between(html, open, close) {
  const start = html.indexOf(open);
  const end = html.indexOf(close, start);
  if (start < 0 || end < 0) return null;
  return html.slice(start, end + close.length);
}

module.exports = {
  ROOT, ORIGIN, PAGES, NOT_PAGES, fileOf, read, htmlFiles, references, isExternal, served, textOf, between,
};
