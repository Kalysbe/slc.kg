// The headline section of a page (its title over a photo) as edited in the CMS: the markup and SEO tags kept from
// WordPress, with only the title or the photo replaced. Explicit .ts extensions: also loaded by scripts/cms.
import type { Attachment } from '../components/bb/engine/media.tsx';
import type { BbPageFull } from '../content/pages/load.ts';
import type { Lang } from '../content/types.ts';
import { escapeHtml, headline, SITE } from './postHead.ts';

type Head = BbPageFull['head'];
type Node = Record<string, unknown>;

export const UPLOADS = '/wp-content/uploads/';
const PHOTO = /(<section class="[^"]*btPageHeadline)([^"]*)(" style="background-image:url\()([^)]*)(\)")/;
const TITLE = /(<h1 [^>]*><span class="bt_bb_headline_content"><span>)([\s\S]*?)(<\/span><\/span><\/h1>)/;
const WITH_PHOTO = ' bt_bb_background_image bt_bb_background_overlay_light_solid bt_bb_parallax btLightSkin ';

/** Goes into CSS url(…): no quotes, brackets or spaces. */
export const isHeaderPhoto = (v: string) => /^\/wp-content\/uploads\/[^\s"'()<>\\?#]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(v) && !v.includes('..');

/** The page's photo; '' when its headline has none; null when the page has no such headline. */
export const headerPhoto = (page: Pick<BbPageFull, 'head'>): string | null => PHOTO.exec(page.head?.contentPrefix ?? '')?.[4] ?? null;

/** Applies `change` to the nodes of the page's structured data. */
function editJsonLd(head: Head, change: (graph: Node[]) => void) {
  head.jsonLd = head.jsonLd.map((json) => {
    const data = JSON.parse(json) as { '@graph'?: Node[] };
    if (!data['@graph']) return json;
    change(data['@graph']);
    // "<" escaped: the text goes into a <script> element, which "</script>" in a title would end.
    return JSON.stringify(data, null, 4).replace(/</g, '\\u003c');
  });
}

export function setHeaderTitle(page: BbPageFull, lang: Lang, title: string) {
  const { head } = page;
  if (!head?.contentPrefix || !TITLE.test(head.contentPrefix)) return;
  head.contentPrefix = head.contentPrefix.replace(TITLE, (_, before, _old, after) => before + headline(title, lang) + after);
  editJsonLd(head, (graph) => {
    const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList')?.itemListElement as Node[] | undefined;
    if (crumbs?.length) crumbs[crumbs.length - 1].name = title;
  });
}

/** `image` describes the file when it is known (its size goes into the SEO tags). */
export function setHeaderPhoto(page: BbPageFull, url: string, image?: Attachment) {
  const { head } = page;
  const old = headerPhoto(page);
  if (old === null || old === url) return;
  head.contentPrefix = head.contentPrefix!.replace(PHOTO, (_, a, cls, b, _url, c) => a + (old ? cls : WITH_PHOTO) + b + escapeHtml(url) + c);

  const og = Object.fromEntries(Object.entries(head.meta.openGraph).filter(([key]) => !/^image(:|$)/.test(key)));
  const size = image?.width && image.height ? { width: image.width, height: image.height } : undefined;
  head.meta.openGraph = {
    ...og,
    // Social networks do not read AVIF (Yoast leaves it out too).
    ...(!/\.avif$/i.test(url) && {
      image: SITE + url,
      ...(size && { 'image:width': String(size.width), 'image:height': String(size.height) }),
      ...(image?.mime && { 'image:type': image.mime }),
    }),
  } as Head['meta']['openGraph'];

  editJsonLd(head, (graph) => {
    const webPage = graph.find((n) => n['@type'] === 'WebPage');
    if (!webPage) return;
    const id = `${webPage['@id']}#primaryimage`;
    Object.assign(webPage, { primaryImageOfPage: { '@id': id }, image: { '@id': id }, thumbnailUrl: SITE + url });
    const node = { '@type': 'ImageObject', inLanguage: webPage.inLanguage, '@id': id, url: SITE + url, contentUrl: SITE + url, ...size };
    const at = graph.findIndex((n) => n['@id'] === id);
    if (at < 0) graph.splice(graph.indexOf(webPage) + 1, 0, node);
    else graph[at] = node;
  });
}
