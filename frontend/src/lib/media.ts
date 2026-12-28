import fs from 'node:fs';
import path from 'node:path';

/**
 * The old site's media files (/wp-content/uploads/…), copied by `npm run uploads:copy` into uploads/ or
 * UPLOADS_DIR. Only these file types are served: the uploads folder of the hacked site also held PHP and
 * HTML files that must never reach a visitor.
 */
export const uploadsDir = () => process.env.UPLOADS_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), 'uploads');

export const MEDIA_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Elementor's generated stylesheet (uploads/elementor/css/), linked from every page.
  css: 'text/css; charset=utf-8',
};

/**
 * The file for a request path below /wp-content/uploads/ (segments already URL-decoded), or null if
 * it is outside the directory, of a type not served, or missing.
 */
export function mediaFile(root: string, segments: string[]): { file: string; type: string; size: number; mtime: Date } | null {
  if (segments.some((s) => s === '' || s === '.' || s === '..' || s.includes('/') || s.includes('\\') || s.includes('\0'))) return null;
  const base = path.resolve(root);
  const file = path.resolve(base, ...segments);
  if (!file.startsWith(base + path.sep)) return null;
  const type = MEDIA_TYPES[path.extname(file).slice(1).toLowerCase()];
  if (!type) return null;
  try {
    const st = fs.statSync(file);
    return st.isFile() ? { file, type, size: st.size, mtime: st.mtime } : null;
  } catch {
    return null;
  }
}

const IMAGE = /\.(jpe?g|png|webp|gif|avif)$/i;
const DOCUMENT = /\.(pdf|docx|xlsx)$/i;

/**
 * An image or a document (documents/…) of the CMS library: from the library's own directory (as src/cms/collections/Media.ts), so an
 * upload is on the site at once, else from public/, where `cms:news export` puts a copy.
 */
export function cmsMediaFile(segments: string[]) {
  const document = segments.length === 2 && segments[0] === 'documents' && DOCUMENT.test(segments[1]);
  if (!document && (segments.length !== 1 || !IMAGE.test(segments[0]))) return null;
  const cwd = /* turbopackIgnore: true */ process.cwd();
  return mediaFile(process.env.CMS_MEDIA_DIR || path.join(cwd, 'cms-media'), segments) ?? mediaFile(path.join(cwd, 'public', 'wp-content', 'uploads', 'cms'), segments);
}
