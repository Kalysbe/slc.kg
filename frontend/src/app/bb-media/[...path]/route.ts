import fs from 'node:fs';
import { Readable } from 'node:stream';
import { cmsMediaFile, mediaFile, uploadsDir } from '@/lib/media';

// Internal route: src/proxy.ts rewrites /wp-content/uploads/… here (cms/… are the images of the CMS library).
export const dynamic = 'force-dynamic';

const notFound = () => new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } });

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const segments = (await params).path;
  const media = segments[0] === 'cms' ? cmsMediaFile(segments.slice(1)) : mediaFile(uploadsDir(), segments);
  if (!media) return notFound();
  const lastModified = media.mtime.toUTCString();
  const etag = `W/"${media.size.toString(16)}-${media.mtime.getTime().toString(16)}"`;
  const headers: Record<string, string> = {
    'content-type': media.type,
    'last-modified': lastModified,
    etag,
    'cache-control': 'public, max-age=2592000',
    'x-content-type-options': 'nosniff',
  };
  // An SVG opened directly is a document: no scripts, no external loads.
  if (media.type.startsWith('image/svg')) headers['content-security-policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  headers['content-length'] = String(media.size);
  if (request.method === 'HEAD') return new Response(null, { headers });
  return new Response(Readable.toWeb(fs.createReadStream(media.file)) as ReadableStream, { headers });
}

export const HEAD = GET;
