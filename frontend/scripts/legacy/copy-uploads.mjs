// Copies the WordPress uploads this site uses (images with all their sizes, documents) into its own folder,
// so that no WordPress is needed behind it. Nothing is deleted; unchanged files are skipped.
// Usage: npm run uploads:copy -- [<WordPress uploads folder> [<target folder>]]
// The old site was hacked: only image/document types are taken, and only if their content matches the type.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const from = path.resolve(process.argv[2] ?? path.join(root, '..', 'wp-content', 'uploads'));
const to = path.resolve(process.argv[3] ?? (process.env.UPLOADS_DIR || path.join(root, 'uploads')));
if (!fs.existsSync(from)) throw new Error(`No such folder: ${from}`);

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []))
    : [];

const starts = (...hex) => (b) => hex.some((h) => b.subarray(0, h.length / 2).equals(Buffer.from(h, 'hex')));
const at = (offset, text) => (b) => b.toString('latin1', offset, offset + text.length) === text;
const isText = (b) => !b.includes(0) && !/<\?php|<script|\son\w+\s*=|javascript:/i.test(b.toString('utf8'));
const CONTENT = {
  png: starts('89504e47'),
  jpg: starts('ffd8ff'),
  jpeg: starts('ffd8ff'),
  gif: at(0, 'GIF8'),
  webp: at(8, 'WEBP'),
  avif: at(4, 'ftyp'),
  ico: starts('00000100'),
  pdf: (b) => b.subarray(0, 1024).includes('%PDF-'),
  docx: starts('504b0304'),
  xlsx: starts('504b0304'),
  svg: isText,
  css: isText,
};
const ext = (f) => path.extname(f).slice(1).toLowerCase();
// WordPress, its image editor and the WebP plugin sometimes store one image format under another's name.
const IMAGES = ['png', 'jpg', 'gif', 'webp', 'avif'];
const matches = (type, b) => CONTENT[type](b) || ((IMAGES.includes(type) || type === 'jpeg') && IMAGES.some((t) => CONTENT[t](b)));

/** The original's name for any of its copies: photo-300x200.png.webp → photo.png */
const original = (f) => f.replace(/(\.(?:png|jpe?g|gif))\.webp$/i, '$1').replace(/-\d+x\d+(?=\.\w+$)/, '');

const files = walk(from).map((f) => path.relative(from, f).split(path.sep).join('/'));
const known = new Set(files);
const used = new Set();
const missing = new Set();
const sources = ['src', 'public', 'cms-content'].flatMap((d) => walk(path.join(root, d))).filter((f) => /\.(json|tsx?|css|js|html|xml)$/.test(f) && !/\.test\.|[\\/]src[\\/]test[\\/]/.test(f));
for (const f of sources) {
  const text = fs.readFileSync(f, 'utf8').replaceAll('\\/', '/');
  for (const m of text.matchAll(/uploads\/([^"'\s)<>\\?#,&]+?\.[a-z0-9]{2,5})(?=["'\s)<>\\?#,&]|$)/gi)) {
    let name = m[1];
    try {
      name = decodeURIComponent(name);
    } catch {}
    if (name.startsWith('cms/')) continue; // the CMS library's own
    if (known.has(name)) used.add(original(name));
    else missing.add(name);
  }
}
// Attachments by id: media.json holds their paths without the "uploads/" part.
for (const a of Object.values(JSON.parse(fs.readFileSync(path.join(root, 'src', 'content', 'media.json'), 'utf8')))) {
  if (known.has(a.file)) used.add(original(a.file));
  else missing.add(a.file);
  const dir = a.file.slice(0, a.file.lastIndexOf('/') + 1);
  for (const s of Object.values(a.sizes ?? {})) if (known.has(dir + s.file)) used.add(original(dir + s.file));
}

let copied = 0;
let same = 0;
let bytes = 0;
const refused = [];
for (const f of files) {
  if (!Object.hasOwn(CONTENT, ext(f)) || !used.has(original(f))) continue;
  const src = path.join(from, f);
  const data = fs.readFileSync(src);
  if (!matches(ext(f), data)) {
    refused.push(f);
    continue;
  }
  bytes += data.length;
  const target = path.join(to, f);
  if (fs.existsSync(target) && fs.readFileSync(target).equals(data)) {
    same++;
    continue;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
  const st = fs.statSync(src);
  fs.utimesSync(target, st.atime, st.mtime);
  copied++;
}
console.log(`uploads: ${copied} copied, ${same} already there (${Math.round(bytes / 1048576)} MB) in ${to}`);
if (missing.size) console.log(`mentioned but not in WordPress: ${missing.size}\n  ${[...missing].slice(0, 30).join('\n  ')}`);
if (refused.length) console.log(`REFUSED, content does not match the type: ${refused.length}\n  ${refused.join('\n  ')}`);
const documents = files.filter((f) => /\.(pdf|docx|xlsx)$/i.test(f) && !used.has(original(f)));
if (documents.length) console.log(`documents no page links to, not copied: ${documents.length}\n  ${documents.join('\n  ')}`);
