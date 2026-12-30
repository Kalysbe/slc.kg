import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import LegacyDocument from './LegacyDocument';
import { switcherLinks } from './langSwitcher';
import { liveHead, liveHomeLinks } from './liveLinks';
import { legacyMetadata } from './metadata';
import { pageDescription } from './metaFallback';
import type { LegacyScript } from './types';
import { PageContent } from './PageContent';
import { ArticleStyles } from '@/components/site/ArticleStyles';
import { PostText } from '@/components/site/Post';
import { servedPage, type BbPageFull } from '@/content/pages/load';
import { sectionsOf } from '@/content/pages';
import { adjacentPosts, contentImageCount, loadPost, postsOf, type Post } from '@/content/posts/load';
import { siteHeader, socialLinks } from '@/content/header';
import { pageFooter } from './pageFooter';
import { directFooter, directHeader, withMainHeading } from './seo';
import type { Lang } from '@/content/types';
import { MainHeader, VerticalHeaderTop } from '@/components/site/Header';
import { SiteFooter } from '@/components/site/Footer';
import { BodyTail } from '@/components/site/BodyTail';
import { PostHolder } from '@/components/site/Post';
import { CaseHolder } from '@/components/site/Case';
import { cases } from '@/content/cases/load';
import { POSTS_PER_PAGE, PostListHolder } from '@/components/site/PostList';
import { listBase, listPosts, loadList } from '@/content/lists/load';
import { SearchHolder } from '@/components/site/SearchResults';
import { UnderDevelopment, isUnderDevelopment } from '@/components/site/UnderDevelopment';
import { SEARCH_BASE } from '@/lib/searchRequest';
import { searchPage } from './searchPage';
import notFoundPages from '@/content/notFound.json';
import { html } from '@/components/bb/engine/html';
import { BbSection } from '@/components/bb/engine/BbSection';
import { imagesBefore } from '@/components/bb/engine/media';
import { published } from '@/components/bb/engine/element';
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import * as kyHome from './generated/ky/home';
import * as ruHome from './generated/ru/home';
import * as enHome from './generated/en/home';

/**
 * Pages and posts served by Next.js. The theme shell (head stylesheets, scripts) is shared with the
 * imported home page of the same language — identical on every page — around the page's own SEO tags,
 * body classes, language links, and the content rendered from data.
 */
const SHELL = { ky: kyHome, ru: ruHome, en: enHome };
/** Legacy scripts replaced by components: the portfolio tiles AJAX loader (see PortfolioTiles) and the
 * leasing calculator script with its WordPress settings (see LeasingCalculatorBehavior). */
const DROPPED_SCRIPTS = new Set(['bt_bb_portfolio_tiles-js', 'glc-leasing-calculator-js-js-extra', 'glc-leasing-calculator-js-js']);
const hasTag = (nodes: BbNode[], tag: string): boolean => nodes.some((n) => typeof n !== 'string' && (n.tag === tag || hasTag(n.children ?? [], tag)));

/** Contact Form 7's own script and style, on pages with a form; it talks to src/app/wp-json/contact-form-7. */
const CF7 = '/wp-content/plugins/contact-form-7/includes';
const FORM_STYLES = [{ id: 'contact-form-7-css', href: `${CF7}/css/styles.css?ver=6.1.1` }];
const FORM_SCRIPTS: LegacyScript[] = [
  { src: '/wp-includes/js/dist/hooks.min.js?ver=4d63a3d491d11ffd8ac6', id: 'wp-hooks-js', type: 'text/javascript' },
  { src: '/wp-includes/js/dist/i18n.min.js?ver=5e580eb46a90c2b997e6', id: 'wp-i18n-js', type: 'text/javascript' },
  { src: `${CF7}/swv/js/index.js?ver=6.1.1`, id: 'swv-js', type: 'text/javascript' },
  { code: 'var wpcf7 = { "api": { "root": "/wp-json/", "namespace": "contact-form-7/v1" } };', id: 'contact-form-7-js-before', type: 'text/javascript' },
  { src: `${CF7}/js/index.js?ver=6.1.1`, id: 'contact-form-7-js', type: 'text/javascript' },
];

type ShellProps = {
  lang: Lang;
  url: string;
  head: BbPageFull['head'];
  /** Images WordPress counted in the content (decides lazy loading of the footer logos). */
  contentImages: number;
  portfolioTiles?: boolean;
  /** The page has an application form. */
  form?: boolean;
  /** Not a Bold Builder page (post, list, project): WordPress runs the footer through wpautop. */
  autop?: boolean;
  children: ReactNode;
};

