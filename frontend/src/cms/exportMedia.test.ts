import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { exportMedia } from '../../scripts/cms/exportMedia.ts';
import { MEDIA_ID_BASE, mediaToAttachment } from './mediaMapping.ts';
import type { MediaDoc } from './mediaMapping.ts';

const temporaryDirs: string[] = [];
const doc: MediaDoc = {
  id: 4, alt: 'Медиатека', caption: 'Подпись', filename: 'photo.png', mimeType: 'image/png', width: 800, height: 600,
  sizes: {
    medium: { filename: 'photo-640x480.png', width: 640, height: 480 },
    boldthemes_medium: { filename: 'photo-640x480.png', width: 640, height: 480 },
    large: { filename: null, width: null, height: null },
  },
};

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slc-media-export-'));
  temporaryDirs.push(root);
  const sourceDir = path.join(root, 'source');
  const publicDir = path.join(root, 'public', 'wp-content', 'uploads', 'cms');
  const mediaJson = path.join(root, 'media.json');
  fs.mkdirSync(sourceDir);
  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(mediaJson, '{}\n');
  return { root, sourceDir, publicDir, mediaJson };
}

function sources(sourceDir: string) {
  fs.writeFileSync(path.join(sourceDir, 'photo.png'), Buffer.from([0, 255, 1, 128]));
  fs.writeFileSync(path.join(sourceDir, 'photo-640x480.png'), Buffer.from([2, 254, 3, 129]));
}

function snapshot(opts: ReturnType<typeof fixture>) {
  return {
    manifest: fs.readFileSync(opts.mediaJson),
    files: fs.readdirSync(opts.publicDir).map((name) => [name, fs.readFileSync(path.join(opts.publicDir, name))]),
  };
}

afterEach(() => {
  for (const dir of temporaryDirs.splice(0)) {
    const absolute = path.resolve(dir);
    if (path.dirname(absolute) !== path.resolve(os.tmpdir()) || !path.basename(absolute).startsWith('slc-media-export-')) {
      throw new Error(`Refusing to remove unexpected test directory: ${absolute}`);
    }
    fs.rmSync(absolute, { recursive: true, force: true });
  }
});

