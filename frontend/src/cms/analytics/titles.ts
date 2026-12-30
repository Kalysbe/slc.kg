// Server-only: titles of the site's addresses for the statistics.
import { servedCaseId } from '../../content/cases/served.ts';
import { servedListId } from '../../content/lists/served.ts';
import { servedPageId, servedPages } from '../../content/pages/served.ts';
import { servedPostId } from '../../content/posts/served.ts';
import { readContent } from '../../content/store.ts';

type Entry = { wpId: number; lang: string };
type ListEntry = { id: string; lang: string; kind: string; key: string; page: number };

const HOMES: Record<string, string> = { '/': 'Главная (кыргызский)', '/ru/home/': 'Главная (русский)', '/en/home-english/': 'Главная (английский)' };
const LISTS: Record<string, string> = { blog: 'Все новости', month: 'Новости за месяц', category: 'Рубрика новостей', tag: 'Метка новостей' };

function article(dir: 'posts' | 'cases', id: number) {
  const e = readContent<Entry[]>(`${dir}/manifest.json`).find((x) => x.wpId === id);
  return e && readContent<{ title: string }>(`${dir}/${e.lang}/${id}.json`).title;
}

/** Title of a stored path (decoded, lower case, trailing slash), or undefined. */
export function siteTitle(path: string): string | undefined {
  if (HOMES[path]) return HOMES[path];
  if (/^\/(?:ru\/|en\/)?search\/$/.test(path)) return `Поиск по сайту (${path.startsWith('/ru/') ? 'русский' : path.startsWith('/en/') ? 'английский' : 'кыргызский'})`;
  const page = servedPageId(path);
  if (page !== undefined) {
    return readContent<{ wpId: number; title: string }[]>('pages/info.json').find((p) => p.wpId === page)?.title || servedPages().find((p) => p.wpId === page)?.name;
  }
  const post = servedPostId(path);
  if (post !== undefined) return article('posts', post);
  const project = servedCaseId(path);
  if (project !== undefined) return article('cases', project);
  const list = servedListId(path);
  const e = list && readContent<ListEntry[]>('lists/manifest.json').find((l) => l.id === list);
  if (!e) return undefined;
  return `${LISTS[e.kind] ?? 'Список новостей'}${e.key ? `: ${e.key}` : ''} · ${e.lang.toUpperCase()}${e.page > 1 ? `, стр. ${e.page}` : ''}`;
}
