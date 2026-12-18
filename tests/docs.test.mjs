import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { builtPages, links, linksTo, readBuilt, root } from './html.mjs';

test('TC4: docs start page links back to build-bruh.org', () => {
  const html = readBuilt('docs', 'index.html');
  assert.ok(linksTo(html, 'https://build-bruh.org'), 'no link to https://build-bruh.org');
});

test('TC5: docs 404 page leads back to /', () => {
  const html = readBuilt('docs', '404.html');
  assert.ok(links(html).includes('/'), `no link to "/", found: ${JSON.stringify(links(html))}`);
});

// task public-site TC4 (replaces the old TC6, which asserted no link to the site repository)
test('TC6: every docs page with a source file has an "Edit this page" link to its source in build-bruh-site', () => {
  const pages = builtPages('docs');
  assert.ok(pages.includes('index.html'), 'docs/dist/index.html is missing');
  const src = join(root, 'docs', 'src', 'content', 'docs');
  let checked = 0;
  for (const page of pages) {
    // index.html -> index, getting-started/index.html -> getting-started, api/index.html -> api/index
    const slug = page === 'index.html' ? 'index' : page.replace(/\/index\.html$/, '');
    const candidates = [slug, slug + '/index'].flatMap((s) => ['.md', '.mdx'].map((ext) => s + ext));
    const source = candidates.find((c) => existsSync(join(src, c)));
    // 404 and the generated API reference pages have no source file.
    if (source === undefined) continue;
    checked++;
    const expected = 'https://github.com/esistegalaber/build-bruh-site/edit/main/docs/src/content/docs/' + source;
    assert.ok(
      links(readBuilt('docs', page)).includes(expected),
      `${page} has no link to ${expected}`,
    );
  }
  assert.ok(checked >= 10, `only ${checked} pages with a source file were found`);
});
