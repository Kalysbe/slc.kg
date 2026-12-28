// Page chrome of a news post (Post['head']: headline section, SEO tags, language links) computed from its
// data. Imported posts keep the one captured from WordPress until something it shows is edited.
// Explicit .ts extensions: also loaded by scripts/cms/news.ts under Node's own TypeScript support.
import type { Attachment } from '../components/bb/engine/media.tsx';
import type { Post } from '../content/posts/load.ts';
import type { Lang } from '../content/types.ts';
import { TYPOGRAPHY, wptexturize } from '../components/bb/engine/formatting.ts';

/** URLs of the post's published language versions. */
export type Translations = Partial<Record<Lang, string>>;
/** News posts and completed projects ("portfolio" posts) have different headline sections. */
export type ArticleKind = 'news' | 'project';
export type HeadContext = {
  kind?: ArticleKind;
  translations?: Translations;
  attachment?: (id: number) => Attachment | undefined;
  /** Site id of a published news post by its CMS id. */
  article?: (id: number) => number | undefined;
  /** Address of a published page, article or document by its collection and CMS id. */
  link?: (collection: string, id: number) => string | undefined;
  document?: (id: number) => { title: string; url: string; size: number } | undefined;
};
type Head = Post['head'];
type PostData = Omit<Post, 'head'>;

export const SITE = 'https://slc.kg';
export const SITE_NAME = 'ОАО ГЛК';
/** Order of the language switcher. */
export const LANGS: Lang[] = ['ky', 'en', 'ru'];
/** Permalinks: Kyrgyz (default language) has no prefix. */
export const PREFIX: Record<Lang, string> = { ky: '', ru: '/ru', en: '/en' };
/** Polylang's code for Kyrgyz is "kir" (mapped to "ky" on output, see src/legacy/metadata.ts). */
export const HREFLANG: Record<Lang, string> = { ky: 'kir', en: 'en', ru: 'ru' };
/** Home pages as WordPress links them (breadcrumbs, language switcher when there is no translation). */
const HOME: Record<Lang, string> = {
  ky: '/',
  en: '/en/%d1%83%d1%81%d1%82%d0%be%d0%b9%d1%87%d0%b8%d0%b2%d0%b0%d1%8f-%d1%80%d0%b0%d0%b7%d0%b2%d0%b8%d1%82%d0%b8%d1%8f-english/',
  ru: '/ru/%d1%83%d1%81%d1%82%d0%be%d0%b9%d1%87%d0%b8%d0%b2%d0%b0%d1%8f-%d1%80%d0%b0%d0%b7%d0%b2%d0%b8%d1%82%d0%b8%d1%8f-%d1%80%d1%83%d1%81%d1%81%d0%ba%d0%b8%d0%b9/',
};
const HTML_LANG: Record<Lang, string> = { ky: 'kir', en: 'en-US', ru: 'ru-RU' };
const LOCALE: Record<Lang, string> = { ky: 'ky_KG', en: 'en_US', ru: 'ru_RU' };
const BLOG: Record<Lang, { name: string; url: string }> = {
  ky: { name: 'Жаңылыктар', url: '/%d0%b6%d0%b0%d2%a3%d1%8b%d0%bb%d1%8b%d0%ba%d1%82%d0%b0%d1%80/' },
  en: { name: 'Blogs', url: '/en/blogs/' },
  ru: { name: 'Новости', url: '/ru/blog/' },
};

const NAMED: Record<string, string> = { nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…' };
const decode = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(\w+);/g, (m, name) => NAMED[name] ?? m);
export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A title as the headline shows it. Decoded before escaping: the typographic quotes wptexturize adds are plain characters on the page. */
export const headline = (title: string, lang: Lang) => escapeHtml(decode(wptexturize(title, TYPOGRAPHY[lang])));
const uploadsUrl = (a: Attachment) => `/wp-content/uploads/${a.file}`;

