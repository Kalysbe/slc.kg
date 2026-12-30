import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { CaseShell, PostShell } from '@/legacy/bbPage';
import { loadPreview, type Params } from './preview';

// "Preview" in the admin panel (src/cms/collections/News.ts).
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { kind, id } = await params;
  return { title: `Предпросмотр: ${(await loadPreview(kind, id)).post.title}`, robots: { index: false, follow: false } };
}

export default async function Layout({ children, params }: Params & { children: ReactNode }) {
  const { kind, id } = await params;
  const { post } = await loadPreview(kind, id);
  return kind === 'projects' ? <CaseShell project={post}>{children}</CaseShell> : <PostShell post={post}>{children}</PostShell>;
}
