import { describe, expect, it } from 'vitest';
import { POSTS_PER_PAGE } from '@/components/site/PostList';
import { listEntries } from '@/content/lists/load';
import { wordpressNews } from '@/content/posts/load';
import { PER_PAGE, withNewLists } from './newsLists';

const wpLists = listEntries().filter((e) => !e.cms);
const wpPosts = wordpressNews.entries().map((e) => wordpressNews.load(e.wpId)!);
const ru = wpPosts.find((p) => p.lang === 'ru')!;
const december = (n: number) => Array.from({ length: n }, () => ({ ...ru, date: '2026-12-22 10:00:00' }));

describe('list pages for new posts', () => {
  it('same page size as the site', () => expect(PER_PAGE).toBe(POSTS_PER_PAGE));

  it('nothing to add for the posts WordPress had', () => {
    expect(withNewLists(wpLists, wpPosts)).toEqual(wpLists);
  });

  it('a new month gets its archive', () => {
    const added = withNewLists(wpLists, [...december(1), ...wpPosts]).filter((e) => e.cms);
    expect(added.map((e) => e.url)).toEqual(['/ru/2026/12/']);
    const { head } = added[0];
    expect(head.meta.title).toBe('Декабрь 2026 - ОАО ГЛК');
    expect(head.contentPrefix).toContain('<span>2026</span>');
    // No Kyrgyz or English news that month: the switcher leads to their news pages.
    expect(head.langLinks.map((l) => l.href)).toEqual([wpLists.find((e) => e.lang === 'ky' && e.kind === 'blog')!.url, '/en/blogs/', '/ru/2026/12/']);
    expect(head.meta.alternates).toEqual({});
  });

  it('lists that outgrow their last page get another one', () => {
    const urls = withNewLists(wpLists, [...december(11), ...wpPosts]).filter((e) => e.cms).map((e) => e.url);
    expect(urls).toContain('/ru/blog/page/5/');
    expect(urls).toContain('/ru/2026/12/page/2/');
  });

  it('repeating the export changes nothing; removing the post removes its archive', () => {
    const once = withNewLists(wpLists, [...december(1), ...wpPosts]);
    expect(withNewLists(once, [...december(1), ...wpPosts])).toEqual(once);
    expect(withNewLists(once, wpPosts)).toEqual(wpLists);
  });
});
