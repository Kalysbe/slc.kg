// News posts Next.js serves itself (src/app/(bb)/bb-post). Each is checked against its WordPress
// snapshot by src/components/site/Post.test.tsx; any other post URL is still proxied to WordPress.
import { pathIndex, readContent } from '../store';

type Entry = { wpId: number; lang: 'ky' | 'ru' | 'en'; url: string; date: string; fixture: boolean };

/** Posts not served yet (ids), with the reason. */
export const NOT_SERVED: Record<number, string> = {};

export const servedPosts = (): Entry[] => readContent<Entry[]>('posts/manifest.json').filter((e) => !(e.wpId in NOT_SERVED));

export const servedPostId = pathIndex(servedPosts, (e) => e.wpId);
