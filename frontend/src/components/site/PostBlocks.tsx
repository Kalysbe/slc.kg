/** The blocks of the visual editor on the page (src/cms/articleBlocks.ts), at their marks in the text. */
import type { BlockData } from '@/cms/blockMarks';
import type { Lang } from '@/content/types';
import { loadPost } from '@/content/posts/load';
import { attachment, imageSrc } from '@/components/bb/engine/media';
import PostChart from './PostChart';
import PostGallery from './PostGallery';
import PostVideo from './PostVideo';

const TEXT = {
  ru: { related: 'Читайте также:', download: 'Скачать', play: 'Смотреть видео', kb: 'КБ', mb: 'МБ', gallery: { of: 'из', prev: 'Предыдущее фото', next: 'Следующее фото', open: 'На весь экран', close: 'Закрыть', photo: 'Фото' } },
  ky: { related: 'Дагы окуңуз:', download: 'Жүктөп алуу', play: 'Видеону көрүү', kb: 'КБ', mb: 'МБ', gallery: { of: '/', prev: 'Мурунку сүрөт', next: 'Кийинки сүрөт', open: 'Толук экран', close: 'Жабуу', photo: 'Сүрөт' } },
  en: { related: 'Read also:', download: 'Download', play: 'Play video', kb: 'KB', mb: 'MB', gallery: { of: 'of', prev: 'Previous photo', next: 'Next photo', open: 'Full screen', close: 'Close', photo: 'Photo' } },
};

export function PostBlock({ data, lang }: { data: BlockData; lang: Lang }) {
  switch (data.kind) {
    case 'gallery': return <Gallery ids={data.photos} lang={lang} />;
    case 'related': return <Related id={data.article} lang={lang} />;
    case 'documents': return <Files files={data.files} lang={lang} />;
    case 'chart': return <PostChart data={data} lang={lang} />;
    case 'video': return <PostVideo id={data.id} title={data.title} play={TEXT[lang].play} />;
    case 'button': return <Button data={data} />;
    case 'figures': return (
      <div className="slc-figures">
        {data.items.map((f, i) => <div key={i}><b>{f.value}</b><span>{f.caption}</span></div>)}
      </div>
    );
  }
}

function Button({ data }: { data: Extract<BlockData, { kind: 'button' }> }) {
  const away = /^https?:/i.test(data.url) ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return <div className="slc-action"><a className={`slc-button${data.outline ? ' slc-button--outline' : ''}`} href={data.url} {...away}>{data.label}</a></div>;
}

function Gallery({ ids, lang }: { ids: number[]; lang: Lang }) {
  const photos = ids.flatMap((id) => {
    const a = attachment(String(id));
    return a ? [{ src: imageSrc(a, 'large')[0], full: imageSrc(a, 'full')[0], thumb: imageSrc(a, a.sizes.medium ? 'medium' : 'thumbnail')[0], alt: a.alt }] : [];
  });
  return photos.length ? <PostGallery photos={photos} text={TEXT[lang].gallery} /> : null;
}

function Related({ id, lang }: { id: number; lang: Lang }) {
  const post = loadPost(id);
  if (!post) return null; // no longer published
  const cover = post.thumbnail ? attachment(String(post.thumbnail)) : undefined;
  return (
    <a className="slc-related" href={post.url}>
      <span className="slc-related__label">{TEXT[lang].related}</span>
      <span className="slc-related__row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={imageSrc(cover, cover.sizes.medium ? 'medium' : 'thumbnail')[0]} alt="" loading="lazy" decoding="async" />}
        <span className="slc-related__title">{post.title}</span>
      </span>
    </a>
  );
}

const FORMATS: Record<string, { name: string; color: string }> = {
  pdf: { name: 'PDF', color: '#b3261e' },
  docx: { name: 'Word', color: '#2456b8' },
  xlsx: { name: 'Excel', color: '#1d6f42' },
};

function fileSize(bytes: number, lang: Lang): string {
  const mb = bytes >= 1024 * 1024;
  const n = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: mb ? 1 : 0 }).format(Math.max(mb ? 0 : 1, bytes / (mb ? 1024 * 1024 : 1024)));
  return `${n}\u00a0${mb ? TEXT[lang].mb : TEXT[lang].kb}`;
}

function Files({ files, lang }: { files: Extract<BlockData, { kind: 'documents' }>['files']; lang: Lang }) {
  return (
    <div className="slc-files">
      {files.map((f, i) => {
        const format = FORMATS[f.url.split('.').pop()!.toLowerCase()] ?? { name: '', color: '#6b6760' };
        return (
          <div key={i} className="slc-file">
            <span className="slc-file__icon" style={{ background: format.color }} aria-hidden="true">{format.name}</span>
            <span className="slc-file__name">
              <a href={f.url} target="_blank" rel="noopener">{f.title}</a>
              <small>{[format.name, f.size ? fileSize(f.size, lang) : ''].filter(Boolean).join(', ')}</small>
            </span>
            <a className="slc-button slc-button--outline" href={f.url} download aria-label={`${TEXT[lang].download}: ${f.title}`}>{TEXT[lang].download}</a>
          </div>
        );
      })}
    </div>
  );
}
