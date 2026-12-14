import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Reads a file of a built project; a missing build output fails with a clear message. */
export function readBuilt(project, file) {
  const path = join(root, project, 'dist', file);
  if (!existsSync(path)) {
    throw new Error(`missing build output: ${project}/dist/${file} (run npm run build first)`);
  }
  return readFileSync(path, 'utf8');
}

/** All .html files below <project>/dist, as paths relative to dist. */
export function builtPages(project) {
  const dist = join(root, project, 'dist');
  if (!existsSync(dist)) {
    throw new Error(`missing build output: ${project}/dist (run npm run build first)`);
  }
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.html')) out.push(path.slice(dist.length + 1));
    }
  };
  walk(dist);
  return out;
}

const ATTR = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function attributes(tag) {
  const attrs = {};
  const inner = tag.replace(/^<[^\s>\/]+/, '').replace(/\/?>$/, '');
  for (const m of inner.matchAll(ATTR)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

/** The href of every <a> in the page. */
export function links(html) {
  return [...html.matchAll(/<a\b[^>]*>/gi)]
    .map((m) => attributes(m[0]).href)
    .filter((href) => href !== undefined);
}

/** True when the page links to the URL, with or without a trailing slash. */
export function linksTo(html, url) {
  const bare = url.replace(/\/$/, '');
  return links(html).some((href) => href === bare || href === bare + '/');
}

/** The text of every <h1>, tags stripped. */
export function h1Texts(html) {
  return [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    m[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(),
  );
}

/** The content of <meta name="description">, or undefined. */
export function metaDescription(html) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(m[0]);
    if (attrs.name?.toLowerCase() === 'description') return attrs.content;
  }
  return undefined;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** The visible text of the page: scripts, styles and tags removed, entities decoded, whitespace collapsed. */
export function textOf(html) {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) => {
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      if (dec) return String.fromCodePoint(Number(dec));
      return ENTITIES[name.toLowerCase()] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** The text of every <h2> to <h6>, tags stripped. */
export function headings(html) {
  return [...html.matchAll(/<h([2-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => textOf(m[2]));
}

/** The href of every <a> in the sidebar navigation (<nav class="sidebar ...">). */
export function sidebarLinks(html) {
  const start = html.search(/<nav\b[^>]*class="[^"]*\bsidebar\b[^"]*"/i);
  if (start < 0) throw new Error('no sidebar <nav> in the page');
  const end = html.indexOf('</nav>', start);
  return links(html.slice(start, end < 0 ? undefined : end));
}
