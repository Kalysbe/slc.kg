import fs from 'node:fs';
import path from 'node:path';
import { MEDIA_ID_BASE, mediaToAttachment, siteMediaId } from '../../src/cms/mediaMapping.ts';
import type { MediaDoc } from '../../src/cms/mediaMapping.ts';

function safeFilename(filename: string): string {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(filename) || filename.endsWith('.') || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(filename)) {
    throw new Error(`Unsafe media filename: ${JSON.stringify(filename)}`);
  }
  return filename;
}

/** Sync the dedicated public cms directory and replace only CMS manifest entries. Counts are files. */
export function exportMedia(
  docs: MediaDoc[],
  opts: { sourceDir: string; publicDir: string; mediaJson: string },
): { written: number; removed: number } {
  const sourceDir = path.resolve(opts.sourceDir);
  const publicDir = path.resolve(opts.publicDir);
  if (sourceDir === publicDir) throw new Error('Media sourceDir and publicDir must differ');
  const previous = fs.readFileSync(opts.mediaJson, 'utf8');
  const manifest = JSON.parse(previous) as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  for (const [id, entry] of Object.entries(manifest)) {
    if (Number(id) < MEDIA_ID_BASE) next[id] = entry;
  }

  const filenames = new Set<string>();
  const ids = new Set<number>();
  for (const doc of docs) {
    const id = siteMediaId(doc);
    if (ids.has(id)) throw new Error(`Duplicate CMS media id: ${id}`);
    ids.add(id);
    const attachment = mediaToAttachment(doc);
    filenames.add(safeFilename(doc.filename!));
    for (const size of Object.values(attachment.sizes)) filenames.add(safeFilename(size.file));
    next[id] = attachment;
  }

  // Read every source first: missing originals or sizes must leave the export untouched.
  const files = [...filenames].map((filename) => {
    const source = path.join(sourceDir, filename);
    try {
      const stat = fs.lstatSync(source);
      if (!stat.isFile()) throw new Error('not a regular file');
      return { filename, data: fs.readFileSync(source) };
    } catch (error) {
      throw new Error(`Cannot read media source file "${source}": ${(error as Error).message}`);
    }
  });

  let stale: string[] = [];
  if (fs.existsSync(publicDir)) {
    if (!fs.lstatSync(publicDir).isDirectory()) throw new Error(`Media publicDir is not a regular directory: ${publicDir}`);
    const entries = fs.readdirSync(publicDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) throw new Error(`Symlink in media publicDir: ${entry.name}`);
      if (filenames.has(entry.name) && !entry.isFile()) throw new Error(`Media destination is not a file: ${entry.name}`);
    }
    stale = entries.filter((entry) => entry.isFile() && !filenames.has(entry.name)).map((entry) => entry.name);
  }

  if (files.length) fs.mkdirSync(publicDir, { recursive: true });
  for (const { filename, data } of files) fs.writeFileSync(path.join(publicDir, filename), data);
  for (const filename of stale) fs.unlinkSync(path.join(publicDir, filename));
  // Preserve even checkout line endings when the manifest has no effective changes.
  if (JSON.stringify(next) !== JSON.stringify(manifest)) {
    fs.writeFileSync(opts.mediaJson, JSON.stringify(next, null, 1) + '\n', 'utf8');
  }
  return { written: files.length, removed: stale.length };
}
