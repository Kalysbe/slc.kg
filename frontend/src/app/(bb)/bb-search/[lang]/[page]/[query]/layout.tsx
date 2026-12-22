import type { ReactNode } from 'react';
import { SearchLayout, searchMetadata, type SearchParams } from '@/legacy/bbPage';

// Internal route: src/proxy.ts rewrites searches (/?s=…) here. Any visitor can ask for any query, so
// nothing is kept in the page cache.
export const dynamic = 'force-dynamic';

type Params = { params: Promise<SearchParams> };

export async function generateMetadata({ params }: Params) {
  return searchMetadata(await params);
}

export default async function Layout({ children, params }: Params & { children: ReactNode }) {
  return <SearchLayout params={await params}>{children}</SearchLayout>;
}
