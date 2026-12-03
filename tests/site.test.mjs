import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { pages, stamp } from '../scripts/fingerprint.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const origin = 'https://freetoprompt.com/';
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
const text = html => html.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => entities[name]).trim();
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m => JSON.parse(m[1]));
const canonical = html => html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];

test('asset references carry the hash of the file they load', () => {
  for (const page of pages()) {
    const html = read(page);
    assert.equal(html, stamp(html), `${page} is stale; run node scripts/fingerprint.mjs`);
  }
});

test('every page has one heading, a unique title and description, and a matching canonical URL', () => {
  const titles = new Set(), descriptions = new Set();
  for (const page of pages()) {
    const html = read(page);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${page} needs exactly one h1`);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(title && !titles.has(title), `${page} needs a unique title`);
    assert.ok(description && description.length <= 160 && !descriptions.has(description), `${page} needs a unique description of at most 160 characters`);
    titles.add(title); descriptions.add(description);
    assert.equal(canonical(html), origin + (page === 'index.html' ? '' : page));
    assert.equal(html.match(/<meta property="og:url" content="([^"]+)">/)?.[1], canonical(html));
    assert.doesNotThrow(() => jsonLd(html), `${page} has invalid JSON-LD`);
  }
});

test('the sitemap lists every page in the repository and internal links resolve', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  for (const page of pages()) {
    const html = read(page);
    assert.ok(listed.includes(canonical(html)), `${page} is missing from sitemap.xml`);
    for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)) {
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      assert.ok(existsSync(new URL(href === './' ? 'index.html' : href, root)), `${page} links to missing ${href}`);
    }
  }
  assert.equal(new Set(listed).size, listed.length);
  assert.ok(listed.every(url => url.startsWith(origin)));
});

test('FAQ structured data matches the visible questions and answers exactly', () => {
  const html = read('index.html');
  const faq = html.match(/<div class="faq">(.*?)\n      <\/div>/s)[1];
  const visible = [...faq.matchAll(/<h3>(.*?)<\/h3><p>(.*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])]);
  const page = jsonLd(html).find(item => item['@type'] === 'FAQPage');
  assert.ok(visible.length >= 5);
  assert.deepEqual(page.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), visible);
});

test('the home page describes a free web application', () => {
  const app = jsonLd(read('index.html')).find(item => item['@type'] === 'WebApplication');
  assert.equal(app.url, origin);
  assert.equal(app.isAccessibleForFree, true);
  assert.deepEqual(app.offers, {'@type': 'Offer', price: '0', priceCurrency: 'USD'});
});
