import type { ReactNode } from 'react';
import VisitTracker from '@/components/site/VisitTracker';
import { withReportDate } from '@/lib/kmap';
import LegacyScripts from './LegacyScripts';
import { captchaScripts, localScripts, localStyles } from './localAssets';
import { seoJsonLd } from './seo';
import type { LegacyScript } from './types';
import type { Lang } from '@/content/types';

type Props = {
  htmlAttrs: Record<string, string>;
  bodyClass: string;
  pageWrapAttrs: Record<string, string>;
  jsonLd: string[];
  scripts: LegacyScript[];
  /** The imported stylesheets: a plain function without hooks, called to swap CDN addresses (see localAssets). */
  HeadAssets: () => ReactNode;
  /** Stylesheets only some pages have; before the others, as WordPress prints plugin styles. */
  styles?: { id: string; href: string }[];
  header: ReactNode;
  footer: ReactNode;
  tail: ReactNode;
  children: ReactNode;
};

/**
 * The theme highlights selected text in the very gold of the footer's licence strip, where a selection was therefore
 * invisible. In the strip it is the footer's blue instead.
 */
const STRIP_SELECTION = '#bt_bb_section_footer_licence ::selection{background:#022068;color:#fff}';

/**
 * The content container: the theme's is 1200px wide, here it is 1320px on screens with room for it (the owner's
 * wish, December 2026). The same selectors as the theme's; "half" is a column whose background runs to the screen's
 * edge while its text keeps to the container. The news tiles are of a fixed height with a square picture inside: it
 * keeps the height it had at 1200px, or it would run over the button below. Narrower screens stay as they were.
 */
const CONTAINER = 1320;
const HALF = '.bt_bb_section.bt_bb_layout_boxed_1200.bt_bb_section_show_';
const WIDER_CONTAINER = `@media (min-width:${CONTAINER + 80}px){
.bt_bb_row{--row-width:${CONTAINER}px}
.bt_bb_layout_boxed_1200 .bt_bb_cell{flex-basis:${CONTAINER}px;width:${CONTAINER}px}
.gutter .port,.btSiteFooterCopyMenu.gutter .port,.btWithSidebar .btContentHolder,.bt_bb_layout_wide .bt_bb_content_slider:not(.bt_bb_multiple_slides) .slick-slider .bt_bb_content_slider_item .bt_bb_content_slider_item_content{max-width:${CONTAINER + 60}px}
.lc-wrap{max-width:${CONTAINER}px}
${HALF}left_boxed_content .bt_bb_row .bt_bb_column:first-child .bt_bb_column_content,${HALF}right_boxed_content .bt_bb_row .bt_bb_column:last-child .bt_bb_column_content,${HALF}right_boxed_content .bt_bb_row .bt_bb_column:last-child[data-width="6"] .bt_bb_column_content{max-width:${CONTAINER / 2}px}
${HALF}left_boxed_content .bt_bb_row .bt_bb_row_holder>.bt_bb_column:only-child .bt_bb_column_content,${HALF}right_boxed_content .bt_bb_row .bt_bb_row_holder>.bt_bb_column:only-child .bt_bb_column_content{max-width:${CONTAINER}px}
${HALF}left_boxed_content .bt_bb_row .bt_bb_column:first-child[data-width="5"]{flex-basis:calc(50% - ${CONTAINER / 12}px);max-width:calc(50% - ${CONTAINER / 12}px)}
${HALF}left_boxed_content .bt_bb_row .bt_bb_column:first-child[data-width="5"] .bt_bb_column_content{max-width:${(CONTAINER / 12) * 5}px}
${HALF}left_boxed_content .bt_bb_row .bt_bb_column:last-child[data-width="7"]{flex-basis:calc(50% + ${CONTAINER / 12}px);max-width:calc(50% + ${CONTAINER / 12}px)}
.bt_bb_layout_wide .bt_bb_content_slider:not(.bt_bb_multiple_slides) .slick-slider .bt_bb_content_slider_item.bt_bb_show_left_boxed_content .bt_bb_content_slider_item_content .bt_bb_row_inner .bt_bb_column_inner:first-child .bt_bb_column_inner_content{max-width:${CONTAINER / 2 - 50}px}
.bt_bb_latest_posts.bt_bb_columns_3.bt_bb_look_highlighted .bt_bb_latest_posts_item .bt_bb_latest_posts_item_image{height:387px;width:calc(100% - 20px);aspect-ratio:auto}
}`;

/**
 * The footer stays at the bottom of the window on pages shorter than it (the owner's wish, December 2026): the content
 * takes the spare height. The theme makes the page 101vh high, which left a white strip below the footer.
 * WordPress' empty paragraph after the footer took 14px more, and the shadow of the last section, until then hidden
 * under the footer, would lie across the spare height: only its upper edge is kept.
 * dvh: the height without the address bar of a phone's browser; older browsers keep vh.
 */
const FOOTER_AT_BOTTOM = `html:root,html body[class]{min-height:0}
#top.btPageWrap{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh}
#top.btPageWrap>.btContentWrap{flex:1 0 auto}
.btSiteFooter section~p:empty{margin:0}
#top .btContent section[style*="0 0 100px"]:last-child{box-shadow:0 -50px 100px -50px rgba(0,0,0,.07)!important}`;

/**
 * The page builder gives portraits a frame of one height and cuts what is below it. A photo uploaded in the admin
 * panel (/uploads/cms/) may be wider than the others and would not reach the bottom: it fills the frame, from the top.
 */
const PHOTO_FILLS_FRAME = `
.bt_bb_image[style*="height:"]:has(>:is(a,span)>img[src*="/uploads/cms/"]){width:100%}
.bt_bb_image[style*="height:"]>:is(a,span):has(>img[src*="/uploads/cms/"]){display:block;height:100%}
.bt_bb_image[style*="height:"]>:is(a,span)>img[src*="/uploads/cms/"]{width:100%;height:100%;object-fit:cover;object-position:50% 0}`;

/**
 * The page shell of the Avantage theme: <html>/<body> with the original attributes and classes,
 * stylesheets in the original cascade order, the #top page wrapper, and the legacy scripts.
 */
export default function LegacyDocument({
  htmlAttrs,
  bodyClass,
  pageWrapAttrs,
  jsonLd,
  scripts,
  HeadAssets,
  styles = [],
  header,
  footer,
  tail,
  children,
}: Props) {
  const lang = (/^(ru|en)/.exec(htmlAttrs.lang ?? '')?.[1] ?? 'ky') as Lang;
  return (
    // Polylang's "kir" is not a language tag browsers, screen readers and search engines know: Kyrgyz is "ky".
    <html {...htmlAttrs} lang={htmlAttrs.lang === 'kir' ? 'ky' : htmlAttrs.lang}>
      {/* App Router root layout: <head> is allowed; the stylesheets must stay in WordPress order. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        {styles.map((s) => (
          <link key={s.id} rel="stylesheet" id={s.id} href={s.href} media="all" />
        ))}
        {localStyles(HeadAssets())}
        <style dangerouslySetInnerHTML={{ __html: STRIP_SELECTION + WIDER_CONTAINER + FOOTER_AT_BOTTOM + PHOTO_FILLS_FRAME }} />
        {jsonLd.map((json, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: seoJsonLd(json, lang) }} />
        ))}
      </head>
      <body className={bodyClass}>
        <div {...pageWrapAttrs}>
          {header}
          {children}
          {footer}
        </div>
        {tail}
        <LegacyScripts scripts={withReportDate(localScripts(captchaScripts(scripts)))} />
        <VisitTracker />
      </body>
    </html>
  );
}
