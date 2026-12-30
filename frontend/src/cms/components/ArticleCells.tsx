// Cells of the news and project lists: the title with its picture, and the language versions of the story.
import { cache } from 'react';
import type { DefaultServerCellComponentProps, Payload } from 'payload';
import { attachment, imageSrc } from '../../components/bb/engine/media.tsx';
import { versionsByStory, type Version } from '../storyVersions.ts';
import { ArticleTitle, LanguageLinks } from './ArticleCellLinks.tsx';

type Slug = 'news' | 'projects';
type Row = { id: number; title?: string; lang?: string; url?: string | null; cover?: number | null; thumbnail?: number | null; translationGroup?: string | null; _status?: string; _displayStatus?: string };

/** One query for all rows of the list. */
const storyVersions = cache(async (payload: Payload, collection: Slug) => {
  const { docs } = await payload.find({ collection, draft: true, depth: 0, pagination: false, select: { lang: true, translationGroup: true } });
  return versionsByStory(docs as unknown as Version[]);
});
const coverUrls = cache(async (payload: Payload, collection: Slug) => {
  const { docs } = await payload.find({ collection, draft: true, depth: 0, pagination: false, where: { cover: { exists: true } }, select: { cover: true } });
  const media = await payload.find({ collection: 'media', depth: 0, pagination: false, where: { id: { in: docs.map((d) => d.cover) } } });
  return new Map(media.docs.map((m) => [m.id, `/wp-content/uploads/cms/${m.sizes?.boldthemes_small_rectangle?.filename ?? m.filename}`]));
});

/** The list works without what could not be loaded. */
const orNothing = async <V,>(payload: Payload, load: Promise<V>): Promise<V | undefined> => {
  try {
    return await load;
  } catch (error) {
    payload.logger.error({ err: error, msg: 'Article list' });
    return undefined;
  }
};

export async function TitleCell({ collectionSlug, i18n, payload, rowData }: DefaultServerCellComponentProps) {
  const row = rowData as Row;
  const en = i18n.language === 'en';
  const old = row.thumbnail ? attachment(String(row.thumbnail)) : undefined;
  const image = row.cover
    ? (await orNothing(payload, coverUrls(payload, collectionSlug as Slug)))?.get(row.cover)
    : old && imageSrc(old, 'boldthemes_small_rectangle')[0];
  const onSite = (row._displayStatus ?? row._status) !== 'draft' && row.url;
  return (
    <div className="glk-article">
      {/* eslint-disable-next-line @next/next/no-img-element -- a ready small size of the image */}
      {image ? <img src={image} alt="" width={72} height={54} loading="lazy" /> : <span className="glk-article__none">{en ? 'No cover' : 'Нет обложки'}</span>}
      <div>
        <ArticleTitle collectionSlug={collectionSlug as Slug} row={row} title={row.title || (en ? 'Untitled' : 'Без названия')} />
        <a className="glk-article__view" href={onSite || `/bb-preview/${collectionSlug}/${row.id}/`} target="_blank" rel="noreferrer">
          {onSite ? (en ? 'View on the site' : 'Открыть на сайте') : (en ? 'Preview' : 'Предпросмотр')} ↗
        </a>
      </div>
    </div>
  );
}

export async function LanguageCell({ collectionSlug, i18n, payload, rowData }: DefaultServerCellComponentProps) {
  const row = rowData as Row;
  const versions = row.translationGroup ? (await orNothing(payload, storyVersions(payload, collectionSlug as Slug)))?.get(row.translationGroup) : undefined;
  return <LanguageLinks collectionSlug={collectionSlug} lang={row.lang} versions={versions ?? {}} en={i18n.language === 'en'} />;
}
