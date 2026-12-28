import { postEntries, postsOf, type Post, type PostEntry } from '@/content/posts/load';
import type { ListEntry } from '@/content/lists/load';
import type { Lang } from '@/content/types';
import { derived, pathKey, readBundled, readContent } from '@/content/store';
import { wpautop, wptexturize, TYPOGRAPHY } from '@/components/bb/engine/formatting';
import { withoutBlocks } from '@/cms/blockMarks';
import { excerptText } from './excerpt';
import { feedPaths } from './feeds';

// XML 1.0 excludes control characters and unpaired surrogates, even inside CDATA.
const xmlText = (s: string) => s.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '');
const escapeXml = (s: string) => xmlText(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
const cdata = (s: string) => `<![CDATA[${xmlText(s).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
// Tag-shaped text inside CDATA must not end an exported item early.
const ITEMS = /<item>(?:<!\[CDATA\[[\s\S]*?\]\]>|[^<]|<(?!\/item>))*<\/item>/g;
const siteDate = (date: string) => Date.parse(`${date.replace(' ', 'T')}+06:00`);
const rssDate = (date: number) => new Date(date).toUTCString().replace('GMT', '+0000');
const siteFeed = (lang: Lang) => `${lang === 'ky' ? '' : `/${lang}`}/feed/`;

/** Written in the CMS, or imported and edited there since: the exported feed item says something else. */
const changed = (e: PostEntry) => {
  const file = `posts/${e.lang}/${e.wpId}.json`;
  return !e.fixture || JSON.stringify(readContent(file)) !== JSON.stringify(readBundled(file));
};

const cmsPosts = derived(() => {
  const ids = new Set(postEntries().filter(changed).map((e) => e.wpId));
  return Object.fromEntries((['ky', 'ru', 'en'] as const).map((lang) => [lang, ids.size ? postsOf(lang).filter((p) => ids.has(p.wpId)) : []])) as Record<Lang, Post[]>;
});

function item(post: Post): string {
  const content = wpautop(wptexturize(withoutBlocks(post.content), TYPOGRAPHY[post.lang]));
  return `<item>
\t\t<title>${escapeXml(post.title)}</title>
\t\t<link>{{SITE}}${escapeXml(post.url)}</link>
\t\t<dc:creator>${cdata('glklizing')}</dc:creator>
\t\t<pubDate>${rssDate(siteDate(post.date))}</pubDate>
${[...post.categories, ...post.tags].map((t) => `\t\t<category>${cdata(t.name)}</category>\n`).join('')}\t\t<guid isPermaLink="false">{{SITE}}/?p=${post.wpId}</guid>
\t\t<description>${cdata(`<p>${escapeXml(excerptText(post))}</p>\n`)}</description>
\t\t<content:encoded>${cdata(content)}</content:encoded>
\t</item>`;
}

/** WordPress posts deleted in the CMS. */
const deleted = derived(() => {
  const now = new Set(postEntries().map((e) => e.wpId));
  return new Set(readBundled<PostEntry[]>('posts/manifest.json').map((e) => e.wpId).filter((id) => !now.has(id)));
});

const itemId = (xml: string) => Number(/<guid\b[^>]*>[^<]*\?p=(\d+)<\/guid>/.exec(xml)?.[1] ?? 0);

/** Keep exported item bytes: only the channel header and item order need to change. */
function merge(xml: string, posts: Post[]): string {
  const exported = [...xml.matchAll(ITEMS)];
  if (!posts.length && !exported.some(([x]) => deleted().has(itemId(x)))) return xml;
  const additions = posts.map((p) => ({ xml: item(p), date: siteDate(p.date), id: p.wpId }));
  const ids = new Set(posts.map((p) => p.wpId));
  const previous = exported.map(([xml]) => ({
    xml,
    date: Date.parse(/<pubDate>([^<]*)<\/pubDate>/.exec(xml)?.[1] ?? ''),
    id: itemId(xml),
  })).filter((e) => !ids.has(e.id) && !deleted().has(e.id));
  // Short term feeds keep their exported length; newly created feeds use WordPress' limit of 10.
  const kept = [...previous, ...additions].sort((a, b) => b.date - a.date || b.id - a.id).slice(0, Math.min(10, exported.length || 10));
  const start = exported[0]?.index ?? xml.indexOf('</channel>');
  const last = exported.at(-1);
  const end = last ? last.index! + last[0].length : start;
  const built = Math.max(Date.parse(/<lastBuildDate>([^<]*)<\/lastBuildDate>/.exec(xml.slice(0, start))?.[1] ?? '') || 0, ...kept.map((e) => e.date));
  const header = xml.slice(0, start).replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, `<lastBuildDate>${rssDate(built)}</lastBuildDate>`);
  return header + kept.map((e) => e.xml).join('\n\t') + '\n' + xml.slice(end);
}

const bodies = derived(() => {
  const exported = readContent<Record<string, string>>('feedBodies.json');
  const lists = readContent<ListEntry[]>('lists/manifest.json');
  const result: Record<string, string> = {};
  for (const path of feedPaths()) {
    const match = /^\/(?:(ru|en)\/)?(?:(category|tag)\/([^/]+)\/)?feed\/$/.exec(pathKey(path));
    const lang = (match?.[1] ?? 'ky') as Lang;
    const posts = match ? cmsPosts()[lang].filter((p) => !match[2] || (match[2] === 'category' ? p.categories : p.tags).some((t) => pathKey(t.slug) === pathKey(match[3]))) : [];
    let xml = exported[path];
    if (xml === undefined && match?.[2]) {
      const list = lists.find((e) => pathKey(`${e.url}feed/`) === pathKey(path));
      const template = exported[siteFeed(lang)];
      if (!list || !template) continue;
      // Reuse the language's channel, replacing its identity before inserting the new term's items.
      xml = template.replace(ITEMS, '')
        .replace(/<title>[^<]*<\/title>/g, () => `<title>${escapeXml(list.head.meta.title)}</title>`)
        .replace(/<link>[^<]*<\/link>/g, () => `<link>{{SITE}}${escapeXml(list.url)}</link>`)
        .replace(/<atom:link href="[^"]*"/, () => `<atom:link href="{{SITE}}${escapeXml(path)}"`)
        .replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, (date) => posts.length ? '<lastBuildDate></lastBuildDate>' : date);
    }
    if (xml !== undefined) result[path] = merge(xml, posts);
  }
  return result;
});

/** The feed with this id (see src/lib/feeds.ts) with the public site address, or undefined. */
export function feedXml(id: number, site: string): string | undefined {
  const p = Number.isInteger(id) && id >= 0 ? feedPaths()[id] : undefined;
  const xml = p === undefined ? undefined : bodies()[p];
  return xml?.replaceAll('{{SITE}}', () => escapeXml(site));
}
