/**
 * Search results as the Avantage theme renders them (index.php -> views/post/list/simple.php), and its
 * "nothing found" block (markup exported per language to src/content/search.json).
 */
import type { Lang } from '@/content/types';
import type { Post } from '@/content/posts/load';
import { renderNodes } from '@/components/bb/engine/render';
import { TYPOGRAPHY, wptexturize } from '@/components/bb/engine/formatting';
import { excerptText } from '@/lib/excerpt';
import type { SearchResult } from '@/lib/search';
import { SEARCH_BASE } from '@/lib/searchRequest';
import { postClasses, PostSidebar } from './Post';
import { Pagination, POSTS_PER_PAGE, postDate } from './PostList';

const PREFIX: Record<Lang, string> = { ru: '/ru', ky: '', en: '/en' };
const LIST_ITEM = ['btArticleListItem', 'animate', 'bt_bb_animation_fade_in', 'bt_bb_animation_move_up'];

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

export function ResultCard({ result, lang }: { result: SearchResult; lang: Lang }) {
  const item = result.type === 'page' ? result.page : result.post;
  const extra = [...LIST_ITEM, item.thumbnail ? '' : 'btNoMedia'];
  const classes =
    result.type === 'page'
      ? [...extra, `post-${item.wpId} page type-page status-publish`, item.thumbnail ? 'has-post-thumbnail' : '', 'hentry'].filter(Boolean).join(' ')
      : postClasses(result.post, extra, result.type);
  const categories =
    result.type === 'post'
      ? result.post.categories.map((c) => `<a href="${PREFIX[lang]}/category/${c.slug}/" class="btArticleCategory ${c.slug}">${escapeHtml(c.name)}</a>`).join('')
      : '';
  const headline = renderNodes(
    [
      {
        tag: 'bt_bb_headline',
        atts: {
          superheadline: categories && `<span class="btArticleCategories">${categories}</span>`,
          headline: wptexturize(item.title, TYPOGRAPHY[lang]),
          subheadline: `<span class="btArticleDate">${postDate(item)}</span>`,
          url: item.url,
          target: '_self',
          html_tag: 'h2',
          size: 'normal',
          dash: 'top',
          supertitle_position: 'outside',
          ignore_fe_editor: 'true',
        },
      },
    ],
    { lang },
  );
  const excerpt = excerptText(result.type === 'page' ? { content: result.page.text, excerpt: result.page.excerpt, lang } : result.post);
  return (
    <article className={`${classes} gutter btPostListSimple`}>
      <div className="port">
        <div className="btArticleContentHolder">
          <div className="btArticleTextContent">
            {headline}
            <div className="btArticleTextExcerpt">{excerpt}</div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Everything inside the theme's content holder on a search page. */
export function SearchHolder({
  results,
  query,
  page,
  lang,
  nothing,
  allPosts,
}: {
  results: SearchResult[];
  query: string;
  page: number;
  lang: Lang;
  /** The theme's "nothing found" section, with {{QUERY}} for the query. */
  nothing: string;
  /** All posts of the language (sidebar). */
  allPosts: Post[];
}) {
  const shown = results.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);
  // The section's own tag is rendered here, its (exported, trusted) inside as it is: it contains a form.
  const inside = nothing.replace(/^\s*<section[^>]*>/, '').replace(/<\/section>\s*$/, '');
  return (
    <>
      {'\n\t\t\t\n\t\t\t'}
      <div className="btContent">
        {'\n\t\t\t'}
        {shown.map((r) => {
          const id = r.type === 'page' ? r.page.wpId : r.post.wpId;
          return <ResultCard key={id} result={r} lang={lang} />;
        })}
        {shown.length > 0 ? (
          <Pagination base={SEARCH_BASE[lang]} page={page} pages={Math.ceil(results.length / POSTS_PER_PAGE)} lang={lang} query={`?s=${encodeURIComponent(query)}`} />
        ) : (
          <section className="btNoSearchResults bt_bb_section gutter" dangerouslySetInnerHTML={{ __html: inside.replaceAll('{{QUERY}}', () => escapeHtml(query)) }} />
        )}
        {'\t\t'}
      </div>
      {'\n'}
      <PostSidebar posts={allPosts} lang={lang} />
      {' \n\t'}
    </>
  );
}
