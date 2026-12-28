import type { Attachment } from '../components/bb/engine/media.tsx';

export const MEDIA_ID_BASE = 1_000_000;

/** Upload metadata returned by payload.find, including omitted image sizes. */
export type MediaDoc = {
  id: number;
  alt: string;
  caption?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
  sizes?: Record<string, {
    filename?: string | null;
    width?: number | null;
    height?: number | null;
  } | null> | null;
};

export function siteMediaId(doc: MediaDoc): number {
  if (!Number.isSafeInteger(doc.id) || doc.id < 1 || !Number.isSafeInteger(MEDIA_ID_BASE + doc.id)) {
    throw new Error(`Invalid CMS media id: ${doc.id}`);
  }
  return MEDIA_ID_BASE + doc.id;
}

const dimension = (value: number | null | undefined, context: string): number => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new Error(`Missing or invalid ${context}`);
  }
  return value;
};

export function mediaToAttachment(doc: MediaDoc): Attachment {
  const id = siteMediaId(doc);
  if (!doc.filename) throw new Error(`CMS media ${id} has no filename`);
  if (!doc.mimeType) throw new Error(`CMS media ${id} has no MIME type`);
  const sizes: Attachment['sizes'] = {};
  for (const [name, size] of Object.entries(doc.sizes ?? {})) {
    if (!size?.filename) continue;
    sizes[name] = {
      file: size.filename,
      width: dimension(size.width, `width of media ${id} size ${name}`),
      height: dimension(size.height, `height of media ${id} size ${name}`),
    };
  }
  // Keep the legacy export's field order and basename-only size filenames.
  return {
    title: doc.filename.replace(/\.[^.]+$/, ''),
    excerpt: doc.caption ?? '',
    mime: doc.mimeType,
    alt: doc.alt,
    file: `cms/${doc.filename}`,
    width: dimension(doc.width, `width of media ${id}`),
    height: dimension(doc.height, `height of media ${id}`),
    sizes,
    webp: [],
  };
}
