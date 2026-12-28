// Server-only: latest news shown on the home pages, from the exported posts (src/content/posts).
import { attachment, imageSrc } from '@/components/bb/engine/media';
import { postsOf, type Post } from './posts/load';
import type { Lang, NewsItem } from './types';

/** The block shows the 6 newest posts. */
export const newsItems = (posts: Post[]): NewsItem[] =>
  posts.slice(0, 6).map((p) => {
    const cover = p.thumbnail ? attachment(String(p.thumbnail)) : undefined;
    return { title: p.title, href: p.url, image: cover ? imageSrc(cover, 'boldthemes_medium_square')[0] : '' };
  });

export const latestNews = (lang: Lang): NewsItem[] => newsItems(postsOf(lang));
