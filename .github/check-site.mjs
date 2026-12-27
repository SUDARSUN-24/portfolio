// Checks that every local link, picture and font on the site points at a real file or section.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { posix } from 'node:path';

const SITE = 'https://sudasun.vercel.app';
const pages = ['index.html', '404.html', ...readdirSync('work').filter((f) => f.endsWith('.html')).map((f) => `work/${f}`)];
const read = (f) => readFileSync(f, 'utf8');
const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const isFile = (f) => existsSync(f) && statSync(f).isFile();
const problems = [];
let checked = 0;

// Vercel serves work/x.html at /work/x.
function fileFor(path) {
  const p = decodeURIComponent(path).replace(/^\//, '');
  if (p === '') return 'index.html';
  return [p, `${p}.html`, `${p}/index.html`].find(isFile);
}

function check(from, link) {
  if (link.startsWith(SITE)) link = link.slice(SITE.length) || '/';
  // Skip other sites, data: pictures, and %23 references inside a data: picture.
  if (/^([a-z][a-z0-9+.-]*:|\/\/|%23)/i.test(link)) return;
  checked++;
  const [beforeHash, hash] = link.split('#');
  const path = beforeHash.split('?')[0];
  const base = '/' + posix.dirname(from);
  const file = beforeHash === '' ? from : fileFor(posix.resolve(base, path));
  if (!file) problems.push(`${from}: missing ${link}`);
  else if (hash && file.endsWith('.html') && !idsOf(read(file)).has(hash)) problems.push(`${from}: no section #${hash} in ${file}`);
}

for (const page of pages) {
  const html = read(page).replace(/<!--[\s\S]*?-->/g, '');
  for (const m of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) check(page, m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const s of m[1].split(',')) check(page, s.trim().split(/\s+/)[0]);
  for (const m of html.matchAll(/<meta[^>]+content="(https:\/\/sudasun\.vercel\.app[^"]*)"/g)) check(page, m[1]);
}
for (const css of readdirSync('css').filter((f) => f.endsWith('.css'))) {
  for (const m of read(`css/${css}`).matchAll(/url\(["']?([^"')]+)["']?\)/g)) check(`css/${css}`, m[1]);
}
for (const m of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) check('sitemap.xml', m[1]);

console.log(`${pages.length} pages, ${checked} links checked, ${problems.length} problems`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