describe('exportMedia', () => {
  it('leaves the real legacy media.json byte-identical with zero CMS docs', () => {
    const opts = fixture();
    // Without images already exported from the library, with the checkout's line endings.
    const text = fs.readFileSync(new URL('../content/media.json', import.meta.url), 'utf8');
    const legacy = Object.fromEntries(Object.entries(JSON.parse(text)).filter(([id]) => Number(id) < MEDIA_ID_BASE));
    const original = Buffer.from((JSON.stringify(legacy, null, 1) + '\n').replace(/\n/g, text.includes('\r\n') ? '\r\n' : '\n'));
    fs.writeFileSync(opts.mediaJson, original);
    expect(exportMedia([], opts)).toEqual({ written: 0, removed: 0 });
    expect(fs.readFileSync(opts.mediaJson)).toEqual(original);
  });

  it('copies originals and existing sizes once, preserves legacy entries, and replaces CMS entries', () => {
    const opts = fixture();
    const original = JSON.parse(fs.readFileSync(new URL('../content/media.json', import.meta.url), 'utf8'));
    const legacy = { '4': original['2855'], '900': original['2838'] };
    const before = { ...legacy, [MEDIA_ID_BASE + 4]: { old: true }, [MEDIA_ID_BASE + 99]: { stale: true } };
    fs.writeFileSync(opts.mediaJson, JSON.stringify(before, null, 1) + '\n');
    sources(opts.sourceDir);
    fs.writeFileSync(path.join(opts.publicDir, 'stale.png'), 'stale');
    fs.writeFileSync(path.join(opts.publicDir, 'photo.png'), 'old original');
    expect(exportMedia([doc], opts)).toEqual({ written: 2, removed: 1 });
    const expected = { ...legacy, [MEDIA_ID_BASE + 4]: mediaToAttachment(doc) };
    expect(fs.readFileSync(opts.mediaJson, 'utf8')).toBe(JSON.stringify(expected, null, 1) + '\n');
    expect(Object.keys(JSON.parse(fs.readFileSync(opts.mediaJson, 'utf8')))).toEqual(['4', '900', String(MEDIA_ID_BASE + 4)]);
    expect(fs.readdirSync(opts.publicDir).sort()).toEqual(['photo-640x480.png', 'photo.png']);
    for (const name of ['photo.png', 'photo-640x480.png']) {
      expect(fs.readFileSync(path.join(opts.publicDir, name))).toEqual(fs.readFileSync(path.join(opts.sourceDir, name)));
    }
    const first = fs.readFileSync(opts.mediaJson);
    expect(exportMedia([doc], opts)).toEqual({ written: 2, removed: 0 });
    expect(fs.readFileSync(opts.mediaJson)).toEqual(first);
  });

  it('removes obsolete CMS entries and public files when no CMS documents remain', () => {
    const opts = fixture();
    fs.writeFileSync(opts.mediaJson, JSON.stringify({ '2838': { legacy: true }, [MEDIA_ID_BASE + 4]: { cms: true } }, null, 1) + '\n');
    fs.writeFileSync(path.join(opts.publicDir, 'old.png'), 'old');
    expect(exportMedia([], opts)).toEqual({ written: 0, removed: 1 });
    expect(fs.readFileSync(opts.mediaJson, 'utf8')).toBe(JSON.stringify({ '2838': { legacy: true } }, null, 1) + '\n');
  });

  it('creates a missing dedicated public directory', () => {
    const opts = fixture();
    fs.rmdirSync(opts.publicDir);
    sources(opts.sourceDir);
    expect(exportMedia([doc], opts)).toEqual({ written: 2, removed: 0 });
    expect(fs.existsSync(path.join(opts.publicDir, 'photo.png'))).toBe(true);
  });

  it.each(['photo.png', 'photo-640x480.png'])('leaves all output unchanged if source %s is missing', (missing) => {
    const opts = fixture();
    sources(opts.sourceDir);
    fs.unlinkSync(path.join(opts.sourceDir, missing));
    fs.writeFileSync(path.join(opts.publicDir, 'photo.png'), 'existing');
    fs.writeFileSync(path.join(opts.publicDir, 'stale.png'), 'must survive');
    const before = snapshot(opts);
    expect(() => exportMedia([doc], opts)).toThrow(new RegExp(`Cannot read media source file.*${missing}`));
    expect(snapshot(opts)).toEqual(before);
  });

  it('does not create output directories when a later document has a missing source', () => {
    const opts = fixture();
    sources(opts.sourceDir);
    fs.rmdirSync(opts.publicDir);
    const before = fs.readFileSync(opts.mediaJson);
    expect(() => exportMedia([doc, { ...doc, id: 8, filename: 'missing.png' }], opts)).toThrow(/missing.png/);
    expect(fs.existsSync(opts.publicDir)).toBe(false);
    expect(fs.readFileSync(opts.mediaJson)).toEqual(before);
  });

  it.each(['../escape.png', '..\\escape.png', '/absolute.png', 'C:\\absolute.png', '%2e%2e.png', 'photo.png:stream', 'nul.png', 'photo.png.'])('rejects unsafe original and size filename %s before writing', (filename) => {
    const opts = fixture();
    sources(opts.sourceDir);
    const before = snapshot(opts);
    expect(() => exportMedia([{ ...doc, filename }], opts)).toThrow(/Unsafe media filename/);
    expect(() => exportMedia([{ ...doc, sizes: { bad: { filename, width: 10, height: 10 } } }], opts)).toThrow(/Unsafe media filename/);
    expect(snapshot(opts)).toEqual(before);
  });

  it('rejects duplicate CMS ids before copying anything', () => {
    const opts = fixture();
    sources(opts.sourceDir);
    const before = snapshot(opts);
    expect(() => exportMedia([doc, doc], opts)).toThrow(/Duplicate CMS media id/);
    expect(snapshot(opts)).toEqual(before);
  });
});
