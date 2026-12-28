import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { cmsMediaFile, mediaFile, uploadsDir } from './media';
import { mediaRewrite } from '@/proxy';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uploads-'));
fs.mkdirSync(path.join(root, '2025', '10'), { recursive: true });
for (const f of ['2025/10/logo.png', '2025/10/Photo.JPG', '2025/10/doc.pdf', '2025/10/shell.php', '2025/10/page.html', '2025/10/icon.svg']) {
  fs.writeFileSync(path.join(root, f), 'x');
}
fs.mkdirSync(path.join(root, 'dir.png'));
fs.writeFileSync(path.join(os.tmpdir(), 'outside.png'), 'x');
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe('mediaFile', () => {
  it.each([
    [['2025', '10', 'logo.png'], 'image/png'],
    [['2025', '10', 'Photo.JPG'], 'image/jpeg'],
    [['2025', '10', 'doc.pdf'], 'application/pdf'],
    [['2025', '10', 'icon.svg'], 'image/svg+xml'],
  ])('serves %j as %s', (segments, type) => expect(mediaFile(root, segments)?.type).toBe(type));

  it.each([
    [['2025', '10', 'shell.php']],
    [['2025', '10', 'page.html']],
    [['2025', '10', 'missing.png']],
    [['dir.png']],
    [['..', 'outside.png']],
    [['2025', '..', '..', 'outside.png']],
    [['2025/../../outside.png']],
    [['2025\\..\\..\\outside.png']],
    [['', 'outside.png']],
  ])('refuses %j', (segments) => expect(mediaFile(root, segments)).toBeNull());
});

describe('cmsMediaFile', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('serves only images directly in the library directory', () => {
    vi.stubEnv('CMS_MEDIA_DIR', path.join(root, '2025', '10'));
    expect(cmsMediaFile(['logo.png'])?.type).toBe('image/png');
    for (const s of [['doc.pdf'], ['documents', 'logo.png'], ['documents', '..', 'logo.png'], ['icon.svg'], ['shell.php'], ['..', 'logo.png'], ['a', 'logo.png'], []]) expect(cmsMediaFile(s)).toBeNull();
  });

  it('serves documents, and only them, from their own folder', () => {
    const dir = path.join(root, 'library');
    fs.mkdirSync(path.join(dir, 'documents'), { recursive: true });
    for (const name of ['plan.pdf', 'logo.png', 'page.html']) fs.writeFileSync(path.join(dir, 'documents', name), 'x');
    vi.stubEnv('CMS_MEDIA_DIR', dir);
    expect(cmsMediaFile(['documents', 'plan.pdf'])?.type).toBe('application/pdf');
    for (const s of [['documents', 'logo.png'], ['documents', 'page.html'], ['documents'], ['other', 'plan.pdf'], ['documents', 'a', 'plan.pdf']]) expect(cmsMediaFile(s)).toBeNull();
  });
});

describe('uploadsDir', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('is the uploads folder of the project unless UPLOADS_DIR says otherwise', () => {
    vi.stubEnv('UPLOADS_DIR', '');
    expect(uploadsDir()).toBe(path.join(process.cwd(), 'uploads'));
    vi.stubEnv('UPLOADS_DIR', root);
    expect(mediaFile(uploadsDir(), ['2025', '10', 'logo.png'])?.type).toBe('image/png');
  });
});

describe('mediaRewrite', () => {
  const req = (p: string) => new NextRequest(`http://localhost${p}`);

  it('rewrites uploads to the media route, query included', () => {
    const res = mediaRewrite(req('/wp-content/uploads/elementor/css/post-6023.css?ver=1'), true);
    expect(new URL(res!.headers.get('x-middleware-rewrite')!).pathname + new URL(res!.headers.get('x-middleware-rewrite')!).search).toBe(
      '/bb-media/elementor/css/post-6023.css?ver=1',
    );
  });

  it('leaves uploads to a WordPress behind the site, and other paths alone', () => {
    expect(mediaRewrite(req('/wp-content/uploads/a.png'), false)).toBeNull();
    expect(mediaRewrite(req('/wp-content/themes/a.png'), true)).toBeNull();
  });
});
