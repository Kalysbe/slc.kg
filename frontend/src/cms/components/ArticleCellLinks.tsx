'use client';

import { useListDrawerContext } from '@payloadcms/ui';
import Link from 'next/link';
import type { CollectionSlug } from 'payload';

type Row = { id: number | string };

/** Opens the article; in a list opened from a form (choosing an article) picks it instead. */
export function ArticleTitle({ collectionSlug, row, title }: { collectionSlug: CollectionSlug; row: Row; title: string }) {
  const { isInDrawer, onSelect } = useListDrawerContext();
  if (isInDrawer) {
    return <button type="button" className="glk-article__title" onClick={() => onSelect?.({ collectionSlug, doc: row, docID: row.id as string })}>{title}</button>;
  }
  return <Link className="glk-article__title" href={`/admin/collections/${collectionSlug}/${row.id}`} prefetch={false}>{title}</Link>;
}

const LANGS = [
  { code: 'ky', short: 'KY', ru: 'Кыргызская версия', en: 'Kyrgyz version' },
  { code: 'ru', short: 'RU', ru: 'Русская версия', en: 'Russian version' },
  { code: 'en', short: 'EN', ru: 'Английская версия', en: 'English version' },
];

/** The language of the row and the way to the other versions of the story. */
export function LanguageLinks({ collectionSlug, lang, versions, en }: { collectionSlug: string; lang?: string; versions: Record<string, number>; en: boolean }) {
  const { isInDrawer } = useListDrawerContext();
  return (
    <div className="glk-langs">
      {LANGS.map((l) => {
        const name = en ? l.en : l.ru;
        if (l.code === lang) return <strong key={l.code} title={`${name}: ${en ? 'this row' : 'эта строка'}`}>{l.short}</strong>;
        const id = versions[l.code];
        if (!id) return <s key={l.code} title={`${name}: ${en ? 'none, or not linked' : 'нет или не связана'}`}>{l.short}</s>;
        if (isInDrawer) return <span key={l.code} title={name}>{l.short}</span>;
        return <Link key={l.code} href={`/admin/collections/${collectionSlug}/${id}`} prefetch={false} title={`${name}: ${en ? 'open' : 'открыть'}`}>{l.short}</Link>;
      })}
    </div>
  );
}
