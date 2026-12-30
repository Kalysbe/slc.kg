// All attachments of the WordPress media library → the CMS: images to "media", documents to "documents".
//
//   npm run cms:media -- [--uploads <WordPress uploads folder>] [--converted <folder>]
//
// Safe to repeat: what is already in the CMS is left alone. A file uploaded several times is taken once and
// remembers all its WordPress ids. The site's pages keep using the old files; nothing on the site changes.
// HEIC photos cannot be read here or shown by browsers: --converted names a folder with <attachment id>.jpg copies.
// Needs the local WordPress database (docker container slc-local-db-1), DATABASE_URL and PAYLOAD_SECRET.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getPayload } from 'payload';
import config from '../../src/payload.config.ts';
import { asciiSlug } from '../../src/cms/slug.ts';
import { siteDateToIso } from '../../src/cms/newsMapping.ts';

type Attachment = { id: number; title: string; caption: string; date: string; file: string | null };
type Group = Attachment & { ids: number[]; files: string[]; data: Buffer; ext: string };

const option = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const UPLOADS = path.resolve(option('--uploads') ?? path.join(ROOT, '..', 'wp-content', 'uploads'));
const converted = option('--converted');

const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function attachments(): Attachment[] {
  const sql = `SELECT JSON_OBJECT('id', p.ID, 'title', p.post_title, 'caption', p.post_excerpt, 'date', p.post_date,
    'file', (SELECT meta_value FROM wp_postmeta m WHERE m.post_id = p.ID AND m.meta_key = '_wp_attached_file' LIMIT 1))
    FROM wp_posts p WHERE p.post_type = 'attachment' ORDER BY p.ID`;
  const out = execFileSync('docker', ['exec', process.env.WP_DB_CONTAINER ?? 'slc-local-db-1', 'mariadb', '--default-character-set=utf8mb4', '-uroot', '-proot', '-N', '-r', 'slc_db', '-e', sql], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.trim().split('\n').map((line) => JSON.parse(line) as Attachment);
}

/** Pictures made by an image generator are called "20250924_1436_Mining Dump Truck_simple_compose_01k5…". */
const readable = (title: string, file: string) => {
  const t = title.trim() || path.basename(file).replace(/\.\w+$/, '');
  return (/^\d{8}_\d{4}_(.+?)_(?:simple|remix)_compose_\w+/.exec(t)?.[1] ?? t).trim() || 'image';
};

const groups = new Map<string, Group>();
const left: string[] = [];
for (const a of attachments()) {
  const source = a.file && path.resolve(UPLOADS, a.file);
  if (!a.file || !source || !source.startsWith(UPLOADS + path.sep) || !fs.existsSync(source)) {
    left.push(`${a.id} ${a.file}: no such file`);
    continue;
  }
  const original = path.extname(a.file).slice(1).toLowerCase();
  if (original !== 'heic' && !MIME[original]) {
    left.push(`${a.id} ${a.file}: not an image or a document`);
    continue;
  }
  const bytes = fs.readFileSync(source);
  const key = createHash('sha256').update(bytes).digest('hex');
  const same = groups.get(key);
  if (same) {
    same.ids.push(a.id);
    same.files.push(a.file);
    if (!same.caption) same.caption = a.caption;
    continue;
  }
  let data = bytes;
  if (original === 'heic') {
    const copy = converted && path.resolve(converted, `${a.id}.jpg`);
    if (!copy || !fs.existsSync(copy)) {
      left.push(`${a.id} ${a.file}: HEIC without a converted copy`);
      continue;
    }
    data = fs.readFileSync(copy);
  }
  groups.set(key, { ...a, ids: [a.id], files: [a.file], data, ext: original === 'heic' ? 'jpg' : original });
}

const payload = await getPayload({ config });
const known = new Set<number>();
for (const collection of ['media', 'documents'] as const) {
  const { docs } = await payload.find({ collection, pagination: false, depth: 0, overrideAccess: true, select: { wordpress: true } });
  for (const d of docs) for (const id of (d.wordpress as { ids?: number[] } | null)?.ids ?? []) known.add(id);
}

const taken = new Set<string>();
/** Named after the title: WordPress dropped capital Cyrillic letters from file names. Files loaded at the same time must not share a name. */
function fileName(title: string, ext: string) {
  const stem = asciiSlug(title.replace(/\.(jpe?g|png|webp|gif|avif|heic|pdf|docx|xlsx)$/i, '')).slice(0, 80).replace(/-+$/, '') || 'file';
  let name = stem;
  for (let n = 2; taken.has(name); n++) name = `${stem}-n${n}`;
  taken.add(name);
  return `${name}.${ext}`;
}

const count = { media: 0, documents: 0, skipped: 0 };
const queue = [...groups.values()];
// Oldest first, a few at a time: making the smaller copies of a photo keeps the processor busy.
async function work() {
  for (let g = queue.shift(); g; g = queue.shift()) {
    if (g.ids.some((id) => known.has(id))) {
      count.skipped++;
      continue;
    }
    const collection = MIME[g.ext].startsWith('image/') ? 'media' : 'documents';
    const title = readable(g.title, g.files[0]);
    // Photo editors leave JSON in captions.
    const caption = g.caption.trim().startsWith('{') ? null : g.caption.trim() || null;
    const file = { data: g.data, mimetype: MIME[g.ext], name: fileName(title, g.ext), size: g.data.length };
    const own = { wordpress: { ids: g.ids, files: g.files }, createdAt: siteDateToIso(g.date) };
    try {
      if (collection === 'media') await payload.create({ collection, data: { ...own, alt: title, caption }, file, overrideAccess: true });
      else await payload.create({ collection, data: { ...own, title }, file, overrideAccess: true });
      if (++count[collection] % 50 === 0) console.log(`${count.media} images, ${count.documents} documents…`);
    } catch (e) {
      left.push(`${g.ids.join(',')} ${g.files[0]}: ${(e as Error).message}`);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, work));

console.log(`media import: ${count.media} images and ${count.documents} documents added, ${count.skipped} already there`);
if (left.length) console.log(`left out (${left.length}):\n  ${left.join('\n  ')}`);
process.exit(0);