/** The theme's headline section: cover as background, category, title, date. */
export function contentPrefix(post: PostData, cover?: Attachment, kind: ArticleKind = 'news'): string {
  const title = headline(post.title, post.lang);
  const date = post.date.slice(0, 10).split('-').reverse().join('.');
  const categories = post.categories
    .map((c) => `<a href="${PREFIX[post.lang]}/category/${escapeHtml(c.slug)}/" class="btArticleCategory ${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a>`)
    .join('');
  // Under a project's title: its hand-written excerpt (nl2br, as in the theme).
  const lead = kind === 'project' && post.excerpt ? escapeHtml(decode(post.excerpt)).replace(/\r\n|\n|\r/g, '<br />$&') : '';
  const image = cover
    ? {
        cls: ' bt_bb_background_image bt_bb_background_overlay_light_solid bt_bb_parallax',
        attrs: ` style="background-image:url(${escapeHtml(uploadsUrl(cover))})" data-parallax="0.8" data-parallax-offset="-300"`,
      }
    : { cls: '', attrs: '' };
  return (
    `\n\t\t<section class="bt_bb_section gutter bt_bb_vertical_align_top btPageHeadline${image.cls} btLightSkin "${image.attrs}>` +
    '<div class="bt_bb_port port"><div class="bt_bb_cell"><div class="bt_bb_cell_inner"><div class = "bt_bb_row"><div class="bt_bb_column"><div class="bt_bb_column_content">' +
    `<header class="bt_bb_headline bt_bb_dash_top bt_bb_superheadline bt_bb_superheadline_outside${kind === 'news' || lead ? ' bt_bb_subheadline' : ''} bt_bb_size_large" data-bt-override-class="{}">` +
    `<div class="bt_bb_headline_superheadline_outside"><span class="bt_bb_headline_superheadline"><span class="btBreadCrumbs">${kind === 'news' ? `<span class="btArticleCategories">${categories}</span>` : ''}</span></span></div>` +
    `<h1 class="bt_bb_headline_tag"><span class="bt_bb_headline_content"><span>${title}</span></span></h1>` +
    `${kind === 'news' ? `<div class="bt_bb_headline_subheadline"><span class="btArticleDate">${date}</span></div>` : lead && `<div class="bt_bb_headline_subheadline">${lead}</div>`}</header>` +
    '</div><!-- /rowItemContent --></div><!-- /rowItem --></div><!-- /boldRow --></div><!-- boldCellInner --></div><!-- boldCell --></div><!-- port --></section>\t\t'
  );
}

/** First 55 words of the text, as WordPress' automatic excerpt. */
export function excerpt(content: string): string {
  const text = decode(content.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' '));
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > 55 ? `${words.slice(0, 55).join(' ')}...` : words.join(' ');
}

/** hreflang alternates: only when there is more than one language version, as Polylang prints them. */
export const alternatesOf = (t: Translations): Record<string, string> => {
  const langs = LANGS.filter((l) => t[l]);
  return langs.length > 1 ? Object.fromEntries(langs.map((l) => [HREFLANG[l], t[l]!])) : {};
};

/** Language switcher; `fallback` is where a language without its own version leads. */
export const langLinksOf = (lang: Lang, t: Translations, fallback: Translations = HOME): Head['langLinks'] =>
  LANGS.map((l) => ({ hreflang: l, href: t[l] ?? fallback[l] ?? HOME[l], current: l === lang }));

