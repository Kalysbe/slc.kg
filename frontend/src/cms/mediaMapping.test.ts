import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CollectionBeforeOperationHook, CollectionBeforeValidateHook, ImageSize, PayloadRequest, UploadConfig } from 'payload';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { canPublish, canWrite } from './access.ts';
import { Media, mediaDir, safeMediaFilename } from './collections/Media.ts';
import { MEDIA_ID_BASE, mediaToAttachment, siteMediaId } from './mediaMapping.ts';
import type { MediaDoc } from './mediaMapping.ts';

const doc: MediaDoc = {
  id: 7, alt: 'Горы Кыргызстана', caption: 'Подпись', filename: 'gory.photo.jpg',
  mimeType: 'image/jpeg', width: 1920, height: 1080,
  sizes: {
    medium: { filename: 'gory.photo-640x360.jpg', width: 640, height: 360 },
    large: { filename: null, width: null, height: null },
    thumbnail: null,
  },
};

describe('CMS media mapping', () => {
  it('uses a separate id range and the exact legacy attachment shape and key order', () => {
    expect(siteMediaId(doc)).toBe(MEDIA_ID_BASE + 7);
    const result = mediaToAttachment(doc);
    expect(result).toEqual({
      title: 'gory.photo', excerpt: 'Подпись', mime: 'image/jpeg', alt: 'Горы Кыргызстана',
      file: 'cms/gory.photo.jpg', width: 1920, height: 1080,
      sizes: { medium: { file: 'gory.photo-640x360.jpg', width: 640, height: 360 } }, webp: [],
    });
    expect(Object.keys(result)).toEqual(['title', 'excerpt', 'mime', 'alt', 'file', 'width', 'height', 'sizes', 'webp']);
    expect(Object.keys(result.sizes.medium)).toEqual(['file', 'width', 'height']);
  });

  it('handles missing optional caption and sizes without inventing files', () => {
    expect(mediaToAttachment({ ...doc, caption: null, sizes: null })).toMatchObject({ excerpt: '', sizes: {}, webp: [] });
    expect(mediaToAttachment({ ...doc, caption: undefined, sizes: undefined })).toMatchObject({ excerpt: '', sizes: {} });
  });

  it.each([0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER])('rejects invalid CMS id %s', (id) => {
    expect(() => siteMediaId({ ...doc, id })).toThrow(/Invalid CMS media id/);
  });

  it('rejects incomplete metadata for files that claim to exist', () => {
    expect(() => mediaToAttachment({ ...doc, filename: null })).toThrow(/filename/);
    expect(() => mediaToAttachment({ ...doc, mimeType: null })).toThrow(/MIME/);
    expect(() => mediaToAttachment({ ...doc, width: null })).toThrow(/width/);
    expect(() => mediaToAttachment({ ...doc, sizes: { medium: { filename: 'medium.jpg' } } })).toThrow(/width/);
  });
});

describe('upload filenames', () => {
  it.each([
    ['Фото Ёж Щука.JPG', 'foto-yozh-shchuka.jpg'],
    ['Өрүк Үй жаңы.PNG', 'oruk-uy-zhangy.png'],
    ['Съёмка, объекты и листья.webp', 'syomka-obekty-i-listya.webp'],
    ['C:\\fakepath\\Мой снимок.jpeg', 'moy-snimok.jpeg'],
    ['../../Привет мир.gif', 'privet-mir.gif'],
    ['Crème & Café.png', 'creme-cafe.png'],
    ['💥 图片.JPG', 'image.jpg'],
    ['....png', 'image.png'],
    ['CON.jpg', 'image.jpg'],
    ['', 'image'],
  ])('%s → %s', (input, output) => {
    expect(safeMediaFilename(input)).toBe(output);
    expect(safeMediaFilename(output)).toBe(output);
    expect(output).toMatch(/^[a-z0-9][a-z0-9.-]*$/);
  });

  it('leaves room for Payload size suffixes and collision counters', () => {
    expect(safeMediaFilename('я'.repeat(300) + '.PNG')).toHaveLength(124);
  });
});

const upload = Media.upload as UploadConfig;

async function prepare(width: number, height: number, operation: 'create' | 'update' = 'create') {
  const data = await sharp({ create: { width, height, channels: 3, background: '#123456' } }).png().toBuffer();
  const req = { file: { name: 'Өрүк.png', data, size: data.length, mimetype: 'image/png' }, payload: { config: { sharp } } };
  const collection = { config: { upload } };
  const args = { req, collection };
  const hook = Media.hooks!.beforeOperation![0];
  const result = await hook({ args, req, collection: collection.config, operation, context: {} } as unknown as Parameters<CollectionBeforeOperationHook>[0]);
  if (!result) throw new Error('Upload hook did not return operation arguments');
  return { data, req, collection, result, sizes: result.collection.config.upload.imageSizes ?? [] };
}

async function dimensions(data: Buffer, sizes: ImageSize[]) {
  const result: Record<string, number[]> = {};
  for (const size of sizes) {
    const { info } = await sharp(data).resize(size).toBuffer({ resolveWithObject: true });
    result[size.name] = [info.width, info.height];
  }
  return result;
}

