// The last saved version of a news post or project, published or not, as the site would show it.
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getPayload } from 'payload';
import config from '@payload-config';
import type { Attachment } from '@/components/bb/engine/media';
import type { Post } from '@/content/posts/load';
import { readContent } from '@/content/store';
import { references, type DocumentDoc } from '@/cms/articleContext';
import { docToPost, siteId, type NewsDoc } from '@/cms/newsMapping';

export type Params = { params: Promise<{ kind: string; id: string }> };

/** Only for people signed in to the admin panel, with the access they have there; others get "not found". */
export const loadPreview = cache(async (kind: string, id: string): Promise<{ post: Post; published: boolean }> => {
  if ((kind !== 'news' && kind !== 'projects') || !/^\d{1,9}$/.test(id)) notFound();
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  if (!user) notFound();
  const access = { overrideAccess: false, user, depth: 0 } as const;
  const doc = (await payload.findByID({ collection: kind, id: Number(id), draft: true, disableErrors: true, ...access })) as NewsDoc | null;
  if (!doc) notFound();
  const published = async (collection: 'news' | 'projects' | 'pages') =>
    (await payload.find({ collection, where: { _status: { equals: 'published' } }, select: { wpId: true, url: true }, pagination: false, ...access })).docs as unknown as NewsDoc[];
  const [news, projects, pages, documents] = await Promise.all([
    published('news'), published('projects'), published('pages'),
    payload.find({ collection: 'documents', select: { title: true, filename: true, filesize: true }, pagination: false, ...access }).then((r) => r.docs as unknown as DocumentDoc[]),
  ]);
  const media = readContent<Record<string, Attachment>>('media.json');
  // A draft may still lack what publishing requires.
  const filled = { ...doc, title: doc.title ?? '', lang: doc.lang ?? 'ru', date: doc.date ?? new Date().toISOString(), url: doc.url ?? '' };
  return {
    post: docToPost(filled, { kind: kind === 'projects' ? 'project' : 'news', attachment: (n) => media[n], ...references({ news, projects, pages, documents }, siteId) }),
    published: doc._status === 'published',
  };
});
