// Exports what is not built with Bold Builder: the plain pages (src/content/pages, `plain` in the manifest; run after
// export-bb-pages.mjs) and the search page's head and "nothing found" block per language (src/content/search.json).
// WordPress snapshots for the tests: src/test/fixtures/pages, src/test/fixtures/search.
//
//   node scripts/legacy/export-plain-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pageHead, rewriteUrl } from './page-head.mjs';

const DB_CONTAINER = process.env.DB_CONTAINER || 'slc-local-db-1';
const LEGACY_ORIGIN = process.env.LEGACY_ORIGIN || 'http://localhost:8080';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PAGES = path.join(ROOT, 'src', 'content', 'pages');
const FIXTURES = path.join(ROOT, 'src', 'test', 'fixtures');
/** News index pages (served as lists) and the theme's empty demo page. */
const SKIP = [1571, 4116, 4199, 1581];

const query = (sql) => execFileSync('docker', ['exec', DB_CONTAINER, 'mariadb', '-uroot', '-proot', '--default-character-set=utf8mb4', '--raw', '-N', '-B', 'slc_db', '-e', sql], { encoding: 'utf8' });
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const get = async (p) => {
  const res = await fetch(LEGACY_ORIGIN + p);
  if (!res.ok) throw new Error(`${p}: HTTP ${res.status}`);
  return res.text();
};
/** What the theme prints inside <div class="btContent"> … before "boldthemes_content". */
const contentOf = (html) => rewriteUrl(/<div class="btContent">([\s\S]*?)<\/div><!-- \/boldthemes_content -->/.exec(html)[1]);

const pages = query(`SELECT p.ID, t.slug FROM wp_posts p JOIN wp_term_relationships tr ON tr.object_id=p.ID
  JOIN wp_term_taxonomy tt ON tt.term_taxonomy_id=tr.term_taxonomy_id AND tt.taxonomy='language' JOIN wp_terms t ON t.term_id=tt.term_id
  WHERE p.post_type='page' AND p.post_status='publish' AND p.post_content NOT LIKE '%[bt_bb_section%' AND p.ID NOT IN (${SKIP.join(',')}) ORDER BY p.ID`)
  .trim().split('\n').map((l) => l.trim().split('\t'));

const manifestFile = path.join(PAGES, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')).filter((e) => !e.plain);
for (const [id, lang] of pages) {
  const res = await fetch(`${LEGACY_ORIGIN}/?page_id=${id}`, { redirect: 'manual' });
  const url = new URL(res.headers.get('location'), LEGACY_ORIGIN).pathname;
  const name = decodeURIComponent(url).replace(/^\/(ru|en)\//, '/').replace(/^\/|\/$/g, '').replace(/\//g, '__');
  const html = await get(url);
  const text = rewriteUrl(query(`SELECT post_content FROM wp_posts WHERE ID=${id}`).replace(/\n$/, ''));
  write(path.join(PAGES, lang, `${name}.json`), JSON.stringify({ wpId: Number(id), url, head: pageHead(html), content: [], text }, null, 1) + '\n');
  write(path.join(FIXTURES, 'pages', lang, `${name}.html`), contentOf(html));
  manifest.push({ wpId: Number(id), lang, url, name, fixture: true, plain: true });
  console.log(`${lang} #${id} ${decodeURIComponent(url)}`);
}
manifest.sort((a, b) => a.lang.localeCompare(b.lang) || a.url.localeCompare(b.url));
write(manifestFile, JSON.stringify(manifest, null, 1) + '\n');

// ---- what the search shows of each published page: src/content/pages/info.json ----
const withThumbnail = new Set(query(`SELECT post_id FROM wp_postmeta WHERE meta_key='_thumbnail_id' AND meta_value>0`).trim().split('\n').map(Number));
const info = JSON.parse(query(`SELECT CONCAT('[', GROUP_CONCAT(JSON_OBJECT('wpId', p.ID, 'lang', IF(t.slug='kir','ky',t.slug), 'date', p.post_date, 'title', p.post_title,
    'excerpt', p.post_excerpt) ORDER BY p.post_date DESC, p.ID DESC SEPARATOR ','), ']')
  FROM wp_posts p JOIN wp_term_relationships tr ON tr.object_id=p.ID
  JOIN wp_term_taxonomy tt ON tt.term_taxonomy_id=tr.term_taxonomy_id AND tt.taxonomy='language' JOIN wp_terms t ON t.term_id=tt.term_id
  WHERE p.post_type='page' AND p.post_status='publish'`)).map(({ excerpt, ...p }) => ({ ...p, date: p.date.slice(0, 19), ...(excerpt && { excerpt }), thumbnail: withThumbnail.has(p.wpId) }));
write(path.join(PAGES, 'info.json'), JSON.stringify(info, null, 1) + '\n');

// ---- search: templates with the query replaced by {{QUERY}}, and snapshots of real searches ----
const HOME = { ky: '/', ru: '/ru/', en: '/en/' };
const TOKEN = 'zzsearchzz';
const search = {};
for (const [lang, home] of Object.entries(HOME)) {
  const html = await get(`${home}?s=${TOKEN}`);
  const template = { head: pageHead(html), nothing: contentOf(html) };
  search[lang] = JSON.parse(JSON.stringify(template).split(TOKEN).join('{{QUERY}}'));
  const word = { ky: 'лизинг', ru: 'лизинг', en: 'leasing' }[lang];
  for (const page of [1, 2]) {
    write(path.join(FIXTURES, 'search', `${lang}-${page}.html`), contentOf(await get(`${home}${page > 1 ? `page/${page}/` : ''}?s=${encodeURIComponent(word)}`)));
  }
  console.log(`search ${lang}`);
}
write(path.join(ROOT, 'src', 'content', 'search.json'), JSON.stringify(search, null, 1) + '\n');
