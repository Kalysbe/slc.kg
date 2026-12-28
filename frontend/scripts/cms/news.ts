// News between the site's content files and the CMS (Payload, collection "news").
//
//   npm run cms:news -- import   src/content/posts and src/content/cases → CMS (by WordPress id; safe to
//                                repeat: records already in the CMS are left alone, --force overwrites them)
//   npm run cms:news -- editor   texts still kept as WordPress' HTML → the visual editor (records and their versions)
//   npm run cms:news -- publish  everything published in the CMS → the running site (cms-content/)
//   npm run cms:news -- export   published news in the CMS → src/content/posts (then rebuild the site)
//
// Needs DATABASE_URL and PAYLOAD_SECRET (frontend/.env.local). `import` also reads Polylang's
// translation groups from the local WordPress database (docker container slc-local-db-1) when it runs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { getPayload } from 'payload';
import config from '../../src/payload.config.ts';
import { docToPost, manifestOf, postToDoc, siteId, translationGroups, translationsByGroup, type NewsDoc } from '../../src/cms/newsMapping.ts';
import { withNewLists } from '../../src/cms/newsLists.ts';
import { publishSite } from '../../src/cms/publish.ts';
import { references, type DocumentDoc } from '../../src/cms/articleContext.ts';
import { isEmptyRichText, mediaIdsOf } from '../../src/cms/richText.ts';
import { htmlToRichText } from '../../src/cms/htmlToRichText.ts';
import type { MediaDoc } from '../../src/cms/mediaMapping.ts';
import { mediaDir } from '../../src/cms/collections/Media.ts';
import { exportMedia } from './exportMedia.ts';
import type { Attachment } from '../../src/components/bb/engine/media.tsx';
import type { ListEntry } from '../../src/content/lists/load.ts';
import type { Post, PostEntry } from '../../src/content/posts/load.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const POSTS_DIR = path.join(ROOT, 'src', 'content', 'posts');
const LISTS_FILE = path.join(ROOT, 'src', 'content', 'lists', 'manifest.json');
const MEDIA_FILE = path.join(ROOT, 'src', 'content', 'media.json');
const PUBLIC_MEDIA_DIR = path.join(ROOT, 'public', 'wp-content', 'uploads', 'cms');
const LANGS = ['ky', 'ru', 'en'] as const;
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file: string, value: unknown) => fs.writeFileSync(file, JSON.stringify(value, null, 1) + '\n');

function wpTranslationGroups(): Map<number, string> {
  const sql = "SELECT t.slug, tt.description FROM wp_term_taxonomy tt JOIN wp_terms t USING(term_id) WHERE tt.taxonomy='post_translations'";
  try {
    const out = execFileSync('docker', ['exec', process.env.WP_DB_CONTAINER ?? 'slc-local-db-1', 'mariadb', '-uroot', '-proot', '-N', 'slc_db', '-e', sql], { encoding: 'utf8' });
    return translationGroups(out.trim().split('\n').filter(Boolean).map((l) => {
      const [group, description] = l.split('\t');
      return { group, description };
    }));
  } catch {
    console.warn('! WordPress database not reachable: translation groups left empty');
    return new Map();
  }
}

async function importArticles(collection: 'news' | 'projects', dir: string, groups: Map<number, string>) {
  const payload = await getPayload({ config });
  const entries = readJson<PostEntry[]>(path.join(dir, 'manifest.json'));
  const force = process.argv.includes('--force');
  let skipped = 0;
  let created = 0;
  let updated = 0;
  for (const e of entries) {
    if (!e.fixture) continue; // written in the CMS
    const post = readJson<Post>(path.join(dir, e.lang, `${e.wpId}.json`));
    const data = { ...postToDoc(post, groups.get(post.wpId)), body: htmlToRichText(post.content) };
    const found = await payload.find({ collection, where: { wpId: { equals: post.wpId } }, limit: 1, depth: 0, overrideAccess: true });
    if (found.docs[0] && !force) skipped++;
    else if (found.docs[0]) {
      await payload.update({ collection, id: found.docs[0].id, data: data as never, overrideAccess: true });
      updated++;
    } else {
      await payload.create({ collection, data: data as never, overrideAccess: true });
      created++;
    }
  }
  console.log(`${collection} import: ${created} created, ${updated} updated, ${skipped} already there`);
}

