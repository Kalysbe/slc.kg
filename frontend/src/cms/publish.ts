// Publishing: what the admin panel holds → a release of content files the running site reads
// (src/content/store.ts), without a rebuild. Explicit .ts extensions: also loaded by scripts/cms.
import fs from 'node:fs';
import path from 'node:path';
import type { CollectionSlug, Payload, PayloadRequest } from 'payload';
import type { Attachment } from '../components/bb/engine/media.tsx';
import type { ListEntry } from '../content/lists/load.ts';
import type { BbPageFull } from '../content/pages/load.ts';
import type { PageEntry } from '../content/pages/served.ts';
import type { Post, PostEntry } from '../content/posts/load.ts';
import type { KmapData } from '../lib/kmap.ts';
import { references, type DocumentDoc } from './articleContext.ts';
import { cmsContentDir, readBundled } from '../content/store.ts';
import { toKmap, type MapDoc } from './mapMapping.ts';
import { MEDIA_ID_BASE, mediaToAttachment, siteMediaId, type MediaDoc } from './mediaMapping.ts';
import { withNewLists } from './newsLists.ts';
import { docToPost, manifestOf, siteId, translationsByGroup, type ArticleKind, type NewsDoc } from './newsMapping.ts';
import { applyPageDoc, type PageDoc, type PageInfo } from './pagesMapping.ts';
import { applySiteDocs, type SiteBundle, type SiteDoc } from './siteMapping.ts';
import { toSupplierTables, type SupplierDoc } from './suppliersMapping.ts';

/** File below src/content → its new content. */
export type SiteFiles = Map<string, unknown>;

export type SiteDocs = {
  news: NewsDoc[];
  projects: NewsDoc[];
  pages: PageDoc[];
  suppliers: SupplierDoc[];
  /** Menu, contacts and social links, one document per language. */
  site: SiteDoc[];
  media: MediaDoc[];
  documents: DocumentDoc[];
  /** Figures of the map, and the date of their report (ISO). */
  map: MapDoc[];
  mapDate: string | null;
  /** Whether the WordPress news/projects have been imported: from then on the CMS decides which exist. */
  imported: { news: boolean; projects: boolean };
};

/** Everything published, as content files. Throws when something cannot be shown (the save is then refused). */
export function siteFiles(docs: SiteDocs): SiteFiles {
  const files: SiteFiles = new Map();
  const media = { ...readBundled<Record<string, Attachment>>('media.json') };
  for (const id of Object.keys(media)) if (Number(id) >= MEDIA_ID_BASE) delete media[id];
  for (const doc of docs.media) media[siteMediaId(doc)] = mediaToAttachment(doc);
  files.set('media.json', media);

  const refs = references(docs, siteId);
  const articles = (dir: 'posts' | 'cases', kind: ArticleKind, published: NewsDoc[], imported: boolean): Post[] => {
    const bundled = readBundled<PostEntry[]>(`${dir}/manifest.json`);
    const translations = translationsByGroup(published);
    const posts = published.map((doc) => docToPost(doc, { kind, translations: translations.get(doc.translationGroup ?? ''), attachment: (id) => media[id], ...refs }));
    if (!imported) {
      const own = new Set(published.map(siteId));
      for (const e of bundled) if (e.fixture && !own.has(e.wpId)) posts.push(readBundled<Post>(`${dir}/${e.lang}/${e.wpId}.json`));
    }
    const urls = new Set<string>();
    for (const p of posts) {
      if (urls.has(p.url)) throw new Error(`Адрес ${p.url} занят другой записью`);
      urls.add(p.url);
      files.set(`${dir}/${p.lang}/${p.wpId}.json`, p);
    }
    files.set(`${dir}/manifest.json`, manifestOf(posts, new Set(bundled.filter((e) => e.fixture).map((e) => e.wpId))));
    return posts;
  };
  const posts = articles('posts', 'news', docs.news, docs.imported.news);
  articles('cases', 'project', docs.projects, docs.imported.projects);
  files.set('lists/manifest.json', withNewLists(readBundled<ListEntry[]>('lists/manifest.json'), posts));

  const pages = new Map(readBundled<PageEntry[]>('pages/manifest.json').map((e) => [e.wpId, e]));
  const info = new Map(readBundled<PageInfo[]>('pages/info.json').map((i) => [i.wpId, i]));
  const byFile = new Map(Object.values(media).map((a) => [a.file, a]));
  for (const doc of docs.pages) {
    const e = pages.get(doc.wpId);
    if (!e) throw new Error(`Страницы «${doc.title}» нет на сайте`);
    const file = `pages/${e.lang}/${e.name}.json`;
    files.set(file, applyPageDoc(readBundled<BbPageFull>(file), doc, { title: info.get(doc.wpId)?.title, image: (f) => byFile.get(f) }));
    // The site search shows the title too.
    const own = info.get(doc.wpId);
    if (own) info.set(doc.wpId, { ...own, title: doc.title.trim() });
  }
  files.set('pages/info.json', [...info.values()]);
  if (docs.suppliers.length) files.set('suppliers.json', { ...readBundled<Record<string, unknown>>('suppliers.json'), ...toSupplierTables(docs.suppliers) });
  if (docs.map.length) files.set('kmap.json', toKmap(docs.map, docs.mapDate, readBundled<KmapData>('kmap.json')));
  if (docs.site.length) {
    const bundled: SiteBundle = { ...readBundled<Omit<SiteBundle, 'footer'>>('header.json'), footer: readBundled('footer.json') };
    for (const [file, value] of Object.entries(applySiteDocs(bundled, docs.site))) files.set(file, value);
  }
  return files;
}

