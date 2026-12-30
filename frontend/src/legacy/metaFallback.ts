// What search engines and social networks get where WordPress left the description or the picture empty.
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import { decodeHtml } from '@/lib/excerpt';

const MAX = 160;

const plain = (html: string) =>
  decodeHtml(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').replace(/ ([.,;:!?])/g, '$1').trim();

/** About as much text as a search result shows, cut between words. */
export function shortDescription(html: string | undefined): string | undefined {
  const text = plain(html ?? '');
  if (text.length <= MAX) return text || undefined;
  const cut = text.slice(0, MAX);
  return `${cut.slice(0, cut.lastIndexOf(' ') > MAX / 2 ? cut.lastIndexOf(' ') : MAX).replace(/[\s.,;:–—-]+$/, '')}…`;
}

/** The first sentences of a page: texts and subtitles in order; labels, buttons and numbers are skipped. */
export function pageDescription(page: { content: BbNode[]; text?: string }): string | undefined {
  const found: string[] = [];
  let length = 0;
  const add = (html: unknown) => {
    const text = typeof html === 'string' ? plain(html) : '';
    if (length > MAX || text.length < 40 || found.includes(text)) return;
    found.push(text);
    length += text.length;
  };
  const walk = (nodes: BbNode[]) => {
    for (const n of nodes) {
      if (length > MAX) return;
      if (typeof n === 'string') add(n);
      else if (n.tag !== 'bt_bb_raw_content') {
        add(n.atts?.subheadline);
        walk(n.children ?? []);
      }
    }
  };
  if (page.text !== undefined) add(page.text);
  walk(page.content);
  return shortDescription(found.join(' '));
}

/** Picture for links shared in social networks and messengers when a page has none (public/og). */
export function defaultImage(canonical: string) {
  const lang = /^(?:https?:\/\/[^/]+)?\/(ru|en)\//.exec(canonical)?.[1] ?? 'ky';
  return { url: `/og/${lang}.png`, width: 1200, height: 630 };
}