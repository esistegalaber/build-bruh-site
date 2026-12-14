import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builtPages, links, linksTo, readBuilt } from './html.mjs';

test('TC4: docs start page links back to build-bruh.org', () => {
  const html = readBuilt('docs', 'index.html');
  assert.ok(linksTo(html, 'https://build-bruh.org'), 'no link to https://build-bruh.org');
});

test('TC5: docs 404 page leads back to /', () => {
  const html = readBuilt('docs', '404.html');
  assert.ok(links(html).includes('/'), `no link to "/", found: ${JSON.stringify(links(html))}`);
});

test('TC6: no built docs page links to the site repository (no "Edit this page")', () => {
  const pages = builtPages('docs');
  assert.ok(pages.length > 0, 'docs/dist has no html pages');
  assert.ok(pages.includes('index.html'), 'docs/dist/index.html is missing');
  for (const page of pages) {
    const offending = links(readBuilt('docs', page)).filter((href) =>
      href.includes('github.com/esistegalaber/build-bruh-site'),
    );
    assert.deepEqual(offending, [], `${page} links to the site repository`);
  }
});
