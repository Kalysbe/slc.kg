// News list pages Next.js serves itself (src/app/(bb)/bb-list). Each is checked against its WordPress
// snapshot by src/components/site/PostList.test.tsx, except those added for CMS posts (`cms`); other list URLs (e.g. year archives) still go to WordPress.
import { pathIndex, readContent } from '../store';

type Entry = { id: string; url: string; fixture: boolean; cms?: boolean };

export const servedLists = (): Entry[] => readContent<Entry[]>('lists/manifest.json').filter((e) => e.fixture || e.cms);

export const servedListId = pathIndex(servedLists, (e) => e.id);
