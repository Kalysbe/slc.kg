import type { ReactNode } from 'react';
import { ListLayout, listMetadata } from '@/legacy/bbPage';
import { servedLists } from '@/content/lists/served';

// Internal route: src/proxy.ts rewrites news list URLs here (own root layout, as for pages).
// New ids appear when the admin panel publishes; src/cms/publishHooks.ts then regenerates the pages. The
// time limit covers a fresh deploy: its prebuilt pages do not know what was published before it.
export const revalidate = 300;
export const generateStaticParams = () => servedLists().map((e) => ({ id: e.id }));

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  return listMetadata((await params).id);
}

export default async function Layout({ children, params }: Params & { children: ReactNode }) {
  return <ListLayout id={(await params).id}>{children}</ListLayout>;
}
