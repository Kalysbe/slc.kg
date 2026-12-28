import type { ReactNode } from 'react';
import { CaseLayout, caseMetadata } from '@/legacy/bbPage';
import { servedCases } from '@/content/cases/served';

// Internal route: src/proxy.ts rewrites project URLs here (own root layout, as for pages).
// New ids appear when the admin panel publishes; src/cms/publishHooks.ts then regenerates the pages. The
// time limit covers a fresh deploy: its prebuilt pages do not know what was published before it.
export const revalidate = 300;
export const generateStaticParams = () => servedCases().map((e) => ({ id: String(e.wpId) }));

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params) {
  return caseMetadata((await params).id);
}

export default async function Layout({ children, params }: Params & { children: ReactNode }) {
  return <CaseLayout id={(await params).id}>{children}</CaseLayout>;
}
