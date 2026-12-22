import type { Lang } from '@/content/types';

/** Longest query accepted (WordPress: 1600 characters). */
export const MAX_QUERY = 200;

const HOMES: Record<string, Lang> = { '/': 'ky', '/ru/': 'ru', '/en/': 'en', '/ru/home/': 'ru', '/en/home-english/': 'en' };
export const SEARCH_BASE: Record<Lang, string> = { ky: '/', ru: '/ru/', en: '/en/' };

/** The search an address asks for: "?s=" on a home page or on /ru/page/2/. */
export function searchRequest(pathname: string, params: URLSearchParams): { lang: Lang; page: number; query: string } | null {
  const s = params.get('s');
  if (s === null) return null;
  const m = /^(.*\/)page\/(\d{1,4})\/?$/.exec(pathname);
  const lang = HOMES[(m ? m[1] : pathname).replace(/\/?$/, '/')];
  return lang ? { lang, page: Math.max(1, Number(m?.[2] ?? 1)), query: s.replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY) } : null;
}