function jsonLd(post: PostData, title: string, description: string, cover?: Attachment, kind: ArticleKind = 'news'): string {
  const url = SITE + post.url;
  const datePublished = `${post.date.replace(' ', 'T')}+06:00`;
  const image = cover && SITE + uploadsUrl(cover);
  const inLanguage = post.lang === 'ky' ? 'ky-KG' : HTML_LANG[post.lang];
  const organization = { '@type': 'Organization', '@id': `${SITE}/#organization`, name: SITE_NAME, url: `${SITE}/` };
  const graph = [
    ...(kind === 'project' ? [] : [{
      '@type': 'Article',
      '@id': `${url}#article`,
      isPartOf: { '@id': url },
      headline: title,
      description,
      datePublished,
      mainEntityOfPage: { '@id': url },
      author: { '@id': organization['@id'] },
      publisher: { '@id': organization['@id'] },
      ...(image && { image: { '@id': `${url}#primaryimage` }, thumbnailUrl: image }),
      articleSection: post.categories.map((c) => c.name),
      inLanguage,
    }]),
    { '@type': 'WebPage', '@id': url, url, name: `${title} - ${SITE_NAME}`, datePublished, breadcrumb: { '@id': `${url}#breadcrumb` }, inLanguage },
    ...(cover ? [{ '@type': 'ImageObject', '@id': `${url}#primaryimage`, url: image, contentUrl: image, width: cover.width, height: cover.height }] : []),
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Главная страница', item: SITE + HOME[post.lang] },
        ...(kind === 'project' ? [] : [{ '@type': 'ListItem', position: 2, name: BLOG[post.lang].name, item: SITE + BLOG[post.lang].url }]),
        { '@type': 'ListItem', position: kind === 'project' ? 2 : 3, name: title },
      ],
    },
    organization,
  ];
  // "<" escaped: the text goes into a <script> element, which "</script>" in a title would end.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** Body classes of a single post: the same on every post of the site but for the id. */
export const bodyClass = (wpId: number, kind: ArticleKind = 'news') =>
  `wp-singular ${kind === 'news' ? `post-template-default single single-post postid-${wpId} single-format-standard` : `portfolio-template-default single single-portfolio postid-${wpId}`} wp-theme-avantage bt_bb_plugin_active ` +
  'bt_bb_fe_preview_toggle btHeadingStyle_default btHasAltLogo btMenuVerticalLeftEnabled btStickyEnabled btHideMenu btLightSkin btBelowMenu ' +
  `noBodyPreloader btHardRoundedButtons btAccentLightHeader ${kind === 'news' ? 'btWithSidebar btSidebarRight' : 'btNoSidebar'} btShopSaleTagDesignRound elementor-default elementor-kit-6023`;

export function postHead(post: PostData, ctx: HeadContext = {}): Head {
  const cover = post.thumbnail ? ctx.attachment?.(post.thumbnail) : undefined;
  const translations = { ...ctx.translations, [post.lang]: post.url };
  const title = post.title.replace(/\s+/g, ' ').trim();
  const pageTitle = `${title} - ${SITE_NAME}`;
  const description = excerpt(post.content);
  return {
    contentPrefix: contentPrefix(post, cover, ctx.kind),
    meta: {
      title: pageTitle,
      description: '',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      canonical: decodeURI(post.url),
      alternates: alternatesOf(translations),
      openGraph: {
        locale: LOCALE[post.lang],
        type: 'article',
        title: pageTitle,
        description,
        url: SITE + decodeURI(post.url),
        site_name: SITE_NAME,
        // Social networks do not read AVIF (Yoast leaves it out too).
        ...(cover && cover.mime !== 'image/avif' && {
          image: SITE + uploadsUrl(cover),
          'image:width': String(cover.width),
          'image:height': String(cover.height),
          'image:type': cover.mime,
        }),
      },
      twitter: { card: 'summary_large_image' },
    },
    jsonLd: [jsonLd(post, title, description, cover, ctx.kind)],
    htmlAttrs: { lang: HTML_LANG[post.lang], 'data-bt-theme': 'Avantage 2.5.7' },
    bodyClass: bodyClass(post.wpId, ctx.kind),
    pageWrapAttrs: { className: 'btPageWrap', id: 'top' },
    langLinks: langLinksOf(post.lang, translations),
  };
}

/**
 * The head to publish: the stored WordPress one while it still says what the post says (title, date,
 * cover, categories, address, translations), otherwise a new one. Without this, a title edited in the CMS
 * would change in the lists but not in the page's own <h1> and <title>.
 */
export function currentHead(post: PostData, stored: Head | null, ctx: HeadContext): Head {
  const fresh = postHead(post, ctx);
  if (!stored) return fresh;
  const same =
    stored.contentPrefix === fresh.contentPrefix &&
    stored.meta.canonical === fresh.meta.canonical &&
    JSON.stringify(stored.langLinks) === JSON.stringify(fresh.langLinks);
  return same ? stored : fresh;
}