function SiteShell({ lang, url, head, contentImages, portfolioTiles = false, form = false, autop = false, children }: ShellProps) {
  const h = liveHead(head);
  const shell = SHELL[lang];
  return (
    <LegacyDocument
      htmlAttrs={h.htmlAttrs}
      bodyClass={h.bodyClass}
      pageWrapAttrs={h.pageWrapAttrs}
      jsonLd={h.jsonLd}
      scripts={[...shell.scripts.filter((s) => !s.id || !DROPPED_SCRIPTS.has(s.id)), ...(form ? FORM_SCRIPTS : [])]}
      styles={form ? FORM_STYLES : undefined}
      HeadAssets={shell.HeadAssets}
      header={
        <>
          <VerticalHeaderTop content={directHeader(siteHeader(lang))} />
          <MainHeader content={directHeader(siteHeader(lang))} social={socialLinks()} currentPath={url} />
        </>
      }
      footer={<SiteFooter content={directFooter(pageFooter(lang))} currentPath={url} homeHref={siteHeader(lang).homeHref} imagesBefore={contentImages} autop={autop} />}
      tail={<BodyTail links={switcherLinks(h.langLinks, url)} portfolioTiles={portfolioTiles} />}
    >
      {children}
    </LegacyDocument>
  );
}

/* ---- pages (Bold Builder) ---- */

const loadPage = (id: string) => servedPage(Number(id)) ?? notFound();

export async function bbPageMetadata(id: string): Promise<Metadata> {
  const { page } = loadPage(id);
  return legacyMetadata(liveHead(page.head).meta, pageDescription(page), isUnderDevelopment(page));
}

export function BbPageLayout({ id, children }: { id: string; children: ReactNode }) {
  const { entry, page } = loadPage(id);
  return (
    <SiteShell
      lang={entry.lang}
      url={page.url}
      head={page.head}
      contentImages={imagesBefore(page.content, new Date(), published).count}
      portfolioTiles={hasTag(page.content, 'bt_bb_masonry_portfolio_tiles')}
      form={hasTag(page.content, 'bt_bb_contact_form_7')}
      autop={page.text !== undefined}
    >
      {children}
    </SiteShell>
  );
}

export function BbPageContent({ id }: { id: string }) {
  const { entry, page } = loadPage(id);
  if (isUnderDevelopment(page)) {
    return (
      <PageContent prefix={liveHead(page.head).contentPrefix}>
        <UnderDevelopment lang={entry.lang} />
      </PageContent>
    );
  }
  const shown = page.head.contentPrefix?.includes('<h1') ? page : withMainHeading(page);
  return (
    <PageContent prefix={liveHead(page.head).contentPrefix}>
      {page.text !== undefined && <PostText content={page.text} lang={entry.lang} />}
      {sectionsOf(shown).map((_, i) => (
        <BbSection key={i} page={shown} lang={entry.lang} index={i} />
      ))}
    </PageContent>
  );
}

/* ---- news posts ---- */

const loadServedPost = (id: string) => loadPost(Number(id)) ?? notFound();

export async function postMetadata(id: string): Promise<Metadata> {
  return legacyMetadata(loadServedPost(id).head.meta);
}

export const PostLayout = ({ id, children }: { id: string; children: ReactNode }) => <PostShell post={loadServedPost(id)}>{children}</PostShell>;

export function PostShell({ post, children }: { post: Post; children: ReactNode }) {
  return (
    <SiteShell lang={post.lang} url={post.url} head={post.head} contentImages={contentImageCount(post)} autop>
      <ArticleStyles />
      {children}
    </SiteShell>
  );
}

/** The theme's content wrapper around a post: headline, then article, previous/next and sidebar. */
export const PostContentArea = ({ id }: { id: string }) => <PostArea post={loadServedPost(id)} />;

export function PostArea({ post }: { post: Post }) {
  const { prev, next } = adjacentPosts(post);
  return (
    <div className="btContentWrap btClear">
      {html(liveHead(post.head).contentPrefix ?? '\n\t\t\t\t')}
      <div className="btContentHolder">
        <PostHolder post={post} prev={prev} next={next} posts={postsOf(post.lang)} />
      </div>
      {'\n'}
    </div>
  );
}

/* ---- news lists (blog index pages, monthly archives, categories, tags) ---- */

const loadServedList = (id: string) => loadList(id) ?? notFound();

export async function listMetadata(id: string): Promise<Metadata> {
  return legacyMetadata(loadServedList(id).head.meta);
}

const listPage = (e: NonNullable<ReturnType<typeof loadList>>) => {
  const posts = listPosts(e);
  return { posts, shown: posts.slice((e.page - 1) * POSTS_PER_PAGE, e.page * POSTS_PER_PAGE) };
};

