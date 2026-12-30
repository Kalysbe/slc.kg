import type { Lang } from '@/content/types';
import { wpautop, wptexturize, TYPOGRAPHY } from '@/components/bb/engine/formatting';

/** HTML text (texturize leaves entities such as &#171;) as plain text. */
export const decodeHtml = (s: string): string =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(nbsp|amp|lt|gt|quot);/g, (_, e) => ({ nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"' })[e as string]!);

/** get_the_excerpt() without a manual excerpt: the first words of the rendered text, then "...". HTML-encoded. */
export function autoExcerpt({ content, lang }: { content: string; lang: Lang }, limit = 55): string {
  const text = wpautop(wptexturize(content, TYPOGRAPHY[lang]))
    .replace(/<(script|style)[^>]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim();
  const words = text.split(/[\n\r\t ]+/).filter(Boolean);
  return words.length > limit ? `${words.slice(0, limit).join(' ')}...` : words.join(' ');
}

/** The hand-written excerpt if there is one, else the automatic one; plain text. */
export const excerptText = (p: { content: string; excerpt?: string; lang: Lang }, limit?: number): string =>
  p.excerpt ? p.excerpt.replace(/\r\n/g, '\n').trim() : decodeHtml(autoExcerpt(p, limit));
