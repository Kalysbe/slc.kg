import { liveHomeLinks } from '@/legacy/liveLinks';
import { feedXml } from '@/lib/feedBodies';

/** WordPress' RSS feeds (/ru/feed/, /category/…/feed/, …) without WordPress behind; src/proxy.ts rewrites them here. */
// New term feeds can appear after publication; GET reads the current release on every request.
export const dynamicParams = true;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://slc.kg';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const xml = /^\d+$/.test(id) ? feedXml(Number(id), SITE_URL) : undefined;
  if (xml === undefined) return new Response('Not Found', { status: 404 });
  return new Response(liveHomeLinks(xml), { headers: { 'content-type': 'application/rss+xml; charset=UTF-8' } });
}
