import { describe, expect, it } from 'vitest';
import { servedPosts } from '@/content/posts/served';
import { servedLists } from '@/content/lists/served';
import { servedPages } from '@/content/pages/served';
import { loadPost } from '@/content/posts/load';
import { loadList } from '@/content/lists/load';
import { servedPage } from '@/content/pages/load';
import { liveHead } from './liveLinks';
import { switcherLinks } from './langSwitcher';

const HOME = /^\/((ru|en)\/)?(home\/|home-english\/)?$/;
const others = (head: Parameters<typeof liveHead>[0], url: string) =>
  switcherLinks(liveHead(head).langLinks, url).filter((l) => !l.current).map((l) => decodeURIComponent(l.href));

describe('switcherLinks', () => {
  it('never leads from the news to a home page', () => {
    for (const e of servedPosts()) for (const href of others(loadPost(e.wpId)!.head, e.url)) expect(href, e.url).not.toMatch(HOME);
    for (const e of servedLists()) for (const href of others(loadList(e.id)!.head, e.url)) expect(href, e.url).not.toMatch(HOME);
  });

  it('leads to the translation of news WordPress did not link', () => {
    const post = (id: number) => others(loadPost(id)!.head, servedPosts().find((e) => e.wpId === id)!.url);
    expect(post(5943)).toEqual(['/2025/12/08/урматтуу-өнөктөштөр-жана-кардарлар/', '/en/2025/12/08/dear-partners-and-clients/']);
    expect(post(4358)).toContain('/en/2025/09/21/a-significant-event-for-the-agro-industrial-complex-of-kyrgyzstan/');
  });

  it('leads to the news page when there is no translation', () => {
    expect(others(loadPost(6596)!.head, servedPosts().find((e) => e.wpId === 6596)!.url)).toContain('/en/blogs/');
  });

  it('links the versions of the sustainable development page', () => {
    const e = servedPages().find((p) => p.url === '/en/sustainable-development/')!;
    expect(others(servedPage(e.wpId)!.page.head, e.url)).toEqual(['/туруктуу-өнүгүү/', '/ru/устойчивое-развитие/']);
  });
});