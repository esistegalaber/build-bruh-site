import { test } from 'node:test';
import assert from 'node:assert/strict';
import { h1Texts, links, linksTo, metaDescription, readBuilt } from './html.mjs';

test('TC1: landing index links to sign-in and the docs', () => {
  const html = readBuilt('landing', 'index.html');
  assert.ok(linksTo(html, 'https://app.build-bruh.org'), 'no link to https://app.build-bruh.org');
  assert.ok(linksTo(html, 'https://docs.build-bruh.org'), 'no link to https://docs.build-bruh.org');
});

test('TC2: landing index says what Build Bruh is (h1 and meta description)', () => {
  const html = readBuilt('landing', 'index.html');
  const h1s = h1Texts(html);
  assert.ok(
    h1s.some((text) => text.includes('Build Bruh')),
    `no <h1> containing "Build Bruh", found: ${JSON.stringify(h1s)}`,
  );
  const description = metaDescription(html);
  assert.ok(description && description.trim() !== '', 'no non-empty <meta name="description">');
});

test('TC3: landing 404 page leads back to /', () => {
  const html = readBuilt('landing', '404.html');
  assert.ok(links(html).includes('/'), `no link to "/", found: ${JSON.stringify(links(html))}`);
});
