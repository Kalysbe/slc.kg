import type { CSSProperties } from 'react';
import { CaseArea, PostArea } from '@/legacy/bbPage';
import { loadPreview, type Params } from './preview';

const NOTE: CSSProperties = {
  position: 'fixed', left: 16, bottom: 16, zIndex: 100000, padding: '10px 16px', borderRadius: 10,
  background: '#022068', color: '#fff', fontSize: 14, lineHeight: 1.4, boxShadow: '0 2px 12px rgba(0,0,0,.3)',
};

export default async function Page({ params }: Params) {
  const { kind, id } = await params;
  const { post, published } = await loadPreview(kind, id);
  return (
    <>
      {kind === 'projects' ? <CaseArea project={post} /> : <PostArea post={post} />}
      <div style={NOTE}>{published ? 'Предпросмотр: последняя сохранённая версия' : 'Предпросмотр черновика: посетители его не видят'}</div>
    </>
  );
}