describe('media collection', () => {
  it('limits uploads to raster images and uses content staff permissions', async () => {
    expect(Media.slug).toBe('media');
    expect(Media.admin?.group).toEqual({ ru: 'Контент', en: 'Content' });
    expect(upload.mimeTypes).toEqual(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
    expect(Media.access?.create).toBe(canWrite);
    expect(Media.access?.update).toBe(canWrite);
    expect(Media.access?.delete).toBe(canPublish);
    // The site shows images by their address (src/app/bb-media); the list of the library is for staff.
    expect(await Media.access!.read!({ req: { user: null } as PayloadRequest })).toBe(false);
    expect(Media.fields).toContainEqual(expect.objectContaining({ name: 'alt', type: 'text', required: true }));
    expect(Media.fields).toContainEqual(expect.objectContaining({ name: 'caption', type: 'text' }));
    if (!process.env.CMS_MEDIA_DIR) {
      expect(upload.staticDir).toBe(fileURLToPath(new URL('../../cms-media', import.meta.url)));
      expect(path.isAbsolute(upload.staticDir!)).toBe(true);
    }
    expect(upload.staticDir).toBe(mediaDir);
  });

  it('defines all WordPress sizes actually used by the site', () => {
    expect(upload.imageSizes!.map((size) => [size.name, size.width, size.height, size.fit])).toEqual([
      ['medium', 640, undefined, 'inside'], ['large', 1280, undefined, 'inside'],
      ['thumbnail', 160, 160, 'cover'], ['medium_large', 768, undefined, 'inside'],
      ['1536x1536', 1536, 1536, 'inside'], ['2048x2048', 2048, 2048, 'inside'],
      ['boldthemes_small', 320, undefined, 'inside'], ['boldthemes_small_rectangle', 320, 240, 'cover'],
      ['boldthemes_small_square', 320, 320, 'cover'], ['boldthemes_medium', 640, undefined, 'inside'],
      ['boldthemes_medium_rectangle', 640, 480, 'cover'], ['boldthemes_medium_square', 640, 640, 'cover'],
      ['boldthemes_large_square', 1280, 1280, 'cover'], ['boldthemes_large_rectangle', 1280, 640, 'cover'],
      ['boldthemes_large_vertical_rectangle', 640, 1280, 'cover'],
    ]);
  });

  it('renames files before storage and reproduces crops smaller on one source axis', async () => {
    const prepared = await prepare(261, 137);
    expect(prepared.req.file.name).toBe('oruk.png');
    expect(await dimensions(prepared.data, prepared.sizes)).toEqual({ thumbnail: [160, 137] });
    expect(prepared.result.collection).not.toBe(prepared.collection);
    expect(prepared.result.collection.config.upload).not.toBe(upload);
    expect(upload.imageSizes!.find((size) => size.name === 'thumbnail')?.height).toBe(160);
  });

  it('crops a panoramic image without stretching the short axis', async () => {
    const prepared = await prepare(1920, 270, 'update');
    expect(await dimensions(prepared.data, prepared.sizes)).toMatchObject({
      medium: [640, 90], large: [1280, 180], thumbnail: [160, 160], medium_large: [768, 108],
      '1536x1536': [1536, 216], boldthemes_small_rectangle: [320, 240],
      boldthemes_small_square: [320, 270], boldthemes_large_rectangle: [1280, 270],
      boldthemes_large_vertical_rectangle: [640, 270],
    });
    expect(prepared.sizes.some((size) => size.name === '2048x2048')).toBe(false);
  });

  it('skips every size larger than a tiny original, including unchanged copies', async () => {
    expect((await prepare(80, 60)).sizes).toEqual([]);
  });

  it('explicitly clears omitted size metadata when replacing an upload', async () => {
    const hook = Media.hooks!.beforeValidate![0];
    const medium = { filename: 'small-640x480.png', width: 640, height: 480 };
    const req = { file: { name: 'small.png' } };
    const data = { sizes: { medium } };
    const result = await hook({ data, req } as unknown as Parameters<CollectionBeforeValidateHook>[0]);
    expect(result.sizes.medium).toBe(medium);
    expect(result.sizes.large).toEqual({ filename: null, width: null, height: null, filesize: null, mimeType: null, url: null });
    expect(Object.keys(result.sizes)).toHaveLength(15);
  });

  it('leaves sizes alone during metadata-only updates', async () => {
    const hook = Media.hooks!.beforeValidate![0];
    const data = { caption: 'New caption' };
    const result = await hook({ data, req: {} } as unknown as Parameters<CollectionBeforeValidateHook>[0]);
    expect(result).toEqual(data);
    expect(result).not.toHaveProperty('sizes');
  });

  it('bounds high resolution portraits in both dimensions without square cropping', async () => {
    const prepared = await prepare(1600, 2400);
    expect(await dimensions(prepared.data, prepared.sizes)).toMatchObject({
      medium: [640, 960], large: [1280, 1920], '1536x1536': [1024, 1536], '2048x2048': [1365, 2048],
      boldthemes_large_square: [1280, 1280], boldthemes_large_vertical_rectangle: [640, 1280],
    });
  });
});
