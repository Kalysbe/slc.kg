// What the text of an article may refer to: other articles, pages, documents.
import type { HeadContext } from './postHead.ts';

type Linked = { id?: number; url?: string | null; wpId?: number | null };
export type DocumentDoc = { id: number; title: string; filename?: string | null; filesize?: number | null };
type References = Pick<HeadContext, 'article' | 'link' | 'document'>;

export const documentUrl = (filename: string) => `/wp-content/uploads/cms/documents/${encodeURIComponent(filename)}`;

/** Only what is published: a link to anything else is left out of the text. `siteId`: see newsMapping.ts. */
export function references(docs: { news: Linked[]; projects: Linked[]; pages: Linked[]; documents: DocumentDoc[] }, siteId: (d: never) => number): References {
  const news = new Map(docs.news.map((d) => [d.id, siteId(d as never)]));
  const files = new Map(docs.documents.filter((d) => d.filename).map((d) => [d.id, { title: d.title, url: documentUrl(d.filename!), size: Number(d.filesize ?? 0) }]));
  const urls = new Map<string, string>();
  for (const c of ['news', 'projects', 'pages'] as const) for (const d of docs[c]) if (d.url) urls.set(`${c}/${d.id}`, d.url);
  for (const [id, f] of files) urls.set(`documents/${id}`, f.url);
  return { article: (id) => news.get(id), document: (id) => files.get(id), link: (collection, id) => urls.get(`${collection}/${id}`) };
}
