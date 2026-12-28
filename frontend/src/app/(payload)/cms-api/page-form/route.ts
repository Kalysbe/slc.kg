// What the page form of the admin panel needs besides the document: the images to choose from, the page's own
// header photo and its address on the site. GET /cms-api/page-form/?page=<WordPress id>
import config from '@payload-config';
import { getPayload } from 'payload';
import type { Attachment } from '@/components/bb/engine/media';
import { hasRole, type Role } from '@/cms/access';
import { MEDIA_ID_BASE, mediaToAttachment, siteMediaId, type MediaDoc } from '@/cms/mediaMapping';
import { headerPhoto, isHeaderPhoto, UPLOADS } from '@/cms/pageHead';
import type { FormImage, PageForm } from '@/cms/pageForm';
import type { BbPageFull } from '@/content/pages/load';
import type { PageEntry } from '@/content/pages/served';
import { readBundled } from '@/content/store';
import { mediaFile, uploadsDir } from '@/lib/media';
import { servedPath } from '@/lib/sitemap';

const dirOf = (file: string) => file.slice(0, file.lastIndexOf('/') + 1);

function formImage(id: number, a: Attachment, own: boolean): FormImage {
  const small = a.sizes?.boldthemes_small ?? a.sizes?.medium ?? a.sizes?.thumbnail;
  return { id: String(id), url: UPLOADS + a.file, thumb: UPLOADS + (small ? dirOf(a.file) + small.file : a.file), title: a.alt || a.title, own };
}

const bundledPage = (e: PageEntry) => readBundled<BbPageFull>(`pages/${e.lang}/${e.name}.json`);

/** Header photos are not among the images used inside pages; they have only an address. */
function headerPhotos(entries: PageEntry[], known: Set<string>): FormImage[] {
  const urls = new Set(entries.map((e) => headerPhoto(bundledPage(e))).filter((u): u is string => !!u && isHeaderPhoto(u) && !known.has(u)));
  return [...urls].map((url) => {
    // WordPress kept a small copy next to most of them.
    const small = url.replace(/(\.\w+)$/, '-160x160$1');
    const exists = mediaFile(uploadsDir(), small.slice(UPLOADS.length).split('/'));
    return { id: null, url, thumb: exists ? small : url, title: url.slice(url.lastIndexOf('/') + 1).replace(/\.\w+$/, ''), own: false };
  });
}

export async function GET(request: Request) {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user as { roles?: Role[] } | null, 'admin', 'editor', 'author')) return Response.json({ error: 'Forbidden' }, { status: 403 });

  const entries = readBundled<PageEntry[]>('pages/manifest.json');
  const entry = entries.find((e) => e.wpId === Number(new URL(request.url).searchParams.get('page')));
  const { docs } = await payload.find({ collection: 'media', pagination: false, depth: 0, sort: '-createdAt' });
  const library = (docs as unknown as MediaDoc[]).filter((d) => d.filename && d.width).map((d) => formImage(siteMediaId(d), mediaToAttachment(d), true));
  const site = Object.entries(readBundled<Record<string, Attachment>>('media.json'))
    .filter(([id]) => Number(id) < MEDIA_ID_BASE)
    .map(([id, a]) => formImage(Number(id), a, false));
  // Pictures brought over from WordPress are in both lists.
  const moved = (docs as { wordpress?: unknown }[]).map((d) => d.wordpress as { ids?: number[]; files?: string[] } | null);
  const ids = new Set(moved.flatMap((m) => m?.ids ?? []).map(String));
  const files = new Set(moved.flatMap((m) => m?.files ?? []).map((f) => UPLOADS + f));
  const mark = (list: FormImage[]) => list.map((i) => (ids.has(i.id ?? '') || files.has(i.url) ? { ...i, copy: true } : i));
  const images = [...library, ...mark(site)];
  // The Kyrgyz home page's address is that of the site.
  const url = entry && (entry.name === 'home' && entry.lang === 'ky' ? '/' : entry.url);
  const body: PageForm = {
    images: [...images, ...mark(headerPhotos(entries, new Set(images.map((i) => i.url))))],
    header: entry ? headerPhoto(bundledPage(entry)) : null,
    view: url && servedPath(url) ? url : null,
  };
  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