export function ListLayout({ id, children }: { id: string; children: ReactNode }) {
  const e = loadServedList(id);
  // Excerpts run the_content too: images in the shown posts count before the footer.
  const images = listPage(e).shown.reduce((n, p) => n + contentImageCount(p), 0);
  return (
    <SiteShell lang={e.lang} url={e.url} head={e.head} contentImages={images} autop>
      {children}
    </SiteShell>
  );
}

export function ListContentArea({ id }: { id: string }) {
  const e = loadServedList(id);
  return (
    <div className="btContentWrap btClear">
      {html(liveHead(e.head).contentPrefix ?? '\n\t\t\t\t')}
      <div className="btContentHolder">
        <PostListHolder
          posts={listPage(e).posts}
          allPosts={postsOf(e.lang)}
          base={listBase(e)}
          page={e.page}
          lang={e.lang}
          currentMonth={e.kind === 'month' ? e.key : undefined}
        />
      </div>
      {'\n'}
    </div>
  );
}

/* ---- completed projects ("portfolio" posts) ---- */

const loadServedCase = (id: string) => cases.load(Number(id)) ?? notFound();

export async function caseMetadata(id: string): Promise<Metadata> {
  return legacyMetadata(loadServedCase(id).head.meta);
}

export const CaseLayout = ({ id, children }: { id: string; children: ReactNode }) => <CaseShell project={loadServedCase(id)}>{children}</CaseShell>;

export function CaseShell({ project, children }: { project: Post; children: ReactNode }) {
  return (
    <SiteShell lang={project.lang} url={project.url} head={project.head} contentImages={contentImageCount(project)} autop>
      <ArticleStyles />
      {children}
    </SiteShell>
  );
}

export const CaseContentArea = ({ id }: { id: string }) => <CaseArea project={loadServedCase(id)} />;

export function CaseArea({ project }: { project: Post }) {
  const { prev, next } = cases.adjacent(project);
  return (
    <div className="btContentWrap btClear">
      {html(liveHead(project.head).contentPrefix ?? '\n\t\t\t\t')}
      <div className="btContentHolder">
        <CaseHolder project={project} prev={prev} next={next} />
      </div>
      {'\n'}
    </div>
  );
}

/* ---- search (/?s=…, /ru/page/2/?s=…; see searchRequest) ---- */

export type SearchParams = { lang: string; page: string; query: string };

/** Route parameters -> search; the query segment starts with "_" so that it is never empty (see src/proxy.ts). */
function loadSearch(p: SearchParams) {
  if (!Object.hasOwn(SHELL, p.lang) || !/^\d{1,4}$/.test(p.page)) notFound();
  const lang = p.lang as Lang;
  const page = Math.max(1, Number(p.page));
  const query = decodeURIComponent(p.query).slice(1);
  return { lang, page, query, ...searchPage(lang, query, page) };
}

export async function searchMetadata(p: SearchParams): Promise<Metadata> {
  return legacyMetadata(loadSearch(p).head.meta);
}

export function SearchLayout({ params, children }: { params: SearchParams; children: ReactNode }) {
  const s = loadSearch(params);
  const shown = s.results.slice((s.page - 1) * POSTS_PER_PAGE, s.page * POSTS_PER_PAGE);
  const images = shown.reduce((n, r) => n + (r.type === 'page' ? 0 : contentImageCount(r.post)), 0);
  return (
    <SiteShell lang={s.lang} url={SEARCH_BASE[s.lang]} head={s.head} contentImages={images} autop>
      {children}
    </SiteShell>
  );
}

export function SearchContentArea({ params }: { params: SearchParams }) {
  const s = loadSearch(params);
  return (
    <div className="btContentWrap btClear">
      {html(liveHead(s.head).contentPrefix ?? '\n\t\t\t\t')}
      <div className="btContentHolder">
        <SearchHolder results={s.results} query={s.query} page={s.page} lang={s.lang} nothing={s.nothing} allPosts={postsOf(s.lang)} />
      </div>
      {'\n'}
    </div>
  );
}

/* ---- page not found (theme template 404.php) ---- */

export const notFoundLangs = Object.keys(notFoundPages) as Lang[];
const loadNotFound = (lang: string) => notFoundPages[lang as Lang] ?? notFound();

export async function notFoundMetadata(lang: string): Promise<Metadata> {
  return legacyMetadata(loadNotFound(lang).head.meta);
}

/** The whole 404 page: the theme renders it from its options, so the content area is kept as markup. */
export function NotFoundLayout({ lang, children }: { lang: string; children: ReactNode }) {
  const page = loadNotFound(lang);
  return (
    <SiteShell lang={lang as Lang} url="" head={{ ...page.head, contentPrefix: null }} contentImages={0} autop>
      {html(liveHomeLinks(page.contentArea))}
      {children}
    </SiteShell>
  );
}