/** Reads what is published from the database (inside `req`'s transaction, if given). */
export async function readSite(payload: Payload, req?: PayloadRequest): Promise<SiteDocs> {
  // One at a time: with `req` they share one database connection.
  const all = async (collection: string, where?: object) =>
    (await payload.find({ collection: collection as CollectionSlug, ...(where && { where: where as never }), sort: '-createdAt', pagination: false, depth: 0, overrideAccess: true, req })).docs as unknown[];
  const imported = async (collection: string) =>
    (await payload.count({ collection: collection as CollectionSlug, where: { wpId: { exists: true } }, overrideAccess: true, req })).totalDocs > 0;
  const published = { _status: { equals: 'published' } };
  return {
    news: (await all('news', published)) as NewsDoc[],
    projects: (await all('projects', published)) as NewsDoc[],
    pages: (await all('pages', published)) as PageDoc[],
    suppliers: (await all('supplier-tables')) as SupplierDoc[],
    site: (await all('site-settings')) as SiteDoc[],
    media: (await all('media')) as MediaDoc[],
    documents: (await all('documents')) as DocumentDoc[],
    map: (await all('map-figures')) as MapDoc[],
    mapDate: (await payload.findGlobal({ slug: 'map-report', depth: 0, overrideAccess: true, req })).date ?? null,
    imported: { news: await imported('news'), projects: await imported('projects') },
  };
}

const KEEP_RELEASES = 3;

/** Writes the files as a new release and switches the site to it. */
export function writeRelease(root: string, files: SiteFiles, name = new Date().toISOString().replace(/[^0-9]/g, '')): string {
  const releases = path.join(root, 'releases');
  const dir = path.join(releases, name);
  for (const [rel, value] of files) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value));
  }
  // Renamed into place: readers see the old release or the new one, never a half-written file.
  const next = path.join(root, `current.${name}.json`);
  fs.writeFileSync(next, JSON.stringify({ release: name }));
  fs.renameSync(next, path.join(root, 'current.json'));
  // Only directories this function names are ever removed.
  const old = fs.readdirSync(releases).filter((d) => /^\d{17}$/.test(d)).sort().slice(0, -KEEP_RELEASES);
  for (const d of old) if (d !== name) fs.rmSync(path.join(releases, d), { recursive: true, force: true });
  return name;
}

// One publication at a time; on globalThis because Next bundles this module into several entry points.
const shared = globalThis as { cmsPublishing?: Promise<unknown> };

export function publishSite(payload: Payload): Promise<string | null> {
  const run = async () => {
    const root = cmsContentDir();
    return root && writeRelease(root, siteFiles(await readSite(payload)));
  };
  const next = (shared.cmsPublishing ?? Promise.resolve()).then(run, run);
  shared.cmsPublishing = next.catch(() => {});
  return next;
}