/** Texts imported before the visual editor was the only one. */
async function toEditor(collection: 'news' | 'projects') {
  const payload = await getPayload({ config });
  type Row = { id: number; content?: string | null; body?: unknown };
  const needs = (d: Row) => !!d.content && isEmptyRichText(d.body);
  const find = { pagination: false as const, limit: 0 };
  // Straight to the database: neither the dates of the records nor their versions change.
  const { docs } = await payload.db.find<Row & { createdAt: string; updatedAt: string }>({ collection, ...find });
  const { docs: versions } = await payload.db.findVersions<Row>({ collection, ...find });
  let n = 0;
  for (const d of docs.filter(needs)) {
    await payload.db.updateOne({ collection, id: d.id, data: { body: htmlToRichText(d.content!), updatedAt: d.updatedAt } });
    n++;
  }
  let v = 0;
  for (const d of versions.filter((x) => needs(x.version))) {
    await payload.db.updateVersion({ collection, id: d.id, versionData: { ...d, version: { ...d.version, body: htmlToRichText(d.version.content!) } } as never });
    v++;
  }
  console.log(`${collection}: ${n} texts and ${v} versions moved to the visual editor`);
}

async function exportNews() {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: 'news',
    where: { _status: { equals: 'published' } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  const news = docs as unknown as NewsDoc[];

  // Library images the news use: copied into the site, then found by the posts through media.json.
  const mediaIds = [...new Set(news.flatMap((d) => [...(d.cover ? [d.cover] : []), ...(d.photos ?? []), ...mediaIdsOf(d.body)]))].sort((a, b) => a - b);
  const images = mediaIds.length
    ? (await payload.find({ collection: 'media', where: { id: { in: mediaIds } }, sort: 'id', pagination: false, depth: 0, overrideAccess: true })).docs
    : [];
  const media = exportMedia(images as unknown as MediaDoc[], { sourceDir: mediaDir, publicDir: PUBLIC_MEDIA_DIR, mediaJson: MEDIA_FILE });
  const attachments = readJson<Record<string, Attachment>>(MEDIA_FILE);

  const translations = translationsByGroup(news);
  const linked = async (collection: 'projects' | 'pages' | 'documents') =>
    (await payload.find({ collection, ...(collection !== 'documents' && { where: { _status: { equals: 'published' } } }), pagination: false, depth: 0, overrideAccess: true })).docs as unknown[];
  const refs = references({ news, projects: (await linked('projects')) as NewsDoc[], pages: (await linked('pages')) as NewsDoc[], documents: (await linked('documents')) as DocumentDoc[] }, siteId);
  const posts = news.map((doc) =>
    docToPost(doc, { ...refs, translations: translations.get(doc.translationGroup ?? ''), attachment: (id) => attachments[id] }),
  );
  const oldManifest = readJson<PostEntry[]>(path.join(POSTS_DIR, 'manifest.json'));
  const fixtures = new Set(oldManifest.filter((e) => e.fixture).map((e) => e.wpId));

  const keep = new Set(posts.map((p) => `${p.lang}/${p.wpId}.json`));
  let removed = 0;
  for (const lang of LANGS) {
    const dir = path.join(POSTS_DIR, lang);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.json') && !keep.has(`${lang}/${f}`)) {
        fs.unlinkSync(path.join(dir, f));
        removed++;
      }
    }
  }
  for (const p of posts) writeJson(path.join(POSTS_DIR, p.lang, `${p.wpId}.json`), p);
  writeJson(path.join(POSTS_DIR, 'manifest.json'), manifestOf(posts, fixtures));
  const lists = readJson<ListEntry[]>(LISTS_FILE);
  const allLists = withNewLists(lists, posts);
  writeJson(LISTS_FILE, allLists);
  console.log(
    `news export: ${posts.length} written, ${removed} removed; list pages added for new posts: ${allLists.filter((e) => e.cms).length}; ` +
      `images: ${media.written} written, ${media.removed} removed (rebuild the site to publish)`,
  );
}

const command = process.argv[2];
if (command === 'import') {
  const groups = wpTranslationGroups();
  await importArticles('news', POSTS_DIR, groups);
  await importArticles('projects', path.join(ROOT, 'src', 'content', 'cases'), groups);
} else if (command === 'editor') {
  await toEditor('news');
  await toEditor('projects');
} else if (command === 'publish') console.log(`published: release ${await publishSite(await getPayload({ config }))}`);
else if (command === 'export') await exportNews();
else {
  console.error('usage: npm run cms:news -- import [--force] | editor | publish | export');
  process.exitCode = 1;
}
process.exit();
