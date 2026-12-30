import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CollectionBeforeOperationHook, CollectionConfig, ImageSize } from 'payload';
import { canPublish, canWrite } from '../access.ts';
import { publishHooks } from '../publishHooks.ts';
import { asciiSlug } from '../slug.ts';

const DEVICE_NAME = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

/** Stable ASCII basename; Payload handles collisions after this hook. */
export function safeMediaFilename(filename: string): string {
  const basename = filename.replace(/\\/g, '/').split('/').pop() ?? '';
  const extension = /\.([a-z0-9]+)$/i.exec(basename)?.[1].toLowerCase();
  const stem = extension ? basename.slice(0, -extension.length - 1) : basename;
  const ascii = asciiSlug(stem).slice(0, 120).replace(/-+$/, '');
  const name = !ascii || DEVICE_NAME.test(ascii) ? 'image' : ascii;
  return extension ? `${name}.${extension}` : name;
}

const proportional = (name: string, width: number, height?: number): ImageSize => ({
  name, width, ...(height ? { height } : {}), fit: 'inside', withoutEnlargement: true,
});
const cropped = (name: string, width: number, height: number): ImageSize => ({
  name, width, height, fit: 'cover', position: 'centre', withoutEnlargement: true,
});

// WordPress options and BoldThemes registrations represented in media.json.
const IMAGE_SIZES: ImageSize[] = [
  proportional('medium', 640),
  proportional('large', 1280),
  cropped('thumbnail', 160, 160),
  proportional('medium_large', 768),
  proportional('1536x1536', 1536, 1536),
  proportional('2048x2048', 2048, 2048),
  proportional('boldthemes_small', 320),
  cropped('boldthemes_small_rectangle', 320, 240),
  cropped('boldthemes_small_square', 320, 320),
  proportional('boldthemes_medium', 640),
  cropped('boldthemes_medium_rectangle', 640, 480),
  cropped('boldthemes_medium_square', 640, 640),
  cropped('boldthemes_large_square', 1280, 1280),
  cropped('boldthemes_large_rectangle', 1280, 640),
  cropped('boldthemes_large_vertical_rectangle', 640, 1280),
];

export const mediaDir = process.env.CMS_MEDIA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../cms-media');

const prepareUpload: CollectionBeforeOperationHook = async ({ args, operation }) => {
  if (operation !== 'create' && operation !== 'update') return args;
  const file = args.req.file;
  if (!file) return args;
  const uploadConfig = args.collection.config.upload;
  if (!uploadConfig) throw new Error('Media collection is not configured for uploads');
  file.name = safeMediaFilename(file.name);

  const sharp = args.req.payload.config.sharp;
  if (!sharp) throw new Error('Media uploads require sharp in the Payload configuration');
  const metadata = await sharp(file.tempFilePath || file.data, { animated: true }).metadata();
  let width = metadata.width;
  let height = metadata.pageHeight ?? metadata.height;
  if (!width || !height) throw new Error('Cannot determine media image dimensions');
  if (metadata.orientation && metadata.orientation >= 5) [width, height] = [height, width];

  const imageSizes = IMAGE_SIZES.flatMap((size): ImageSize[] => {
    if (size.fit === 'cover') {
      // WordPress clips each crop axis to the source, e.g. 261x137 → 160x137.
      const targetWidth = Math.min(size.width!, width);
      const targetHeight = Math.min(size.height!, height);
      return targetWidth === width && targetHeight === height ? [] : [{ ...size, width: targetWidth, height: targetHeight }];
    }
    const ratio = Math.min(1, size.width ? size.width / width : 1, size.height ? size.height / height : 1);
    return ratio === 1 ? [] : [size];
  });

  // Isolate targets per operation: concurrent uploads must not share source-dependent crops.
  args.collection = {
    ...args.collection,
    config: { ...args.collection.config, upload: { ...uploadConfig, imageSizes } },
  };
  return args;
};

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: { ru: 'Изображение', en: 'Image' }, plural: { ru: 'Медиатека', en: 'Media library' } },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'alt',
    listSearchableFields: ['alt', 'filename'],
    group: { ru: 'Контент', en: 'Content' },
    defaultColumns: ['filename', 'alt', 'createdAt'],
    description: { ru: 'JPEG, PNG, WebP, AVIF или GIF. Рекомендуемый размер файла — до 10 МБ.', en: 'JPEG, PNG, WebP, AVIF or GIF. Recommended file size: up to 10 MB.' },
  },
  access: { read: canWrite, create: canWrite, update: canWrite, delete: canPublish },
  upload: {
    staticDir: mediaDir,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
    imageSizes: IMAGE_SIZES,
    crop: false,
    focalPoint: false,
  },
  hooks: {
    ...publishHooks,
    beforeOperation: [prepareUpload],
    beforeValidate: [({ data, req }) => {
      if (data && req.file) {
        // Explicit nulls prevent a smaller replacement inheriting the old file's sizes.
        data.sizes ??= {};
        for (const size of IMAGE_SIZES) {
          data.sizes[size.name] ??= { filename: null, width: null, height: null, filesize: null, mimeType: null, url: null };
        }
      }
      return data;
    }],
  },
  fields: [
    { name: 'alt', type: 'text', required: true, label: { ru: 'Что на картинке', en: 'Alternative text' }, admin: { description: { ru: 'Короткое описание: по нему картинку можно найти, его читают незрячим посетителям', en: 'A short description, for searching and for screen readers' } } },
    { name: 'caption', type: 'text', label: { ru: 'Подпись', en: 'Caption' } },
    // Where it came from: { ids, files } of WordPress (scripts/cms/media.ts).
    { name: 'wordpress', type: 'json', admin: { hidden: true } },
  ],
};
